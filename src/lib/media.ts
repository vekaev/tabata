// Turns a step's `media` value into something an <img>/<video> can load.
//
//   https://…        any device (the browser loads it as is)
//   /clips/a.mp4     same-origin path (files shipped with a self-hosted build)
//   a.mp4            a file in the desktop app's media folder, served by the
//                    Electron main process as tabata-media://local/a.mp4;
//                    ignored on the web

import { isElectron } from './platform'

export function mediaUrl(src: string | undefined): string | undefined {
  if (!src) return undefined
  if (src.startsWith('https://')) return src
  // The packaged desktop app runs from file://, where a "/" path would be a file on disk.
  if (src.startsWith('/')) return isElectron ? undefined : src
  return isElectron ? `tabata-media://local/${encodeURIComponent(src)}` : undefined
}

export const isVideo = (src: string): boolean => /\.(mp4|webm|m4v|mov)(\?.*)?$/i.test(src)
