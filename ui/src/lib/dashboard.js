import { evalCurve, curvePoints } from './curveMath.js';
import { KIND_UNITS } from './graph/liveValues.js';
import { deviceOf } from './graph/ids.js';

export function shortDevice(device) {
  if (device.startsWith('hwmon/')) return device.slice('hwmon/'.length);
  if (device.startsWith('corsair/commander-pro-')) return `cmd-pro ${device.slice('corsair/commander-pro-'.length)}`;
  if (device.startsWith('corsair/')) return device.slice('corsair/'.length);
  if (device.startsWith('nvidia/')) return `nvidia gpu ${device.slice('nvidia/'.length)}`;
  return device;
}

const SPIN_SLOWEST_SECONDS = 6;
const SPIN_FASTEST_SECONDS = 0.3;
const SPIN_VISUAL_RATIO = 20;
const DUTY_AT_SLOWEST_SECONDS = 40;

export function spinPeriodSeconds(rpm, duty = null) {
  if (rpm !== null && rpm !== undefined) {
    if (rpm <= 0) return null;
    const period = (60 / rpm) * SPIN_VISUAL_RATIO;
    return Number(Math.min(SPIN_SLOWEST_SECONDS, Math.max(SPIN_FASTEST_SECONDS, period)).toFixed(2));
  }
  if (duty === null || duty === undefined || duty <= 0) return null;
  const period = DUTY_AT_SLOWEST_SECONDS / duty;
  return Number(Math.min(SPIN_SLOWEST_SECONDS, Math.max(SPIN_FASTEST_SECONDS, period)).toFixed(2));
}

export function temperatureUnit(virtualType) {
  return virtualType === 'delta' ? '°C/min' : '°C';
}

const WARM_AT = 60;
const HOT_AT = 80;
const BUSY_DUTY = 70;

export function dashboardState({ inventory, inventoryError, hasSnapshot, connected, connectionLost = true }) {
  if (!inventory) return inventoryError ? 'unavailable' : 'loading';
  if (hasSnapshot) return connected ? 'loaded' : 'stale';
  return connected || !connectionLost ? 'awaiting' : 'offline';
}

const STATE_HEADLINES = {
  loading: 'Reading the system',
  awaiting: 'Reading the system',
  offline: 'No live readings',
  unavailable: 'Inventory unavailable',
};

export function headline({ maxTemp, avgDuty, warnings, state = 'loaded' }) {
  if (STATE_HEADLINES[state]) return STATE_HEADLINES[state];
  const prefix = state === 'stale' ? 'Last known: ' : '';
  if (warnings > 0) return warnings === 1 ? 'One warning needs attention' : `${warnings} warnings need attention`;
  let verdict;
  if (maxTemp === null) verdict = 'No temperature readings';
  else if (maxTemp >= HOT_AT) verdict = 'System is running hot';
  else if (avgDuty !== null && avgDuty >= BUSY_DUTY) verdict = 'Fans are working hard';
  else if (maxTemp >= WARM_AT) verdict = 'System is running warm';
  else verdict = 'Temperatures are normal';
  return prefix ? `${prefix}${verdict.charAt(0).toLowerCase()}${verdict.slice(1)}` : verdict;
}

