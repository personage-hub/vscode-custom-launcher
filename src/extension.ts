import * as path from 'node:path';
import * as vscode from 'vscode';
import { discover, expandHome, projectInfo, tildify } from './discovery';
import { importLegacy } from './legacy';
import { setLanguage, t } from './shared/i18n';
import { defaultIcon, parseIcon } from './shared/icons';
import {
  type Config,
  type Project,
  type State,
  type ToExtension,
  type ToWebview,
  UNGROUPED,
  type ViewMode,
} from './shared/types';
import { CONFIG_PATH, emptyConfig, loadConfig, saveConfig, suggestColor, upsertProject, watchConfig } from './store';
import { applyProjectColors } from './workspaceColors';

const codiconText = (icon: string | undefined): string => {
  const parsed = parseIcon(icon);
  return parsed.kind === 'codicon' ? `$(${parsed.value})` : parsed.value;
};

function move<T>(list: T[], index: number, delta: number): boolean {
  const to = index + delta;
  if (index < 0 || to < 0 || to >= list.length) {
    return false;
  }
  const [item] = list.splice(index, 1);
  list.splice(to, 0, item);
  return true;
}

class Launcher implements vscode.WebviewViewProvider {
  private config: Config = emptyConfig();
  private state?: State;
  private readonly views = new Set<vscode.Webview>();
  private panel?: vscode.WebviewPanel;
  private spotlight?: vscode.WebviewPanel;
  private pendingEdit?: string;
  private readonly statusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 1000);
  private selfWrite = 0;

  constructor(private readonly context: vscode.ExtensionContext) {
    this.statusItem.command = 'customLauncher.openDashboard';
    context.subscriptions.push(this.statusItem);
  }

  // ---------------------------------------------------------------- lifecycle

  async init(): Promise<void> {
    const loaded = await loadConfig();
    if (loaded) {
      this.config = loaded;
      if (loaded.version !== 2 || !loaded.spaces.length) {
        await this.persist();
      }
    } else {
      this.config = await importLegacy(this.context.globalStorageUri.fsPath);
      await this.persist();
      if (this.config.projects.length) {
        await this.applyAll(false);
        void vscode.window.showInformationMessage(
          `Launcher: imported ${this.config.projects.length} projects from Project Manager and Peacock.`,
        );
      }
    }
    const watcher = watchConfig(() => void this.onExternalChange());
    if (watcher) {
      this.context.subscriptions.push({ dispose: () => watcher.close() });
    }
    await this.refresh();
  }

  private async onExternalChange(): Promise<void> {
    if (Date.now() - this.selfWrite < 1000) {
      return;
    }
    const loaded = await loadConfig();
    if (loaded) {
      this.config = loaded;
      await this.refresh();
    }
  }

  private async persist(): Promise<void> {
    this.selfWrite = Date.now();
    this.config.version = 2;
    await saveConfig(this.config);
  }

  private currentPath(): string | undefined {
    return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  }

  async refresh(): Promise<void> {
    const info: State['info'] = {};
    await Promise.all(this.config.projects.map(async (p) => (info[p.path] = await projectInfo(p.path))));
    const known = new Set(this.config.projects.map((p) => p.path));
    const hidden = new Set(this.config.hidden);
    const discovered = (await discover(this.config.spaces)).filter((d) => !known.has(d.path) && !hidden.has(d.path));
    this.state = { config: this.config, info, discovered, current: this.currentPath(), configPath: tildify(CONFIG_PATH) };
    this.updateStatus();
    this.broadcast({ type: 'state', state: this.state });
  }

  private updateStatus(): void {
    const current = this.config.projects.find((p) => p.path === this.currentPath());
    if (!current) {
      this.statusItem.text = '$(rocket) Launcher';
      this.statusItem.tooltip = 'Open Launcher dashboard';
    } else {
      const space = this.config.spaces.find((s) => s.id === current.space)?.name;
      const group = this.config.groups.find((g) => g.id === current.group)?.name;
      this.statusItem.text = `${codiconText(current.icon)} ${current.name}`;
      this.statusItem.tooltip = `${[space, group].filter(Boolean).join(' · ')}\n${tildify(current.path)}\nOpen Launcher`;
    }
    this.statusItem.show();
  }

  private broadcast(message: ToWebview): void {
    for (const view of this.views) {
      void view.postMessage(message);
    }
  }

  // ---------------------------------------------------------------- colors

  private async applyProject(project: Project | undefined, projectPath?: string): Promise<void> {
    const target = project?.path ?? projectPath;
    if (!target) {
      return;
    }
    try {
      await applyProjectColors(target, project?.color, this.config.settings);
    } catch (e) {
      void vscode.window.showWarningMessage(`Launcher: cannot write colors for ${tildify(target)}: ${String(e)}`);
    }
  }

  async applyAll(withProgress = true): Promise<void> {
    const work = async (): Promise<void> => {
      for (const project of this.config.projects) {
        await this.applyProject(project);
      }
    };
    if (withProgress) {
      await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: 'Launcher: applying colors…' },
        work,
      );
    } else {
      await work();
    }
  }

  // ---------------------------------------------------------------- actions

  private async open(projectPath: string, newWindow: boolean): Promise<void> {
    const project = this.config.projects.find((p) => p.path === projectPath);
    if (project) {
      project.lastOpened = Date.now();
      await this.persist();
    }
    this.spotlight?.dispose();
    if (!newWindow && projectPath === this.currentPath()) {
      return;
    }
    await vscode.commands.executeCommand('vscode.openFolder', vscode.Uri.file(projectPath), {
      forceNewWindow: newWindow,
    });
  }

  private newProject(projectPath: string, space: string, group: string): Project {
    const name = path.basename(projectPath);
    const kinds = this.state?.discovered.find((d) => d.path === projectPath)?.kinds ?? [];
    return {
      path: projectPath,
      name,
      space,
      group,
      icon: defaultIcon(name, kinds),
      color: suggestColor(this.config, group, space),
    };
  }

  private async handle(message: ToExtension, webview: vscode.Webview): Promise<void> {
    const c = this.config;
    switch (message.type) {
      case 'ready':
        if (this.state) {
          void webview.postMessage({ type: 'state', state: this.state } satisfies ToWebview);
        }
        if (this.pendingEdit && webview === this.panel?.webview) {
          void webview.postMessage({ type: 'edit', path: this.pendingEdit } satisfies ToWebview);
          this.pendingEdit = undefined;
        }
        return;
      case 'open':
        return this.open(message.path, message.newWindow);
      case 'reveal':
        await vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(message.path));
        return;
      case 'openDashboard':
        this.spotlight?.dispose();
        return this.openDashboard(message.edit);
      case 'openSpotlight':
        return this.openSpotlight();
      case 'closeSpotlight':
        this.spotlight?.dispose();
        return;
      case 'editConfig':
        await vscode.window.showTextDocument(vscode.Uri.file(CONFIG_PATH));
        return;
      case 'pickRoot': {
        const picked = await vscode.window.showOpenDialog({
          canSelectFolders: true,
          canSelectFiles: false,
          canSelectMany: true,
          openLabel: 'Add root folder',
        });
        void webview.postMessage({
          type: 'pickedRoot',
          requestId: message.requestId,
          roots: (picked ?? []).map((u) => tildify(u.fsPath)),
        } satisfies ToWebview);
        return;
      }
      case 'saveProject': {
        const project = { ...message.project, path: expandHome(message.project.path) };
        upsertProject(c, project, message.originalPath);
        c.hidden = c.hidden.filter((h) => h !== project.path);
        await this.persist();
        await this.applyProject(project);
        break;
      }
      case 'removeProject':
        c.projects = c.projects.filter((p) => p.path !== message.path);
        await this.persist();
        if (message.clearColors) {
          await this.applyProject(undefined, message.path);
        }
        break;
      case 'hideProject':
        c.hidden = [...new Set([...c.hidden, message.path])];
        c.projects = c.projects.filter((p) => p.path !== message.path);
        await this.persist();
        break;
      case 'unhideProject':
        c.hidden = c.hidden.filter((h) => h !== message.path);
        await this.persist();
        break;
      case 'moveProject': {
        let project = c.projects.find((p) => p.path === message.path);
        const isNew = !project;
        project ??= this.newProject(message.path, message.space, message.group);
        c.projects = c.projects.filter((p) => p !== project);
        project.space = message.space;
        project.group = message.group;
        const index = message.before ? c.projects.findIndex((p) => p.path === message.before) : -1;
        c.projects.splice(index >= 0 ? index : c.projects.length, 0, project);
        await this.persist();
        if (isNew) {
          await this.applyProject(project);
        }
        break;
      }
      case 'saveGroup': {
        const index = c.groups.findIndex((g) => g.id === message.group.id);
        if (index >= 0) {
          c.groups[index] = message.group;
        } else {
          c.groups.push(message.group);
        }
        await this.persist();
        break;
      }
      case 'deleteGroup':
        c.groups = c.groups.filter((g) => g.id !== message.id);
        for (const p of c.projects.filter((p) => p.group === message.id)) {
          p.group = UNGROUPED;
        }
        await this.persist();
        break;
      case 'moveGroup': {
        // Move within the same space: find the neighbour of the same space.
        const group = c.groups.find((g) => g.id === message.id);
        const siblings = c.groups.filter((g) => g.space === group?.space);
        const from = siblings.findIndex((g) => g.id === message.id);
        if (group && move(siblings, from, message.delta)) {
          c.groups = [...c.groups.filter((g) => g.space !== group.space), ...siblings];
          await this.persist();
        }
        break;
      }
      case 'toggleGroup': {
        const group = c.groups.find((g) => g.id === message.id);
        if (group) {
          group.collapsed = !group.collapsed;
          await this.persist();
        }
        break;
      }
      case 'saveSpace': {
        const index = c.spaces.findIndex((s) => s.id === message.space.id);
        if (index >= 0) {
          c.spaces[index] = message.space;
        } else {
          c.spaces.push(message.space);
        }
        await this.persist();
        break;
      }
      case 'deleteSpace': {
        const removed = c.projects.filter((p) => p.space === message.id);
        c.spaces = c.spaces.filter((s) => s.id !== message.id);
        c.groups = c.groups.filter((g) => g.space !== message.id);
        c.projects = c.projects.filter((p) => p.space !== message.id);
        await this.persist();
        for (const p of removed) {
          await this.applyProject(undefined, p.path);
        }
        break;
      }
      case 'moveSpace':
        if (move(c.spaces, c.spaces.findIndex((s) => s.id === message.id), message.delta)) {
          await this.persist();
        }
        break;
      case 'saveSettings': {
        const colorKey = (s = c.settings) => JSON.stringify([s.colorWindowChrome, s.tintBackgrounds, s.tintStrength]);
        const before = colorKey();
        c.settings = message.settings;
        await this.persist();
        if (before !== colorKey()) {
          await this.applyAll();
        }
        break;
      }
      case 'rescan':
        break;
    }
    await this.refresh();
  }

  // ---------------------------------------------------------------- webviews

  private html(webview: vscode.Webview, mode: ViewMode): string {
    const asset = (file: string): vscode.Uri =>
      webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, 'dist', file));
    const nonce = Array.from({ length: 32 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
    return `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; font-src ${webview.cspSource}; img-src ${webview.cspSource} data:; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link href="${asset('codicon.css')}" rel="stylesheet">
<link href="${asset('webview.css')}" rel="stylesheet">
</head>
<body class="mode-${mode}">
<div id="app"></div>
<script nonce="${nonce}">window.LAUNCHER_MODE = ${JSON.stringify(mode)}; window.LAUNCHER_LANG = ${JSON.stringify(vscode.env.language)};</script>
<script nonce="${nonce}" src="${asset('webview.js')}"></script>
</body>
</html>`;
  }

  private attach(webview: vscode.Webview, mode: ViewMode, disposables: vscode.Disposable[]): void {
    webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, 'dist')],
    };
    webview.html = this.html(webview, mode);
    this.views.add(webview);
    disposables.push(webview.onDidReceiveMessage((m: ToExtension) => void this.handle(m, webview)));
  }

  resolveWebviewView(view: vscode.WebviewView): void {
    const disposables: vscode.Disposable[] = [];
    this.attach(view.webview, 'sidebar', disposables);
    view.onDidDispose(() => {
      this.views.delete(view.webview);
      disposables.forEach((d) => d.dispose());
    });
  }

  private createPanel(mode: ViewMode, title: string, retain: boolean): vscode.WebviewPanel {
    const panel = vscode.window.createWebviewPanel(`customLauncher.${mode}`, title, vscode.ViewColumn.Active, {
      retainContextWhenHidden: retain,
    });
    panel.iconPath = vscode.Uri.joinPath(this.context.extensionUri, 'media', 'launcher.svg');
    const disposables: vscode.Disposable[] = [];
    this.attach(panel.webview, mode, disposables);
    panel.onDidDispose(() => {
      this.views.delete(panel.webview);
      disposables.forEach((d) => d.dispose());
    });
    return panel;
  }

  openDashboard(edit?: string): void {
    if (this.panel) {
      this.panel.reveal();
      if (edit) {
        void this.panel.webview.postMessage({ type: 'edit', path: edit } satisfies ToWebview);
      }
      return;
    }
    this.pendingEdit = edit;
    this.panel = this.createPanel('dashboard', 'Launcher', true);
    this.panel.onDidDispose(() => (this.panel = undefined));
  }

  async openSpotlight(): Promise<void> {
    if (this.spotlight) {
      this.spotlight.reveal();
      void this.spotlight.webview.postMessage({ type: 'focusSearch' } satisfies ToWebview);
      return;
    }
    const panel = this.createPanel('spotlight', 'Launcher', false);
    this.spotlight = panel;
    panel.onDidDispose(() => {
      if (this.spotlight === panel) this.spotlight = undefined;
    });
    if (this.config.settings.spotlightWindow === 'floating') {
      try {
        await vscode.commands.executeCommand('workbench.action.moveEditorToNewWindow');
      } catch {
        // Older VS Code without auxiliary windows: stay as a tab.
      }
    }
  }

  async hotkey(): Promise<void> {
    if (this.config.settings.hotkey === 'quickpick') {
      return this.quickOpen();
    }
    return this.openSpotlight();
  }

  async quickOpen(): Promise<void> {
    type Item = vscode.QuickPickItem & { path?: string };
    const items: Item[] = [];
    const multiSpace = this.config.spaces.length > 1;
    for (const space of this.config.spaces) {
      const groups = [
        ...this.config.groups.filter((g) => g.space === space.id),
        { id: UNGROUPED, space: space.id, name: t('Без группы'), icon: '' },
      ];
      for (const group of groups) {
        const projects = this.config.projects.filter(
          (p) =>
            p.space === space.id &&
            (group.id === UNGROUPED ? !groups.some((g) => g.id !== UNGROUPED && g.id === p.group) : p.group === group.id),
        );
        if (!projects.length) {
          continue;
        }
        items.push({
          label: multiSpace ? `${space.name} · ${group.name}` : group.name,
          kind: vscode.QuickPickItemKind.Separator,
        });
        for (const p of projects) {
          const branch = this.state?.info[p.path]?.branch;
          items.push({
            label: `${codiconText(p.icon)} ${p.name}`,
            description: tildify(p.path),
            detail: branch ? `$(git-branch) ${branch}` : undefined,
            path: p.path,
            buttons: [{ iconPath: new vscode.ThemeIcon('window'), tooltip: 'Open in current window' }],
          });
        }
      }
    }
    const pick = vscode.window.createQuickPick<Item>();
    pick.items = items;
    pick.placeholder = 'Open project in a new window';
    pick.matchOnDescription = true;
    pick.onDidAccept(() => {
      const p = pick.selectedItems[0]?.path;
      pick.hide();
      if (p) void this.open(p, true);
    });
    pick.onDidTriggerItemButton((e) => {
      pick.hide();
      if (e.item.path) void this.open(e.item.path, false);
    });
    pick.onDidHide(() => pick.dispose());
    pick.show();
  }

  async importLegacyCommand(): Promise<void> {
    const answer = await vscode.window.showWarningMessage(
      'Replace the Launcher config with groups from Project Manager and colors from Peacock?',
      { modal: true },
      'Replace',
    );
    if (answer !== 'Replace') {
      return;
    }
    this.config = await importLegacy(this.context.globalStorageUri.fsPath);
    await this.persist();
    await this.applyAll();
    await this.refresh();
  }
}

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  setLanguage(vscode.env.language);
  const launcher = new Launcher(context);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('customLauncher.sidebar', launcher, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    vscode.commands.registerCommand('customLauncher.openDashboard', () => launcher.openDashboard()),
    vscode.commands.registerCommand('customLauncher.spotlight', () => launcher.openSpotlight()),
    vscode.commands.registerCommand('customLauncher.hotkey', () => launcher.hotkey()),
    vscode.commands.registerCommand('customLauncher.quickOpen', () => launcher.quickOpen()),
    vscode.commands.registerCommand('customLauncher.rescan', () => launcher.refresh()),
    vscode.commands.registerCommand('customLauncher.applyAll', () => launcher.applyAll()),
    vscode.commands.registerCommand('customLauncher.editConfig', () =>
      vscode.window.showTextDocument(vscode.Uri.file(CONFIG_PATH)),
    ),
    vscode.commands.registerCommand('customLauncher.importLegacy', () => launcher.importLegacyCommand()),
  );
  await launcher.init();
}

export function deactivate(): void {}
