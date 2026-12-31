<script>
  import { onMount } from 'svelte';
  import { sensorHistory } from '../sensorHistory.js';
  import { HISTORY_WINDOW_MS } from '../history.js';
  import { timedSparklinePath, formatReceivedTime } from '../dashboard.js';
  import { sensorDisplay } from '../graph/liveValues.js';
  import { snapshotAt, connected } from '../store.js';
  import Icon from './Icon.svelte';

  let { card, text, unit, onclose } = $props();
  let dialog = $state();
  let samples = $derived($sensorHistory.samples(card.id).filter((sample) => sample.t >= $snapshotAt - HISTORY_WINDOW_MS));
  let values = $derived(samples.map((sample) => sample.v));
  let first = $derived(samples[0]?.t);
  let last = $derived(samples.at(-1)?.t);
  let line = $derived(samples.length > 1 ? timedSparklinePath(samples, last, last - first, 500, 144) : '');

  function reading(value) {
    return sensorDisplay(value, card.kind ?? 'temp').text + unit;
  }

  onMount(() => dialog.showModal());
</script>

<dialog bind:this={dialog} {onclose} closedby="any" aria-label="{card.label} history">
  <header>
    <div>
      <h2>{card.label}</h2>
      <span class="mono">{card.id}</span>
    </div>
    <button type="button" class="btn" onclick={() => dialog.close()} aria-label="Close history"><Icon name="close" /></button>
  </header>
  <dl>
    <div><dt>{$connected ? 'Current' : 'Last known'}</dt><dd>{text}{unit}</dd></div>
    <div><dt>Low</dt><dd>{values.length ? reading(Math.min(...values)) : '–'}</dd></div>
    <div><dt>High</dt><dd>{values.length ? reading(Math.max(...values)) : '–'}</dd></div>
  </dl>
  {#if line}
    <svg viewBox="0 0 500 144" preserveAspectRatio="none" role="img" aria-label="Sampled readings from {formatReceivedTime(first)} to {formatReceivedTime(last)}">
      <path d="{line} L 500 144 H 0 Z" fill="currentColor" opacity="0.09" />
      <path d={line} fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
    </svg>
    <footer class="mono"><span>{formatReceivedTime(first)}</span><span>{formatReceivedTime(last)}</span></footer>
  {:else}
    <p>{!$connected ? 'Waiting for the daemon to reconnect.' : values.length ? 'Collecting history…' : 'No readings in the last 10 minutes.'}</p>
  {/if}
</dialog>

<style>
  dialog {
    width: min(34rem, 92vw);
    background: var(--surface);
    border: 1px solid var(--line2);
    border-radius: var(--r-lg);
    box-shadow: var(--shadow);
    color: var(--muted);
    padding: clamp(1rem, 4vw, 1.5rem);
    overflow-wrap: anywhere;
    font-size: 0.8125rem;
  }

  dialog::backdrop {
    background: rgb(0 0 0 / 55%);
  }

  header,
  footer {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
  }

  h2,
  dd {
    color: var(--ink);
    margin: 0 0 0.25rem;
    font-size: 1.125rem;
    font-weight: 600;
  }

  button {
    width: 2.5rem;
    height: 2.5rem;
    flex: none;
    display: grid;
    place-items: center;
  }

  .mono { font-size: 0.75rem; }

  dl {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.5rem;
    margin-block: 1.5rem 0.75rem;
  }

  dd {
    margin-top: 0.25rem;
    font-size: clamp(0.875rem, 3.5vw, 1.25rem);
    font-variant-numeric: tabular-nums;
  }

  svg {
    width: 100%;
    height: 9rem;
    color: var(--trace);
    background: repeating-linear-gradient(to top, var(--line) 0 1px, transparent 1px 25%);
  }

  footer { margin-top: 0.375rem; }
</style>
