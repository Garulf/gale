<script>
  let { name, size = 18 } = $props();

  const paths = {
    dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    graph: 'M3 9h6v6H3z M15 3h6v6h-6z M15 15h6v6h-6z M9 12h3V6h3 M12 12v6h3',
    config: 'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10 M7 4h4v4H7z M13 10h4v4h-4z M7 16h4v4H7z',
    sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    moon: 'M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10Z',
    search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0 M16 16l5 5',
    close: 'M6 6l12 12M18 6 6 18',
    temperature: 'M9 13V5a3 3 0 0 1 6 0v8a5 5 0 1 1-6 0Z M12 10v7m0 0v1 M18 6h2m-2 4h1',
    fan: 'M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M11 10C7 5 10 2 14 2q5 0 0 5l-1 3 M14 11c5-4 8-1 8 3q0 5-5 0l-3-1 M13 14c4 5 1 8-3 8q-5 0 0-5l1-3 M10 13c-5 4-8 1-8-3q0-5 5 0l3 1',
    activity: 'M2 12h5l3-9 4 18 3-9h5',
    warning: 'M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3Z M12 9v4m0 3v.5',
    check: 'M5 12l4 4L19 6',
    edit: 'M4 16 16 4a2.83 2.83 0 0 1 4 4L8 20l-5 1Z M14 6l4 4',
    arrow: 'M4 12h16m-6-6 6 6-6 6',
    chevron: 'M6 9l6 6 6-6',
    offline: 'M8 4H5a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h7m4 0h3a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-7 M12 14H5a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h13 M20 16v-2h-4 M2 2l20 20',
  };
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d={paths[name]} />
</svg>
