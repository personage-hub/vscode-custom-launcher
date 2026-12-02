import { setLanguage, t } from '../shared/i18n';
import { hexToHsl, hslToHex, isHex, mutedColor } from '../shared/colors';
import { parseIcon } from '../shared/icons';
import {
  ALL_SPACES,
  type DiscoveredProject,
  type Group,
  type Icon,
  type Project,
  type Space,
  type State,
  type ToExtension,
  UNGROUPED,
  type ViewMode,
} from '../shared/types';
import { codicon, h } from './dom';

declare const acquireVsCodeApi: () => {
  postMessage(m: unknown): void;
  getState(): unknown;
  setState(s: unknown): void;
};
declare global {
  interface Window {
    LAUNCHER_MODE: ViewMode;
    LAUNCHER_LANG?: string;
  }
}

setLanguage(window.LAUNCHER_LANG);

const vscode = acquireVsCodeApi();
export const mode: ViewMode = window.LAUNCHER_MODE;
export const send = (m: ToExtension): void => vscode.postMessage(m);

export interface ProjectDraft {
  originalPath?: string;
  isNew: boolean;
  project: Project;
  iconTab: 'codicon' | 'emoji';
  iconQuery: string;
  confirmRemove: boolean;
}

export interface GroupDraft {
  isNew: boolean;
  group: Group;
  iconTab: 'codicon' | 'emoji';
  iconQuery: string;
}

export interface SpaceDraft {
  isNew: boolean;
  space: Space;
  iconTab: 'codicon' | 'emoji';
  iconQuery: string;
  confirmDelete: boolean;
}

const saved = (vscode.getState() ?? {}) as { space?: string };

export const ui = {
  query: '',
  space: saved.space as string | undefined,
  editing: undefined as ProjectDraft | undefined,
  groupEditing: undefined as GroupDraft | undefined,
  spaceEditing: undefined as SpaceDraft | undefined,
  settingsOpen: false,
  dragPath: undefined as string | undefined,
  newCollapsed: false,
  selected: 0,
};

export const store = { state: undefined as State | undefined };

let renderFn: () => void = () => undefined;
export const setRender = (fn: () => void): void => {
  renderFn = fn;
};
export const render = (): void => renderFn();

// ------------------------------------------------------------------ spaces

export function spaces(): Space[] {
  return store.state?.config.spaces ?? [];
}

/** Active space id; falls back to the space of the current project, then to the first space. */
export function activeSpace(): string {
  const all = spaces();
  if (ui.space === ALL_SPACES && all.length > 1) return ALL_SPACES;
  if (ui.space && all.some((s) => s.id === ui.space)) return ui.space;
  const current = store.state?.config.projects.find((p) => p.path === store.state?.current);
  return current?.space ?? all[0]?.id ?? ALL_SPACES;
}

export function setSpace(id: string): void {
  ui.space = id;
  ui.selected = 0;
  vscode.setState({ space: id });
  render();
}

/** Spaces visible under the current filter. */
export function visibleSpaces(): Space[] {
  const active = activeSpace();
  return active === ALL_SPACES ? spaces() : spaces().filter((s) => s.id === active);
}

/** Space used for new groups/projects: the active one, or the first. */
export function defaultSpaceId(): string {
  const active = activeSpace();
  return active === ALL_SPACES ? (spaces()[0]?.id ?? '') : active;
}

// ------------------------------------------------------------------ groups & projects

export function groupsOf(spaceId: string): Group[] {
  return (store.state?.config.groups ?? []).filter((g) => g.space === spaceId);
}

export function groupsWithUngrouped(spaceId: string): Group[] {
  return [...groupsOf(spaceId), { id: UNGROUPED, space: spaceId, name: t('Без группы'), icon: 'codicon:inbox' }];
}

export function projectsOf(spaceId: string, groupId: string): Project[] {
  const known = new Set(groupsOf(spaceId).map((g) => g.id));
  return (store.state?.config.projects ?? []).filter(
    (p) => p.space === spaceId && (groupId === UNGROUPED ? !known.has(p.group) : p.group === groupId),
  );
}

export function projectsInSpace(spaceId: string): Project[] {
  return (store.state?.config.projects ?? []).filter((p) => p.space === spaceId);
}

export function discoveredIn(spaceId: string): DiscoveredProject[] {
  return (store.state?.discovered ?? []).filter((d) => d.space === spaceId);
}

// ------------------------------------------------------------------ helpers

export const shortPath = (p: string): string => p.replace(/^\/Users\/[^/]+/, '~');

export function matches(...fields: string[]): boolean {
  const q = ui.query.trim().toLowerCase();
  return !q || fields.some((f) => f.toLowerCase().includes(q));
}

export function iconEl(icon: Icon | undefined, cls = ''): HTMLElement {
  const parsed = parseIcon(icon);
  return parsed.kind === 'emoji'
    ? h('span', { class: `icon emoji ${cls}` }, parsed.value)
    : h('span', { class: `icon ${cls}` }, codicon(parsed.value));
}

export function tileStyle(color: string | undefined): Record<string, string> {
  const c = color && isHex(color) ? color : '#3c3c3c';
  const hsl = hexToHsl(c);
  return {
    '--tile': c,
    '--tile-hi': hslToHex({ ...hsl, l: hsl.l + 0.1, s: Math.min(1, hsl.s + 0.06) }),
    '--tile-glow': hslToHex({ ...hsl, l: 0.55, s: Math.min(1, hsl.s + 0.2) }),
  };
}

