import { projectsWord, t } from '../shared/i18n';
import { mutedColor } from '../shared/colors';
import { defaultGroupIcon, defaultIcon, parseIcon } from '../shared/icons';
import { type Group, type Project, type Settings, type Space, UNGROUPED } from '../shared/types';
import {
  defaultSpaceId,
  groupPalette,
  groupsOf,
  iconEl,
  mode,
  projectsInSpace,
  projectsOf,
  render,
  send,
  shortPath,
  spaces,
  store,
  suggestFor,
  ui,
  uniqueId,
} from './core';
import { codicon, h } from './dom';
import { colorPicker, iconPicker, segmented, slider, windowPreview } from './pickers';

const focusSoon = (selector: string) =>
  setTimeout(() => (document.querySelector(selector) as HTMLInputElement | null)?.focus(), 30);

const iconQueryHandler = (draft: { iconQuery: string }) => (q: string) => {
  draft.iconQuery = q;
  render();
  const input = document.querySelector('#icon-query') as HTMLInputElement | null;
  input?.focus();
  input?.setSelectionRange(q.length, q.length);
};

// ------------------------------------------------------------------ start editing

export function startEdit(path: string): void {
  const state = store.state;
  if (!state) return;
  if (mode !== 'dashboard') {
    send({ type: 'openDashboard', edit: path });
    return;
  }
  const existing = state.config.projects.find((p) => p.path === path);
  const discovered = state.discovered.find((d) => d.path === path);
  const space = existing?.space ?? discovered?.space ?? defaultSpaceId();
  const firstGroup = groupsOf(space)[0]?.id ?? UNGROUPED;
  const project: Project = existing
    ? { ...existing }
    : {
        path,
        name: discovered?.name ?? path.split('/').pop()!,
        space,
        group: firstGroup,
        icon: defaultIcon(discovered?.name ?? '', discovered?.kinds),
        color: suggestFor(space, firstGroup),
      };
  ui.editing = { originalPath: existing?.path, isNew: !existing, project, iconTab: parseIcon(project.icon).kind, iconQuery: '', confirmRemove: false };
  render();
  focusSoon('#edit-name');
}

export function startGroupEdit(group?: Group): void {
  const g: Group = group ? { ...group } : { id: '', space: ui.editing?.project.space ?? defaultSpaceId(), name: '', icon: 'codicon:folder-library' };
  ui.groupEditing = { isNew: !group, group: g, iconTab: parseIcon(g.icon).kind, iconQuery: '' };
  render();
  focusSoon('#group-name');
}

export function startSpaceEdit(space?: Space): void {
  const s: Space = space ? { ...space, roots: [...space.roots] } : { id: '', name: '', icon: 'codicon:rocket', roots: [] };
  ui.spaceEditing = { isNew: !space, space: s, iconTab: parseIcon(s.icon).kind, iconQuery: '', confirmDelete: false };
  render();
  focusSoon('#space-name');
}

// ------------------------------------------------------------------ save

function saveProjectDraft(): void {
  const p = ui.editing!.project;
  if (!p.name.trim()) return;
  send({ type: 'saveProject', originalPath: ui.editing!.originalPath, project: { ...p, name: p.name.trim() } });
  ui.editing = undefined;
  render();
}

function saveGroupDraft(): void {
  const draft = ui.groupEditing!;
  const name = draft.group.name.trim();
  if (!name) return;
  const id = draft.isNew ? uniqueId(name, store.state!.config.groups) : draft.group.id;
  const icon = draft.isNew && draft.group.icon === 'codicon:folder-library' ? defaultGroupIcon(name) : draft.group.icon;
  send({ type: 'saveGroup', group: { ...draft.group, id, name, icon } });
  if (ui.editing && draft.isNew) ui.editing.project.group = id;
  ui.groupEditing = undefined;
  render();
}

