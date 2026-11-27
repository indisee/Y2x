<h1><img src="docs/icon.png" width="40" height="40" alt="" align="top"> Y2x</h1>

A Safari extension for macOS and iOS. It adds speed buttons to every video and starts videos at your chosen speed (**1.5x** by default), except on sites and pages you exclude.

![Y2x: speed buttons on a video and the toolbar popup](docs/screenshot.png)

## Features

- **Speed panel on every video**: `1x · 1.5x · 2x · 50x`, plus `×` to dismiss it.
- **Videos start at your chosen speed**: 1.5x by default, changeable right in the toolbar popup. Once you pick a speed on a video, Y2x leaves it alone.
- **Per-site memory** (optional): the last speed you picked on a site becomes that site's start speed.
- **Exclusions from the toolbar**: turn auto speed off for a whole site or a single page. An **Excluded** mark appears when the current page is excluded.
- **Panel position**: any corner of the video, with your own offsets. Adjust it from the toolbar popup with a live preview, then save it for the current site or as the default.
- **Settings page**: start speed, per-site memory, default panel position and the full list of exclusions.

## Install

1. Download `Y2x-<version>-macOS.zip` from **[Releases](https://github.com/indisee/Y2x/releases/latest)** and move **Y2x.app** to Applications.
2. Open Y2x.app. If macOS says it can't verify the app, go to System Settings → Privacy & Security and click **Open Anyway**.
3. In Safari, turn on **Develop → Developer Settings → Allow unsigned extensions**, then turn on **Y2x** in Safari → Settings → Extensions.

<details>
<summary>Why the extra steps, and how to check the download</summary>

The release build isn't signed with an Apple Developer ID or notarized, so macOS asks for confirmation on first launch, and Safari only loads it with unsigned extensions allowed. The **Develop** menu appears after Safari → Settings → Advanced → **Show features for web developers**. Safari turns "Allow unsigned extensions" off each time it quits, so you'll need to turn it on again after restarting Safari.

If you have an Apple developer account, building Y2x yourself avoids all of this — see [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

Check the download: `shasum -a 256 -c Y2x-<version>-macOS.zip.sha256`.
</details>

## Settings

The toolbar popup covers everyday use. The settings page (popup → **Settings…**) shows everything in one place: start speed, per-site speed memory, the default panel position, and the full list of exclusions.

![Y2x settings page](docs/settings.png)

## Development

Building from source, signing, packaging, icons and how the code works: **[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)**.

## License

[MIT](LICENSE)
