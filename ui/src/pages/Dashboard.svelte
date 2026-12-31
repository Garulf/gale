<script>
  import { tick, untrack } from 'svelte';
  import Icon from '../lib/components/Icon.svelte';
  import SensorCard from '../lib/components/SensorCard.svelte';
  import { snapshot, snapshotAt, connected, connectionLost } from '../lib/store.js';
  import { getInventory, setControl, releaseControl, putDashboardUi } from '../lib/api.js';
  import { warnings, refreshWarnings } from '../lib/warnings.js';
  import { daemonConfig, refreshConfig } from '../lib/config.js';
  import { sensorHistory } from '../lib/sensorHistory.js';
  import { virtualName, sensorLabel } from '../lib/sensors.js';
  import { tachSensorFor } from '../lib/tach.js';
  import { curvePaths, curveScale, evalCurve, curvePoints, createAxisHold, clamp } from '../lib/curveMath.js';
  import { filterCards, dashboardState, unassignedControls, timedSparklinePath, shortDevice, overview, trendArrow, temperatureUnit, chartCurve, spinPeriodSeconds, metricSensors, sensorKindFor, connectionNote } from '../lib/dashboard.js';
  import { openInGraph, page } from '../lib/page.js';
  import { HISTORY_WINDOW_MS } from '../lib/history.js';
  import { isCombineType, nodeIdForCurveRef, controlNodeId, deviceOf } from '../lib/graph/ids.js';
  import { sensorDisplay, fallbackCurveIds, fallbackControlIds } from '../lib/graph/liveValues.js';
  import { axisMark } from '../lib/units.js';

  const CHART_W = 220;
  const CHART_H = 84;
  const CHART_PAD = 6;
  const MIN_SPARK_SPAN_MS = 5000;

  let inventory = $state(null);
  let editing = $state(false);
  let saving = $state(false);
  let section = $state('All');
  let query = $state('');
  let searchInput = $state();
  let tools = $state();

  async function selectSection(name) {
    section = name;
    if (name !== 'All' && window.matchMedia('(max-width: 720px)').matches) {
      await tick();
      tools?.scrollIntoView({ block: 'start' });
    }
  }

  function clearFilters() {
    section = 'All';
    query = '';
    searchInput.focus();
  }

  function inSection(name) {
    return section === 'All' || section === name;
  }

  let error = $state('');
  let inventoryError = $state('');
  let hiddenIds = $derived(($daemonConfig && $daemonConfig.ui && $daemonConfig.ui.dashboard && $daemonConfig.ui.dashboard.hidden) || []);

  async function setHidden(id, hidden) {
    if (saving) return;
    saving = true;
    error = '';
    const next = hiddenIds.filter((entry) => entry !== id);
    if (hidden) next.push(id);
    try {
      await putDashboardUi({ hidden: next });
      await refreshConfig();
    } catch (err) {
      error = err.message;
    } finally {
      saving = false;
    }
  }

  let pending = $state({});
  let drafts = $state({});

  async function loadInventory() {
    inventoryError = '';
    try {
      inventory = await getInventory();
    } catch (err) {
      inventoryError = err.message;
    }
  }

  loadInventory();
  $effect(() => {
    if ($connected && untrack(() => inventoryError)) loadInventory();
  });

  let state = $derived(dashboardState({ inventory, inventoryError, hasSnapshot: Boolean($snapshot), connected: $connected, connectionLost: $connectionLost }));
  let known = $derived(state === 'loaded' || state === 'stale');
  let note = $derived(connectionNote(state, $snapshotAt));

  function fmtTemp(value) {
    return value === null || value === undefined ? '–' : value.toFixed(1);
  }

  function fmtInt(value) {
    return value === null || value === undefined ? '–' : String(Math.round(value));
  }

  let values = $derived(($snapshot && $snapshot.sensors) || {});
  let duties = $derived(($snapshot && $snapshot.duties) || {});
  let manual = $derived(($snapshot && $snapshot.manual) || {});
  let profile = $derived.by(() => {
    const cfg = $daemonConfig;
    if (!cfg) return null;
    const name = $snapshot ? $snapshot.active_profile : cfg.active_profile;
    return cfg.profiles[name] || null;
  });

  let allTemps = $derived.by(() => {
    if (!inventory) return [];
    const history = $sensorHistory;
    const now = Date.now();
    const hardware = inventory.sensors
      .filter((sensor) => sensor.kind === 'temp')
      .map((sensor) => ({ id: sensor.id, label: sensor.label, device: shortDevice(deviceOf(sensor.id)), unit: '°C', ranked: true }));
    const virtual = (inventory.virtual || []).map((entry) => ({
      id: entry.id,
      label: virtualName(entry.id),
      device: `virtual · ${entry.type}`,
      unit: temperatureUnit(entry.type),
      ranked: false,
    }));
    return [...hardware, ...virtual].map((sensor) => {
      const value = values[sensor.id] ?? null;
      const timed = history.samples(sensor.id);
      const delta = history.delta(sensor.id);
      return {
        ...sensor,
        value,
        text: fmtTemp(value),
        hot: sensor.unit === '°C' && value !== null && value >= 60,
        spark: timedSparklinePath(timed, now, HISTORY_WINDOW_MS, 120, 36, MIN_SPARK_SPAN_MS),
        trend: timed.length > 1 ? trendArrow(delta) : '',
        trendText: timed.length > 1 ? `${delta > 0 ? '+' : ''}${delta.toFixed(1)}${sensor.unit} since the first sample` : '',
        hidden: hiddenIds.includes(sensor.id),
      };
    });
  });
  let temps = $derived(inSection('Temperatures') ? filterCards(allTemps, query, editing) : []);

  let allMetrics = $derived.by(() => {
    if (!inventory) return [];
    const history = $sensorHistory;
    const now = Date.now();
    return metricSensors(inventory).map((metric) => {
      const value = values[metric.id] ?? null;
      return {
        ...metric,
        value,
        spark: timedSparklinePath(history.samples(metric.id), now, HISTORY_WINDOW_MS, 120, 36, MIN_SPARK_SPAN_MS),
        hidden: hiddenIds.includes(metric.id),
      };
    });
  });
  let metrics = $derived(inSection('Metrics') ? filterCards(allMetrics, query, editing) : []);

  function curveFor(control) {
    if (!profile) return null;
    const curveId = profile.assignments ? profile.assignments[control.id] : undefined;
    if (!curveId) return null;
    const config = profile.curves ? profile.curves[curveId] : undefined;
    if (!config) return null;
    return { id: curveId, config };
  }

  const holdAxis = createAxisHold();

  function chartFor(curve, liveDuty) {
    const drawn = curve && profile ? chartCurve(curve.id, profile.curves, values) : null;
    const points = curvePoints(drawn ? drawn.config : null);
    if (!points) return null;
    const temp = values[drawn.config.sensor] ?? null;
    const kind = sensorKindFor(drawn.config.sensor, inventory);
    const axis = holdAxis(drawn.id, points, temp, kind);
    const paths = curvePaths(points, CHART_W, CHART_H, CHART_PAD, axis.max);
    const scale = curveScale(CHART_W, CHART_H, CHART_PAD, axis.max);
    const duty = liveDuty !== null ? liveDuty : temp === null ? null : evalCurve(points, temp);
    return {
      ...paths,
      showDot: temp !== null,
      dotX: temp === null ? 0 : scale.x(clamp(temp, 0, axis.max)),
      dotY: duty === null ? 0 : scale.y(duty),
      dotLeft: temp === null ? 0 : (scale.x(clamp(temp, 0, axis.max)) / CHART_W) * 100,
      dotTop: duty === null ? 0 : (scale.y(duty) / CHART_H) * 100,
      axisEnd: `${axis.max}${axisMark(axis.unit)}`,
      sensor: sensorLabel(drawn.config.sensor, inventory.sensors),
      via: drawn.via ? `${drawn.via} → ${drawn.id}` : '',
      temp,
      reading: sensorDisplay(temp, kind),
    };
  }

  function inputReadingText(value, kind) {
    const reading = sensorDisplay(value, kind);
    const mark = axisMark(reading.unit);
    return mark === '°' ? `${reading.text}°` : mark ? `${reading.text} ${mark}` : reading.text;
  }

  function curveInput(curve) {
    if (!curve) return '';
    const config = curve.config;
    if (isCombineType(config.type)) {
      return config.type === 'mix' ? (config.sources || []).join(' + ') : config.source || '';
    }
    return sensorLabel(config.sensor, inventory.sensors);
  }

  function curveKind(curve) {
    if (!curve) return '';
    const config = curve.config;
    return config.type === 'mix' ? `mix · ${config.mode}` : config.type;
  }

  let fallbackControls = $derived(
    $snapshot && profile ? fallbackControlIds(fallbackCurveIds($snapshot, $snapshot.active_profile, profile), profile) : new Set()
  );

  let allFans = $derived.by(() => {
    if (!inventory) return [];
    return inventory.controls.map((control) => {
      const curve = curveFor(control);
      const tach = tachSensorFor(control.id, inventory.sensors);
      const rpm = tach ? values[tach.id] ?? null : null;
      const temp = curve && curve.config.sensor ? values[curve.config.sensor] ?? null : null;
      const inputKind = curve && curve.config.sensor ? sensorKindFor(curve.config.sensor, inventory) : undefined;
      const duty = duties[control.id] ?? null;
      return {
        id: control.id,
        label: control.label,
        device: shortDevice(deviceOf(control.id)),
        duty,
        manual: control.id in manual,
        fallback: fallbackControls.has(control.id),
        rpm,
        rpmMissing: tach !== null && rpm === null,
        spinPeriod: spinPeriodSeconds(tach ? rpm : null, tach ? null : duty),
        isPump: /pump/i.test(control.label),
        curve,
        curveName: curve ? curve.id : '',
        curveKind: curveKind(curve),
        input: curveInput(curve),
        temp: temp === null ? '' : inputReadingText(temp, inputKind),
        chart: chartFor(curve, duty),
        hidden: hiddenIds.includes(control.id),
      };
    });
  });
  let fans = $derived(inSection('Fans') ? filterCards(allFans, query, editing) : []);
  let resultCount = $derived(temps.length + fans.length + metrics.length);
  let hasHidden = $derived(
    (inSection('Fans') && allFans.some((card) => card.hidden)) ||
    (inSection('Temperatures') && allTemps.some((card) => card.hidden)) ||
    (inSection('Metrics') && allMetrics.some((card) => card.hidden))
  );
  let hiddenCount = $derived(
    allTemps.filter((sensor) => sensor.hidden).length +
    allFans.filter((fan) => fan.hidden).length +
    allMetrics.filter((metric) => metric.hidden).length
  );

  let rankedTemps = $derived(allTemps.filter((sensor) => sensor.ranked && !sensor.hidden));
  let visibleFans = $derived(allFans.filter((fan) => !fan.hidden));
  let stats = $derived(
    overview(
      rankedTemps.map((sensor) => sensor.value),
      visibleFans.map((fan) => fan.duty),
      $warnings.length,
      state
    )
  );
  let unassigned = $derived(profile && inventory ? unassignedControls(inventory.controls, profile.assignments) : []);
  let manualCount = $derived(visibleFans.filter((fan) => fan.manual).length);
  let reporting = $derived(visibleFans.filter((fan) => fan.duty !== null).length);
  let hottest = $derived(stats.maxTemp === null ? null : rankedTemps.find((sensor) => sensor.value === stats.maxTemp));

  let draftValues = $derived.by(() => {
    const result = {};
    for (const fan of fans) {
      if (fan.manual && drafts[fan.id] !== undefined) result[fan.id] = drafts[fan.id];
      else result[fan.id] = fan.duty === null ? 50 : Math.round(fan.duty);
    }
    return result;
  });

  function setDraft(id, value) {
    drafts = { ...drafts, [id]: Number(value) };
  }

  async function hold(id) {
    if (pending[id]) return;
    error = '';
    pending = { ...pending, [id]: true };
    try {
      await setControl(id, draftValues[id]);
      await refreshWarnings();
    } catch (err) {
      error = err.message;
    } finally {
      pending = { ...pending, [id]: false };
    }
  }

  async function applyDraft(id, value) {
    setDraft(id, value);
    await hold(id);
  }

  async function release(id) {
    error = '';
    pending = { ...pending, [id]: true };
    try {
      await releaseControl(id);
      const next = { ...drafts };
      delete next[id];
      drafts = next;
      await refreshWarnings();
    } catch (err) {
      error = err.message;
    } finally {
      pending = { ...pending, [id]: false };
    }
  }

  function openCurve(fan) {
    const nodeId = fan.curve
      ? nodeIdForCurveRef(fan.curve.id, profile.curves)
      : controlNodeId(deviceOf(fan.id));
    openInGraph({ nodeId });
  }