function saveSpaceDraft(): void {
  const draft = ui.spaceEditing!;
  const name = draft.space.name.trim();
  if (!name) return;
  const id = draft.isNew ? uniqueId(name, spaces()) : draft.space.id;
  send({ type: 'saveSpace', space: { ...draft.space, id, name } });
  if (draft.isNew) {
    ui.space = id;
  }
  ui.spaceEditing = undefined;
  render();
}

export function setSettings(patch: Partial<Settings>): void {
  const state = store.state;
  if (!state) return;
  state.config.settings = { ...state.config.settings, ...patch };
  send({ type: 'saveSettings', settings: state.config.settings });
  render();
}

// ------------------------------------------------------------------ shells

function drawer(title: string, onClose: () => void, ...content: (HTMLElement | null)[]): HTMLElement {
  return h(
    'div',
    { class: 'overlay', onClick: (e: Event) => e.target === e.currentTarget && onClose() },
    h('aside', { class: 'drawer' }, h('div', { class: 'drawer-head' }, h('h2', null, title), h('button', { class: 'icon-btn big', title: t('Закрыть (Esc)'), onClick: onClose }, codicon('close'))), h('div', { class: 'drawer-body' }, ...content)),
  );
}

function modal(title: string, onClose: () => void, ...content: (HTMLElement | null)[]): HTMLElement {
  return h(
    'div',
    { class: 'overlay modal-overlay', onClick: (e: Event) => e.target === e.currentTarget && onClose() },
    h('div', { class: 'modal' }, h('div', { class: 'drawer-head' }, h('h2', null, title), h('button', { class: 'icon-btn big', onClick: onClose }, codicon('close'))), h('div', { class: 'modal-scroll' }, ...content)),
  );
}

function foot(...items: (HTMLElement | null)[]): HTMLElement {
  return h('div', { class: 'drawer-foot' }, ...items);
}

// ------------------------------------------------------------------ project

export function projectEditor(): HTMLElement {
  const draft = ui.editing!;
  const p = draft.project;
  const close = () => ((ui.editing = undefined), render());
  const update = (patch: Partial<Project>) => {
    Object.assign(p, patch);
    render();
  };
  const groups = groupsOf(p.space);
  return drawer(
    draft.isNew ? t('Новый проект') : t('Настройка проекта'),
    close,
    windowPreview(p),
    h(
      'label',
      { class: 'field' },
      h('span', null, t('Название')),
      h('input', { class: 'input', id: 'edit-name', value: p.name, onInput: (e: Event) => (p.name = (e.target as HTMLInputElement).value), onChange: () => render(), onKeydown: (e: KeyboardEvent) => e.key === 'Enter' && saveProjectDraft() }),
    ),
    h(
      'div',
      { class: 'field-row' },
      spaces().length > 1
        ? h(
            'label',
            { class: 'field grow' },
            h('span', null, t('Пространство')),
            h(
              'select',
              {
                class: 'input',
                onChange: (e: Event) => {
                  const space = (e.target as HTMLSelectElement).value;
                  update({ space, group: groupsOf(space)[0]?.id ?? UNGROUPED });
                },
              },
              spaces().map((s) => h('option', { value: s.id, selected: s.id === p.space }, s.name)),
            ),
          )
        : null,
      h(
        'label',
        { class: 'field grow' },
        h('span', null, t('Группа')),
        h(
          'select',
          {
            class: 'input',
            onChange: (e: Event) => {
              const v = (e.target as HTMLSelectElement).value;
              if (v === '__new__') startGroupEdit();
              else update({ group: v });
            },
          },
          groups.map((g) => h('option', { value: g.id, selected: g.id === p.group }, g.name)),
          h('option', { value: UNGROUPED, selected: !groups.some((g) => g.id === p.group) }, t('Без группы')),
          h('option', { value: '__new__' }, t('+ Новая группа…')),
        ),
      ),
    ),
    h('div', { class: 'path-line' }, codicon('folder'), shortPath(p.path)),
    h('h3', null, t('Цвет')),
    colorPicker(p.color ?? mutedColor(205), groupPalette(p.space, p.group, draft.originalPath), (c) => update({ color: c })),
    h('h3', null, t('Иконка')),
    iconPicker(p.icon, draft.iconTab, draft.iconQuery, {
      tab: (t) => ((draft.iconTab = t), render()),
      query: iconQueryHandler(draft),
      pick: (i) => update({ icon: i }),
    }),
    foot(
      !draft.isNew
        ? draft.confirmRemove
          ? h(
              'div',
              { class: 'confirm' },
              h('span', null, t('Убрать из лаунчера?')),
              h('button', { class: 'btn danger', onClick: () => (send({ type: 'removeProject', path: p.path, clearColors: true }), close()) }, t('Убрать и сбросить цвета')),
              h('button', { class: 'btn ghost', onClick: () => ((draft.confirmRemove = false), render()) }, t('Отмена')),
            )
          : h('button', { class: 'btn ghost danger-text', onClick: () => ((draft.confirmRemove = true), render()) }, codicon('trash'), t('Убрать'))
        : h('span'),
      h('div', { class: 'spacer' }),
      h('button', { class: 'btn ghost', onClick: close }, t('Отмена')),
      h('button', { class: 'btn primary', onClick: saveProjectDraft }, codicon('check'), draft.isNew ? t('Добавить') : t('Сохранить')),
    ),
  );
}

