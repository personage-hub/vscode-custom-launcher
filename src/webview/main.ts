import { projectsWord, spacesWord, t } from '../shared/i18n';
import { defaultIcon } from '../shared/icons';
import { ALL_SPACES, type DiscoveredProject, type Group, type Project, type Space, type ToWebview, UNGROUPED } from '../shared/types';
import {
  activeSpace,
  discoveredIn,
  dragProps,
  dropZone,
  groupsOf,
  groupsWithUngrouped,
  iconEl,
  matches,
  mode,
  openProject,
  preserve,
  projectsOf,
  send,
  setRender,
  shortPath,
  spaces,
  store,
  tileStyle,
  ui,
  visibleSpaces,
} from './core';
import { codicon, h } from './dom';
import {
  groupEditor,
  onPickedRoot,
  projectEditor,
  setSettings,
  settingsDrawer,
  spaceEditor,
  startEdit,
  startGroupEdit,
  startSpaceEdit,
} from './editors';
import { segmented } from './pickers';
import { spacePills } from './spaces';
import { markSelected, spotlightKeydown, spotlightView } from './spotlight';

type Node = HTMLElement | null;

// ------------------------------------------------------------------ cards & rows

const stop = (fn: () => void) => (e: Event) => {
  e.stopPropagation();
  fn();
};

function projectCard(p: Project): HTMLElement {
  const info = store.state!.info[p.path];
  const current = store.state!.current === p.path;
  return h(
    'div',
    {
      class: `card ${current ? 'current' : ''} ${info && !info.exists ? 'missing' : ''}`,
      style: tileStyle(p.color),
      title: `${shortPath(p.path)}\n${t('Клик — открыть в новом окне')}`,
      onClick: () => openProject(p.path),
      ...dragProps(p.path),
      ...dropZone(p.space, p.group, p.path),
    },
    h('div', { class: 'tile' }, iconEl(p.icon, 'tile-icon')),
    h(
      'div',
      { class: 'card-body' },
      h('div', { class: 'card-name' }, p.name),
      h(
        'div',
        { class: 'card-meta' },
        current ? h('span', { class: 'chip chip-current' }, codicon('circle-filled'), t('это окно')) : null,
        info && !info.exists ? h('span', { class: 'chip chip-warn' }, codicon('warning'), t('нет папки')) : null,
        info?.branch ? h('span', { class: 'chip' }, codicon('git-branch'), info.branch) : null,
        ...(info?.kinds ?? []).map((k) => h('span', { class: 'chip chip-kind' }, k)),
      ),
    ),
    h(
      'div',
      { class: 'card-actions' },
      h('button', { class: 'icon-btn', title: t('Настроить'), onClick: stop(() => startEdit(p.path)) }, codicon('edit')),
      h('button', { class: 'icon-btn', title: t('Открыть в этом окне'), onClick: stop(() => openProject(p.path, false)) }, codicon('window')),
      h('button', { class: 'icon-btn', title: t('Показать в Finder'), onClick: stop(() => send({ type: 'reveal', path: p.path })) }, codicon('folder-opened')),
    ),
  );
}

function discoveredCard(d: DiscoveredProject): HTMLElement {
  return h(
    'div',
    { class: 'card discovered', title: `${shortPath(d.path)}\n${t('Новый репозиторий — перетащите в группу или нажмите +')}`, onClick: () => openProject(d.path), ...dragProps(d.path) },
    h('div', { class: 'tile' }, iconEl(defaultIcon(d.name, d.kinds), 'tile-icon')),
    h('div', { class: 'card-body' }, h('div', { class: 'card-name' }, d.name), h('div', { class: 'card-meta' }, h('span', { class: 'chip chip-new' }, t('новый')), ...d.kinds.map((k) => h('span', { class: 'chip chip-kind' }, k)))),
    h(
      'div',
      { class: 'card-actions' },
      h('button', { class: 'icon-btn', title: t('Добавить'), onClick: stop(() => startEdit(d.path)) }, codicon('add')),
      h('button', { class: 'icon-btn', title: t('Скрыть'), onClick: stop(() => send({ type: 'hideProject', path: d.path })) }, codicon('eye-closed')),
    ),
  );
}

