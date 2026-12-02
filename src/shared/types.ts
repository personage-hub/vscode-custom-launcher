import type { ColorSettings } from './colors';

/** "codicon:<name>" or "emoji:<char>" */
export type Icon = string;

/** Top level: one product / set of repositories, e.g. "Acme". */
export interface Space {
  id: string;
  name: string;
  icon: Icon;
  color?: string;
  roots: string[];
}

export interface Project {
  path: string;
  name: string;
  space: string;
  group: string;
  color?: string;
  icon?: Icon;
  lastOpened?: number;
}

export interface Group {
  id: string;
  space: string;
  name: string;
  icon: Icon;
  collapsed?: boolean;
}

export interface Settings extends ColorSettings {
  cardSize: 'compact' | 'comfortable' | 'large';
  /** What Cmd+Alt+O opens. */
  hotkey: 'spotlight' | 'quickpick';
  /** How Spotlight is shown: as an editor tab or in a separate floating window. */
  spotlightWindow: 'tab' | 'floating';
}

export interface Config {
  version: 2;
  spaces: Space[];
  groups: Group[];
  projects: Project[];
  /** Discovered repositories the user chose not to show. */
  hidden: string[];
  settings: Settings;
}

export type ProjectKind = 'python' | 'node' | 'helm' | 'docker' | 'terraform';

export interface ProjectInfo {
  path: string;
  exists: boolean;
  branch?: string;
  kinds: ProjectKind[];
}

export interface DiscoveredProject {
  path: string;
  name: string;
  space: string;
  kinds: ProjectKind[];
}

export interface State {
  config: Config;
  info: Record<string, ProjectInfo>;
  discovered: DiscoveredProject[];
  current?: string;
  configPath: string;
}

export type ViewMode = 'sidebar' | 'dashboard' | 'spotlight';

export type ToExtension =
  | { type: 'ready' }
  | { type: 'open'; path: string; newWindow: boolean }
  | { type: 'reveal'; path: string }
  | { type: 'openDashboard'; edit?: string }
  | { type: 'openSpotlight' }
  | { type: 'closeSpotlight' }
  | { type: 'saveProject'; originalPath?: string; project: Project }
  | { type: 'removeProject'; path: string; clearColors: boolean }
  | { type: 'hideProject'; path: string }
  | { type: 'unhideProject'; path: string }
  | { type: 'moveProject'; path: string; space: string; group: string; before?: string }
  | { type: 'saveGroup'; group: Group }
  | { type: 'deleteGroup'; id: string }
  | { type: 'moveGroup'; id: string; delta: number }
  | { type: 'toggleGroup'; id: string }
  | { type: 'saveSpace'; space: Space }
  | { type: 'deleteSpace'; id: string }
  | { type: 'moveSpace'; id: string; delta: number }
  | { type: 'saveSettings'; settings: Settings }
  | { type: 'pickRoot'; requestId: string }
  | { type: 'rescan' }
  | { type: 'editConfig' };

export type ToWebview =
  | { type: 'state'; state: State }
  | { type: 'edit'; path: string }
  | { type: 'pickedRoot'; requestId: string; roots: string[] }
  | { type: 'focusSearch' };

export const UNGROUPED = '__ungrouped__';
export const ALL_SPACES = '__all__';

export const DEFAULT_SETTINGS: Settings = {
  colorWindowChrome: true,
  tintBackgrounds: true,
  tintStrength: 0.22,
  cardSize: 'comfortable',
  hotkey: 'spotlight',
  spotlightWindow: 'tab',
};