// ------------------------------------------------------------------ group

export function groupEditor(): HTMLElement {
  const draft = ui.groupEditing!;
  const g = draft.group;
  const close = () => ((ui.groupEditing = undefined), render());
  const count = draft.isNew ? 0 : projectsOf(g.space, g.id).length;
  return modal(
    draft.isNew ? t('Новая группа') : t('Группа'),
    close,
    h(
      'div',
      { class: 'field-row' },
      h('div', { class: 'group-icon-preview' }, iconEl(g.icon)),
      h('label', { class: 'field grow' }, h('span', null, t('Название')), h('input', { class: 'input', id: 'group-name', value: g.name, onInput: (e: Event) => (g.name = (e.target as HTMLInputElement).value), onKeydown: (e: KeyboardEvent) => e.key === 'Enter' && saveGroupDraft() })),
      spaces().length > 1
        ? h(
            'label',
            { class: 'field' },
            h('span', null, t('Пространство')),
            h('select', { class: 'input', disabled: !draft.isNew, onChange: (e: Event) => (g.space = (e.target as HTMLSelectElement).value) }, spaces().map((s) => h('option', { value: s.id, selected: s.id === g.space }, s.name))),
          )
        : null,
    ),
    iconPicker(g.icon, draft.iconTab, draft.iconQuery, {
      tab: (t) => ((draft.iconTab = t), render()),
      query: iconQueryHandler(draft),
      pick: (i) => ((g.icon = i), render()),
    }),
    foot(
      !draft.isNew
        ? h('button', { class: 'btn ghost danger-text', title: count ? t('{n} переедут в «Без группы»', { n: projectsWord(count) }) : '', onClick: () => (send({ type: 'deleteGroup', id: g.id }), close()) }, codicon('trash'), t('Удалить'))
        : h('span'),
      h('div', { class: 'spacer' }),
      h('button', { class: 'btn ghost', onClick: close }, t('Отмена')),
      h('button', { class: 'btn primary', onClick: saveGroupDraft }, codicon('check'), t('Сохранить')),
    ),
  );
}

// ------------------------------------------------------------------ space

let rootRequest = 0;
export function onPickedRoot(requestId: string, roots: string[]): void {
  const draft = ui.spaceEditing;
  if (!draft || requestId !== `root-${rootRequest}`) return;
  draft.space.roots = [...new Set([...draft.space.roots, ...roots])];
  if (!draft.space.name.trim() && roots[0]) {
    const base = roots[0].split('/').filter(Boolean).pop() ?? '';
    draft.space.name = base.length <= 4 ? base.toUpperCase() : base.charAt(0).toUpperCase() + base.slice(1);
  }
  render();
}

