import { t } from '../shared/i18n';
import { colorCustomizations, hexToHsl, hslToHex, isHex, MUTED, presetPalette } from '../shared/colors';
import { parseIcon } from '../shared/icons';
import type { Icon, Project } from '../shared/types';
import { store } from './core';
import { codicon, h } from './dom';
import { EMOJI } from './emoji';

declare const __CODICONS__: string[];

const FEATURED = [
  'server', 'server-process', 'database', 'library', 'package', 'book', 'browser', 'globe', 'cloud', 'rocket',
  'beaker', 'graph', 'pulse', 'search', 'bell', 'rss', 'shield', 'lock', 'key', 'plug', 'files', 'folder-library',
  'arrow-swap', 'sync', 'tools', 'gear', 'symbol-namespace', 'symbol-class', 'symbol-method', 'json', 'code',
  'terminal', 'flame', 'sparkle', 'star-full', 'heart', 'mail', 'comment-discussion', 'organization',
  'person', 'account', 'calendar', 'dashboard', 'layers', 'extensions', 'github', 'git-merge', 'source-control',
  'bug', 'checklist', 'telescope', 'inbox', 'archive', 'circuit-board', 'vm', 'pie-chart', 'note', 'notebook',
  'type-hierarchy', 'workspace-trusted', 'debug-alt', 'run-all', 'wand', 'robot', 'copilot', 'hubot', 'squirrel',
];

export interface IconPickerHandlers {
  tab(t: 'codicon' | 'emoji'): void;
  query(q: string): void;
  pick(i: Icon): void;
}

export function iconPicker(current: Icon | undefined, tab: 'codicon' | 'emoji', query: string, on: IconPickerHandlers): HTMLElement {
  const parsed = parseIcon(current);
  const q = query.trim().toLowerCase();
  const names = q ? __CODICONS__.filter((n) => n.includes(q)) : [...FEATURED, ...__CODICONS__.filter((n) => !FEATURED.includes(n))];
  const grid =
    tab === 'codicon'
      ? names.slice(0, 500).map((name) =>
          h('button', { class: `pick ${parsed.kind === 'codicon' && parsed.value === name ? 'selected' : ''}`, title: name, onClick: () => on.pick(`codicon:${name}`) }, codicon(name)),
        )
      : EMOJI.map((e) => h('button', { class: `pick emoji ${parsed.kind === 'emoji' && parsed.value === e ? 'selected' : ''}`, onClick: () => on.pick(`emoji:${e}`) }, e));
  return h(
    'div',
    { class: 'icon-picker' },
    h(
      'div',
      { class: 'picker-head' },
      h('div', { class: 'segmented' }, h('button', { class: tab === 'codicon' ? 'active' : '', onClick: () => on.tab('codicon') }, t('Иконки')), h('button', { class: tab === 'emoji' ? 'active' : '', onClick: () => on.tab('emoji') }, t('Эмодзи'))),
      tab === 'codicon'
        ? h('input', { class: 'input small', id: 'icon-query', placeholder: t('Найти иконку…'), value: query, onInput: (e: Event) => on.query((e.target as HTMLInputElement).value) })
        : h('input', {
            class: 'input small',
            id: 'icon-query',
            placeholder: t('Свой эмодзи…'),
            maxlength: '8',
            onChange: (e: Event) => {
              const v = (e.target as HTMLInputElement).value.trim();
              if (v) on.pick(`emoji:${v}`);
            },
          }),
    ),
    h('div', { class: 'pick-grid' }, grid),
  );
}

export function slider(
  label: string,
  value: number,
  min: number,
  max: number,
  step: number,
  track: string,
  onInput: (v: number) => void,
  fmt = (v: number) => String(Math.round(v)),
  cls = '',
): HTMLElement {
  return h(
    'label',
    { class: `slider ${cls}`.trim() },
    h('span', { class: 'slider-label' }, label),
    h('input', {
      type: 'range',
      min: String(min),
      max: String(max),
      step: String(step),
      value: String(value),
      style: { '--track': track },
      onInput: (e: Event) => onInput(Number((e.target as HTMLInputElement).value)),
    }),
    h('span', { class: 'slider-value' }, fmt(value)),
  );
}

