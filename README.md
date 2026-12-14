# Ignition Liftoff

A desktop client for [Rocket.Chat](https://www.rocket.chat) that shows several rooms and threads side by side in panes. It is built on the Rocket.Chat desktop app and ships its own copy of the Rocket.Chat web client with a pane workspace added.

![Four rooms in three panes](docs/images/panes.png)

Website, with a demo video and a usage guide: https://starsong-consulting.github.io/ignition-liftoff/

It works with Rocket.Chat servers running **version 8.9 or newer**. The bundled client is based on Rocket.Chat 9.0.

Ignition Liftoff installs next to the stock Rocket.Chat app. It has its own app ID, settings folder and `ignition-liftoff://` links, and it never updates itself.

## Download

Get the latest build from [Releases](https://github.com/starsong-consulting/ignition-liftoff/releases/latest).

| Platform | Files                                                       |
| -------- | ----------------------------------------------------------- |
| macOS    | `.dmg` or `.zip`, for Apple silicon (arm64) and Intel (x64) |
| Windows  | Installer (`.exe`) or portable `.zip`                       |
| Linux    | `.AppImage` (x64)                                           |

The builds are not signed yet:

- **macOS:** after moving the app to Applications, run `xattr -dr com.apple.quarantine "/Applications/Ignition Liftoff.app"` once, or macOS reports it as damaged.
- **Windows:** SmartScreen warns about an unknown publisher. Choose **More info**, then **Run anyway**.

## Panes

Every room you open lives in a pane. A pane has a tab bar, and each tab is a room or a thread. Panes sit next to or above each other. Resize them by dragging the line between them, or focus the line and use the arrow keys.

The pane with focus has a blue line on its active tab, and the address and keyboard shortcuts follow that pane. Tabs show unread counts, and the count turns red when you are mentioned.

The layout is saved per user, so it comes back after a restart.

### Opening rooms

You choose where a room goes when you click it in the sidebar or follow a link to it. Open the **⋮** menu of any pane and pick a mode under **Open rooms**:

- **As a new tab** (default): adds the room as a tab of the focused pane.
- **In a new pane**: opens it in a new pane to the right of the focused one.
- **In place of the current room**: replaces the room the focused pane shows, like the stock client.

A room that is already open just gets focus.

![The pane menu with the open modes](docs/images/pane-menu.png)

### Drag and drop

Drag a room from the sidebar, a tab, a room's header or a **View thread** button, and drop it:

- on a pane's tab bar or the middle of a pane, to add it as a tab there
- near one side of a pane, to split that pane and put the room on that side
- on the line between two panes, to put it in a new pane between them
- on the outer edge of the workspace, to give it a pane along that whole edge

A highlight shows where the room lands before you let go. To move a pane with all its tabs, drag the empty part of its tab bar.

![Dropping a room on the right side of a pane](docs/images/drag-to-split.png)

### Threads

A thread can have a pane of its own. Choose **Open thread in new pane** in a message's **⋯** menu, use the expand button in the thread panel, or drag the **View thread** button into the workspace.

![A thread next to its room](docs/images/thread-pane.png)

### Arranging panes

The buttons above your name in the sidebar arrange the open panes:

- **Columns**, **Rows** and **Grid** lay the panes out side by side, above each other or in a grid. Each pane keeps its tabs. With only one pane, every room gets a pane of its own.
- **Tabs** gathers every room into one pane.

The **⋮** button next to them has more layouts:

- **Focused pane large, others beside** gives the focused pane the left 60% and stacks the others on the right.
- **One pane per room** splits every tab out into its own pane, in a grid.
- **Equalize pane sizes**, **Equal column widths** and **Equal row heights** even out the sizes without changing the layout.

![The More layouts menu in the sidebar](docs/images/more-layouts.png)

In a narrow sidebar, all of these sit behind a single button. Each pane's **⋮** menu has the common layouts too, along with moving the current tab into a new pane on the right or below.

When the window is too small for every pane to stay at least 320 by 220 pixels, the panes that do not fit fold into tabs. They unfold again when there is room.

![The same layout in the dark theme](docs/images/panes-dark.png)

## Logging in with SSO

Some login methods finish in your web browser, which then sends you back to the desktop app through a `rocketchat://` link. Ignition Liftoff registers for these links when it starts. If you also use the stock Rocket.Chat app, whichever of the two started last receives the link, so start Ignition Liftoff again before you log in.

## Server UI

A workspace's context menu in the server list switches between the bundled client (**Use Ignition Liftoff UI**) and the server's own client (**Restore server UI**). The choice is saved per workspace.

## Develop

Ignition Liftoff has two parts:

- the web client with panes, a fork of Rocket.Chat at [starsong-consulting/ignition-liftoff-web-ui](https://github.com/starsong-consulting/ignition-liftoff-web-ui/tree/panes-spike) (branch `panes-spike`)
- this desktop app, a fork of [Rocket.Chat.Electron](https://github.com/RocketChat/Rocket.Chat.Electron)

`web-ui.ref` pins the web client commit that a build ships.

### Setup

You need Git, Node.js 24 and a recent Yarn; each repository brings its own Yarn release. Linux also needs `build-essential` and `libxss-dev`.

```sh
git clone https://github.com/starsong-consulting/ignition-liftoff-web-ui.git Rocket.Chat
git clone https://github.com/starsong-consulting/ignition-liftoff.git
```

Build the web client. `ci/build-web-ui.sh` does the same at the pinned commit.

```sh
cd Rocket.Chat
git checkout panes-spike
yarn install
yarn turbo run build --filter='@rocket.chat/meteor^...'
cd apps/meteor && yarn build:vite
```

Then run the desktop app:

```sh
cd ignition-liftoff
yarn
yarn fetch-web-ui   # copies ../Rocket.Chat/apps/meteor/vite/dist, or $WEB_UI_DIST
yarn start
```

To work on the web client alone, run its Vite dev server against a Rocket.Chat server and open http://localhost:3000 in a browser:

```sh
cd Rocket.Chat/apps/meteor
RC_SERVER_URL=https://your.server yarn vite --config vite/vite.config.mts
```

### Packages

`yarn build-mac`, `yarn build-win` and `yarn build-linux` build the packages into `dist/`. Each first copies the web client in with `yarn fetch-web-ui`.

Icons come from `build/icon-source.svg` and `build/tray-source.svg`. After changing them, run `yarn build-icons`, which needs `rsvg-convert` from librsvg. Do not run `yarn build-assets`, which writes the Rocket.Chat artwork back.

### CI and releases

`.github/workflows/build.yml` runs on every push to `ignition-liftoff` and on `v*` tags:

1. A self-hosted Mac runner builds the web client at `web-ui.ref`. It keeps its checkout between runs, so later builds are incremental.
2. The same runner builds the macOS app. GitHub-hosted runners build Windows and Linux from the same web client build.
3. For a tag, the workflow publishes a GitHub release with every package and `docs/releases/<tag>.md` as the notes.

To release, bump `version` in `package.json`, add the notes file and push a tag such as `v0.2.0`.

The Mac build signs and notarizes once the runner's login keychain has a `Developer ID Application: Starsong GmbH` certificate and a notarytool profile named `ignition-liftoff` (`xcrun notarytool store-credentials ignition-liftoff`). Until then it is ad-hoc signed.

The workflow has no pull request trigger, because the Mac runner must not run code from forks.

## License

MIT, like Rocket.Chat and the Rocket.Chat desktop app. See [LICENSE](LICENSE).
