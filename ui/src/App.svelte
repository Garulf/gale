<script>
  import { onDestroy } from 'svelte';
  import { connect, connected, connectionLost } from './lib/store.js';
  import { page } from './lib/page.js';
  import { refreshWarnings } from './lib/warnings.js';
  import { daemonConfig, refreshConfig } from './lib/config.js';
  import { theme, toggleTheme } from './lib/theme.js';
  import { unauthorized, saveApiKey } from './lib/auth.js';
  import { getVersion } from './lib/api.js';
  import './lib/sensorHistory.js';
  import Icon from './lib/components/Icon.svelte';
  import ProfileSwitcher from './lib/components/ProfileSwitcher.svelte';
  import WarningsBanner from './lib/components/WarningsBanner.svelte';
  import Dashboard from './pages/Dashboard.svelte';
  import Graph from './pages/Graph.svelte';
  import Config from './pages/Config.svelte';
  import logo from './assets/gale.svg';

  const disconnect = connect();
  onDestroy(disconnect);

  let keyDraft = $state('');

  function submitKey() {
    const key = keyDraft.trim();
    if (!key) return;
    saveApiKey(key);
    window.location.reload();
  }

  const pages = { dashboard: Dashboard, graph: Graph, config: Config };
  const navItems = [
    ['dashboard', 'Dashboard'],
    ['graph', 'Graph'],
    ['config', 'Config'],
  ];

  let Current = $derived(pages[$page]);
  let tick = $derived($daemonConfig ? `${$daemonConfig.tick_interval_ms} ms` : '—');
  let bind = $derived($daemonConfig ? $daemonConfig.api.bind : '—');

  let daemonVersion = $state('');

  async function refreshVersion() {
    try {
      daemonVersion = (await getVersion()).version;
    } catch (error) {
      daemonVersion = '';
    }
  }

  refreshWarnings();
  refreshConfig();
  refreshVersion();

  let wasConnected = false;
  $effect(() => {
    if ($connected && !wasConnected) {
      refreshWarnings();
      refreshConfig();
      refreshVersion();
    }
    wasConnected = $connected;
  });
</script>

