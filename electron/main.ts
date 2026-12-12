import { app, BrowserWindow, Menu, dialog, ipcMain, protocol, screen, shell } from 'electron'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import electronUpdater from 'electron-updater'
import contextMenu from 'electron-context-menu'
import { GITHUB_REPO } from '../src/lib/links'
import { cleanDoneUrl } from '../src/lib/tabata'
import { MAX_ROUTINE_JSON_LENGTH } from '../src/lib/routine'

const { autoUpdater } = electronUpdater
const __dirname = path.dirname(fileURLToPath(import.meta.url))

// vite-plugin-electron injects these. In dev the renderer is served by Vite;
// in production it is the built index.html next to this file.
const DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL
const RENDERER_DIST = path.join(__dirname, '../dist')
const isMac = process.platform === 'darwin'

let win: BrowserWindow | null = null

// ---- Window-state persistence (hand-rolled: no extra runtime dependency) ----
const STATE_FILE = path.join(app.getPath('userData'), 'window-state.json')

interface WinState {
  width: number
  height: number
  x?: number
  y?: number
}

function loadWindowState(): WinState {
  try {
    const s = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as WinState
    // Only restore the position if it's still on a connected display.
    if (s.x != null && s.y != null) {
      const onScreen = screen.getAllDisplays().some((d) => {
        const b = d.bounds
        return s.x! >= b.x && s.y! >= b.y && s.x! < b.x + b.width && s.y! < b.y + b.height
      })
      if (!onScreen) {
        delete s.x
        delete s.y
      }
    }
    return s
  } catch {
    return { width: 1100, height: 760 }
  }
}

function saveWindowState() {
  if (!win || win.isMinimized() || win.isFullScreen()) return
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(win.getBounds()))
  } catch {
    /* best-effort */
  }
}

// ---- The user's own routines and previews ----
// Two folders under userData, outside the app bundle, so they are the user's
// own files and survive updates:
//   routines/<id>.json   a routine (the same JSON a routine link carries)
//   media/<file>         previews its steps name by bare file name
// `tabata://routine/<id>` opens a routine (add `?start=1` to run it at once);
// previews reach the renderer as tabata-media://local/<file>.
const ROUTINES_DIR = path.join(app.getPath('userData'), 'routines')
const MEDIA_DIR = path.join(app.getPath('userData'), 'media')
const MEDIA_TYPES: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
}
const MAX_MEDIA_BYTES = 50 * 1024 * 1024
/** A plain file name: no folders, no "..", so it cannot point outside its folder. */
const plainName = (name: string) => /^\w[\w.-]*$/.test(name) && !name.includes('..')