function sidebarRow(p: Project): HTMLElement {
  const info = store.state!.info[p.path];
  const current = store.state!.current === p.path;
  return h(
    'div',
    { class: `row ${current ? 'current' : ''} ${info && !info.exists ? 'missing' : ''}`, style: tileStyle(p.color), title: `${shortPath(p.path)}\n${t('Клик — открыть в новом окне')}`, onClick: () => openProject(p.path) },
    h('div', { class: 'row-tile' }, iconEl(p.icon)),
    h('div', { class: 'row-body' }, h('div', { class: 'row-name' }, p.name), info?.branch ? h('div', { class: 'row-branch' }, info.branch) : null),
    h(
      'div',
      { class: 'row-actions' },
      h('button', { class: 'icon-btn', title: t('Открыть в этом окне'), onClick: stop(() => openProject(p.path, false)) }, codicon('window')),
      h('button', { class: 'icon-btn', title: t('Настроить'), onClick: stop(() => startEdit(p.path)) }, codicon('edit')),
    ),
  );
}

// ------------------------------------------------------------------ sections

function groupSection(space: Space, group: Group, index: number, total: number): Node {
  const projects = projectsOf(space.id, group.id).filter((p) => matches(p.name, p.path));
  const isUngrouped = group.id === UNGROUPED;
  if ((isUngrouped || ui.query) && !projects.length) return null;
  const collapsed = !ui.query && group.collapsed;
  const count = projectsOf(space.id, group.id).length;

  const header = h(
    'div',
    { class: 'group-header', onClick: () => !isUngrouped && send({ type: 'toggleGroup', id: group.id }) },
    !isUngrouped ? codicon(collapsed ? 'chevron-right' : 'chevron-down', 'chevron') : null,
    iconEl(group.icon, 'group-icon'),
    h('span', { class: 'group-name' }, group.name),
    h('span', { class: 'pill' }, String(count)),
    mode === 'dashboard' && !isUngrouped
      ? h(
          'div',
          { class: 'group-actions', onClick: (e: Event) => e.stopPropagation() },
          h('button', { class: 'icon-btn', title: t('Выше'), disabled: index === 0, onClick: () => send({ type: 'moveGroup', id: group.id, delta: -1 }) }, codicon('arrow-up')),
          h('button', { class: 'icon-btn', title: t('Ниже'), disabled: index === total - 1, onClick: () => send({ type: 'moveGroup', id: group.id, delta: 1 }) }, codicon('arrow-down')),
          h('button', { class: 'icon-btn', title: t('Изменить группу'), onClick: () => startGroupEdit(group) }, codicon('edit')),
        )
      : null,
  );
  const body = collapsed
    ? null
    : mode === 'dashboard'
      ? h('div', { class: 'grid', ...dropZone(space.id, group.id) }, projects.map(projectCard), projects.length ? null : h('div', { class: 'empty-drop' }, t('Перетащите проекты сюда')))
      : h('div', { class: 'rows' }, projects.map(sidebarRow));
  return h('section', { class: `group ${collapsed ? 'collapsed' : ''}`, ...dropZone(space.id, group.id) }, header, body);
}

function newSection(space: Space): Node {
  const items = discoveredIn(space.id).filter((d) => matches(d.name, d.path));
  if (!items.length) return null;
  const collapsed = ui.newCollapsed && !ui.query;
  return h(
    'section',
    { class: 'group group-new' },
    h(
      'div',
      { class: 'group-header', onClick: () => ((ui.newCollapsed = !ui.newCollapsed), render()) },
      codicon(collapsed ? 'chevron-right' : 'chevron-down', 'chevron'),
      iconEl('codicon:sparkle', 'group-icon'),
      h('span', { class: 'group-name' }, t('Новые репозитории')),
      h('span', { class: 'pill pill-accent' }, String(items.length)),
    ),
    collapsed
      ? null
      : mode === 'dashboard'
        ? h('div', { class: 'grid' }, items.map(discoveredCard))
        : h(
            'div',
            { class: 'rows' },
            items.map((d) =>
              h(
                'div',
                { class: 'row discovered', onClick: () => openProject(d.path), title: shortPath(d.path) },
                h('div', { class: 'row-tile' }, iconEl(defaultIcon(d.name, d.kinds))),
                h('div', { class: 'row-body' }, h('div', { class: 'row-name' }, d.name)),
                h('div', { class: 'row-actions' }, h('button', { class: 'icon-btn', title: t('Добавить'), onClick: stop(() => startEdit(d.path)) }, codicon('add'))),
              ),
            ),
          ),
  );
}