export function spaceEditor(): HTMLElement {
  const draft = ui.spaceEditing!;
  const s = draft.space;
  const close = () => ((ui.spaceEditing = undefined), render());
  const count = draft.isNew ? 0 : projectsInSpace(s.id).length;
  const index = spaces().findIndex((x) => x.id === s.id);
  return modal(
    draft.isNew ? t('Новое пространство') : t('Пространство'),
    close,
    h('p', { class: 'hint' }, t('Пространство — отдельный продукт со своими корневыми папками, группами и цветами.')),
    h(
      'div',
      { class: 'field-row' },
      h('div', { class: 'group-icon-preview', style: s.color ? { background: s.color } : {} }, iconEl(s.icon)),
      h('label', { class: 'field grow' }, h('span', null, t('Название')), h('input', { class: 'input', id: 'space-name', value: s.name, placeholder: t('Например, Acme'), onInput: (e: Event) => (s.name = (e.target as HTMLInputElement).value), onKeydown: (e: KeyboardEvent) => e.key === 'Enter' && saveSpaceDraft() })),
    ),
    h('h3', null, t('Корневые папки')),
    h('p', { class: 'hint' }, t('Git-репозитории внутри них появятся в разделе «Новые репозитории» этого пространства.')),
    h(
      'div',
      { class: 'list' },
      s.roots.map((r) => h('div', { class: 'list-item' }, codicon('root-folder'), h('span', { class: 'grow mono' }, r), h('button', { class: 'icon-btn', title: t('Убрать'), onClick: () => ((s.roots = s.roots.filter((x) => x !== r)), render()) }, codicon('close')))),
      h('button', { class: 'btn ghost', onClick: () => send({ type: 'pickRoot', requestId: `root-${++rootRequest}` }) }, codicon('add'), t('Добавить папку')),
    ),
    h('h3', null, t('Иконка')),
    iconPicker(s.icon, draft.iconTab, draft.iconQuery, {
      tab: (t) => ((draft.iconTab = t), render()),
      query: iconQueryHandler(draft),
      pick: (i) => ((s.icon = i), render()),
    }),
    h('h3', null, t('Акцент')),
    colorPicker(s.color ?? '#3a3a3a', [], (c) => ((s.color = c), render())),
    foot(
      !draft.isNew
        ? draft.confirmDelete
          ? h(
              'div',
              { class: 'confirm' },
              h('span', null, count ? t('{n} уйдут из лаунчера, их цвета сбросятся.', { n: projectsWord(count) }) : t('Удалить пространство?')),
              h('button', { class: 'btn danger', onClick: () => (send({ type: 'deleteSpace', id: s.id }), close()) }, t('Удалить')),
              h('button', { class: 'btn ghost', onClick: () => ((draft.confirmDelete = false), render()) }, t('Отмена')),
            )
          : h(
              'div',
              { class: 'confirm' },
              h('button', { class: 'btn ghost danger-text', onClick: () => ((draft.confirmDelete = true), render()) }, codicon('trash'), t('Удалить')),
              h('button', { class: 'icon-btn big', title: t('Левее'), disabled: index <= 0, onClick: () => send({ type: 'moveSpace', id: s.id, delta: -1 }) }, codicon('arrow-left')),
              h('button', { class: 'icon-btn big', title: t('Правее'), disabled: index >= spaces().length - 1, onClick: () => send({ type: 'moveSpace', id: s.id, delta: 1 }) }, codicon('arrow-right')),
            )
        : h('span'),
      draft.confirmDelete ? null : h('div', { class: 'spacer' }),
      draft.confirmDelete ? null : h('button', { class: 'btn ghost', onClick: close }, t('Отмена')),
      draft.confirmDelete ? null : h('button', { class: 'btn primary', onClick: saveSpaceDraft }, codicon('check'), draft.isNew ? t('Создать') : t('Сохранить')),
    ),
  );
}

