# Development

Technical details for building, packaging and changing Y2x. For what Y2x does and how to install it, see the [README](../README.md).

- [Quick start](#quick-start)
- [Requirements](#requirements)
- [Signing setup](#signing-setup)
- [Building](#building)
- [Enabling in Safari](#enabling-in-safari)
- [Building without a developer account](#building-without-a-developer-account)
- [Packaging](#packaging)
- [Checks](#checks)
- [Manual testing](#manual-testing)
- [Start speed and exclusions](#start-speed-and-exclusions)
- [Project layout](#project-layout)
- [How the code works](#how-the-code-works)
- [Adding files to the extension](#adding-files-to-the-extension)
- [Icons](#icons)
- [Limitations](#limitations)

## Quick start

One-time setup: copy the example signing config, then put your Apple team ID and bundle ID prefix in the copy (it's git-ignored; details in [Signing setup](#signing-setup)).

```bash
cp Config/Signing.local.xcconfig.example Config/Signing.local.xcconfig
```

Build the macOS app and launch it, so Safari picks up the extension:

```bash
scripts/build.sh mac --run
```

Package a ready-to-install zip into `dist/` (add `--public` for a GitHub release):

```bash
scripts/package.sh
```

Run checks (JS syntax, manifest files, personal-data leaks):

```bash
scripts/lint.sh
```

Build for the iOS Simulator:

```bash
scripts/build.sh ios
```

Delete build output:

```bash
scripts/build.sh clean
```

## Requirements

- macOS with Xcode 16 or later. The project uses Xcode 16 synchronized folders.
- Node.js (optional), used only for the JS syntax check in `scripts/lint.sh`.
- An Apple Developer account (optional). See [Building without a developer account](#building-without-a-developer-account).

## Signing setup

```bash
cp Config/Signing.local.xcconfig.example Config/Signing.local.xcconfig
```

Fill in `Config/Signing.local.xcconfig`:

| Key | Meaning |
|---|---|
| `DEVELOPMENT_TEAM` | Your team ID, from Xcode → Settings → Accounts or developer.apple.com → Membership |
| `Y2X_BUNDLE_ID_PREFIX` | A reverse-DNS prefix you own, such as `com.yourname`. The app becomes `<prefix>.Y2x` and the extension `<prefix>.Y2x.Extension` |

That file is git-ignored, so personal values never reach the repository. Shared defaults live in [Config/Signing.xcconfig](../Config/Signing.xcconfig), which is attached at the project level and includes the local file if it exists.

> **Don't pick a team in Xcode's Signing & Capabilities tab.** Xcode writes the team ID straight into `project.pbxproj`, and it would end up in a commit. If that happens, `scripts/lint.sh` reports the leak.

Changing the bundle ID prefix makes Safari treat the extension as a new one, so exclusions saved under the old ID do not carry over.

## Building

```
scripts/build.sh mac  [debug|release] [--run]
scripts/build.sh ios  [debug|release]
scripts/build.sh clean
```

- `mac` builds the macOS app into `build/Build/Products/<Config>/Y2x.app`. With `--run`, it quits any running copy and launches the new one.
- `ios` builds for the iOS Simulator. No signing is needed. To install on a real iPhone, build from Xcode with the device selected; the team comes from `Signing.local.xcconfig`.
- `clean` deletes `build/`.

Every build runs `scripts/lint.sh` first. The app version is taken from `version` in `manifest.json` and passed to Xcode as `MARKETING_VERSION`, so the app and the extension always report the same version.

## Enabling in Safari

1. Launch the built app, for example with `scripts/build.sh mac --run`.
2. In Safari → Settings → Extensions, turn on **Y2x**.
3. Allow it on websites: either "Always Allow on Every Website" or site by site.
4. To add the toolbar button, use View → Customize Toolbar.

After `permissions` in `manifest.json` change, Safari may ask for website access again.

Keep only one copy of Y2x on your Mac. Each Y2x.app that macOS knows about brings its own extension. A debug build (`<your prefix>.Y2x`) and a public release (`io.github.indisee.Y2x`) have different bundle IDs, so Safari treats them as two separate extensions. If both are on, every video gets two panels, and each copy keeps its own exclusions. For your own use, run `scripts/build.sh mac --run` and don't install the release zip alongside it.

## Building without a developer account

If `DEVELOPMENT_TEAM` is empty, or `Signing.local.xcconfig` does not exist, `build.sh mac` signs the app ad-hoc. Safari loads such an extension only with this setting on:

1. Safari → Settings → Advanced → turn on "Show features for web developers".
2. Develop → Developer Settings → turn on **Allow unsigned extensions**. Safari resets this every time it quits.

## Packaging

```
scripts/package.sh [--reveal] [--public]
```

The script:

1. Builds a clean Release.
2. Verifies the code signature (`codesign --verify --deep --strict`), checks that the app version matches `manifest.json`, and checks that the extension resources are inside the app.
3. Zips the app with `ditto` (which keeps the signature intact) into `dist/Y2x-<version>-macOS.zip`.
4. Writes a `.sha256` file next to the zip.
5. Prints the version, signing type and hash.
6. Deletes the built app and unregisters it from macOS, so only the zip is left. Otherwise Safari would pick it up as a second Y2x next to your debug build.

`--reveal` also shows the zip in Finder. `dist/` is git-ignored.

`--public` builds for a public release such as GitHub Releases:

- the app is signed ad-hoc, even when you have a team ID;
- the bundle ID becomes `io.github.indisee.Y2x`, or `$Y2X_PUBLIC_BUNDLE_PREFIX.Y2x` if that variable is set;
- the build fails if the app contains your team ID, your bundle prefix or your home folder path.

Release builds always strip debug symbols, so local file paths don't end up in the binaries.

To release a new version, bump `version` in `manifest.json` and run `scripts/package.sh`.

Where the artifact runs:

| Signing | Runs on |
|---|---|
| Apple Development (`DEVELOPMENT_TEAM` set) | Your own Macs |
| Ad-hoc (no team) | Any Mac, but only with Safari's "Allow unsigned extensions" on |

The zip is not notarized, so Gatekeeper blocks it on other Macs. To open it anyway: System Settings → Privacy & Security → **Open Anyway** (on macOS 15 and later right-click → Open no longer bypasses this), or run `xattr -dr com.apple.quarantine Y2x.app`. Proper distribution needs a Developer ID certificate and notarization, which the script does not do yet.

## Checks

```
scripts/lint.sh
```

The script checks:

- JS syntax of every extension script (skipped if `node` is missing);
- that every JSON file is valid;
- that every file referenced in `manifest.json` exists;
- **privacy**: that the team ID and bundle prefix from `Signing.local.xcconfig` do not appear in any file that would be committed. Inside a git repository, this means tracked files plus untracked files that are not ignored.

To run the checks before every commit:

```bash
printf '#!/bin/sh\nexec scripts/lint.sh\n' > .git/hooks/pre-commit && chmod +x .git/hooks/pre-commit
```

## Manual testing

[Test/index.html](../Test/index.html) is a page with a single video. Put any clip next to it as `Test/test.mov`; video files in `Test/` are git-ignored. Then open the page in Safari with the extension enabled.

## Start speed and exclusions

Which speed a video starts at, in order:

1. **Page excluded** → no automatic speed; the video keeps whatever speed the site gives it.
2. **"Remember the last speed on each site" is on and the site has a remembered speed** → that speed.
3. Otherwise → the **start speed** chosen in the popup or on the settings page (1.5x by default).

Per-site memory:

- The memory is keyed by host without `www.`, so `m.youtube.com` and `youtube.com` are remembered separately.
- Only speeds picked on Y2x's panel are remembered. Changes made with the site's own speed menu are not.
- The setting is in the toolbar popup and on the settings page. Turning it off stops using the remembered speeds but keeps them. "Forget" on the settings page clears them.

Exclusion rules:

- **Site rule**: covers the domain and all of its subdomains, and ignores a leading `www.`. `youtube.com` also covers `m.youtube.com`.
- **Page rule**: covers one exact address, query string included, `#fragment` ignored. Use it to exclude one YouTube video, for example.
- An exclusion only turns off the automatic speed. The speed panel stays.
- Changes to exclusions and settings apply immediately to open tabs, but only to videos still at the speed Y2x set automatically. A video that was sped up automatically goes back to 1x when its page becomes excluded.
- The rule is checked when a video starts playing, so navigation on single-page sites like YouTube is handled.

## Project layout

```
Shared (Extension)/Resources/      the web extension (Manifest V3)
├── manifest.json
├── _locales/en/messages.json      name and description
├── images/                        icons; toolbar-icon.svg is the toolbar button
├── lib/                           shared by the content script, popup and options page
│   ├── config.js                  speed presets, default start speed, storage keys
│   ├── rules.js                   exclusion rules: URL matching and storage
│   ├── settings.js                start speed, per-site memory, start-speed resolution
│   ├── speed-picker.js            start-speed buttons (popup and options page)
│   ├── position-picker.js         panel corner + offsets control (popup and options page)
│   ├── rule-list.js               renders the exclusion list (options page)
│   └── ui.css                     shared styles, light and dark
├── content/                       content script, injected into every page
│   ├── speed-panel.js             panel DOM and its styles (in a shadow root)
│   ├── video-controller.js        speed logic for one <video>
│   └── main.js                    finds videos, MutationObserver, reacts to rule changes
├── popup/                         toolbar popup
└── options/                       settings page
Shared (Extension)/SafariWebExtensionHandler.swift   native side (unused, Xcode template)
Shared (App)/                      container app: shows whether the extension is on
iOS (App)/, macOS (App)/           platform-specific app parts
Config/                            signing and bundle ID (xcconfig)
scripts/                           build.sh, package.sh, lint.sh; icons/ generates every icon
docs/                              this file, screenshot
Test/                              manual test page
```

## How the code works

- All JS files are classic scripts, not ES modules, because manifest content scripts cannot be modules. Each file adds its part to a shared `globalThis.Y2x` object, so load order matters: `config` → `rules` → `settings` → the rest. Content scripts run in an isolated world and don't clash with the page's globals.
- Everything is stored in `browser.storage.local`. The popup and options page write; the content script listens to `storage.onChanged`.

  | Key | Value |
  |---|---|
  | `exclusions` | `[{ type: 'domain' \| 'page', value, addedAt }]` |
  | `settings` | `{ defaultSpeed, rememberSiteSpeed, panelCorner, panelOffsetX, panelOffsetY }` |
  | `siteSpeeds` | `{ [host]: speed }` |
  | `sitePositions` | `{ [host]: { corner, x, y } }` |
- `main.js` uses one `MutationObserver` per page instead of one per video. After a 50 ms debounce it finds new videos, drops controllers for removed ones, and re-attaches the panel if the site's player removed it. The debounce uses `setTimeout` rather than `requestAnimationFrame`, because rAF doesn't fire in background tabs where videos may autoplay.
- The panel renders in a closed shadow root with its own `<style>`. There's no content stylesheet in the manifest: Safari could apply it after the script ran, so the buttons briefly showed unstyled, and a site's CSS (e.g. YouTube's button rules) could restyle them.
- The panel goes into the video's parent element, except on players listed in `PLAYER_CONTAINERS` in `video-controller.js`. On YouTube it goes into `.html5-video-player`: the video's own parent there has `z-index: 10`, while YouTube's top and bottom control bars (`z-index` 58–59) would otherwise sit above the panel and take its clicks. Add a selector there for any other player with the same problem.
- Panel position: the site's own saved position if it has one (`sitePositions`), else the default (`settings.panelCorner/panelOffsetX/panelOffsetY`). Applied as inline `top`/`bottom`/`left`/`right`, and updated live in open tabs.
- In the popup, position edits are only a preview: the popup sends `{ type: 'y2x:previewPanelPosition', position }` to the current tab with `tabs.sendMessage`, and that tab's content script shows it until the page reloads or a position is saved. **Save for <site>** writes `sitePositions[site]`. **Save as default** writes the default and removes the current site's own position, so the site follows the default too. The settings page edits the default directly and can forget all per-site positions.
- A speed the browser rejects is logged and ignored. Chromium, for example, throws above 16x; Safari accepts 50x.

## Adding files to the extension

The folders `lib/`, `content/`, `popup/`, `options/`, `images/` and `_locales/` are attached to the extension targets as whole folders, so a new file inside them is bundled automatically. A new folder, or a new file at the root of `Resources/`, has to be added to both extension targets in Xcode (File Inspector → Target Membership). Add a folder as a folder reference so its path structure is kept.

## Icons

Every icon is generated from one script, so they always match:

```bash
scripts/icons/make-icons.sh
```

- [scripts/icons/icons.py](../scripts/icons/icons.py) draws the artwork as SVG. Change colours, proportions or the `x1.5` label there. Everything is on one grid: text, bars and video share a left edge, the digits are as tall as the tallest bar, and the composition is square, so margins are equal on every side.
- [scripts/icons/render.swift](../scripts/icons/render.swift) renders the SVGs with WebKit.
- `make-icons.sh` resizes the renders and writes the toolbar button, the extension icons, the macOS and iOS app icons, the picture in the app window, and `docs/icon.png`. Rebuild the app afterwards.
- `make-icons.sh --preview` only renders into a temp folder and opens it. `master-guides.png` there shows the grid.

The toolbar button has several real colours on purpose (teal, light teal, white). Safari treats an icon whose pixels are all one colour as a template and tints it grey, or blue when the extension can access the page — whatever that colour is; different opacities of one colour still count as one colour.

## Limitations

- Safari only. The code is Manifest V3 and nearly portable to Chrome, but it uses `browser.*` and an SVG toolbar icon, and Chrome caps playback speed at 16x.
- Videos inside closed shadow DOM, and in cross-origin iframes the extension has no access to, are not found.
- A manually chosen speed lasts as long as the `<video>` element does, not across page reloads.