export function colorPicker(color: string, suggestions: string[], onPick: (c: string) => void, suggestionsLabel = t('В стиле группы')): HTMLElement {
  const hsl = isHex(color) ? hexToHsl(color) : { h: 205, ...MUTED };
  const hueTrack = `linear-gradient(90deg, ${Array.from({ length: 13 }, (_, i) => hslToHex({ h: i * 30, s: Math.max(hsl.s, 0.2), l: Math.max(hsl.l, 0.3) })).join(', ')})`;
  const satTrack = `linear-gradient(90deg, ${hslToHex({ ...hsl, s: 0 })}, ${hslToHex({ ...hsl, s: 0.6 })})`;
  const lightTrack = `linear-gradient(90deg, ${hslToHex({ ...hsl, l: 0.12 })}, ${hslToHex({ ...hsl, l: 0.5 })})`;
  const swatch = (c: string) =>
    h('button', { class: `swatch ${c.toLowerCase() === color.toLowerCase() ? 'selected' : ''}`, style: { '--sw': c }, title: c, onClick: () => onPick(c) });
  return h(
    'div',
    { class: 'color-picker' },
    suggestions.length ? h('div', { class: 'swatch-label' }, suggestionsLabel) : null,
    suggestions.length ? h('div', { class: 'swatches' }, suggestions.map(swatch)) : null,
    h('div', { class: 'swatch-label' }, t('Палитра')),
    h('div', { class: 'swatches' }, presetPalette().map(swatch)),
    slider(t('Тон'), hsl.h, 0, 359, 1, hueTrack, (v) => onPick(hslToHex({ ...hsl, h: v })), (v) => `${Math.round(v)}°`),
    slider(t('Насыщенность'), hsl.s, 0, 0.6, 0.01, satTrack, (v) => onPick(hslToHex({ ...hsl, s: v })), (v) => `${Math.round(v * 100)}%`),
    slider(t('Яркость'), hsl.l, 0.12, 0.5, 0.01, lightTrack, (v) => onPick(hslToHex({ ...hsl, l: v })), (v) => `${Math.round(v * 100)}%`),
    h(
      'div',
      { class: 'hex-row' },
      h('span', { class: 'hex-dot', style: { '--sw': color } }),
      h('input', {
        class: 'input mono',
        value: color,
        maxlength: '7',
        onChange: (e: Event) => {
          const v = (e.target as HTMLInputElement).value.trim();
          const hex = v.startsWith('#') ? v : `#${v}`;
          if (isHex(hex)) onPick(hex.toLowerCase());
        },
      }),
    ),
  );
}

export function windowPreview(p: Project): HTMLElement {
  const cc = colorCustomizations(p.color, store.state!.config.settings);
  const v = (key: string, fallback: string) => cc[key] ?? fallback;
  const parsed = parseIcon(p.icon);
  return h(
    'div',
    { class: 'preview' },
    h('div', { class: 'pv-title', style: { background: v('titleBar.activeBackground', '#181818'), color: v('titleBar.activeForeground', '#ccc') } }, h('span', { class: 'pv-dots' }, h('i'), h('i'), h('i')), h('span', null, p.name || 'project')),
    h(
      'div',
      { class: 'pv-main' },
      h('div', { class: 'pv-activity', style: { background: v('activityBar.background', '#181818'), color: v('activityBar.foreground', '#ccc') } }, codicon('files'), codicon('search'), codicon('source-control'), parsed.kind === 'codicon' ? codicon(parsed.value) : h('span', null, parsed.value)),
      h('div', { class: 'pv-side', style: { background: v('sideBar.background', '#181818') } }, h('i', { style: { width: '70%' } }), h('i', { style: { width: '55%' } }), h('i', { style: { width: '80%' } }), h('i', { style: { width: '45%' } })),
      h(
        'div',
        { class: 'pv-editor-wrap' },
        h('div', { class: 'pv-tabs', style: { background: v('editorGroupHeader.tabsBackground', '#181818') } }, h('span', { style: { background: v('tab.activeBackground', '#1f1f1f') } }, 'main.py')),
        h('div', { class: 'pv-editor', style: { background: v('editor.background', '#1f1f1f') } }, h('i', { class: 'k', style: { width: '40%' } }), h('i', { style: { width: '65%' } }), h('i', { class: 's', style: { width: '50%' } }), h('i', { style: { width: '30%' } })),
        h('div', { class: 'pv-terminal', style: { background: v('terminal.background', '#181818') } }, h('span', null, '$ uv run pytest')),
      ),
    ),
    h('div', { class: 'pv-status', style: { background: v('statusBar.background', '#181818'), color: v('statusBar.foreground', '#ccc') } }, codicon('git-branch'), 'main'),
  );
}

export function segmented<T extends string>(value: T, options: [T, string][], onChange: (v: T) => void, title = ''): HTMLElement {
  return h('div', { class: 'segmented', title }, options.map(([v, label]) => h('button', { class: value === v ? 'active' : '', onClick: () => onChange(v) }, label)));
}
