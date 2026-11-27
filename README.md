# Y2x

A Safari extension for macOS and iOS. It adds speed buttons to every video and starts videos at **1.5x**, except on sites and pages you exclude.

![Y2x: speed buttons on a video and the toolbar popup](docs/screenshot.png)

## Features

- **Speed panel on every video**: `1x · 1.5x · 2x · 50x`, plus `×` to dismiss it.
- **Videos start at 1.5x** automatically. Once you pick a speed yourself, Y2x leaves it alone.
- **Exclusions from the toolbar**: turn auto speed off for a whole site or a single page. An **Excluded** mark appears when the current page is excluded.
- **Settings page** with the full list of exclusions.

## Install

Build a zip with `scripts/package.sh` (see below), then:

1. Unzip it and move **Y2x.app** to `/Applications`.
2. Open the app once.
3. In Safari → Settings → Extensions, turn on **Y2x** and allow it on websites.

## Commands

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
