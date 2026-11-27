<img src="docs/icon.png" width="96" alt="Y2x icon" align="left">

# Y2x

A Safari extension for macOS and iOS. It adds speed buttons to every video and starts videos at your chosen speed (**1.5x** by default), except on sites and pages you exclude.
<br clear="left">

![Y2x: speed buttons on a video and the toolbar popup](docs/screenshot.png)

## Features

- **Speed panel on every video**: `1x · 1.5x · 2x · 50x`, plus `×` to dismiss it.
- **Videos start at your chosen speed**: 1.5x by default, changeable right in the toolbar popup. Once you pick a speed on a video, Y2x leaves it alone.
- **Per-site memory** (optional): the last speed you picked on a site becomes that site's start speed.
- **Exclusions from the toolbar**: turn auto speed off for a whole site or a single page. An **Excluded** mark appears when the current page is excluded.
- **Panel position**: any corner of the video, with your own offsets. Adjust it from the toolbar popup with a live preview, then save it for the current site or as the default.
- **Settings page**: start speed, per-site memory, default panel position and the full list of exclusions.

## Install

Download the latest `Y2x-<version>-macOS.zip` from **[Releases](https://github.com/indisee/Y2x/releases/latest)**, then:

1. Unzip it and move **Y2x.app** to `/Applications`.
2. The app isn't notarized, so macOS blocks the first launch. Right-click **Y2x.app** → **Open**, or run:
   ```bash
   xattr -dr com.apple.quarantine /Applications/Y2x.app
   ```
3. The release build is not signed with a developer certificate, so Safari needs unsigned extensions allowed:
   Safari → Settings → Advanced → turn on **Show features for web developers**, then
   Develop → Developer Settings → turn on **Allow unsigned extensions**.
   Safari turns this off every time it quits, so turn it on again after restarting Safari.
4. Open Y2x.app once, then in Safari → Settings → Extensions turn on **Y2x** and allow it on websites.

To check the download: `shasum -a 256 -c Y2x-<version>-macOS.zip.sha256`.

To avoid the unsigned-extension step, build it yourself with your own Apple developer account (see below).

## Settings

The toolbar popup covers everyday use. The settings page (popup → **Settings…**) shows everything in one place: start speed, per-site speed memory, the default panel position, and the full list of exclusions.

![Y2x settings page](docs/settings.png)

## Building from source

One-time setup: copy the example signing config, then put your Apple team ID and bundle ID prefix in the copy. The copy is git-ignored.

```bash
cp Config/Signing.local.xcconfig.example Config/Signing.local.xcconfig
```

Build the macOS app and launch it, so Safari picks up the extension:

```bash
scripts/build.sh mac --run
```

Package a ready-to-install zip into `dist/`:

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

Signing, building without a developer account, packaging, testing and how the code is organized are covered in **[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)**.