<div class="shell">
  <nav class="sidebar" aria-label="Main">
    <div class="brand">
      <img src={logo} alt="" class="logo" />
      <span class="wordmark">gale</span>
      {#if daemonVersion}
        <span class="version mono">v{daemonVersion}</span>
      {/if}
    </div>
    <ProfileSwitcher />
    <div class="nav-gap"></div>
    {#each navItems as [key, label]}
      <button type="button" class="nav-item" aria-current={$page === key ? 'page' : undefined} class:active={$page === key} onclick={() => page.set(key)}>
        <Icon name={key} size={19} />{label}
      </button>
    {/each}
    <div class="sidebar-foot">
      <div class="health">
        <div><span>Daemon</span><span role="status" class="status" class:live={$connected}><span class="dot" class:live={$connected} class:reconnecting={!$connected}></span>{$connected ? 'Live' : $connectionLost ? 'Reconnecting' : 'Connecting'}</span></div>
        <div><span>Tick</span><span class="mono value">{tick}</span></div>
        <div><span>Bind</span><span class="mono value" title={bind}>{bind}</span></div>
      </div>
      <div class="themes" role="group" aria-label="Theme">
        {#each ['light', 'dark'] as option}
          <button type="button" aria-pressed={$theme === option} onclick={() => theme.set(option)}>
            <Icon name={option === 'dark' ? 'moon' : 'sun'} size={16} />
            {option === 'dark' ? 'Dark' : 'Light'}
          </button>
        {/each}
      </div>
    </div>
  </nav>

  <div class="main">
    <header class="topbar">
      <img src={logo} alt="" class="logo" />
      <span class="wordmark">gale</span>
      <span class="spacer"></span>
      <ProfileSwitcher compact />
      {#if !$connectionLost}
        <span class="conn" role="img" aria-label={$connected ? 'Daemon connected' : 'Connecting to daemon'} title={$connected ? 'Daemon connected' : 'Connecting to daemon'}>
          <span class="dot" class:live={$connected}></span>
        </span>
      {:else}
        <span class="conn offline" role="status" data-testid="conn-offline">
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 8a5 5 0 0 1 8.5-3.5M13 8a5 5 0 0 1-8.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /><path d="M12.5 1.5v3.2H9.3M3.5 14.5v-3.2h3.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
          Reconnecting
        </span>
      {/if}
      <button type="button" class="theme-icon" onclick={toggleTheme} aria-label={$theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
        <Icon name={$theme === 'dark' ? 'sun' : 'moon'} />
      </button>
    </header>
    {#if $unauthorized}
      <form class="key-form" onsubmit={(e) => { e.preventDefault(); submitKey(); }}>
        <span>This daemon requires an API key.</span>
        <input type="password" aria-label="API key" placeholder="API key" bind:value={keyDraft} />
        <button type="submit" class="btn primary">Save</button>
      </form>
    {/if}
    <WarningsBanner />
    <Current />
  </div>

  <nav class="tabbar" aria-label="Main">
    {#each navItems as [key, label]}
      <button type="button" aria-current={$page === key ? 'page' : undefined} class:active={$page === key} onclick={() => page.set(key)}>
        <Icon name={key} size={19} />{label}
      </button>
    {/each}
  </nav>
</div>

<style>
  .shell {
    display: flex;
    height: 100vh;
    height: 100dvh;
    overflow: hidden;
  }

  .sidebar {
    width: 14.5rem;
    overflow-y: auto;
    flex-shrink: 0;
    border-right: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    padding: 1.25rem 0.875rem;
    gap: 0.375rem;
    background: var(--surface);
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    padding: 0.25rem 0.5rem 1.375rem;
  }

  .logo {
    width: 2.125rem;
    height: 2.125rem;
    filter: hue-rotate(-170deg) saturate(1.3) brightness(1.15);
  }

  .wordmark {
    font-weight: 700;
    font-size: 1.4375rem;
    letter-spacing: -0.045em;
  }

  .version {
    margin-left: auto;
    font-size: 0.6875rem;
    color: var(--faint);
  }

  .nav-gap {
    margin: 1rem 0;
    border-top: 1px solid var(--line);
  }

  .nav-item {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    padding: 0.75rem 0.875rem;
    border: none;
    border-radius: var(--r);
    background: none;
    color: var(--muted);
    text-align: left;
    font-weight: 500;
    font-size: 0.9375rem;
  }

  .nav-item:hover {
    background: var(--surface2);
  }

  .nav-item.active {
    background: var(--tempbg);
    color: var(--accent-text);
    font-weight: 600;
  }

  .sidebar-foot {
    margin-top: auto;
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
  }

  .health {
    padding: 0.75rem;
    border-top: 1px solid var(--line);
    display: grid;
    gap: 0.625rem;
    font-size: 0.75rem;
  }

  .health > div {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    color: var(--muted);
  }

  .health .value {
    color: var(--ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .status {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    color: var(--warn);
  }

  .status.live {
    color: var(--duty);
  }

  .dot {
    width: 0.375rem;
    height: 0.375rem;
    border-radius: 50%;
    background: var(--warn);
  }

  .dot.live {
    background: var(--duty);
    animation: pulse 2s infinite;
  }

  .themes {
    display: flex;
    background: var(--bg);
    border: 1px solid var(--line);
    padding: 3px;
    border-radius: var(--r-lg);
  }

  .themes button {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.375rem;
    padding: 0.5rem;
    color: var(--muted);
    background: none;
    border: 0;
    border-radius: var(--r);
    font-size: 0.8125rem;
  }

  .themes button:hover,
  .themes [aria-pressed='true'] {
    background: var(--surface2);
    color: var(--ink);
  }

  .main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }

  .topbar {
    display: none;
    align-items: center;
    gap: 0.625rem;
    padding: 0.75rem 1rem;
    border-bottom: 1px solid var(--line);
    background: var(--bg);
  }

  .topbar .logo {
    width: 1.375rem;
    height: 1.375rem;
  }

  .spacer {
    flex: 1;
  }

  .conn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.5rem;
    height: 2.5rem;
  }

  .conn .dot {
    width: 0.625rem;
    height: 0.625rem;
  }

  .conn.offline {
    width: auto;
    gap: 0.3125rem;
    padding: 0 0.5rem;
    border: 1px solid var(--warn);
    border-radius: var(--r);
    height: 2.25rem;
    color: var(--warn);
    font-size: 0.6875rem;
    font-weight: 600;
    white-space: nowrap;
  }

  .theme-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.5rem;
    height: 2.5rem;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: var(--r);
    background: var(--surface);
    color: var(--ink);
    font-size: 1rem;
  }

  .key-form {
    flex-wrap: wrap;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.625rem 1.25rem;
    border-bottom: 1px solid var(--line);
    font-size: 0.8125rem;
    color: var(--muted);
  }

  .key-form input {
    min-width: 0;
    background: var(--surface2);
    color: var(--ink);
    border: 1px solid var(--line);
    border-radius: var(--r);
    padding: 0.3125rem 0.5rem;
  }

  .tabbar {
    display: none;
  }

  @media (max-width: 720px) {
    .sidebar {
      display: none;
    }

    .topbar {
      display: flex;
    }

    .topbar .wordmark {
      font-size: 1.125rem;
    }

    .tabbar {
      position: fixed;
      left: 1rem;
      right: 1rem;
      bottom: calc(0.75rem + env(safe-area-inset-bottom));
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      height: 3.625rem;
      box-shadow: var(--shadow);
      border: 1px solid var(--line);
      border-radius: var(--r);
      background: var(--surface);
      z-index: 30;
    }

    .tabbar button {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.1875rem;
      border: none;
      background: none;
      color: var(--muted);
      font-size: 0.6875rem;
      font-weight: 500;
      border-bottom: 2px solid transparent;
    }

    .tabbar button.active {
      color: var(--accent-text);
      font-weight: 600;
      border-bottom-color: var(--accent);
    }
  }
  @media (max-width: 390px) {
    .topbar {
      gap: 0.375rem;
      padding-inline: 0.75rem;
    }

    .topbar:has(.offline) .wordmark {
      display: none;
    }
  }
</style>
