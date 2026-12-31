<script>
  import SensorHistory from './SensorHistory.svelte';
  import Icon from './Icon.svelte';

  let expanded = $state(false);
  let { card, text, unit, editing, saving, setHidden } = $props();
</script>

<div class="card temp-card" class:dimmed={card.hidden} class:hot={card.hot} data-card-id={card.id}>
  <div class="temp-head">
    {#if editing}
      <span class="label" title={card.label}>{card.label}</span>
      <button type="button" class="btn" disabled={saving} data-testid="card-hide" onclick={() => setHidden(card.id, !card.hidden)}>{card.hidden ? 'Show' : 'Hide'}</button>
    {:else}
      <button class="label" type="button" aria-haspopup="dialog" aria-label="View history for {card.label} on {card.device}" title={card.label} onclick={() => (expanded = true)}>{card.label}</button>
      <span class="inspect"><Icon name="activity" size={16} /></span>
    {/if}
  </div>
  <span class="device mono" title={card.id}>{card.device}</span>
  <div class="reading">
    <span class="temp-value">
      <span class="value">{text}</span><span class="unit">{unit}</span>
    </span>
    {#if card.spark}
      <span class="history" title={card.trendText}>
        <svg viewBox="0 0 120 36" preserveAspectRatio="none" class="spark" aria-hidden="true">
          <path d={card.spark} />
        </svg>
        {#if card.trend}<span aria-label={card.trendText} role="img">{card.trend}</span>{/if}
      </span>
    {/if}
  </div>
  {#if expanded}
    <SensorHistory {card} {text} {unit} onclose={() => (expanded = false)} />
  {/if}
</div>

<style>
  .temp-card {
    --trace: var(--temp-stroke);
    position: relative;
    display: flex;
    flex-direction: column;
    padding: 0.875rem 1rem;
    gap: 0.25rem;
    min-width: 0;
  }

  .temp-card:has(button.label):hover,
  .temp-card:focus-within {
    border-color: var(--line2);
  }

  .inspect {
    margin-left: auto;
    color: var(--faint);
    display: flex;
  }

  .temp-card:hover .inspect {
    color: var(--trace);
  }

  button.label {
    background: none;
    color: inherit;
    border: none;
    padding: 0;
    text-align: left;
  }

  button.label::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: var(--r-lg);
  }

  .temp-card.dimmed {
    background: var(--bg);
    border-style: dashed;
    color: var(--muted);
  }

  .temp-head,
  .reading,
  .history {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .reading { gap: 0; }

  .label,
  .device {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .label {
    font-weight: 600;
    font-size: 0.9375rem;
  }

  .device {
    color: var(--muted);
    font-size: 0.6875rem;
  }

  .btn {
    margin-left: auto;
    min-height: 2rem;
    padding: 0 0.5rem;
  }

  .reading {
    margin-top: auto;
    padding-top: 0.625rem;
    justify-content: space-between;
  }

  .temp-value {
    font-variant-numeric: tabular-nums;
    flex: none;
    max-width: 100%;
    overflow-wrap: anywhere;
  }

  .value {
    font-size: 1.625rem;
    letter-spacing: -0.035em;
    font-weight: 600;
  }

  .hot .value {
    color: var(--temp);
  }

  .unit {
    display: inline-block;
    color: var(--muted);
    font-size: 0.8125rem;
    margin-left: 0.1875rem;
  }

  .history {
    flex: 0 1 48%;
    min-width: 0;
    overflow: hidden;
    color: var(--trace);
  }

  .spark {
    width: 100%;
    min-width: 0;
    height: 1.75rem;
  }

  .spark path {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.75;
    vector-effect: non-scaling-stroke;
    stroke-linejoin: round;
  }

  @media (max-width: 720px) {
    .temp-card {
      padding: 0.625rem 0.75rem;
    }

    .temp-head:has(.btn) {
      flex-wrap: wrap;
    }

    .label {
      font-size: 0.8125rem;
    }

    .value {
      font-size: 1.25rem;
    }

    .reading {
      padding-top: 0.25rem;
    }

    .history {
      gap: 0.125rem;
    }

    .spark {
      height: 1.25rem;
    }
  }
</style>