// ------------------------------------------------------------------ settings

export function settingsDrawer(): HTMLElement {
  const state = store.state!;
  const c = state.config;
  const s = c.settings;
  const close = () => ((ui.settingsOpen = false), render());
  const sample = c.projects.find((p) => p.path === state.current) ?? c.projects[0];
  const toggle = (label: string, hint: string, checked: boolean, onChange: (v: boolean) => void) =>
    h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked, onChange: (e: Event) => onChange((e.target as HTMLInputElement).checked) }), h('span', { class: 'switch' }), h('span', null, h('b', null, label), h('small', null, hint)));
  const option = (label: string, hint: string, control: HTMLElement) => h('div', { class: 'option' }, h('span', null, h('b', null, label), h('small', null, hint)), control);
  return drawer(
    t('Настройки'),
    close,
    h('h3', null, t('Пространства')),
    h(
      'div',
      { class: 'list' },
      c.spaces.map((sp) =>
        h(
          'div',
          { class: 'list-item' },
          iconEl(sp.icon, 'list-icon'),
          h('span', { class: 'grow' }, h('b', null, sp.name), h('small', { class: 'mono muted' }, '  ', sp.roots.join(', ') || t('без корневых папок'))),
          h('span', { class: 'pill' }, String(projectsInSpace(sp.id).length)),
          h('button', { class: 'icon-btn', title: t('Изменить'), onClick: () => startSpaceEdit(sp) }, codicon('edit')),
        ),
      ),
      h('button', { class: 'btn ghost', onClick: () => startSpaceEdit() }, codicon('add'), t('Новое пространство')),
    ),
    h('h3', null, 'Spotlight'),
    option(t('Cmd+Alt+O открывает'), t('Большое окно с плитками или компактный список VS Code'), segmented(s.hotkey, [['spotlight', 'Spotlight'], ['quickpick', t('Список')]], (v) => setSettings({ hotkey: v }))),
    option(t('Показывать Spotlight'), t('Вкладкой в текущем окне или отдельным плавающим окном'), segmented(s.spotlightWindow, [['tab', t('Вкладка')], ['floating', t('Плавающее окно')]], (v) => setSettings({ spotlightWindow: v }))),
    h('h3', null, t('Окрашивание окна')),
    toggle(t('Заголовок, Activity Bar, статус-бар'), t('Основной цвет проекта'), s.colorWindowChrome, (v) => setSettings({ colorWindowChrome: v })),
    toggle(t('Подкраска фона'), t('Редактор, дерево файлов и терминал слегка тонируются в цвет проекта'), s.tintBackgrounds, (v) => setSettings({ tintBackgrounds: v })),
    s.tintBackgrounds
      ? slider(t('Сила подкраски'), s.tintStrength, 0.05, 0.45, 0.01, 'linear-gradient(90deg, #1f1f1f, #1b2a33)', (v) => {
          s.tintStrength = v;
          const label = document.querySelector('.settings-strength .slider-value');
          if (label) label.textContent = `${Math.round(v * 100)}%`;
        }, (v) => `${Math.round(v * 100)}%`, 'settings-strength')
      : null,
    sample ? windowPreview(sample) : null,
    c.hidden.length ? h('h3', null, t('Скрытые репозитории')) : null,
    c.hidden.length ? h('div', { class: 'list' }, c.hidden.map((p) => h('div', { class: 'list-item' }, codicon('eye-closed'), h('span', { class: 'grow mono' }, shortPath(p)), h('button', { class: 'icon-btn', title: t('Вернуть'), onClick: () => send({ type: 'unhideProject', path: p }) }, codicon('eye'))))) : null,
    h('h3', null, t('Конфигурация')),
    h('button', { class: 'btn ghost', onClick: () => send({ type: 'editConfig' }) }, codicon('json'), state.configPath),
  );
}