export function formatReceivedTime(receivedAt, locale = []) {
  if (receivedAt === null || receivedAt === undefined) return '';
  return new Date(receivedAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function connectionNote(state, receivedAt, locale = []) {
  if (state === 'stale') {
    const time = formatReceivedTime(receivedAt, locale);
    return time ? `Live connection lost. Last updated ${time}` : 'Live connection lost';
  }
  if (state === 'awaiting') return 'Connected. Waiting for the first reading';
  if (state === 'offline') return 'Daemon unreachable. No readings yet, retrying';
  return '';
}

export function overview(temps, duties, warningCount, state = 'loaded') {
  const tempValues = temps.filter((value) => value !== null && value !== undefined);
  const dutyValues = duties.filter((value) => value !== null && value !== undefined);
  const maxTemp = tempValues.length ? Math.max(...tempValues) : null;
  const avgDuty = dutyValues.length ? dutyValues.reduce((sum, value) => sum + value, 0) / dutyValues.length : null;
  const known = state === 'loaded' || state === 'stale';
  return {
    maxTemp: known ? maxTemp : null,
    avgDuty: known ? avgDuty : null,
    warnings: warningCount,
    state,
    headline: headline({ maxTemp, avgDuty, warnings: warningCount, state }),
  };
}

export function unassignedControls(controls, assignments) {
  return (controls || []).filter((control) => !(assignments && assignments[control.id]));
}

export function timedSparklinePath(samples, now, windowMs, width, height, minSpanMs = 0) {
  if (!samples || samples.length < 2) return '';
  if (samples[samples.length - 1].t - samples[0].t < minSpanMs) return '';
  const values = samples.map((sample) => sample.v);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  return samples
    .map((sample, index) => {
      const x = width - Math.min(1, Math.max(0, (now - sample.t) / windowMs)) * width;
      const y = span === 0 ? height / 2 : height - 2 - ((sample.v - min) / span) * (height - 4);
      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

export function trendArrow(delta) {
  if (delta > 0.5) return '↗';
  if (delta < -0.5) return '↘';
  return '→';
}


function liveDuty(config, values) {
  const points = curvePoints(config);
  const temp = values[config.sensor];
  if (!points || temp === null || temp === undefined) return null;
  return evalCurve(points, temp);
}

export function chartCurve(curveId, curves, values, depth = 0) {
  const config = curves ? curves[curveId] : undefined;
  if (!config || depth > 8) return null;
  if (config.type === 'point' || config.type === 'linear') return { id: curveId, config, via: '' };
  if (config.type === 'trigger') {
    const points = [
      [config.off_temp, config.off_duty],
      [config.on_temp, config.on_duty],
    ];
    return { id: curveId, config: { type: 'point', sensor: config.sensor, points }, via: '' };
  }
  if (config.type === 'sync' || config.type === 'offset') {
    const inner = chartCurve(config.source, curves, values, depth + 1);
    return inner && { ...inner, via: curveId };
  }
  if (config.type === 'mix') {
    const candidates = (config.sources || [])
      .map((source) => chartCurve(source, curves, values, depth + 1))
      .filter(Boolean)
      .map((candidate) => ({ candidate, duty: liveDuty(candidate.config, values) }));
    if (candidates.length === 0) return null;
    const known = candidates.filter((entry) => entry.duty !== null);
    const pool = known.length > 0 ? known : candidates;
    const pick = config.mode === 'min'
      ? pool.reduce((best, entry) => (entry.duty < best.duty ? entry : best))
      : config.mode === 'max'
        ? pool.reduce((best, entry) => (entry.duty > best.duty ? entry : best))
        : pool[0];
    return { ...pick.candidate, via: curveId };
  }
  return null;
}

export function sensorKindFor(sensorId, inventory) {
  if (!sensorId || !inventory) return undefined;
  const hardware = (inventory.sensors || []).find((sensor) => sensor.id === sensorId);
  if (hardware) return hardware.kind;
  const virtual = (inventory.virtual || []).find((sensor) => sensor.id === sensorId);
  return virtual ? virtual.kind : undefined;
}

export function metricSensors(inventory) {
  if (!inventory || !inventory.sensors) return [];
  return inventory.sensors
    .filter((sensor) => !['temp', 'rpm', 'duty'].includes(sensor.kind))
    .map((sensor) => ({ id: sensor.id, label: sensor.label, device: shortDevice(deviceOf(sensor.id)), kind: sensor.kind, unit: KIND_UNITS[sensor.kind] ?? '' }))
    .sort((a, b) => a.device.localeCompare(b.device) || a.label.localeCompare(b.label));
}

export function filterCards(cards, query, editing) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return cards.filter((card) => {
    if (card.hidden && !editing) return false;
    if (!terms.length) return true;
    const text = [card.label, card.device, card.id, card.curveName, card.kind].join(' ').toLowerCase();
    return terms.every((term) => text.includes(term));
  });
}
