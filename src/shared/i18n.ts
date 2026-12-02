/**
 * Minimal i18n: source strings are Russian, English is the default UI language.
 * Russian is used when VS Code runs with a Russian display language.
 */

const EN: Record<string, string> = {
  'Без группы': 'Ungrouped',
  'Закрыть (Esc)': 'Close (Esc)',
  'Новый проект': 'New project',
  'Настройка проекта': 'Project settings',
  'Название': 'Name',
  'Пространство': 'Space',
  'Группа': 'Group',
  '+ Новая группа…': '+ New group…',
  'Цвет': 'Color',
  'Иконка': 'Icon',
  'Убрать из лаунчера?': 'Remove from Launcher?',
  'Убрать и сбросить цвета': 'Remove and reset colors',
  'Отмена': 'Cancel',
  'Убрать': 'Remove',
  'Добавить': 'Add',
  'Сохранить': 'Save',
  'Новая группа': 'New group',
  'Удалить': 'Delete',
  'Новое пространство': 'New space',
  'Пространство — отдельный продукт со своими корневыми папками, группами и цветами.':
    'A space is a separate product with its own root folders, groups and colors.',
  'Например, Acme': 'e.g. Acme',
  'Корневые папки': 'Root folders',
  'Git-репозитории внутри них появятся в разделе «Новые репозитории» этого пространства.':
    'Git repositories inside them show up under “New repositories” of this space.',
  'Добавить папку': 'Add folder',
  'Акцент': 'Accent',
  'Удалить пространство?': 'Delete this space?',
  'Левее': 'Move left',
  'Правее': 'Move right',
  'Создать': 'Create',
  'Настройки': 'Settings',
  'Пространства': 'Spaces',
  'без корневых папок': 'no root folders',
  'Изменить': 'Edit',
  'Cmd+Alt+O открывает': 'Cmd+Alt+O opens',
  'Большое окно с плитками или компактный список VS Code': 'Big tile window or the compact VS Code list',
  'Список': 'List',
  'Показывать Spotlight': 'Show Spotlight',
  'Вкладкой в текущем окне или отдельным плавающим окном': 'As a tab in the current window or as a floating window',
  'Вкладка': 'Tab',
  'Плавающее окно': 'Floating window',
  'Окрашивание окна': 'Window colors',
  'Заголовок, Activity Bar, статус-бар': 'Title bar, Activity Bar, status bar',
  'Основной цвет проекта': 'The main project color',
  'Подкраска фона': 'Background tint',
  'Редактор, дерево файлов и терминал слегка тонируются в цвет проекта':
    'Editor, file tree and terminal get a subtle tint of the project color',
  'Сила подкраски': 'Tint strength',
  'Скрытые репозитории': 'Hidden repositories',
  'Вернуть': 'Restore',
  'Конфигурация': 'Configuration',
  'Клик — открыть в новом окне': 'Click to open in a new window',
  'это окно': 'this window',
  'нет папки': 'missing',
  'Настроить': 'Customize',
  'Открыть в этом окне': 'Open in this window',
  'Показать в Finder': 'Reveal in Finder',
  'Новый репозиторий — перетащите в группу или нажмите +': 'New repository — drag it into a group or press +',
  'новый': 'new',
  'Скрыть': 'Hide',
  'Выше': 'Move up',
  'Ниже': 'Move down',
  'Изменить группу': 'Edit group',
  'Перетащите проекты сюда': 'Drop projects here',
  'Новые репозитории': 'New repositories',
  'Настроить пространство': 'Customize space',
  'В корневых папках нет git-репозиториев.': 'No git repositories in the root folders.',
  'Добавьте корневую папку с репозиториями.': 'Add a root folder with your repositories.',
  'Поиск проекта…  ( / )': 'Search projects…  ( / )',
  'Поиск…': 'Search…',
  'Размер карточек': 'Card size',
  'Пересканировать': 'Rescan',
  'Загрузка…': 'Loading…',
  'Пока пусто': 'Nothing here yet',
  'Создайте пространство и добавьте корневую папку с репозиториями.':
    'Create a space and add a root folder with your repositories.',
  'Дашборд': 'Dashboard',
  'Нет проектов': 'No projects',
  'Открыть дашборд': 'Open dashboard',
  'Иконки': 'Icons',
  'Эмодзи': 'Emoji',
  'Найти иконку…': 'Find an icon…',
  'Свой эмодзи…': 'Any emoji…',
  'В стиле группы': 'Matches the group',
  'Палитра': 'Palette',
  'Тон': 'Hue',
  'Насыщенность': 'Saturation',
  'Яркость': 'Lightness',
  'Все': 'All',
  'Недавние': 'Recent',
  'Куда отправимся?': 'Where to?',
  'Ничего не нашлось': 'Nothing found',
  'выбор': 'select',
  'новое окно': 'new window',
  'закрыть': 'close',
  'Отпустите на группе или на пространстве': 'Drop on a group or a space',
  'Настроить пространство…': 'Customize space…',
};

let lang = 'en';

export function setLanguage(language: string | undefined): void {
  lang = language?.toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

export function isRussian(): boolean {
  return lang === 'ru';
}

/** Translates a Russian source string; `{name}` placeholders are filled from params. */
export function t(source: string, params: Record<string, string | number> = {}): string {
  const text = lang === 'ru' ? source : (EN[source] ?? source);
  return text.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`));
}

/** "1 проект / 2 проекта / 5 проектов" and "1 project / 5 projects". */
export function plural(n: number, ru: [string, string, string], en: [string, string]): string {
  if (lang !== 'ru') {
    return `${n} ${n === 1 ? en[0] : en[1]}`;
  }
  const mod10 = n % 10;
  const mod100 = n % 100;
  const form = mod10 === 1 && mod100 !== 11 ? ru[0] : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? ru[1] : ru[2];
  return `${n} ${form}`;
}

export const projectsWord = (n: number): string => plural(n, ['проект', 'проекта', 'проектов'], ['project', 'projects']);
export const spacesWord = (n: number): string => plural(n, ['пространство', 'пространства', 'пространств'], ['space', 'spaces']);
