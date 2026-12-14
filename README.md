<div align="center">

# ⏱️ Tabata Timer

**A free, minimalist fullscreen interval timer for the gym — on the web and desktop.**

Big countdown numbers, green **WORK** / red **REST**, audio cues, themes, and confetti when you finish.

![Tabata Timer](public/og-image.png)

[![CI](https://github.com/vekaev/tabata/actions/workflows/ci.yml/badge.svg)](https://github.com/vekaev/tabata/actions/workflows/ci.yml)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Playwright](https://img.shields.io/badge/Tested%20with-Playwright-2EAD33?logo=playwright&logoColor=white)](https://playwright.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](LICENSE)

<br />

### ⬇️ Download

[![Download for macOS](https://img.shields.io/badge/Download-macOS-000000?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/vekaev/tabata/releases/latest/download/Tabata-mac.dmg)
[![Download for Windows](https://img.shields.io/badge/Download-Windows-0078D6?style=for-the-badge&logo=windows11&logoColor=white)](https://github.com/vekaev/tabata/releases/latest/download/Tabata-Setup.exe)
[![Download for Linux](https://img.shields.io/badge/Download-Linux-FCC624?style=for-the-badge&logo=linux&logoColor=black)](https://github.com/vekaev/tabata/releases/latest/download/Tabata-linux.AppImage)

**[▶ Try it in the browser](https://tabata-vekaev.vercel.app)** — no install needed.

<sub>The buttons download directly. macOS is a **universal** build (Apple Silicon + Intel). [All releases →](https://github.com/vekaev/tabata/releases/latest)</sub>

</div>

---

## ✨ Features

- **Three modes** — **Tabata** (configurable HIIT intervals), **Clock** (a huge live fullscreen clock), and **Timer** (a simple countdown).
- **Routines** — a list of exercises, each with its own name, length and cue, plus an optional preview clip and how-to; open one from a link (see [Routine links](#-routine-links)) or, on the desktop, from a file.
- **Fully configurable Tabata** — rounds, work, rest, **sets** (groups of rounds with a rest between them), and a "get ready" prepare countdown.
- **Recent + presets** — built-in presets plus a **Recent** history of everything you've run (latest first); save any recent config as a named preset. The active config is highlighted.
- **Drift-free engine** — the countdown derives remaining time from an absolute `performance.now()` deadline every tick, so it never accumulates drift and keeps running accurately even when the tab is in the background.
- **Skip / pause / resume / restart** — full control mid-workout, with audio cues (synthesized via Web Audio — no asset files): 3-2-1 pips and distinct work / rest / finish tones.
- **Themes** — light / dark / **auto** (follows the OS), an accent color (red, presets, or any **custom color**), and **4 display fonts**. Applied before first paint, persisted locally.
- **6 languages** — English, Español, Français, Deutsch, Português, Українська — auto-detected from the browser and switchable.
- **Designed for any screen** — one fluid layout from 320px phones to gym TVs (`dvh`, safe-area insets, `vmin`-scaled digits, 44–48px touch targets, press-and-hold number steppers).
- **Accessible** — large WORK/REST text labels (never color alone), ARIA labels, full keyboard control, reduced-motion support, screen-awake via the Wake Lock API.
- **Confetti** on completion 🎉 — and **keyboard shortcuts** everywhere (`Space`, `→`/`S`, `←`, `R`).
- **Discoverable & shareable** — per-route titles, Open Graph / Twitter cards, JSON-LD, `sitemap.xml`, `robots.txt`, `/llms.txt`, and a PWA manifest.

## 🖥️ Routines on the desktop app

The desktop app also runs routines kept as files on your computer, with previews that never leave it:

```
<app data>/routines/<id>.json   the same JSON a routine link carries
<app data>/media/<file>         previews; a step names one by its bare file name ("media": "open_book.mp4")
```

A routine file may also name a `doneUrl`: a link opened once the routine has been run to the end, so the app that
started it can tick it off. Only the app links listed in `DONE_URL_SCHEMES` (`src/lib/tabata.ts`) pass, and a
routine opened from a web link never has one.

`<app data>` is `~/Library/Application Support/tabata` on macOS. Open a routine from any app, script or shortcut:

```
tabata://routine/<id>           shows it, ready to start
tabata://routine/<id>?start=1   runs it at once
```

## 🔗 Routine links

A **routine** is a list of exercises, each with its own name and length (plus an optional short cue). Another site can open one with a single link:

```
https://tabata-vekaev.vercel.app/tabata?r=<payload>
```

`<payload>` is **base64url** (no padding) of UTF-8 JSON:

```json
{
  "name": "Posture (morning)",
  "prepareSec": 10,
  "cooldownSec": 0,
  "steps": [
    { "name": "Floor angels", "workSec": 60, "restSec": 5 },
    { "name": "Chin tucks", "workSec": 90, "restSec": 5, "note": "10 s holds × 9" },
    { "name": "Nod hold", "workSec": 10, "restSec": 3, "repeat": 10, "restAfterSec": 15 }
  ]
}
```

- `steps`: required, 1–50 items; each needs `name` (≤ 60 chars) and `workSec` (1–3600). `restSec` (0–3600, rest after that step; none after the last) and `note` (≤ 120 chars) are optional.
- `repeat` (2–99) runs a step several times in a row, shown as "Nod hold 3/10"; `restSec` is the rest between
  repeats and `restAfterSec` (optional) the rest after the last one. Older routines that spell out "Nod hold 1/10 …
  10/10", "…, set 1 / set 2" or "…, подход 1 / подход 2" with the same timing are folded into one repeated step when
  opened; the timing stays exactly the same.
- `prepareSec` (0–60, default 10) and `cooldownSec` (0–3600, default 0) are optional.
- A step may also carry `description` (a how-to, ≤ 600 chars) and `media` (a preview shown while training: an
  `https://` URL of a picture or a short clip; clips loop silently). While you work you see the current exercise;
  while you rest or get ready, the next one.
- A preview from a link is loaded from the address the link names, like any picture on a web page.
- Bad steps are dropped and numbers clamped; an unusable link is ignored. `/workout?r=…` works too.
- The link opens the routine on the config screen: one tap on **Start** runs it (that tap also unlocks sound), and **Save** keeps it as a preset.

Build a link in JavaScript:

```js
const json = JSON.stringify(routine)
const r = btoa(String.fromCharCode(...new TextEncoder().encode(json)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const url = `https://tabata-vekaev.vercel.app/tabata?r=${r}`
```

A built-in **Posture (morning)** routine is in the presets.

## ⌨️ Keyboard shortcuts

| Key | Action |
|-----|--------|
| `Space` | Start / pause / resume |
| `→` or `S` | Skip to next phase (Tabata) |
| `←` | Back |
| `R` | Restart / reset |
| `↑` / `↓` | Adjust the focused number field |

## 🚀 Quick start

```bash
npm install
npm run dev          # web app → http://localhost:5173
npm run dev:electron # run inside an Electron desktop window
```

## 📦 Build

```bash
npm run build            # web build → dist/   (deploy this)
npm run build:electron   # desktop installer → release/
npm run gen:assets       # regenerate icons + the Open Graph image
npm run lint             # eslint
```

> [!IMPORTANT]
> **Before deploying:** set your real domain in `.env` (`VITE_SITE_URL`) — it's injected into the canonical / Open Graph / structured-data tags — and replace `tabata.example` in `public/robots.txt`, `public/sitemap.xml` and `public/llms.txt`.

## 🧪 Test

```bash
npm run test:e2e         # Playwright (desktop Chromium + mobile)
npm run test:e2e:ui      # interactive UI mode
```

Timer tests drive a virtual clock (`page.clock`) so a 4-minute workout verifies in milliseconds, with zero flakiness.

## 🚢 Deploy

**Web → Cloudflare Pages** (or any static host): build command `npm run build`, output directory `dist`. No SPA config needed — Cloudflare Pages auto-serves `index.html` for client-side routes (don't add a `404.html` or a `/* /index.html` redirect, which Pages flags as a loop). Set `VITE_SITE_URL` to your domain so the canonical/OG tags are correct.

**Desktop → GitHub Releases**: push a `vX.Y.Z` tag and [`.github/workflows/release.yml`](.github/workflows/release.yml) builds installers on macOS/Windows/Linux and publishes them with auto-update metadata. The app then auto-updates via `electron-updater` (Windows/Linux work unsigned; macOS needs Developer ID signing + notarization).

## 🛠️ Tech stack

**Vite + React + TypeScript + TanStack Router** (file-based routes), styled with **Tailwind CSS v4** (CSS-first theming via `@theme inline` + CSS variables). **Electron** is an optional desktop wrapper that never touches the web build. End-to-end tested with **Playwright**.

A single env flag (`ELECTRON=1`) switches the two targets:

| | Web (`npm run build`) | Desktop (`npm run build:electron`) |
|---|---|---|
| `base` | `/` (absolute asset paths) | `./` (relative, for `file://`) |
| Router history | browser history | hash history |
| Electron main/preload | not built | built to `dist-electron/` |

The renderer never imports `electron` or any `node:*` module — the only desktop integration is a `contextBridge` flag in `electron/preload.ts`.

## 📁 Project structure

```
src/
  routes/                # TanStack file-based routes (each sets its own <title>)
    index.tsx            #   /         mode menu (Tabata / Clock / Timer)
    tabata.tsx           #   /tabata   config: fields, presets, Recent history
    workout.tsx          #   /workout  the running Tabata timer + done + confetti
    clock.tsx            #   /clock    huge live wall clock
    timer.tsx            #   /timer    simple countdown timer
  lib/
    tabata.ts            # config model + sequence builder (pure)
    routine.ts           # routine link encode / parse
    useTabataTimer.ts    # drift-free timer engine hook
    useTheme.ts          # theme (mode / accent / font)
    i18n.ts              # tiny i18n store + 6 language dictionaries
    audio.ts             # Web Audio cue engine
    storage.ts           # localStorage (config, presets, history, settings)
    platform.ts          # wake lock, fullscreen, Electron detection
  components/            # corner controls, theme panel, number stepper, modal, icons
  index.css             # Tailwind v4 + theme tokens (@theme inline)
electron/               # main + preload (desktop only)
e2e/                    # Playwright tests
public/                 # robots.txt, sitemap.xml, llms.txt, manifest, icons, og-image
```

## 🗺️ Roadmap

- More modes: EMOM, AMRAP, For Time
- Workout chaining (warm-up → Tabata → cooldown)
- Spoken round call-outs (TTS) and custom sounds
- Workout history & shareable preset links

## 📄 License

[MIT](LICENSE) — free to use, modify, and share.

<div align="center">
<sub>Built with care for people who count seconds. 💪</sub>
</div>
