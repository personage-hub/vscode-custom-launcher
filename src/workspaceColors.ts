import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { promisify } from 'node:util';
import { applyEdits, type FormattingOptions, modify, parse } from 'jsonc-parser';
import { colorCustomizations, type ColorSettings, MANAGED_KEYS } from './shared/colors';

const run = promisify(execFile);
const SETTINGS_REL = path.join('.vscode', 'settings.json');
const LEGACY_KEYS = ['peacock.color', 'peacock.remoteColor'];

function detectFormatting(text: string): FormattingOptions {
  const indent = /^([ \t]+)"/m.exec(text)?.[1];
  if (indent?.startsWith('\t')) {
    return { insertSpaces: false, tabSize: 4, eol: '\n' };
  }
  return { insertSpaces: true, tabSize: indent?.length || 4, eol: '\n' };
}

/**
 * Pure transformation of settings.json text: replaces the managed color keys and keeps
 * every other key, comment and formatting intact.
 */
export function updateSettingsText(text: string, colors: Record<string, string>): string {
  const source = text.trim() ? text : '{}\n';
  const formattingOptions = detectFormatting(source);
  const current = parse(source, [], { allowTrailingComma: true }) ?? {};
  const existing: Record<string, unknown> = current['workbench.colorCustomizations'] ?? {};

  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(existing)) {
    if (!MANAGED_KEYS.has(key)) {
      next[key] = value;
    }
  }
  Object.assign(next, colors);

  let out = source;
  const set = (key: string, value: unknown): void => {
    out = applyEdits(out, modify(out, [key], value, { formattingOptions }));
  };
  set('workbench.colorCustomizations', Object.keys(next).length ? next : undefined);
  for (const key of LEGACY_KEYS) {
    if (key in current) {
      set(key, undefined);
    }
  }
  return out.endsWith('\n') ? out : out + '\n';
}

async function readText(file: string): Promise<string | undefined> {
  try {
    return await fs.readFile(file, 'utf8');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
      return undefined;
    }
    throw e;
  }
}

/** Keeps .vscode/settings.json out of git without touching tracked files. */
async function ensureExcluded(projectPath: string): Promise<void> {
  try {
    await run('git', ['-C', projectPath, 'check-ignore', '-q', SETTINGS_REL]);
    return; // already ignored
  } catch (e) {
    if ((e as { code?: number }).code !== 1) {
      return; // not a git repository or git missing
    }
  }
  try {
    const { stdout: tracked } = await run('git', ['-C', projectPath, 'ls-files', SETTINGS_REL]);
    if (tracked.trim()) {
      return; // tracked file: excluding would not help, leave it to the user
    }
    const { stdout } = await run('git', ['-C', projectPath, 'rev-parse', '--git-path', 'info/exclude']);
    const excludeFile = path.resolve(projectPath, stdout.trim());
    const content = (await readText(excludeFile)) ?? '';
    if (!content.split('\n').includes('.vscode/settings.json')) {
      await fs.mkdir(path.dirname(excludeFile), { recursive: true });
      await fs.appendFile(excludeFile, `${content && !content.endsWith('\n') ? '\n' : ''}.vscode/settings.json\n`);
    }
  } catch {
    // best effort
  }
}

export async function applyProjectColors(
  projectPath: string,
  color: string | undefined,
  settings: ColorSettings,
): Promise<boolean> {
  const file = path.join(projectPath, SETTINGS_REL);
  const before = await readText(file);
  const colors = colorCustomizations(color, settings);
  if (before === undefined && !Object.keys(colors).length) {
    return false;
  }
  const after = updateSettingsText(before ?? '', colors);
  if (after === before) {
    return false;
  }
  if (before === undefined) {
    await ensureExcluded(projectPath);
    await fs.mkdir(path.dirname(file), { recursive: true });
  }
  await fs.writeFile(file, after, 'utf8');
  return true;
}

export async function readLegacyColor(projectPath: string): Promise<string | undefined> {
  const text = await readText(path.join(projectPath, SETTINGS_REL));
  if (!text) {
    return undefined;
  }
  const value = parse(text, [], { allowTrailingComma: true })?.['peacock.color'];
  return typeof value === 'string' ? value : undefined;
}
