import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { DiscoveredProject, ProjectInfo, ProjectKind, Space } from './shared/types';

export function expandHome(p: string): string {
  return p === '~' || p.startsWith('~/') ? path.join(os.homedir(), p.slice(1)) : p;
}

export function tildify(p: string): string {
  const home = os.homedir();
  return p === home || p.startsWith(home + path.sep) ? '~' + p.slice(home.length) : p;
}

async function exists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

/** Resolves the git dir for normal checkouts and worktrees (where .git is a file). */
async function gitDir(projectPath: string): Promise<string | undefined> {
  const dotGit = path.join(projectPath, '.git');
  try {
    const stat = await fs.stat(dotGit);
    if (stat.isDirectory()) {
      return dotGit;
    }
    const content = await fs.readFile(dotGit, 'utf8');
    const m = /^gitdir:\s*(.+)$/m.exec(content);
    return m ? path.resolve(projectPath, m[1].trim()) : undefined;
  } catch {
    return undefined;
  }
}

async function branch(projectPath: string): Promise<string | undefined> {
  const dir = await gitDir(projectPath);
  if (!dir) {
    return undefined;
  }
  try {
    const head = (await fs.readFile(path.join(dir, 'HEAD'), 'utf8')).trim();
    const m = /^ref: refs\/heads\/(.+)$/.exec(head);
    return m ? m[1] : head.slice(0, 8);
  } catch {
    return undefined;
  }
}

async function kinds(projectPath: string): Promise<ProjectKind[]> {
  let entries: string[] = [];
  try {
    entries = await fs.readdir(projectPath);
  } catch {
    return [];
  }
  const has = (name: string): boolean => entries.includes(name);
  const out: ProjectKind[] = [];
  if (has('pyproject.toml') || has('setup.py') || has('requirements.txt')) out.push('python');
  if (has('package.json')) out.push('node');
  if (has('Chart.yaml')) out.push('helm');
  if (entries.some((e) => e.endsWith('.tf'))) out.push('terraform');
  if (has('Dockerfile')) out.push('docker');
  return out;
}

export async function projectInfo(projectPath: string): Promise<ProjectInfo> {
  const ok = await exists(projectPath);
  return {
    path: projectPath,
    exists: ok,
    branch: ok ? await branch(projectPath) : undefined,
    kinds: ok ? await kinds(projectPath) : [],
  };
}

/** Git repositories (including worktrees) directly inside each space root. */
export async function discover(spaces: Space[]): Promise<DiscoveredProject[]> {
  const found: DiscoveredProject[] = [];
  const seen = new Set<string>();
  for (const space of spaces) for (const root of space.roots) {
    const dir = expandHome(root);
    let entries: import('node:fs').Dirent[] = [];
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) {
        continue;
      }
      const full = path.join(dir, entry.name);
      if (!seen.has(full) && (await gitDir(full))) {
        seen.add(full);
        found.push({ path: full, name: entry.name, space: space.id, kinds: await kinds(full) });
      }
    }
  }
  return found.sort((a, b) => a.name.localeCompare(b.name));
}
