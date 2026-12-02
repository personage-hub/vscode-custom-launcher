import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { expandHome, projectInfo, tildify } from './discovery';
import { defaultIcon } from './shared/icons';
import type { Config } from './shared/types';
import { emptyConfig, ensureGroup, ensureSpace, spaceNameFromRoots, suggestColor } from './store';
import { readLegacyColor } from './workspaceColors';

interface PmProject {
  name: string;
  rootPath: string;
  tags?: string[];
  enabled?: boolean;
}

/** Builds a config from Project Manager favorites/tags and Peacock colors, if present. */
export async function importLegacy(globalStorageDir: string, fallbackRoots: string[] = []): Promise<Config> {
  const config = emptyConfig();
  const pmFile = path.join(path.dirname(globalStorageDir), 'alefragnani.project-manager', 'projects.json');

  let pm: PmProject[] = [];
  try {
    pm = JSON.parse(await fs.readFile(pmFile, 'utf8'));
  } catch {
    pm = [];
  }

  // Numbered tags ("1 Services") define the group order.
  const order = (tag?: string): number => Number(/^(\d+)\s/.exec(tag ?? '')?.[1] ?? Number.MAX_SAFE_INTEGER);
  const tags = [...new Set(pm.map((p) => p.tags?.[0]))].sort((a, b) => order(a) - order(b));
  const projects = pm.filter((p) => p.enabled !== false && p.rootPath);
  const parents = [...new Set(projects.map((p) => path.dirname(expandHome(p.rootPath))))].map(tildify);
  const roots = [...new Set([...parents, ...fallbackRoots])];
  const space = ensureSpace(config, spaceNameFromRoots(roots), roots);
  for (const tag of tags) {
    ensureGroup(config, tag?.replace(/^\d+\s+/, '') ?? 'Projects', space.id);
  }

  for (const item of projects) {
    const projectPath = expandHome(item.rootPath);
    const tag = item.tags?.[0]?.replace(/^\d+\s+/, '') ?? 'Projects';
    const group = ensureGroup(config, tag, space.id);
    const info = await projectInfo(projectPath);
    config.projects.push({
      path: projectPath,
      name: item.name || path.basename(projectPath),
      space: space.id,
      group: group.id,
      icon: defaultIcon(item.name || path.basename(projectPath), info.kinds),
      color: await readLegacyColor(projectPath),
    });
  }

  for (const project of config.projects) {
    project.color ??= suggestColor(config, project.group);
  }
  return config;
}
