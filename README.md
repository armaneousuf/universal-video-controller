# Universal Video Controller

A draggable floating video controller that works on any page with a `<video>` element.

Playback speed, precise scrubbing, audio boost, video filters, ad skipping and feed
auto-advance — one small, unobtrusive bar, injected into every site.

---

## What it is

Universal Video Controller (UVC) is a Chrome extension using Manifest V3. It injects a
small control bar into any page that contains a video. It does not care which site you
are on — YouTube, X/Twitter, Instagram, Facebook, TikTok, a course platform, a
self-hosted player — if there is a `<video>` on the page, the controller appears.

The bar is draggable, remembers where you left it, and can collapse into a tiny round
handle when you want it out of the way.

---

## Features

### Playback

- **Live time readout** — `current / total`, in the format you choose. The `/` is always
  centered, however the digits change.
- **Skip interval** — the jump-back / jump-forward buttons and the arrow keys move by
  2s, 5s, 10s, 30s or 60s.
- **Speed cycling** — click the speed pill to cycle `1x → 1.25x → 1.5x → 2x → 3x → 4x → 0.5x`, or
  pick an exact speed in the settings panel.
- **Keep speed across videos** — pin a playback rate and every new video inherits it
  (useful for lecture sites that reset speed on every reload).
- **Repeat video (loop)** — loop the current video endlessly from the settings panel.
  Turning it off restores the player's own loop state.

### Audio and video effects

- **Audio booster** — up to 400% volume using a Web Audio `GainNode`.
- **Brightness / contrast** — 50% to 200%.
- **Grayscale** — 0% to 100%.
- **Invert colors** — instant dark-mode-ish viewing.
- **Blur video** — switch blur on or off and set its strength from 0% to 100%.

All filters are non-destructive CSS on the video element and reset instantly.

### Automation

- **Auto-skip ads** — detects "Sponsored" / "Ad" / "Promoted" markers next to the
  playing video in short-form feeds and advances past them.
- **Auto-scroll feeds** — when a video ends or loops, moves to the next one. Handles
  platform arrow buttons, scrollable containers, Instagram touch swipes, and a plain
  ArrowDown fallback. Paused automatically while **Repeat video** is on.

### Quality of life

- **Picture-in-Picture** — pop the video out with one click.
- **Collapsible** — shrink the bar into a 30px round handle. The handle can still be
  dragged; a plain click expands it again.
- **Draggable and persistent** — position, settings and collapse state are saved in
  `chrome.storage.local` and restored on every page. The bar is kept inside the window
  when it is resized.
- **Always show controller** — keep the bar visible even when nothing is playing.
- **Auto-hide** — the bar (and an open settings panel) hides about a second after the
  last playing video stops.
- **Works in YouTube embeds** — runs inside `/embed/` frames, but ignores unrelated ad
  and Instagram embed iframes.
- **Keyboard scrubbing** — `←` / `→` seek by the configured interval. Ignored while
  typing in an input, textarea or contenteditable field.

---

## Installation (unpacked)

1. Clone or download this repository.
2. Open `chrome://extensions` in Chrome or any Chromium browser.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the repository folder — the one containing
   `manifest.json`.
5. Open any page with a video. The controller appears at the top left and can be
   dragged anywhere.

---

## Using the controller

| Element       | Action                                   |
| ------------- | ---------------------------------------- |
| `«` / `»`     | Jump back / forward by the skip interval |
| `0:42 / 5:00` | Live current / total time                |
| `1x`          | Cycle playback speeds                    |
| sliders icon  | Open the settings panel                  |
| collapse icon | Collapse / expand the bar                |
| Drag the bar  | Move it — the position is remembered     |

### Settings panel

The panel has a **Settings** header with a close button. Its scrollbar is hidden; a
pulsing chevron along the bottom edge indicates that more settings are available below.

| Section       | Setting                  | Options                           |
| ------------- | ------------------------ | --------------------------------- |
| Playback      | Speed                    | 0.5x, 1x, 1.25x, 1.5x, 2x, 3x, 4x |
|               | Keep speed across videos | on / off                          |
|               | Repeat video (loop)      | on / off                          |
|               | Skip interval            | 2s, 5s, 10s, 30s, 60s             |
|               | Time display             | Auto, H:M:S, Minutes              |
|               | Picture-in-picture       | **Open** button                   |
| Automation    | Auto-skip ads            | on / off                          |
|               | Auto-scroll video feeds  | on / off                          |
| Audio & video | Audio booster            | 100% – 400%                       |
|               | Brightness               | 50% – 200%                        |
|               | Contrast                 | 50% – 200%                        |
|               | Grayscale                | 0% – 100%                         |
|               | Invert colors            | on / off                          |
|               | Blur strength            | 0% – 100%                         |
|               | Blur video               | on / off                          |
|               | Always show controller   | on / off                          |
| Bottom        | Reset to defaults        | restores everything               |

**Time display modes**

- **Auto** — `m:ss` until the video passes one hour, then `h:mm:ss`.
- **H:M:S** — always `h:mm:ss`.
- **Minutes** — total minutes instead of hours (`125:03`).

---

## Repository layout

