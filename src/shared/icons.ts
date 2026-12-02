import type { Icon, ProjectKind } from './types';

const BY_NAME: [RegExp, string][] = [
  [/front|web|ui/, 'browser'],
  [/database|db/, 'database'],
  [/search/, 'search'],
  [/notif/, 'bell'],
  [/news/, 'rss'],
  [/role|auth|keycloak/, 'shield'],
  [/mcp/, 'plug'],
  [/analytic|observ|metric/, 'graph'],
  [/file/, 'files'],
  [/article|wiki|doc/, 'book'],
  [/vector|ml|knowledge/, 'beaker'],
  [/migrat|mirror|convert/, 'arrow-swap'],
  [/chart|helm/, 'package'],
  [/iac|infra|terraform/, 'cloud'],
  [/docker|image/, 'server-process'],
  [/release/, 'rocket'],
  [/schema/, 'symbol-namespace'],
  [/exception|error/, 'flame'],
  [/helper|util|tool/, 'tools'],
];

const BY_KIND: Record<ProjectKind, string> = {
  python: 'symbol-method',
  node: 'json',
  helm: 'package',
  terraform: 'cloud',
  docker: 'server-process',
};

export function defaultIcon(name: string, kinds: ProjectKind[] = []): Icon {
  const lower = name.toLowerCase();
  const hit = BY_NAME.find(([re]) => re.test(lower));
  if (hit) {
    return `codicon:${hit[1]}`;
  }
  return `codicon:${kinds.length ? BY_KIND[kinds[0]] : 'folder'}`;
}

export function defaultGroupIcon(name: string): Icon {
  const lower = name.toLowerCase();
  const table: [RegExp, string][] = [
    [/serv/, 'server'],
    [/front/, 'browser'],
    [/lib/, 'library'],
    [/ml|ai/, 'beaker'],
    [/migr|data/, 'arrow-swap'],
    [/infra|release|ops/, 'cloud'],
    [/doc|wiki/, 'book'],
  ];
  return `codicon:${table.find(([re]) => re.test(lower))?.[1] ?? 'folder-library'}`;
}

export function parseIcon(icon: Icon | undefined): { kind: 'codicon' | 'emoji'; value: string } {
  if (icon?.startsWith('emoji:')) {
    return { kind: 'emoji', value: icon.slice(6) };
  }
  return { kind: 'codicon', value: icon?.startsWith('codicon:') ? icon.slice(8) : 'folder' };
}