protocol.registerSchemesAsPrivileged([
  { scheme: 'tabata-media', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
])

function serveMedia() {
  protocol.handle('tabata-media', async (request) => {
    try {
      const url = new URL(request.url)
      const name = decodeURIComponent(url.pathname.replace(/^\//, ''))
      const type = MEDIA_TYPES[path.extname(name).toLowerCase()]
      if (url.host !== 'local' || !plainName(name) || !type) return new Response(null, { status: 404 })
      const file = path.join(MEDIA_DIR, name)
      if ((await fs.promises.stat(file)).size > MAX_MEDIA_BYTES) return new Response(null, { status: 404 })
      const buf = await fs.promises.readFile(file)
      // Videos ask for byte ranges (needed to loop and seek).
      const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '')
      if (range && (range[1] || range[2])) {
        const end = range[1] && range[2] ? Math.min(Number(range[2]), buf.length - 1) : buf.length - 1
        const start = range[1] ? Number(range[1]) : Math.max(0, buf.length - Number(range[2]))
        if (start > end) {
          return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${buf.length}` } })
        }
        return new Response(new Uint8Array(buf.subarray(start, end + 1)), {
          status: 206,
          headers: {
            'Content-Type': type,
            'Content-Range': `bytes ${start}-${end}/${buf.length}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': String(end - start + 1),
          },
        })
      }
      return new Response(new Uint8Array(buf), {
        headers: { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': String(buf.length) },
      })
    } catch {
      return new Response(null, { status: 404 })
    }
  })
}

/** A routine link waiting for the window to be ready to take it. */
let pendingRoutine: { json: string; start: boolean } | null = null

/**
 * Hand the waiting routine to the page. While the page is still loading it is
 * kept until the page asks for it (`routine:pending`, sent once it listens).
 */
function deliverRoutine(pageAsked = false) {
  if (!pendingRoutine || !win || (!pageAsked && win.webContents.isLoading())) return
  const { json, start } = pendingRoutine
  pendingRoutine = null
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
  win.webContents.send('open-routine', json, start)
}

/** `tabata://routine/<id>[?start=1]`: read routines/<id>.json and hand it to the window. */
function openRoutineLink(link: string) {
  try {
    const url = new URL(link)
    const id = decodeURIComponent(url.pathname.replace(/^\/+|\/+$/g, ''))
    if (url.protocol !== 'tabata:' || url.host !== 'routine' || !plainName(id)) return
    const file = path.join(ROUTINES_DIR, `${id}.json`)
    if (fs.statSync(file).size > MAX_ROUTINE_JSON_LENGTH) return
    pendingRoutine = { json: fs.readFileSync(file, 'utf8'), start: url.searchParams.get('start') === '1' }
    if (!win && app.isReady()) createWindow()
    deliverRoutine()
  } catch {
    /* an unknown routine or a bad link: nothing to open */
  }
}

function initIpc() {
  // The page asks once it can listen: hand over a link that came in early.
  ipcMain.handle('routine:pending', () => deliverRoutine(true))
  // A finished routine reports back: only an allowed link reaches the OS.
  ipcMain.handle('done:open', (_event, url: unknown) => {
    const clean = cleanDoneUrl(url)
    if (clean) void shell.openExternal(clean)
  })
}

function createWindow() {
  const state = loadWindowState()

  win = new BrowserWindow({
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 480,
    minHeight: 480,
    show: false, // show on ready-to-show to avoid a white flash
    backgroundColor: '#0a0a0a',
    autoHideMenuBar: true,
    title: 'Tabata',
    // Drop the OS title bar so the app fills the window. macOS keeps the traffic
    // lights (nudged into place); Windows/Linux get a themed overlay so the
    // close/min/max buttons remain available.
    titleBarStyle: 'hidden',
    ...(isMac
      ? { trafficLightPosition: { x: 14, y: 18 } }
      : { titleBarOverlay: { color: '#0a0a0a', symbolColor: '#ffffff', height: 40 } }),
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  win.once('ready-to-show', () => win?.show())
  win.on('close', saveWindowState)
  win.on('closed', () => {
    win = null
  })

  if (DEV_SERVER_URL) {
    void win.loadURL(DEV_SERVER_URL)
  } else {
    void win.loadFile(path.join(RENDERER_DIST, 'index.html'))
  }
}

// Native macOS-style menu so the standard shortcuts (⌘C/V/Q/W, fullscreen, …)
// work and the app menu looks right. role-based items wire themselves up.
function buildMenu() {
  const template: Electron.MenuItemConstructorOptions[] = [
    ...(isMac ? [{ role: 'appMenu' as const }] : []),
    { role: 'fileMenu' },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { role: 'windowMenu' },
    {
      role: 'help',
      submenu: [
        {
          label: 'Tabata Timer on GitHub',
          click: () => void shell.openExternal(GITHUB_REPO),
        },
      ],
    },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

// Security: open external links/new windows in the OS browser and block any
// in-app navigation away from our own content.
function hardenNavigation() {
  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(({ url }) => {
      void shell.openExternal(url)
      return { action: 'deny' }
    })
    contents.on('will-navigate', (event, url) => {
      const allowed = DEV_SERVER_URL ?? 'file://'
      if (!url.startsWith(allowed)) {
        event.preventDefault()
        void shell.openExternal(url)
      }
    })
  })
}

// Auto-update from GitHub Releases (electron-updater). Checks on launch and
// every few hours; prompts to restart once an update is downloaded.
function initAutoUpdates() {
  if (DEV_SERVER_URL) return // only in packaged builds
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('update-downloaded', async (info) => {
    if (!win) return
    const { response } = await dialog.showMessageBox(win, {
      type: 'info',
      buttons: ['Restart now', 'Later'],
      defaultId: 0,
      cancelId: 1,
      title: 'Update ready',
      message: `Tabata ${info.version} is ready.`,
      detail: 'Restart to apply the update.',
    })
    if (response === 0) autoUpdater.quitAndInstall()
  })
  autoUpdater.on('error', (err) => console.error('auto-update error', err))

  void autoUpdater.checkForUpdates()
  setInterval(() => void autoUpdater.checkForUpdates(), 1000 * 60 * 60 * 4)
}

// Right-click menu (cut/copy/paste, copy link, inspect in dev).
contextMenu({ showInspectElement: !app.isPackaged })

// A routine opened by link starts on its own (no click), so let its cues sound.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')

// macOS hands a tabata:// link to the running app (or the one it just launched).
app.on('open-url', (event, url) => {
  event.preventDefault()
  openRoutineLink(url)
})

// Single-instance: focus the existing window instead of opening a second one.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', (_event, argv) => {
    // Windows / Linux pass the link as an argument to the second instance.
    const link = argv.find((a) => a.startsWith('tabata://'))
    if (link) openRoutineLink(link)
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.focus()
  })

  app.whenReady().then(() => {
    buildMenu()
    hardenNavigation()
    serveMedia()
    initIpc()
    // Only the installed app registers itself for tabata:// links.
    if (app.isPackaged) app.setAsDefaultProtocolClient('tabata')
    const link = process.argv.find((a) => a.startsWith('tabata://'))
    if (link) openRoutineLink(link)
    if (!win) createWindow()
    initAutoUpdates()
  })

  app.on('window-all-closed', () => {
    if (!isMac) app.quit()
    win = null
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
}
