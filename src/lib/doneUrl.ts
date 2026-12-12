// A routine can carry a `doneUrl`: a link opened once, when the routine has
// been run to the end, so the app that started it can tick it off. Only the
// schemes in DONE_URL_SCHEMES pass (normalizeConfig drops anything else, and
// the desktop main process checks again before handing the link to the OS).

import { electron } from './platform'
import { cleanDoneUrl } from './tabata'

export function openDoneUrl(url: string | undefined): void {
  const clean = cleanDoneUrl(url)
  if (!clean) return
  if (electron?.openDoneUrl) void electron.openDoneUrl(clean)
  else window.location.assign(clean)
}