</script>

<main class="page dashboard">
  <header class="overview">
    <div class="page-title">
      <h1>Dashboard</h1>
      {#if state !== 'unavailable'}
        <span class="headline" data-testid="dashboard-headline">{stats.headline}</span>
      {/if}
      {#if note}<span class="status-line" data-testid={state === 'stale' ? 'stale-note' : 'connection-note'}>{note}</span>{/if}
    </div>
    {#if inventory}
      <button type="button" class="btn edit-toggle" class:primary={editing} aria-pressed={editing} data-testid="dashboard-edit" onclick={() => (editing = !editing)}>
        <Icon name={editing ? 'check' : 'edit'} size={16} />
        {editing ? 'Done' : 'Customize'}
      </button>
    {/if}
  </header>

  {#if error}
    <p class="error" role="alert">{error}</p>
  {/if}

  {#if state === 'unavailable'}
    <div class="unavailable card" role="alert" data-testid="inventory-unavailable">
      <span class="status-icon"><Icon name="offline" size={26} /></span>
      <h2>Inventory unavailable</h2>
      <p>Check that the Gale daemon is running and reachable from this browser.</p>
      <button type="button" class="btn primary" data-testid="inventory-retry" onclick={loadInventory}>Retry connection</button>
      <details><summary>Error details</summary>{inventoryError}</details>
    </div>
  {:else if !inventory}
    <section aria-busy="true" aria-label="Loading inventory">
      <div class="section-head"><h2 class="section-title">Temperatures</h2></div>
      <div class="temps">
        {#each [0, 1, 2, 3] as slot (slot)}<div class="card temp-card skeleton" aria-hidden="true"></div>{/each}
      </div>
    </section>
  {:else}
    <div class="stats card">
      <div class="stat temp">
        <span class="stat-icon"><Icon name="temperature" size={21} /></span>
        <div>
          <span>Hottest sensor</span>
          <strong>{fmtTemp(stats.maxTemp)}<small> °C</small></strong>
          <span class="detail" title={hottest?.id}>{hottest?.label || 'No reading'}</span>
        </div>
      </div>
      <div class="stat duty">
        <span class="stat-icon"><Icon name="fan" size={21} /></span>
        <div>
          <span>Average duty</span>
          <strong>{fmtInt(stats.avgDuty)}<small> %</small></strong>
          <span class="detail">{reporting === 1 ? '1 fan reporting' : `${reporting} fans reporting`}</span>
        </div>
      </div>
      <div class="stat controls">
        <span class="stat-icon"><Icon name="config" size={21} /></span>
        <div>
          <span>Fan controls</span>
          <strong>{visibleFans.length}</strong>
          <span class="detail">{known ? `${manualCount} manual` : 'Waiting for data'}</span>
        </div>
      </div>
      <div class="stat" class:warn={$warnings.length > 0}>
        <span class="stat-icon"><Icon name="warning" size={21} /></span>
        <div>
          <span>Warnings</span>
          <strong>{$warnings.length}</strong>
          <span class="detail">{$warnings.length ? 'Needs attention' : 'None reported'}</span>
        </div>
      </div>
    </div>

    <div class="tools" bind:this={tools}>
      <div class="filters" role="group" aria-label="Dashboard sections">
        {#each ['All', 'Temperatures', 'Fans', 'Metrics'] as name}
          {#if name !== 'Metrics' || allMetrics.length}
            <button type="button" aria-pressed={section === name} onclick={() => selectSection(name)}>{name}</button>
          {/if}
        {/each}
      </div>
      <div class="search">
        <Icon name="search" size={17} />
        <input type="search" aria-label="Search dashboard" placeholder="Search devices…" bind:this={searchInput} bind:value={query} />
        {#if query}
          <button type="button" aria-label="Clear search" onclick={() => { query = ''; searchInput.focus(); }}><Icon name="close" size={16} /></button>
        {/if}
      </div>
    </div>

    {#if editing}
      <div class="notice">
        <span>Hidden cards are excluded from the overview. Changes save automatically.</span>
        <span>{hiddenCount} hidden</span>
      </div>
    {/if}

    {#if !resultCount}
      <div class="empty-results card" role="status">
        {#if query.trim()}
          <strong>No matches in {section === 'All' ? 'this dashboard' : section.toLowerCase()}</strong>
          <button type="button" class="btn" onclick={clearFilters}>Clear filters</button>
        {:else if hasHidden}
          <strong>All cards in this view are hidden</strong>
          <button type="button" class="btn" onclick={() => (editing = true)}>Show hidden cards</button>
        {:else}
          <strong>No {section === 'All' ? 'devices' : section.toLowerCase()} detected</strong>
        {/if}
      </div>
    {/if}

    {#if temps.length}
      <section>
        <div class="section-head"><h2 class="section-title">Temperatures</h2><span class="count">{temps.length}</span><span class="hint">Last 10 min</span></div>
        <div class="temps">
          {#each temps as sensor (sensor.id)}
            <SensorCard card={sensor} text={sensor.text} unit={sensor.unit} {editing} {saving} {setHidden} />
          {/each}
        </div>
      </section>
    {/if}

    {#if fans.length}
      <section id="dashboard-fans">
        <div class="section-head"><h2 class="section-title">Fans</h2><span class="count">{fans.length}</span></div>
        {#if unassigned.length > 0 && !query.trim()}
          <div class="notice" data-testid="no-curve-notice">
            <span>{unassigned.length === 1 ? '1 control has no curve' : `${unassigned.length} controls have no curve`} in this profile, so the daemon leaves {unassigned.length === 1 ? 'it' : 'them'} alone.</span>
            <button type="button" class="btn" onclick={() => page.set('graph')}>Open Graph</button>
          </div>
        {/if}
        <div class="fans">
          {#each fans as fan (fan.id)}
            <div class="card control" class:dimmed={fan.hidden} data-card-id={fan.id}>
              <div class="control-head">
                <span class="spin-icon" class:spinning={fan.spinPeriod !== null} style:--spin-period="{fan.spinPeriod ?? 1}s" aria-hidden="true" data-testid="fan-icon" data-spinning={fan.spinPeriod !== null}>
                  {#if fan.isPump}
                    <svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6" /><path d="M12 12 L12 4.5 A7.5 7.5 0 0 1 18.5 8 Z M12 12 L18.5 16 A7.5 7.5 0 0 1 12 19.5 Z M12 12 L5.5 16 A7.5 7.5 0 0 1 5.5 8 Z" fill="currentColor" /><circle cx="12" cy="12" r="1.8" fill="var(--surface)" /></svg>
                  {:else}
                    <svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 12 C9 6 10 3 12 3 C14 3 15 6 12 12 Z M12 12 C18 9 21 10 21 12 C21 14 18 15 12 12 Z M12 12 C15 18 14 21 12 21 C10 21 9 18 12 12 Z M12 12 C6 15 3 14 3 12 C3 10 6 9 12 12 Z" fill="currentColor" /><circle cx="12" cy="12" r="2" fill="var(--surface)" /></svg>
                  {/if}
                </span>
                <div class="names">
                  <span class="label">{fan.label}</span>
                  <span class="meta"><span class="device mono" title={fan.id}>{fan.device}</span>{#if fan.manual}<span class="badge pill">manual</span>{/if}{#if fan.fallback}<span class="badge pill fallback" title="Its curve has no input, so the fan runs at its fallback duty">! fallback</span>{/if}</span>
                </div>
                {#if editing}<button type="button" class="btn hide-toggle" disabled={saving} data-testid="card-hide" onclick={() => setHidden(fan.id, !fan.hidden)}>{fan.hidden ? 'Show' : 'Hide'}</button>{/if}
                <div class="readings">
                  <span class="duty-read mono" class:fallback={fan.fallback}>{fmtInt(fan.duty)}<small>%</small></span>
                  <span class="rpm-read"><span class="mono" class:missing={fan.rpmMissing}>{fan.rpmMissing ? 'no tach' : fmtInt(fan.rpm)}</span><span class="eyebrow">rpm</span></span>
                </div>
              </div>
              {#if fan.chart}
                <div class="chart">
                  <div class="chart-tags mono">
                    <span class="chart-tag left">{fan.chart.sensor} {fan.chart.temp === null ? '' : `${fan.chart.reading.text}${fan.chart.reading.unit}`}</span>
                    <span class="chart-tag right">{fan.chart.via || `${fan.curveName} · ${fan.curveKind}`}</span>
                  </div>
                  <div class="plot">
                    <svg viewBox="0 0 {CHART_W} {CHART_H}" preserveAspectRatio="none">
                      <path d={fan.chart.area} class="area" />
                      <path d={fan.chart.line} class="line" vector-effect="non-scaling-stroke" />
                      {#if fan.chart.showDot}
                        <line x1={fan.chart.dotX} y1="0" x2={fan.chart.dotX} y2={CHART_H} class="live" vector-effect="non-scaling-stroke" />
                      {/if}
                    </svg>
                    {#if fan.chart.showDot}
                      <span class="live-dot" style:left="{fan.chart.dotLeft}%" style:top="{fan.chart.dotTop}%" aria-hidden="true"></span>
                    {/if}
                    <span class="axis-end start mono" aria-hidden="true">0</span>
                    <span class="axis-end end mono" aria-hidden="true">{fan.chart.axisEnd}</span>
                  </div>
                </div>
              {:else}
                <div class="chart empty mono">
                  {#if fan.curve}
                    <span class="duty-ink">{fan.curveName}</span><span>{fan.curveKind}</span>{#if fan.input}<span class="faint">← {fan.input}</span>{/if}
                  {:else}
                    <span class="faint">No curve assigned</span>
                  {/if}
                </div>
              {/if}
              <div class="control-body">
                {#if fan.manual}
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={draftValues[fan.id]}
                    aria-label="{fan.label} duty"
                    disabled={pending[fan.id]}
                    oninput={(event) => setDraft(fan.id, event.target.value)}
                    onchange={(event) => applyDraft(fan.id, event.target.value)}
                  />
                  <span class="draft mono">{draftValues[fan.id]}%</span>
                  <button type="button" class="btn release" disabled={pending[fan.id]} onclick={() => release(fan.id)}>Release</button>
                {:else}
                  <button type="button" class="btn" data-testid="fan-manual" title="Hold at {draftValues[fan.id]}% and adjust manually" disabled={pending[fan.id] || state !== 'loaded'} onclick={() => hold(fan.id)}>Manual</button>
                {/if}
                <button type="button" class="btn curve-action" onclick={() => openCurve(fan)}>
                  {fan.curve ? 'Edit curve' : 'Assign curve'} <Icon name="arrow" size={15} />
                </button>
              </div>
            </div>
          {/each}
        </div>
      </section>
    {/if}

    {#if metrics.length}
      <section>
        <div class="section-head"><h2 class="section-title">Metrics</h2><span class="count">{metrics.length}</span><span class="hint">Last 10 min</span></div>
        <div class="temps metrics">
          {#each metrics as metric (metric.id)}
            {@const reading = sensorDisplay(metric.value, metric.kind)}
            <SensorCard card={metric} text={reading.text} unit={reading.unit} {editing} {saving} {setHidden} />
          {/each}
        </div>
      </section>
    {/if}
  {/if}
</main>

<style>
  .overview,
  .tools,
  .filters,
  .search,
  .edit-toggle,
  .stat,
  .stat-icon,
  .status-icon,
  .search button {
    display: flex;
    align-items: center;
  }

  .overview,
  .tools {
    justify-content: space-between;
    gap: 0.75rem;
  }

  .headline {
    color: var(--muted);
  }

  .status-line {
    color: var(--warn);
    font-size: 0.8125rem;
  }

  .dashboard .btn {
    min-height: 2.25rem;
    padding: 0.5rem 0.75rem;
    font-size: 0.8125rem;
    font-weight: 500;
  }

  .edit-toggle {
    gap: 0.5rem;
  }

  .edit-toggle:not(.primary) {
    color: var(--ink);
    background: var(--surface);
    border-color: var(--line2);
  }

  .stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    padding-block: 1.25rem;
  }

  .stat {
    gap: 0.875rem;
    padding-inline: clamp(1rem, 1.65vw, 2rem);
    color: var(--muted);
    font-size: 0.8125rem;
    font-weight: 500;
  }

  .stat + .stat {
    border-left: 1px solid var(--line);
  }

  .temp { --tone: var(--temp); }
  .duty { --tone: var(--duty); }
  .controls { --tone: var(--metric); }
  .warn { --tone: var(--warn); }

  .stat-icon,
  .status-icon {
    justify-content: center;
    width: 2.5rem;
    height: 2.5rem;
    flex: none;
    color: var(--tone, var(--muted));
    background: color-mix(in srgb, currentColor 11%, transparent);
    border-radius: 0.75rem;
  }

  .stat > div {
    min-width: 0;
    display: grid;
    gap: 0.125rem;
  }

  .stat strong {
    font-size: 1.75rem;
    letter-spacing: -0.04em;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
    line-height: 1.25;
    font-weight: 600;
  }

  .warn strong { color: var(--warn); }

  .stat small {
    font-size: 1rem;
    color: var(--muted);
    letter-spacing: normal;
    font-weight: 500;
  }

  .detail {
    color: var(--faint);
    font-size: 0.75rem;
    font-weight: 400;
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
  }

  .tools {
    flex-wrap: wrap;
    margin-bottom: -0.25rem;
  }

  .filters {
    border-bottom: 1px solid var(--line);
    gap: 1.375rem;
  }

  .filters button,
  .search button {
    border: 0;
    background: transparent;
    color: var(--muted);
    font-weight: 500;
    padding: 0;
    min-height: 2.5rem;
  }

  .filters button {
    margin-bottom: -1px;
    border-bottom: 2px solid transparent;
  }

  .filters button:hover,
  .search button:hover {
    color: var(--ink);
  }

  .filters [aria-pressed='true'] {
    color: var(--accent-text);
    border-color: var(--accent);
  }

  .search {
    width: 16rem;
    background: var(--surface);
    border: 1px solid var(--line2);
    border-radius: var(--r);
    padding-inline: 0.75rem;
    gap: 0.5rem;
    color: var(--muted);
  }

  .search:focus-within {
    border-color: var(--focus);
  }

  .search input {
    flex: 1;
    min-width: 0;
    background: transparent;
    border: none;
    outline: none;
    color: var(--ink);
    padding: 0;
    height: 2.375rem;
  }

  .search input::placeholder { color: var(--faint); }
  .search input::-webkit-search-cancel-button { display: none; }
  .search button { min-height: 2.375rem; padding: 0 0.375rem; }

  .unavailable,
  .empty-results {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.875rem;
    padding: 3rem 1rem;
    color: var(--muted);
    text-align: center;
  }

  .status-icon {
    --tone: var(--warn);
    width: 3.25rem;
    height: 3.25rem;
  }

  .unavailable h2,
  .unavailable p {
    margin: 0;
  }

  .unavailable h2 {
    font-size: 1.25rem;
    color: var(--ink);
  }

  .unavailable details {
    max-width: 100%;
    overflow-wrap: anywhere;
    font-size: 0.8125rem;
  }

  summary { cursor: pointer; }

  .notice {
    justify-content: space-between;
    color: var(--muted);
    margin: 0;
    padding: 0.625rem 0.875rem;
    font-size: 0.8125rem;
  }

  section {
    display: flex;
    flex-direction: column;
    gap: 0.875rem;
  }

  .section-head {
    align-items: center;
    gap: 0.5rem;
  }

  .section-title {
    color: var(--ink);
    text-transform: none;
    letter-spacing: -0.015em;
    font-size: 1.125rem;
  }

  .count {
    color: var(--muted);
    font-size: 0.75rem;
    font-variant-numeric: tabular-nums;
    background: var(--surface2);
    padding: 0.125rem 0.4375rem;
    border-radius: var(--r);
  }

  .hint {
    margin-left: auto;
  }

  .temps {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
    gap: 0.875rem;
  }

  .metrics :global(.temp-card) {
    --trace: var(--metric);
  }

  .skeleton {
    height: 7rem;
    background: var(--surface2);
  }

  .card.dimmed {
    border-style: dashed;
    background: var(--bg);
    color: var(--muted);
  }

  .spin-icon {
    display: inline-flex;
    color: var(--muted);
    flex: none;
  }

  .spin-icon.spinning {
    color: var(--duty);
  }

  .spin-icon.spinning svg {
    animation: spin var(--spin-period, 1s) linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  @media (prefers-reduced-motion: reduce) {
    .spin-icon.spinning svg { animation: none; }
  }

  .control-head {
    display: flex;
    flex-wrap: wrap;
  }

  .label {
    overflow-wrap: anywhere;
    font-weight: 600;
  }

  .device {
    min-width: 0;
    font-size: 0.6875rem;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .fans {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
    gap: 0.75rem;
  }

  .control {
    min-width: 0;
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .control-head {
    align-items: center;
    gap: 0.625rem;
  }

  .names {
    flex: 1 1 6rem;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .names .label {
    font-size: 0.875rem;
  }

  .readings {
    margin-left: auto;
    display: flex;
    gap: 0.875rem;
    align-items: baseline;
  }

  .duty-read {
    font-size: 1.5rem;
    font-weight: var(--num-weight);
    color: var(--duty);
    letter-spacing: -0.02em;
  }

  .duty-read.fallback {
    color: var(--warn);
  }

  .pill.fallback {
    color: var(--warn);
    border-color: var(--warn);
  }

  .duty-read small {
    font-size: 0.75rem;
    color: var(--muted);
  }

  .rpm-read {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    font-size: 1rem;
  }

  .rpm-read .missing {
    color: var(--warn);
    font-size: 0.75rem;
  }

  .rpm-read .eyebrow {
    font-size: 0.625rem;
    color: var(--faint);
  }

  .chart {
    position: relative;
    background: var(--surface2);
    border-radius: var(--r);
    border: 1px solid var(--line);
    overflow: hidden;
  }

  .chart svg {
    width: 100%;
    height: 5.25rem;
    display: block;
  }

  .chart .area {
    fill: var(--dutybg);
  }

  .chart .line {
    fill: none;
    stroke: var(--duty);
    stroke-width: 1.5;
    stroke-linejoin: round;
  }

  .chart .live {
    stroke: var(--temp);
    stroke-width: 1;
    stroke-dasharray: 3 3;
  }

  .plot {
    position: relative;
    background: repeating-linear-gradient(to top, var(--line) 0 1px, transparent 1px 25%);
  }

  .live-dot {
    position: absolute;
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: var(--temp);
    box-shadow: 0 0 0 2px var(--surface2);
    transform: translate(-50%, -50%);
    pointer-events: none;
  }

  .axis-end {
    position: absolute;
    bottom: 2px;
    font-size: 0.5625rem;
    line-height: 1;
    color: var(--muted);
    pointer-events: none;
  }

  .axis-end.start {
    left: 4px;
  }

  .axis-end.end {
    right: 4px;
  }

  .meta {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    min-width: 0;
    flex-wrap: wrap;
  }

  .meta .device {
    flex: 0 1 auto;
  }

  .chart-tags {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.4375rem 0.5rem;
    font-size: 0.6875rem;
    color: var(--muted);
    border-bottom: 1px solid var(--line);
  }

  .chart-tag {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .chart-tag.left {
    color: var(--temp);
  }

  .chart.empty {
    min-height: 7.125rem;
    flex-wrap: wrap;
    overflow-wrap: anywhere;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    font-size: 0.6875rem;
    color: var(--muted);
  }

  .duty-ink {
    color: var(--duty);
  }

  .faint {
    color: var(--faint);
  }

  .curve-action {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    margin-left: auto;
    color: var(--accent-text);
  }

  .control-body {
    flex-wrap: wrap;
    margin-top: auto;
    display: flex;
    align-items: center;
    gap: 0.625rem;
  }

  .control-body input[type='range'] {
    flex: 1 0 100%;
    margin: 0;
    height: 2.25rem;
    accent-color: var(--duty);
    min-width: 0;
  }

  .draft {
    width: 3.2em;
    text-align: right;
    font-size: 0.75rem;
    color: var(--muted);
  }


  @media (max-width: 1090px) {
    .stat {
      display: block;
    }

    .stat-icon {
      display: none;
    }

    .tools {
      flex-direction: column-reverse;
      align-items: stretch;
    }

    .search { width: 100%; }
  }

  @media (max-width: 720px) {
    .dashboard {
      padding-bottom: calc(6rem + env(safe-area-inset-bottom));
      gap: 1.125rem;
    }

    .headline { font-size: 0.8125rem; }
    .dashboard .btn { min-height: 2.625rem; }
    .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 0; }
    .stat { padding: 0.75rem; }
    .stat:nth-child(odd) { border-left: 0; }
    .stat:nth-child(n + 3) { border-top: 1px solid var(--line); }
    .stat strong { font-size: 1.375rem; }
    .stat small { font-size: 0.8125rem; }

    .filters {
      gap: 0.375rem;
      justify-content: space-between;
      font-size: 0.8125rem;
    }

    .filters button { min-height: 2.75rem; }
    .tools { gap: 0.375rem; margin: 0; scroll-margin-top: 0.75rem; }
    .search input { height: 2.625rem; font-size: 1rem; }
    .section-title { font-size: 1rem; }
    .temps { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.625rem; }
    .fans { grid-template-columns: minmax(0, 1fr); }
  }
</style>