function spaceBlock(space: Space, showHeader: boolean): HTMLElement {
  const groups = groupsWithUngrouped(space.id);
  const real = groupsOf(space.id).length;
  const sections = groups.map((g, i) => groupSection(space, g, i, real));
  const empty = !sections.some(Boolean) && !discoveredIn(space.id).length && !ui.query;
  return h(
    'div',
    { class: 'space-block', style: tileStyle(space.color ?? '#3a5664') },
    showHeader
      ? h(
          'div',
          { class: 'space-header' },
          iconEl(space.icon, 'space-header-icon'),
          h('span', null, space.name),
          mode === 'dashboard' ? h('button', { class: 'icon-btn', title: t('Настроить пространство'), onClick: () => startSpaceEdit(space) }, codicon('edit')) : null,
        )
      : null,
    empty
      ? h(
          'div',
          { class: 'empty small' },
          h('p', null, space.roots.length ? t('В корневых папках нет git-репозиториев.') : t('Добавьте корневую папку с репозиториями.')),
          mode === 'dashboard' ? h('button', { class: 'btn primary', onClick: () => startSpaceEdit(space) }, codicon('root-folder'), t('Настроить пространство')) : null,
        )
      : null,
    sections,
    newSection(space),
  );
}

// ------------------------------------------------------------------ top bars

function searchBox(): HTMLElement {
  return h(
    'label',
    { class: 'search' },
    codicon('search'),
    h('input', {
      id: 'search',
      type: 'text',
      placeholder: mode === 'dashboard' ? t('Поиск проекта…  ( / )') : t('Поиск…'),
      value: ui.query,
      onInput: (e: Event) => {
        ui.query = (e.target as HTMLInputElement).value;
        render();
      },
      onKeydown: (e: KeyboardEvent) => {
        if (e.key === 'Enter') (document.querySelector('.card:not(.discovered), .row:not(.discovered)') as HTMLElement | null)?.click();
        if (e.key === 'Escape') {
          ui.query = '';
          render();
        }
      },
    }),
    ui.query ? h('button', { class: 'icon-btn', onClick: () => ((ui.query = ''), render()) }, codicon('close')) : null,
  );
}

function topBar(): HTMLElement {
  const c = store.state!.config;
  return h(
    'header',
    { class: 'topbar' },
    h(
      'div',
      { class: 'topbar-row' },
      h('div', { class: 'brand' }, h('div', { class: 'logo' }, codicon('rocket')), h('div', null, h('div', { class: 'title' }, 'Launcher'), h('div', { class: 'subtitle' }, `${projectsWord(c.projects.length)} · ${spacesWord(c.spaces.length)}`))),
      searchBox(),
      h(
        'div',
        { class: 'toolbar' },
        segmented(c.settings.cardSize, [['compact', 'S'], ['comfortable', 'M'], ['large', 'L']], (v) => setSettings({ cardSize: v }), t('Размер карточек')),
        h('button', { class: 'btn ghost', disabled: !spaces().length, onClick: () => startGroupEdit() }, codicon('add'), t('Группа')),
        h('button', { class: 'icon-btn big', title: 'Spotlight (⌘⌥O)', onClick: () => send({ type: 'openSpotlight' }) }, codicon('telescope')),
        h('button', { class: 'icon-btn big', title: t('Пересканировать'), onClick: () => send({ type: 'rescan' }) }, codicon('refresh')),
        h('button', { class: 'icon-btn big', title: t('Настройки'), onClick: () => ((ui.settingsOpen = true), render()) }, codicon('settings-gear')),
      ),
    ),
    spacePills(true),
  );
}

// ------------------------------------------------------------------ render

