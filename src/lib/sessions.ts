// Finished workouts, kept on this device: the streak, this week and totals on the trainings screen
// (like Language Memory's home: days in a row, the week as seven circles, total days, best streak).
// Sync to the account comes with sign-in (PLAN.md step 4).

export interface Session {
  /** Local date of the workout, YYYY-MM-DD. */
  day: string
  /** When it finished, ISO time. */
  at: string
  id: string
  name: string
  sec: number
}

const KEY = 'tabata.sessions'
const LIMIT = 3000

export function loadSessions(): Session[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown
    return Array.isArray(raw) ? raw.filter((s): s is Session => !!s && typeof (s as Session).day === 'string') : []
  } catch {
    return []
  }
}

export const dayKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function recordSession(entry: { id: string; name: string; sec: number }, now = new Date()): void {
  try {
    const next = [...loadSessions(), { ...entry, day: dayKey(now), at: now.toISOString() }].slice(-LIMIT)
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Best effort, like the rest of local storage.
  }
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/** 1 = Monday … 7 = Sunday. */
export const weekday = (d: Date): number => ((d.getDay() + 6) % 7) + 1

export interface Stats {
  /** Days in a row ending today, or yesterday when today has no workout yet. */
  streak: number
  best: number
  totalDays: number
  /** Monday … Sunday of this week: trained that day? */
  week: { day: string; done: boolean; today: boolean; future: boolean }[]
  doneToday: boolean
}

export function stats(sessions: Session[], now = new Date()): Stats {
  const days = new Set(sessions.map((s) => s.day))
  const today = dayKey(now)
  let streak = 0
  for (let d = days.has(today) ? now : addDays(now, -1); days.has(dayKey(d)); d = addDays(d, -1)) streak++

  let best = 0
  let run = 0
  let prev: string | null = null
  for (const day of [...days].sort()) {
    const [y, m, dd] = day.split('-').map(Number)
    run = prev && dayKey(addDays(new Date(y, m - 1, dd), -1)) === prev ? run + 1 : 1
    best = Math.max(best, run)
    prev = day
  }

  const monday = addDays(now, 1 - weekday(now))
  const week = Array.from({ length: 7 }, (_, i) => {
    const key = dayKey(addDays(monday, i))
    return { day: key, done: days.has(key), today: key === today, future: key > today }
  })
  return { streak, best, totalDays: days.size, week, doneToday: days.has(today) }
}