```
.
├── manifest.json              # MV3 manifest: one content script, all URLs, all frames
├── content.js                 # The full extension (UI, settings, engines, ad skipper)
├── icons/                     # icon.svg (source) + 16 / 32 / 48 / 128 px PNGs
├── lightweightVersion/
│   └── v2Content.js           # Minimal early prototype (not loaded by the manifest)
├── .vscode/settings.json
└── README.md
```

`lightweightVersion/v2Content.js` is kept for reference — it is the stripped-down
original with scrubbing, speed, a timer and dragging. It is **not** referenced by
`manifest.json` and is not part of the installed extension.

---

## How it works

`content.js` is a single IIFE with numbered sections:

| #   | Section               | Responsibility                                                                                       |
| --- | --------------------- | ---------------------------------------------------------------------------------------------------- |
| 0   | Iframe guard          | Runs at top level, or inside a YouTube `/embed/` frame; refuses to inject twice                      |
| 1   | Styles                | Design tokens, bar, settings panel, switches, segmented controls — all scoped to the Shadow DOM      |
| 2   | Icons                 | Inline SVG icon set (consistent 2px stroke, fixed pixel sizes)                                       |
| 3   | UI construction       | Builds the host element, closed shadow root, bar and panel                                           |
| 4   | Default settings      | Every persisted preference and its default                                                           |
| 5   | UI helpers            | Time readout, scroll hint, panel positioning, keeping the bar inside the window                      |
| 6   | Persistence           | `chrome.storage.local` reads and writes                                                              |
| 7   | Engines               | Active-video detection, CSS filters, Web Audio boost, PiP, feed scroll, repeat/loop, time formatting |
| 8   | Controls              | Jump buttons, speed cycling, repeat toggle                                                           |
| 9   | Drag and drop         | Dragging the bar and the collapsed handle, position persistence                                      |
| 10  | Settings listeners    | Panel open/close and every settings control                                                          |
| 11  | Polling loop (300 ms) | Timer updates, filters, audio boost, speed lock, repeat/loop, auto-scroll, auto-hide                 |
| 12  | Keyboard              | `←` / `→` scrubbing                                                                                  |
| 13  | Ad detection (500 ms) | Finds "Sponsored" markers near the playing video and advances                                        |

### Notable implementation details

- **Finding the video**: the controller uses the first `<video>` that is playing or
  seeking with `readyState > 0`, so background and preload videos are ignored.
- **Style isolation**: the whole UI lives in a **closed Shadow DOM** attached to a host
  element with an unusual tag name (`vcx-video-controller-7f3a9c`) and an inline
  `all: initial !important` reset. Host-page CSS cannot restyle the controller, so icons
  never come out larger or smaller on some sites, and the controller's CSS cannot leak
  into the page. Classes and ids inside use a `vcx-` prefix.
- **Host placement**: the host is attached to `<html>` rather than `<body>`, so pages
  that apply a `transform` to `<body>` cannot break `position: fixed`.
- **Event isolation**: mouse and key events inside the settings panel, and clicks on the
  bar, are stopped from reaching the host page, so sites with global click and keyboard
  handlers do not react.
- **Stable layout**: the speed pill has a fixed width and the time readout is centered
  on the `/`, so changing speed or watching the time tick never shifts the other buttons.
- **Audio boost** keeps a per-video `WeakMap` of `AudioContext`s. If a CORS-restricted
  track would be silenced by the Web Audio graph, the error is caught once and the
  original audio path is left untouched.
- **Ad skipping is scoped**: a "Sponsored" label only counts if it sits near the playing
  video, so sidebar or footer ads do not trigger a scroll.
- **Feed advance** degrades gracefully: platform "next" buttons, then a scrollable
  ancestor, then an Instagram touch swipe simulation, then ArrowDown plus window scroll.
- **No text selection** inside the bar, so dragging never highlights page text.

---

## Permissions

| Permission                  | Why                                                |
| --------------------------- | -------------------------------------------------- |
| `storage`                   | Save settings, position and collapse state locally |
| `<all_urls>` content script | The controller must find videos on any site        |

There is no background service worker, no network requests and no telemetry. Settings
never leave your machine.

---

## Known limitations

- Only the top-level document and YouTube embeds are handled. Videos inside other
  cross-origin iframes are not visible to the extension.
- Auto-skip and auto-scroll are heuristics tuned for YouTube Shorts, TikTok, Instagram
  Reels and Facebook feeds. Other sites may need selector tweaks.
- Audio boost cannot work on tracks that fail the CORS check for Web Audio. The
  extension leaves the audio untouched instead of breaking it.
- Filters are applied by the 300 ms polling loop, so a site that continuously rewrites
  the element's `style` attribute may fight the extension.

---

## Development

There is no build step. `content.js` is exactly what Chrome loads.

1. Edit `content.js`.
2. Reload the extension in `chrome://extensions` (the refresh button).
3. Refresh the tab you are testing on.

Useful places to start:

- `defaultSettings` (section 4) — add a new preference here first.
- The settings panel markup in section 3 — segment buttons use `data-val` and are wired
  automatically by `setupSegmentListener` (section 10).
- The 300 ms loop in section 11 — the single place where per-video state is applied.
- The design tokens at the top of the CSS (section 1) — `--vcx-accent` and the other
  `--vcx-*` variables control the whole color scheme in one place.
