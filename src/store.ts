import { promises as fs, watch, type FSWatcher } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { hexToHsl, mutedColor } from './shared/colors';
import { defaultGroupIcon } from './shared/icons';
import { type Config, DEFAULT_SETTINGS, type Group, type Project, type Space, UNGROUPED } from './shared/types';

export const CONFIG_PATH = path.join(os.homedir(), '.config', 'custom-launcher', 'config.json');

export function emptyConfig(): Config {
  return { version: 2, spaces: [], groups: [], projects: [], hidden: [], settings: { ...DEFAULT_SETTINGS } };
}

/** Name for a space created from root folders: "~/Dev/rkb" -> "RKB". */
export function spaceNameFromRoots(roots: string[]): string {
  const base = path.basename(roots[0] ?? '') || 'Projects';
  return base.length <= 4 ? base.toUpperCase() : base.charAt(0).toUpperCase() + base.slice(1);
}

type RawConfig = Partial<Config> & { roots?: string[] };

export function normalize(raw: RawConfig): Config {
  const config = emptyConfig();
  config.spaces = Array.isArray(raw.spaces) ? raw.spaces : [];
  config.groups = Array.isArray(raw.groups) ? raw.groups : [];
  config.projects = Array.isArray(raw.projects) ? raw.projects : [];
  config.hidden = Array.isArray(raw.hidden) ? raw.hidden : [];
  config.settings = { ...DEFAULT_SETTINGS, ...(raw.settings ?? {}) };

  // v1 had a flat list of roots and no spaces: everything moves into one space.
  if (!config.spaces.length && (raw.roots?.length || config.projects.length || config.groups.length)) {
    const roots = raw.roots ?? [];
    config.spaces.push({ id: 'main', name: spaceNameFromRoots(roots), icon: 'codicon:rocket', roots });
  }
  const fallback = config.spaces[0]?.id;
  for (const g of config.groups) g.space ??= fallback!;
  for (const p of config.projects) {
    p.space ??= config.groups.find((g) => g.id === p.group)?.space ?? fallback!;
  }
  return config;
}

export async function loadConfig(): Promise<Config | undefined> {
  try {
    return normalize(JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8')));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
      return undefined;
    }
    throw e;
  }
}

export async function saveConfig(config: Config): Promise<void> {
  await fs.mkdir(path.dirname(CONFIG_PATH), { recursive: true });
  const tmp = `${CONFIG_PATH}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(config, null, 2) + '\n', 'utf8');
  await fs.rename(tmp, CONFIG_PATH);
}

/** Calls back when another window (or the user) changes the config file. */
export function watchConfig(onChange: () => void): FSWatcher | undefined {
  const dir = path.dirname(CONFIG_PATH);
  let timer: NodeJS.Timeout | undefined;
  try {
    return watch(dir, (_event, file) => {
      if (file && file.toString() !== path.basename(CONFIG_PATH)) {
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(onChange, 150);
    });
  } catch {
    return undefined;
  }
}

export function slug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9а-яё]+/gi, '-')
      .replace(/^-|-$/g, '') || 'group'
  );
}

export function uniqueId(name: string, taken: { id: string }[]): string {
  let id = slug(name);
  while (taken.some((t) => t.id === id) || id === UNGROUPED) {
    id += '-x';
  }
  return id;
}

export function ensureSpace(config: Config, name: string, roots: string[] = []): Space {
  const existing = config.spaces.find((s) => s.name === name);
  if (existing) {
    return existing;
  }
  const space: Space = { id: uniqueId(name, config.spaces), name, icon: 'codicon:rocket', roots };
  config.spaces.push(space);
  return space;
}

export function ensureGroup(config: Config, name: string, space: string): Group {
  const existing = config.groups.find((g) => g.space === space && (g.name === name || g.id === name));
  if (existing) {
    return existing;
  }
  const group: Group = { id: uniqueId(name, config.groups), space, name, icon: defaultGroupIcon(name) };
  config.groups.push(group);
  return group;
}

/** Suggests a muted color that follows the hue family of the group's existing projects. */
export function suggestColor(config: Config, groupId: string, spaceId?: string): string {
  const siblings = config.projects.filter((p) => p.group === groupId && (!spaceId || p.space === spaceId) && p.color);
  if (!siblings.length) {
    const used = config.projects.filter((p) => p.color).map((p) => hexToHsl(p.color!).h);
    const hue = [205, 125, 280, 40, 170, 330, 0, 75, 240].find((h) => used.every((u) => Math.abs(u - h) > 12)) ?? 205;
    return mutedColor(hue, 0);
  }
  const hues = siblings.map((p) => hexToHsl(p.color!).h);
  const max = Math.max(...hues);
  return mutedColor(max + 8, siblings.length);
}

export function upsertProject(config: Config, project: Project, originalPath?: string): void {
  const key = originalPath ?? project.path;
  const index = config.projects.findIndex((p) => p.path === key);
  if (index >= 0) {
    config.projects[index] = project;
  } else {
    config.projects.push(project);
  }
}