export function suggestFor(spaceId: string, groupId: string, exclude?: string): string {
  const siblings = (store.state?.config.projects ?? []).filter(
    (p) => p.space === spaceId && p.group === groupId && p.color && p.path !== exclude,
  );
  if (!siblings.length) {
    return mutedColor(205);
  }
  const hues = siblings.map((p) => hexToHsl(p.color!).h);
  return mutedColor(Math.max(...hues) + 8, siblings.length);
}

/** Six muted colors spread across the hue range already used by the group. */
export function groupPalette(spaceId: string, groupId: string, exclude?: string): string[] {
  const hues = (store.state?.config.projects ?? [])
    .filter((p) => p.space === spaceId && p.group === groupId && p.color && p.path !== exclude)
    .map((p) => hexToHsl(p.color!))
    .filter((c) => c.s > 0.02)
    .map((c) => c.h);
  if (!hues.length) {
    const base = hexToHsl(suggestFor(spaceId, groupId, exclude)).h;
    return Array.from({ length: 6 }, (_, i) => mutedColor(base + (i - 2.5) * 8, i));
  }
  const lo = Math.min(...hues) - 6;
  const hi = Math.max(...hues) + 6;
  return Array.from({ length: 6 }, (_, i) => mutedColor(lo + ((hi - lo) * i) / 5, i));
}

export function uniqueId(name: string, taken: { id: string }[]): string {
  let id =
    name
      .toLowerCase()
      .replace(/[^a-z0-9а-яё]+/gi, '-')
      .replace(/^-|-$/g, '') || 'item';
  while (taken.some((t) => t.id === id) || id === UNGROUPED || id === ALL_SPACES) id += '-x';
  return id;
}

export function openProject(path: string, newWindow = true): void {
  send({ type: 'open', path, newWindow });
}

/** Keeps focus/selection/scroll across full re-renders. */
export function preserve(fn: () => void): void {
  const active = document.activeElement as HTMLInputElement | null;
  const focusId = active?.id;
  const selection =
    focusId && active && 'selectionStart' in active ? [active.selectionStart, active.selectionEnd] : undefined;
  const scrolls = ['.drawer-body', '.pick-grid', '.modal-scroll'].map((s) => document.querySelector(s)?.scrollTop);
  fn();
  if (focusId) {
    const el = document.getElementById(focusId) as HTMLInputElement | null;
    if (el) {
      el.focus();
      if (selection && selection[0] !== null) el.setSelectionRange(selection[0], selection[1]);
    }
  }
  ['.drawer-body', '.pick-grid', '.modal-scroll'].forEach((s, i) => {
    const el = document.querySelector(s);
    if (el && scrolls[i] !== undefined) el.scrollTop = scrolls[i]!;
  });
}

// ------------------------------------------------------------------ drag & drop (dashboard and spotlight)

export function clearDropMarks(): void {
  document.querySelectorAll('.drop-target, .drop-before').forEach((el) => el.classList.remove('drop-target', 'drop-before'));
}

export function dragProps(path: string): Record<string, unknown> {
  if (mode === 'sidebar') return {};
  return {
    draggable: 'true',
    onDragstart: (e: DragEvent) => {
      ui.dragPath = path;
      e.dataTransfer?.setData('text/plain', path);
      if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
      (e.currentTarget as HTMLElement).classList.add('dragging');
      document.body.classList.add('is-dragging');
    },
    onDragend: (e: DragEvent) => {
      ui.dragPath = undefined;
      (e.currentTarget as HTMLElement).classList.remove('dragging');
      document.body.classList.remove('is-dragging');
      clearDropMarks();
    },
  };
}

/** Drop target: a group (append) or a project inside it (insert before). */
export function dropZone(space: string, group: string, before?: string): Record<string, unknown> {
  if (mode === 'sidebar') return {};
  return {
    onDragover: (e: DragEvent) => {
      if (!ui.dragPath) return;
      e.preventDefault();
      e.stopPropagation();
      clearDropMarks();
      (e.currentTarget as HTMLElement).classList.add(before ? 'drop-before' : 'drop-target');
    },
    onDragleave: (e: DragEvent) => {
      const target = e.currentTarget as HTMLElement;
      if (!target.contains(e.relatedTarget as globalThis.Node | null)) target.classList.remove('drop-target', 'drop-before');
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const path = ui.dragPath;
      clearDropMarks();
      if (path && path !== before) send({ type: 'moveProject', path, space, group, before });
    },
  };
}

/** Dropping on a space pill moves the project into that space (keeps the group if it belongs there). */
export function spaceDropZone(spaceId: string): Record<string, unknown> {
  if (mode === 'sidebar') return {};
  return {
    onDragover: (e: DragEvent) => {
      if (!ui.dragPath) return;
      e.preventDefault();
      clearDropMarks();
      (e.currentTarget as HTMLElement).classList.add('drop-target');
    },
    onDragleave: (e: DragEvent) => (e.currentTarget as HTMLElement).classList.remove('drop-target'),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      const path = ui.dragPath;
      clearDropMarks();
      if (!path) return;
      const project = store.state?.config.projects.find((p) => p.path === path);
      if (project?.space === spaceId) return;
      send({ type: 'moveProject', path, space: spaceId, group: groupsOf(spaceId)[0]?.id ?? UNGROUPED });
    },
  };
}
