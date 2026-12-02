// Fictional data for dev/preview.html and README screenshots.
(() => {
  const root = '/Users/demo/Code';
  const now = Date.now();
  const spaces = [
    { id: 'acme', name: 'Acme Shop', icon: 'emoji:🛍️', color: '#3a5664', roots: ['~/Code/acme'] },
    { id: 'orbit', name: 'Orbit', icon: 'emoji:🛰️', color: '#423357', roots: ['~/Code/orbit'] },
    { id: 'personal', name: 'Personal', icon: 'codicon:heart', color: '#574533', roots: ['~/Code/personal'] },
  ];
  const groups = [
    { id: 'services', space: 'acme', name: 'Services', icon: 'codicon:server' },
    { id: 'web', space: 'acme', name: 'Web', icon: 'codicon:browser' },
    { id: 'libraries', space: 'acme', name: 'Libraries', icon: 'codicon:library' },
    { id: 'platform', space: 'acme', name: 'Platform', icon: 'codicon:cloud' },
    { id: 'apps', space: 'orbit', name: 'Apps', icon: 'codicon:device-mobile' },
    { id: 'backend', space: 'orbit', name: 'Backend', icon: 'codicon:server-process' },
    { id: 'fun', space: 'personal', name: 'Side projects', icon: 'codicon:sparkle' },
  ];
  // [name, space, group, color, icon, branch, kinds]
  const rows = [
    ['api-gateway', 'acme', 'services', '#334e57', 'codicon:globe', 'main', ['go', 'docker']],
    ['orders', 'acme', 'services', '#3a5664', 'codicon:package', 'feature/split-shipments', ['python', 'docker']],
    ['payments', 'acme', 'services', '#334757', 'emoji:💳', 'main', ['python', 'docker']],
    ['inventory', 'acme', 'services', '#3a4e64', 'codicon:database', 'fix/stock-race', ['python', 'docker']],
    ['search', 'acme', 'services', '#334157', 'codicon:search', 'main', ['python', 'docker']],
    ['notifications', 'acme', 'services', '#3a4664', 'codicon:bell', 'main', ['node', 'docker']],
    ['recommendations', 'acme', 'services', '#333a57', 'codicon:beaker', 'experiment/two-towers', ['python', 'docker']],
    ['storefront', 'acme', 'web', '#573348', 'codicon:browser', 'main', ['node', 'docker']],
    ['admin-panel', 'acme', 'web', '#64395a', 'codicon:dashboard', 'feature/bulk-edit', ['node']],
    ['shared-models', 'acme', 'libraries', '#485733', 'codicon:symbol-namespace', 'main', ['python']],
    ['auth-sdk', 'acme', 'libraries', '#4c643a', 'codicon:shield', 'main', ['python']],
    ['http-kit', 'acme', 'libraries', '#3c5733', 'codicon:plug', 'release/2.4', ['python']],
    ['terraform', 'acme', 'platform', '#33574b', 'codicon:cloud', 'main', ['terraform']],
    ['helm-charts', 'acme', 'platform', '#3a6459', 'codicon:package', 'main', ['helm']],
    ['ci-templates', 'acme', 'platform', '#335750', 'codicon:rocket', 'main', []],
    ['orbit-ios', 'orbit', 'apps', '#423357', 'emoji:🍎', 'feature/widgets', []],
    ['orbit-android', 'orbit', 'apps', '#4f3a64', 'emoji:🤖', 'main', []],
    ['design-system', 'orbit', 'apps', '#543357', 'codicon:symbol-color', 'main', ['node']],
    ['orbit-api', 'orbit', 'backend', '#3e3a64', 'codicon:server', 'main', ['python', 'docker']],
    ['telemetry', 'orbit', 'backend', '#38335a', 'codicon:graph', 'main', ['go', 'docker']],
    ['blog', 'personal', 'fun', '#574533', 'emoji:✍️', 'main', ['node']],
    ['dotfiles', 'personal', 'fun', '#64563a', 'codicon:terminal', 'main', []],
    ['advent-of-code', 'personal', 'fun', '#575133', 'emoji:🎄', 'main', ['python']],
  ];
  const recent = ['orders', 'storefront', 'payments', 'orbit-ios', 'terraform', 'search'];
  const projects = rows.map(([name, space, group, color, icon]) => ({
    path: `${root}/${space}/${name}`,
    name,
    space,
    group,
    color,
    icon,
    ...(recent.includes(name) ? { lastOpened: now - recent.indexOf(name) * 3600e3 } : {}),
  }));
  const info = Object.fromEntries(
    rows.map(([name, space, , , , branch, kinds]) => [
      `${root}/${space}/${name}`,
      { path: `${root}/${space}/${name}`, exists: true, branch, kinds: kinds.filter((k) => k !== 'go') },
    ]),
  );
  window.__STATE__ = {
    config: {
      version: 2,
      spaces,
      groups,
      projects,
      hidden: [],
      settings: { colorWindowChrome: true, tintBackgrounds: true, tintStrength: 0.22, cardSize: 'comfortable', hotkey: 'spotlight', spotlightWindow: 'tab' },
    },
    info,
    discovered: [
      { path: `${root}/acme/loyalty`, name: 'loyalty', space: 'acme', kinds: ['python', 'docker'] },
      { path: `${root}/acme/load-tests`, name: 'load-tests', space: 'acme', kinds: ['python'] },
    ],
    current: `${root}/acme/orders`,
    configPath: '~/.config/custom-launcher/config.json',
  };
})();
