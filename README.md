<p align="center">
  <img src="media/icon.png" width="112" alt="Custom Launcher icon">
</p>

<h1 align="center">Custom Launcher</h1>

<p align="center">
  <b>A beautiful home for all your repositories in VS Code.</b><br>
  Spaces, groups and big icons, a Spotlight-style switcher, and a calm color identity for every window.
</p>

<p align="center">
  <a href="https://github.com/personage-hub/vscode-custom-launcher/actions/workflows/ci.yml"><img src="https://github.com/personage-hub/vscode-custom-launcher/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/personage-hub/vscode-custom-launcher/releases/latest"><img src="https://img.shields.io/github/v/release/personage-hub/vscode-custom-launcher?label=download&color=3a5664" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/VS%20Code-%E2%89%A51.95-423357" alt="VS Code 1.95+">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-485733" alt="MIT license"></a>
</p>

<p align="center">
  <img src="media/screenshots/dashboard.png" alt="Dashboard" width="900">
</p>

---

If you work with a dozen microservices — or three products with a dozen microservices each — you know the
drill: `File → Open Recent`, scroll, squint, open the wrong `api`, and then wonder which of six identical
dark windows you are typing into.

**Custom Launcher** fixes both halves of that problem. It gives your repositories a proper home with big,
recognizable cards, and gives every project window its own muted color so you always know where you are.

## Highlights

- 🚀 **Spotlight** — hit <kbd>⌘</kbd> <kbd>⌥</kbd> <kbd>O</kbd>, type two letters, press <kbd>Enter</kbd>.
  Recent projects first, keyboard navigation everywhere, drag and drop to reorganize.
- 🗂 **Spaces and groups** — keep *Acme Shop*, *Orbit* and your side projects apart; inside each space,
  group repositories into Services, Web, Libraries — whatever fits.
- 🎨 **Window colors that don't shout** — title bar, activity bar and status bar get the project color,
  and the editor, file tree and terminal get a *subtle tint* of it. Muted by design.
- 🧩 **Big icons** — 500+ VS Code codicons or any emoji, with a live preview of the resulting window.
- 🔎 **Auto-discovery** — point a space at a root folder; new git repositories (worktrees included)
  show up automatically.
- 🪟 **One click, new window** — every card opens its project in a separate window.
- 🌍 **English and Russian UI**, picked from your VS Code display language.

## A closer look

### Spotlight

A big, keyboard-first switcher. Open it with <kbd>⌘</kbd> <kbd>⌥</kbd> <kbd>O</kbd> as a tab or as a
floating window.

<img src="media/screenshots/spotlight.png" alt="Spotlight" width="900">

| Key | Action |
| --- | --- |
| *type anything* | filter by name, path, group or space |
| <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> | move between tiles |
| <kbd>Enter</kbd> | open in a new window |
| <kbd>⌘</kbd> <kbd>Enter</kbd> | open in this window |
| <kbd>Esc</kbd> | clear the search, then close |
| *drag a tile* | reorder, move to another group, or drop on a space pill |

### Make every project recognizable

Pick a color from suggestions that match the group, from a muted palette, or tune hue, saturation and
lightness by hand. The preview shows exactly what the window will look like.

<img src="media/screenshots/editor.png" alt="Project editor" width="900">

### Spaces

Each space has its own root folders, groups, icon and accent color. Look at one space at a time, or at
all of them together.

<img src="media/screenshots/spaces.png" alt="All spaces" width="900">

### Sidebar and settings

<table>
  <tr>
    <td width="26%"><img src="media/screenshots/sidebar.png" alt="Sidebar"></td>
    <td><img src="media/screenshots/settings.png" alt="Settings"></td>
  </tr>
</table>

## Install

1. Download `custom-launcher.vsix` from the
   [latest release](https://github.com/personage-hub/vscode-custom-launcher/releases/latest).
2. Install it:

   ```bash
   code --install-extension custom-launcher.vsix
   ```

   or in VS Code: **Extensions** → **…** → **Install from VSIX…**
3. Reload the window. A new **Launcher** icon appears in the Activity Bar, and the status bar shows the
   current project.

## Quick start

1. Open the dashboard: click **Launcher** in the status bar or run **Launcher: Open Dashboard**.
2. Press **+** next to the space pills, name the space and add a root folder such as `~/Code/acme`.
3. Your repositories appear under **New repositories**. Drag them into groups (create one with **+ Group**)
   or press **+** on a card.
4. Hover a card and press ✏️ to pick an icon and a color.
5. From now on: <kbd>⌘</kbd> <kbd>⌥</kbd> <kbd>O</kbd>.

## How colors are applied

When you save a project, Custom Launcher writes `workbench.colorCustomizations` into
`<project>/.vscode/settings.json`:

- **window chrome** — title bar, activity bar, status bar (and their foregrounds, picked for contrast);
- **background tint** — editor, tabs, breadcrumbs, side bar, panel and terminal keep the lightness of the
  Dark Modern theme and get a little of the project hue. Strength is adjustable in Settings.

Everything else in that file — your own keys and comments — stays untouched. If git does not ignore
`.vscode/settings.json` yet, the file is added to the repository's local `.git/info/exclude`, so colors
never end up in a commit.

## Configuration

All data lives in a single human-readable file shared by every VS Code window:

```text
~/.config/custom-launcher/config.json
```

Open it with **Launcher: Open Config File**. Changes made in one window appear in all others instantly.

| Command | Description |
| --- | --- |
| `Launcher: Spotlight` | Open the Spotlight switcher |
| `Launcher: Open Dashboard` | Open the dashboard |
| `Launcher: Open Project in New Window` | Compact quick pick list |
| `Launcher: Rescan Root Folders` | Look for new repositories |
| `Launcher: Reapply Colors to All Projects` | Rewrite colors after manual edits |
| `Launcher: Import from Project Manager and Peacock` | Migrate an existing setup |

In Settings you can choose what <kbd>⌘</kbd> <kbd>⌥</kbd> <kbd>O</kbd> opens (Spotlight or the compact
list) and whether Spotlight appears as a tab or a floating window.

## Coming from Project Manager and Peacock?

On first start Custom Launcher imports your
[Project Manager](https://marketplace.visualstudio.com/items?itemName=alefragnani.project-manager)
favorites (the first tag becomes the group; numeric prefixes like `1 Services` define the order) and your
[Peacock](https://marketplace.visualstudio.com/items?itemName=johnpapa.vscode-peacock) colors.

> [!IMPORTANT]
> Uninstall Peacock after the import. Both extensions write the same color keys, and Peacock removes
> them when it no longer sees its own `peacock.color` setting.

## Development

```bash
npm install
npm run watch        # rebuild on change; press F5 in VS Code to launch an Extension Host
npm test             # unit tests
npm run package      # dist/custom-launcher.vsix
```

The UI is a plain TypeScript webview without frameworks. `dev/preview.html` renders it in a regular
browser with a stubbed VS Code API and fictional data from `dev/demo-state.js` — handy for design work and
screenshots:

```bash
npm run build && python3 -m http.server 8765
# open http://localhost:8765/dev/preview.html?mode=dashboard   (also: spotlight, sidebar)
```

## License

[MIT](LICENSE) © Alexander Niyazov
