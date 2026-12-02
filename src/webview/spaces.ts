import { t } from '../shared/i18n';
import { ALL_SPACES } from '../shared/types';
import { activeSpace, iconEl, projectsInSpace, setSpace, spaceDropZone, spaces, store, tileStyle } from './core';
import { codicon, h } from './dom';
import { startSpaceEdit } from './editors';

/** Space switcher: "Все" + one pill per space; editable variant adds edit/create controls. */
export function spacePills(editable: boolean): HTMLElement {
  const active = activeSpace();
  const all = spaces();
  const total = store.state?.config.projects.length ?? 0;
  return h(
    'nav',
    { class: 'space-pills' },
    all.length > 1
      ? h('button', { class: `space-pill ${active === ALL_SPACES ? 'active' : ''}`, onClick: () => setSpace(ALL_SPACES) }, codicon('layers'), h('span', null, t('Все')), h('span', { class: 'count' }, String(total)))
      : null,
    all.map((s) =>
      h(
        'button',
        {
          class: `space-pill ${active === s.id ? 'active' : ''}`,
          style: tileStyle(s.color ?? '#3a5664'),
          title: s.roots.join('\n'),
          onClick: () => setSpace(s.id),
          onDblclick: () => editable && startSpaceEdit(s),
          ...spaceDropZone(s.id),
        },
        iconEl(s.icon, 'space-icon'),
        h('span', null, s.name),
        h('span', { class: 'count' }, String(projectsInSpace(s.id).length)),
        editable && active === s.id
          ? h('span', { class: 'space-edit', title: t('Настроить пространство'), onClick: (e: Event) => (e.stopPropagation(), startSpaceEdit(s)) }, codicon('edit'))
          : null,
      ),
    ),
    editable ? h('button', { class: 'space-pill add', title: t('Новое пространство'), onClick: () => startSpaceEdit() }, codicon('add'), all.length ? null : h('span', null, t('Пространство'))) : null,
  );
}