function render(): void {
  const app = document.getElementById('app')!;
  const state = store.state;
  if (!state) {
    app.replaceChildren(h('div', { class: 'loading' }, codicon('loading', 'codicon-modifier-spin'), t('Загрузка…')));
    return;
  }
  document.body.dataset.size = state.config.settings.cardSize;
  const mount = (...nodes: (Node | Node[])[]) => app.replaceChildren(...nodes.flat().filter((n): n is HTMLElement => n !== null));

  preserve(() => {
    if (mode === 'spotlight') {
      mount(spotlightView());
      markSelected();
      return;
    }
    const visible = visibleSpaces();
    const multi = activeSpace() === ALL_SPACES;
    const blocks = visible.map((s) => spaceBlock(s, multi));
    const overlays = [ui.editing ? projectEditor() : null, ui.groupEditing ? groupEditor() : null, ui.spaceEditing ? spaceEditor() : null, ui.settingsOpen ? settingsDrawer() : null];
    if (mode === 'dashboard') {
      mount(
        topBar(),
        h(
          'main',
          { class: 'content' },
          !spaces().length
            ? h('div', { class: 'empty' }, codicon('rocket'), h('h2', null, t('Пока пусто')), h('p', null, t('Создайте пространство и добавьте корневую папку с репозиториями.')), h('button', { class: 'btn primary', onClick: () => startSpaceEdit() }, codicon('add'), t('Новое пространство')))
            : null,
          blocks,
        ),
        // Settings first so that editors opened from it stack above.
        overlays[3],
        overlays[0],
        overlays[1],
        overlays[2],
      );
    } else {
      mount(
        h('div', { class: 'side-top' }, searchBox(), h('button', { class: 'icon-btn', title: 'Spotlight', onClick: () => send({ type: 'openSpotlight' }) }, codicon('telescope')), h('button', { class: 'icon-btn', title: t('Дашборд'), onClick: () => send({ type: 'openDashboard' }) }, codicon('layout'))),
        spaces().length > 1 ? spacePills(false) : null,
        h('div', { class: 'side-content' }, !spaces().length ? h('div', { class: 'empty small' }, h('p', null, t('Нет проектов')), h('button', { class: 'btn primary', onClick: () => send({ type: 'openDashboard' }) }, t('Открыть дашборд'))) : null, blocks),
      );
    }
  });
}
setRender(render);

// ------------------------------------------------------------------ events

// Strength slider applies on release, not on every tick.
document.addEventListener('change', (e) => {
  if ((e.target as HTMLElement).closest('.settings-strength') && store.state) {
    setSettings({ tintStrength: store.state.config.settings.tintStrength });
  }
});

window.addEventListener('message', (event: MessageEvent<ToWebview>) => {
  const message = event.data;
  switch (message.type) {
    case 'state':
      store.state = message.state;
      if (ui.editing && !ui.editing.isNew && !message.state.config.projects.some((p) => p.path === ui.editing!.originalPath)) {
        ui.editing = undefined;
      }
      render();
      break;
    case 'edit': {
      const tryEdit = () => (store.state ? startEdit(message.path) : setTimeout(tryEdit, 50));
      tryEdit();
      break;
    }
    case 'pickedRoot':
      onPickedRoot(message.requestId, message.roots);
      break;
    case 'focusSearch':
      (document.getElementById('search') as HTMLInputElement | null)?.focus();
      break;
  }
});

document.addEventListener('keydown', (e) => {
  if (mode === 'spotlight') {
    spotlightKeydown(e);
    return;
  }
  if (e.key === 'Escape') {
    if (ui.spaceEditing) ui.spaceEditing = undefined;
    else if (ui.groupEditing) ui.groupEditing = undefined;
    else if (ui.editing) ui.editing = undefined;
    else if (ui.settingsOpen) ui.settingsOpen = false;
    else return;
    render();
  } else if (e.key === '/' && mode === 'dashboard' && !(document.activeElement instanceof HTMLInputElement)) {
    e.preventDefault();
    (document.getElementById('search') as HTMLInputElement | null)?.focus();
  }
});

render();
send({ type: 'ready' });
if (mode === 'spotlight') setTimeout(() => (document.getElementById('search') as HTMLInputElement | null)?.focus(), 50);
