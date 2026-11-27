"""Y2x icon artwork, generated as SVG.

Everything sits on one grid, in "units":
  - one column, W units wide: the video frame; the three bars span exactly the same width;
  - rows, top to bottom: "x1.5" (cap height = tallest bar) | gap | bars (bottom-aligned) | gap | video;
  - the composition is square (W == total height), so the app icon has equal margins on every side;
  - text, bars and video share the same left edge.

Outputs (into the directory given as the first argument):
  icon-mac.svg      macOS app icon: rounded tile inset 10% with a soft shadow (Apple's Dock template)
  icon-ext.svg      Safari extension icon: rounded tile inset 6%
  icon-ios.svg      iOS app icon: full-bleed square (iOS applies its own mask)
  toolbar-icon.svg  Safari toolbar button: teal + white, no text (unreadable at 16px)
  icon-guides.svg   macOS icon with the grid drawn on top, for checking alignment

Run scripts/icons/make-icons.sh rather than this file directly.
"""
import os
import sys

W = 23.4                   # = total height → square composition, equal margins
BAR_H = (2.2, 3.6, 5.4)
BAR_W = 6.6
BAR_GAP = (W - 3 * BAR_W) / 2           # bars span exactly the video width
TEXT_CAP = 5.4
GAP = 1.5
VIDEO_H = 10.1             # 16:9-ish
TOTAL_H = TEXT_CAP + GAP + max(BAR_H) + GAP + VIDEO_H

def video_paths(x0, y0):
    """(frame, triangle) path data for the video rectangle and its play button."""
    r = 1.8
    cx, cy = x0 + W / 2, y0 + VIDEO_H / 2
    tri = f'M{cx-1.9:.2f} {cy-2.7:.2f}v5.4l4.7-2.7Z'
    frame = (f'M{x0+r} {y0}h{W-2*r}a{r} {r} 0 0 1 {r} {r}v{VIDEO_H-2*r}a{r} {r} 0 0 1 -{r} {r}'
             f'h-{W-2*r}a{r} {r} 0 0 1 -{r} -{r}v-{VIDEO_H-2*r}a{r} {r} 0 0 1 {r} -{r}Z')
    return frame, tri

def video(x0, y0):
    frame, tri = video_paths(x0, y0)
    return f'<path fill-rule="evenodd" d="{frame}{tri}"/>'

def bars(x0, bottom, dim_opacity):
    out = []
    for i, h in enumerate(BAR_H):
        x = x0 + i * (BAR_W + BAR_GAP)
        op = '' if i == 1 else f' opacity="{dim_opacity}"'
        out.append(f'<rect x="{x:.2f}" y="{bottom-h:.2f}" width="{BAR_W}" height="{h}" rx="{min(1.3, h/2):.2f}"{op}/>')
    return ''.join(out)

def composition(dim_opacity, with_text=True):
    """Returns (svg body, width, height) in grid units, origin top-left."""
    y = 0.0
    parts = []
    if with_text:
        # SF Pro digits: cap height ≈ 0.705 em. Left side bearing of "x" ≈ 0.02 em, pulled back.
        fs = TEXT_CAP / 0.705
        parts.append(f'<text x="{-0.02*fs:.3f}" y="{TEXT_CAP:.3f}" font-size="{fs:.3f}" font-weight="700" '
                     'font-family="-apple-system, system-ui, sans-serif" letter-spacing="-0.02em">x1.5</text>')
        y += TEXT_CAP + GAP
    y += max(BAR_H)
    parts.append(bars(0, y, dim_opacity))
    y += GAP
    parts.append(video(0, y))
    y += VIDEO_H
    return ''.join(parts), W, y

BG = ('<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0f3d4a"/>'
      '<stop offset=".6" stop-color="#1f6f78"/><stop offset="1" stop-color="#2ec4c4"/></linearGradient>')

def tile(guides=False):
    body, w, h = composition('.55')
    s = 76 / max(w, h)               # composition is 76% of the tile → 12% margin on every side
    ox, oy = (100 - w * s) / 2, (100 - h * s) / 2
    g = ''
    if guides:
        g = (f'<g stroke="#f0f" stroke-width=".25" fill="none"><rect x="{ox}" y="{oy}" width="{w*s}" height="{h*s}"/>'
             f'<line x1="0" x2="100" y1="{oy+TEXT_CAP*s}" y2="{oy+TEXT_CAP*s}"/>'
             f'<line x1="0" x2="100" y1="{oy+(TEXT_CAP+GAP)*s}" y2="{oy+(TEXT_CAP+GAP)*s}"/></g>')
    return (f'<rect width="100" height="100" fill="url(#bg)"/>'
            f'<g transform="translate({ox:.3f} {oy:.3f}) scale({s:.4f})" fill="#fff">{body}</g>{g}')

DEFS = (f'<defs>{BG}<clipPath id="r"><rect width="100" height="100" rx="22.5"/></clipPath>'
        '<filter id="sh" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="1.2" stdDeviation="1.4" flood-opacity=".28"/></filter></defs>')

def ios(guides=False):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">{DEFS}{tile(guides)}</svg>'

def rounded(inset, guides=False):
    s = (100 - 2 * inset) / 100
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">{DEFS}<g filter="url(#sh)">'
            f'<g transform="translate({inset} {inset}) scale({s})"><g clip-path="url(#r)">{tile(guides)}</g></g></g></svg>')

# Toolbar: no text (unreadable at 16px), centered in 16x16, same in light and dark.
# Safari treats a toolbar icon whose pixels are all one colour as a template and tints it (blue when
# the extension can access the page) — whatever that colour is, and opacity doesn't count as a second
# colour. So the icon has really different colours: teal frame and middle bar, light teal side bars,
# white play button.
TEAL = '#14a3a3'
TEAL_LIGHT = '#8fd3d3'
WHITE = '#ffffff'
def toolbar():
    bottom = max(BAR_H)
    rects = []
    for i, h in enumerate(BAR_H):
        x = i * (BAR_W + BAR_GAP)
        fill = TEAL if i == 1 else TEAL_LIGHT
        rects.append(f'<rect x="{x:.2f}" y="{bottom-h:.2f}" width="{BAR_W}" height="{h}" '
                     f'rx="{min(1.3, h/2):.2f}" fill="{fill}"/>')
    frame, tri = video_paths(0, bottom + GAP)
    body = ''.join(rects) + f'<path d="{frame}" fill="{TEAL}"/><path d="{tri}" fill="{WHITE}"/>'
    w, h = W, bottom + GAP + VIDEO_H
    k = 15.6 / max(w, h)
    ox, oy = (16 - w * k) / 2, (16 - h * k) / 2
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">'
            f'<g transform="translate({ox:.2f} {oy:.2f}) scale({k:.4f})">{body}</g></svg>\n')

if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "."
    files = {
        "icon-ios.svg": ios(),
        "icon-mac.svg": rounded(10),
        "icon-ext.svg": rounded(6),
        "icon-guides.svg": rounded(10, guides=True),
        "toolbar-icon.svg": toolbar(),
    }
    for name, content in files.items():
        with open(os.path.join(out, name), "w") as f:
            f.write(content)
