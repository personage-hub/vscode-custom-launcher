import { t } from '../shared/i18n';
import { type Project, UNGROUPED } from '../shared/types';
import {
  dragProps,
  dropZone,
  groupsWithUngrouped,
  iconEl,
  matches,
  openProject,
  projectsOf,
  render,
  send,
  shortPath,
  spaces,
  store,
  tileStyle,
  ui,
  visibleSpaces,
} from './core';
import { codicon, h } from './dom';
import { spacePills } from './spaces';

function tile(p: Project, subtitle: string, droppable: boolean): HTMLElement {
  const info = store.state!.info[p.path];
  const current = store.state!.current === p.path;
  return h(
    'button',
    {
      class: `sp-tile ${current ? 'current' : ''} ${info && !info.exists ? 'missing' : ''}`,
      style: tileStyle(p.color),
      title: `${shortPath(p.path)}${info?.branch ? `\n${info.branch}` : ''}`,
      'data-path': p.path,
      onClick: (e: MouseEvent) => openProject(p.path, !(e.metaKey || e.ctrlKey)),
      onMouseenter: (e: MouseEvent) => !ui.dragPath && select(e.currentTarget as HTMLElement),
      ...dragProps(p.path),
      ...(droppable ? dropZone(p.space, p.group, p.path) : {}),
    },
    h('div', { class: 'tile sp-icon' }, iconEl(p.icon, 'tile-icon')),
    h('div', { class: 'sp-name' }, p.name),
    h('div', { class: 'sp-sub' }, current ? h('span', { class: 'sp-here' }, codicon('circle-filled'), t('это окно')) : subtitle),
  );
}

function section(title: string, icon: string | undefined, tiles: HTMLElement[], target?: { space: string; group: string }): HTMLElement | null {
  if (!tiles.length) return null;
  const zone = target ? dropZone(target.space, target.group) : {};
  return h('section', { class: `sp-section ${target ? 'sp-droppable' : 'sp-recent'}`, ...zone }, h('div', { class: 'sp-section-title' }, icon ? iconEl(icon, 'sp-section-icon') : null, title), h('div', { class: 'sp-grid', ...zone }, tiles));
}

export function spotlightView(): HTMLElement {
  const state = store.state!;
  const visible = visibleSpaces();
  const multi = spaces().length > 1;
  const sections: (HTMLElement | null)[] = [];

  const groupName = (p: Project) => state.config.groups.find((g) => g.id === p.group)?.name ?? '';
  const spaceName = (p: Project) => spaces().find((s) => s.id === p.space)?.name ?? '';

  if (!ui.query) {
    const recent = state.config.projects
      .filter((p) => p.lastOpened && visible.some((s) => s.id === p.space))
      .sort((a, b) => (b.lastOpened ?? 0) - (a.lastOpened ?? 0))
      .slice(0, 8);
    sections.push(section(t('Недавние'), 'codicon:history', recent.map((p) => tile(p, multi ? `${spaceName(p)} · ${groupName(p)}` : groupName(p), false))));
  }

  for (const space of visible) {
    for (const group of groupsWithUngrouped(space.id)) {
      const projects = projectsOf(space.id, group.id).filter((p) => matches(p.name, p.path, group.name, space.name));
      const title = visible.length > 1 ? `${space.name} · ${group.name}` : group.name;
      sections.push(
        section(title, group.id === UNGROUPED ? undefined : group.icon, projects.map((p) => tile(p, state.info[p.path]?.branch ?? '', true)), { space: space.id, group: group.id }),
      );
    }
  }

  const found = sections.some(Boolean);
  return h(
    'div',
    { class: 'spotlight' },
    h(
      'div',
      { class: 'sp-box' },
      h(
        'label',
        { class: 'sp-search' },
        codicon('search', 'sp-search-icon'),
        h('input', {
          id: 'search',
          type: 'text',
          autocomplete: 'off',
          spellcheck: 'false',
          placeholder: t('Куда отправимся?'),
          value: ui.query,
          onInput: (e: Event) => {
            ui.query = (e.target as HTMLInputElement).value;
            ui.selected = 0;
            render();
          },
        }),
        h('button', { class: 'icon-btn big', title: t('Дашборд'), onClick: () => send({ type: 'openDashboard' }) }, codicon('layout')),
        h('button', { class: 'icon-btn big', title: t('Закрыть (Esc)'), onClick: () => send({ type: 'closeSpotlight' }) }, codicon('close')),
      ),
      multi ? spacePills(false) : null,
      h('div', { class: 'sp-results' }, found ? sections : h('div', { class: 'sp-empty' }, codicon('search'), h('div', null, t('Ничего не нашлось')))),
    ),
    h(
      'footer',
      { class: 'sp-footer', 'data-drop-hint': t('Отпустите на группе или на пространстве') },
      h('span', null, h('kbd', null, '↑'), h('kbd', null, '↓'), h('kbd', null, '←'), h('kbd', null, '→'), ' ' + t('выбор')),
      h('span', null, h('kbd', null, 'Enter'), ' ' + t('новое окно')),
      h('span', null, h('kbd', null, '⌘'), h('kbd', null, 'Enter'), ' ' + t('это окно')),
      h('span', null, h('kbd', null, 'Esc'), ' ' + t('закрыть')),
    ),
  );
}

// ------------------------------------------------------------------ keyboard

function tiles(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('.sp-tile')];
}

function select(el: HTMLElement | undefined): void {
  if (!el) return;
  const all = tiles();
  ui.selected = Math.max(0, all.indexOf(el));
  markSelected();
}

export function markSelected(): void {
  const all = tiles();
  if (!all.length) return;
  ui.selected = Math.min(ui.selected, all.length - 1);
  all.forEach((t, i) => t.classList.toggle('selected', i === ui.selected));
  all[ui.selected].scrollIntoView({ block: 'nearest' });
}

/** Picks the nearest tile in the given direction by geometry, across sections. */
function neighbour(direction: 'up' | 'down' | 'left' | 'right'): HTMLElement | undefined {
  const all = tiles();
  const from = all[ui.selected];
  if (!from) return all[0];
  if (direction === 'left') return all[ui.selected - 1];
  if (direction === 'right') return all[ui.selected + 1];
  const a = from.getBoundingClientRect();
  const cx = a.left + a.width / 2;
  let best: HTMLElement | undefined;
  let bestScore = Infinity;
  for (const el of all) {
    const b = el.getBoundingClientRect();
    const dy = direction === 'down' ? b.top - a.top : a.top - b.top;
    if (dy <= 4) continue;
    const score = dy * 4 + Math.abs(b.left + b.width / 2 - cx);
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best;
}

export function spotlightKeydown(e: KeyboardEvent): void {
  const arrows: Record<string, 'up' | 'down' | 'left' | 'right'> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
  const search = document.getElementById('search') as HTMLInputElement | null;
  if (arrows[e.key]) {
    e.preventDefault();
    select(neighbour(arrows[e.key]));
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const path = tiles()[ui.selected]?.dataset.path;
    if (path) openProject(path, !(e.metaKey || e.ctrlKey));
  } else if (e.key === 'Escape') {
    e.preventDefault();
    if (ui.query) {
      ui.query = '';
      ui.selected = 0;
      render();
    } else {
      send({ type: 'closeSpotlight' });
    }
  } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && document.activeElement !== search) {
    search?.focus();
  }
}
