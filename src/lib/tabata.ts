// Domain model for the Tabata timer and the logic that expands a config into a
// flat sequence of timed phases. Keeping this pure makes the timer engine and
// the UI trivial to reason about and test.

export type PhaseKind = 'prepare' | 'work' | 'rest' | 'rest-set' | 'cooldown' | 'done'

export interface TabataConfig {
  id: string
  name: string
  /** "Get ready" countdown before the first work interval. */
  prepareSec: number
  workSec: number
  restSec: number
  /** Work/rest rounds inside a single set. */
  rounds: number
  /** Groups of rounds. Rest separates sets; there is none after the last set. */
  sets: number
  restBetweenSetsSec: number
  /** Cooldown countdown after the final work interval. */
  cooldownSec: number
  /** Optional per-round labels (index = round - 1), repeated across sets. */
  roundNames?: string[]
  /**
   * A routine: ordered exercises, each with its own length. When present it
   * replaces rounds/sets/work/rest (those are derived from it) and the
   * sequence runs step by step: work, then that step's rest (none after the last).
   */
  steps?: RoutineStep[]
  /**
   * A routine may name a link to open once it has been run to the end, so the
   * app that sent it can tick it off (see lib/doneUrl.ts for what is allowed).
   */
  doneUrl?: string
}

export interface RoutineStep {
  name: string
  workSec: number
  /** Rest after this step (between repeats when it repeats); ignored after the last work of the routine. */
  restSec: number
  /**
   * How many times the step runs in a row (2–99). "Nod hold 1/10 … 10/10" is one
   * step with `repeat: 10`; the timer shows "Nod hold 3/10". Missing means once.
   */
  repeat?: number
  /** Rest after the last repeat, when it differs from `restSec` (a longer break before the next exercise). */
  restAfterSec?: number
  /**
   * Starts a circuit: this step and the next `steps - 1` run in order, `rounds` times, with
   * `restSec` between rounds (instead of the last step's own rest). After the last round the
   * last step's own rest applies.
   */
  circuit?: Circuit
  /** Optional short cue shown under the name. */
  note?: string
  /** Optional longer how-to, shown with the preview while training. */
  description?: string
  /**
   * Optional preview (looping clip or picture): an https URL, a same-origin
   * path, or a bare file name from the desktop plan folder (see lib/media.ts).
   */
  media?: string
  /** A video that shows how to do it (an https link, e.g. YouTube at the right second). */
  video?: string
}

export interface Circuit {
  steps: number
  rounds: number
  restSec: number
}

/** Limits for routine steps (they can arrive from a link, so keep them tight). */
export const ROUTINE_LIMITS = { steps: 50, name: 60, note: 120, description: 600, media: 300 } as const

/** A built-in preset carries a translation key for its display-name prefix. */
export type Preset = TabataConfig & { nameKey: string }

export interface Phase {
  kind: PhaseKind
  /** Duration in seconds (0 for the terminal `done` phase). */
  durationSec: number
  /** 1-based round within the current set; undefined for non-round phases. */
  round?: number
  /** 1-based set; undefined for prepare/done. */
  set?: number
  /** Optional label for a work phase (e.g. "Goblet squat"). */
  name?: string
  /** Optional short cue for a routine step. */
  note?: string
  /** Optional how-to and preview for a routine step. */
  description?: string
  media?: string
  video?: string
}

export const DEFAULT_CONFIG: Omit<TabataConfig, 'id' | 'name'> = {
  prepareSec: 10,
  workSec: 20,
  restSec: 10,
  rounds: 8,
  sets: 1,
  restBetweenSetsSec: 60,
  cooldownSec: 0,
}

export const PRESETS: Preset[] = [
  { id: 'classic', nameKey: 'pClassic', name: 'Classic', prepareSec: 10, workSec: 20, restSec: 10, rounds: 8, sets: 1, restBetweenSetsSec: 60, cooldownSec: 0 },
  { id: 'crosshero', nameKey: 'pGym', name: 'Gym', prepareSec: 10, workSec: 40, restSec: 10, rounds: 5, sets: 1, restBetweenSetsSec: 60, cooldownSec: 0 },
  { id: 'emom-style', nameKey: 'pSweat', name: 'Sweat', prepareSec: 10, workSec: 30, restSec: 30, rounds: 10, sets: 1, restBetweenSetsSec: 60, cooldownSec: 0 },
  { id: 'double', nameKey: 'pDouble', name: 'Double Tabata', prepareSec: 10, workSec: 20, restSec: 10, rounds: 8, sets: 2, restBetweenSetsSec: 60, cooldownSec: 0 },
]


const clampInt = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Math.round(Number.isFinite(value) ? value : min)))

const cleanText = (value: unknown, max: number) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : ''

/**
 * A preview source is kept only in one of three safe shapes: an https URL, a
 * same-origin absolute path, or a bare file name (resolved by lib/media.ts).
 */
export function cleanMedia(value: unknown): string {
  if (typeof value !== 'string') return ''
  const v = value.trim()
  if (!v || v.length > ROUTINE_LIMITS.media) return ''
  if (/^https:\/\/[^\s"'<>]+$/.test(v)) return v
  if (/^\/(?!\/)[\w./-]+$/.test(v) && !v.includes('..')) return v
  if (/^\w[\w.-]*$/.test(v) && !v.includes('..')) return v
  return ''
}

/** Apps a finished routine may report to. A link from anywhere else is dropped. */
export const DONE_URL_SCHEMES = ['prelude:'] as const

export function cleanDoneUrl(value: unknown): string {
  if (typeof value !== 'string') return ''
  const v = value.trim()
  if (!v || v.length > 300 || /\s/.test(v)) return ''
  return DONE_URL_SCHEMES.some((scheme) => v.toLowerCase().startsWith(`${scheme}//`)) ? v : ''
}

/**
 * Validate routine steps from any source (localStorage, a link). Bad entries
 * are dropped, numbers clamped, text trimmed. Returns undefined when nothing
 * usable is left, so the config falls back to plain intervals.
 */
export function normalizeSteps(raw: unknown): RoutineStep[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const steps: RoutineStep[] = []
  for (const item of raw.slice(0, ROUTINE_LIMITS.steps)) {
    if (!item || typeof item !== 'object') continue
    const s = item as Record<string, unknown>
    const name = cleanText(s.name, ROUTINE_LIMITS.name)
    const workSec = Number(s.workSec)
    if (!name || !Number.isFinite(workSec) || workSec <= 0) continue
    const note = cleanText(s.note, ROUTINE_LIMITS.note)
    const description = cleanText(s.description, ROUTINE_LIMITS.description)
    const media = cleanMedia(s.media)
    const video = typeof s.video === 'string' && /^https:\/\/[^\s"'<>]{1,300}$/.test(s.video.trim()) ? s.video.trim() : ''
    const restSec = clampInt(Number(s.restSec ?? 0) || 0, 0, 3600)
    const repeat = clampInt(Number(s.repeat ?? 1) || 1, 1, 99)
    const restAfter = Number(s.restAfterSec)
    const restAfterSec = Number.isFinite(restAfter) ? clampInt(restAfter, 0, 3600) : restSec
    const c = s.circuit as Record<string, unknown> | undefined
    const circuit =
      c && typeof c === 'object' && Number(c.steps) >= 1 && Number(c.rounds) >= 2
        ? { steps: clampInt(Number(c.steps), 1, 20), rounds: clampInt(Number(c.rounds), 2, 20), restSec: clampInt(Number(c.restSec) || 0, 0, 600) }
        : undefined
    steps.push({
      name,
      workSec: clampInt(workSec, 1, 3600),
      restSec,
      ...(repeat > 1 ? { repeat } : {}),
      ...(repeat > 1 && restAfterSec !== restSec ? { restAfterSec } : {}),
      ...(note ? { note } : {}),
      ...(description ? { description } : {}),
      ...(media ? { media } : {}),
      ...(video ? { video } : {}),
      ...(circuit ? { circuit } : {}),
    })
  }
  // A circuit may not run past the end of the routine.
  steps.forEach((st, i) => {
    if (st.circuit) st.circuit.steps = Math.min(st.circuit.steps, steps.length - i)
  })
  // Routines with circuits are written by hand (or by Claude) with repeats already in place: no folding.
  const collapsed = steps.some((st) => st.circuit) ? steps : collapseSteps(steps)
  return collapsed.length > 0 ? collapsed : undefined
}

export interface FlatWork {
  step: RoutineStep
  /** Name with its counters: "Nod hold 3/10", "Swing · 2/3" (circuit round). */
  name: string
  /** Rest after this work interval (before the next one). */
  restSec: number
}

/** Every work interval of a routine in order, with repeats and circuit rounds spelled out. */
export function flattenSteps(steps: RoutineStep[]): FlatWork[] {
  const out: FlatWork[] = []
  let i = 0
  while (i < steps.length) {
    const c = steps[i].circuit
    const span = c ? Math.max(1, Math.min(c.steps, steps.length - i)) : 1
    const rounds = c ? c.rounds : 1
    for (let r = 1; r <= rounds; r++) {
      for (let j = i; j < i + span; j++) {
        const s = steps[j]
        const times = s.repeat ?? 1
        for (let k = 1; k <= times; k++) {
          const lastOfRound = k === times && j === i + span - 1 && r < rounds
          out.push({
            step: s,
            name: `${s.name}${times > 1 ? ` ${k}/${times}` : ''}${rounds > 1 ? ` · ${r}/${rounds}` : ''}`,
            restSec: k < times ? s.restSec : lastOfRound ? c!.restSec : (s.restAfterSec ?? s.restSec),
          })
        }
      }
    }
    i += span
  }
  return out
}

/** Total work intervals in a routine (each repeat and circuit round counts). */
export const workCount = (steps: RoutineStep[]) => flattenSteps(steps).length

// "Nod hold 3/10", "Band pull-apart, set 2", "Разведение резинки, подход 2": a name with a running counter.
const COUNTER = /^(.*?)(?:[\s,·]+(?:set\s*|подход\s*)?(\d{1,2})\s*\/\s*(\d{1,2})|,\s*(?:set|подход)\s*(\d{1,2}))$/iu

function splitCounter(name: string): { base: string; k?: number } {
  const m = COUNTER.exec(name)
  if (!m || !m[1].trim()) return { base: name }
  return { base: m[1].trim(), k: Number(m[2] ?? m[4]) }
}

/**
 * Fold runs of the same exercise into one step with `repeat`: "Nod hold 1/10 …
 * 10/10", "Pull-apart, set 1 / set 2", or the same name twice in a row. Only when
 * the timing stays identical: same work, same rest between them; the last one's
 * rest becomes `restAfterSec`. Later steps repeat the first one's cue, or (in a counted run) share one of their own.
 */
export function collapseSteps(steps: RoutineStep[]): RoutineStep[] {
  const out: RoutineStep[] = []
  let i = 0
  while (i < steps.length) {
    const first = steps[i]
    const head = splitCounter(first.name)
    let j = i + 1
    if ((first.repeat ?? 1) === 1 && (head.k == null || head.k === 1)) {
      while (j < steps.length) {
        const s = steps[j]
        const cur = splitCounter(s.name)
        const prev = steps[j - 1]
        const counted = head.k != null ? cur.base === head.base && cur.k === j - i + 1 : s.name === first.name
        const same =
          counted &&
          (s.repeat ?? 1) === 1 &&
          s.workSec === first.workSec &&
          prev.restSec === first.restSec &&
          // A counted run may carry one filler cue on every later line ("Hold 10 s"): the first cue is kept.
          (!s.note || s.note === first.note || (head.k != null && (j === i + 1 || s.note === steps[i + 1].note))) &&
          (!s.description || s.description === first.description) &&
          (!s.media || s.media === first.media)
        if (!same) break
        j++
      }
    }
    const count = j - i
    if (count < 2) {
      out.push(first)
    } else {
      const last = steps[j - 1]
      out.push({
        ...first,
        name: head.base,
        repeat: count,
        ...(last.restSec !== first.restSec ? { restAfterSec: last.restSec } : {}),
      })
    }
    i = j
  }
  return out
}

/** Coerce raw form input into a valid config (defends against bad localStorage). */
export function normalizeConfig(c: Partial<TabataConfig>): TabataConfig {
  const steps = normalizeSteps(c.steps)
  if (steps) {
    // A routine: rounds/work/rest mirror the steps so labels and counts work.
    return {
      id: c.id ?? 'custom',
      name: cleanText(c.name, ROUTINE_LIMITS.name) || 'Routine',
      prepareSec: clampInt(c.prepareSec ?? DEFAULT_CONFIG.prepareSec, 0, 60),
      workSec: steps[0].workSec,
      restSec: steps[0].restSec,
      rounds: workCount(steps),
      sets: 1,
      restBetweenSetsSec: clampInt(c.restBetweenSetsSec ?? DEFAULT_CONFIG.restBetweenSetsSec, 0, 3600),
      cooldownSec: clampInt(c.cooldownSec ?? DEFAULT_CONFIG.cooldownSec, 0, 3600),
      steps,
      ...(cleanDoneUrl(c.doneUrl) ? { doneUrl: cleanDoneUrl(c.doneUrl) } : {}),
    }
  }
  return {
    id: c.id ?? 'custom',
    name: c.name ?? 'Custom',
    prepareSec: clampInt(c.prepareSec ?? DEFAULT_CONFIG.prepareSec, 0, 60),
    workSec: clampInt(c.workSec ?? DEFAULT_CONFIG.workSec, 1, 3600),
    restSec: clampInt(c.restSec ?? DEFAULT_CONFIG.restSec, 0, 3600),
    rounds: clampInt(c.rounds ?? DEFAULT_CONFIG.rounds, 1, 99),
    sets: clampInt(c.sets ?? DEFAULT_CONFIG.sets, 1, 99),
    restBetweenSetsSec: clampInt(c.restBetweenSetsSec ?? DEFAULT_CONFIG.restBetweenSetsSec, 0, 3600),
    cooldownSec: clampInt(c.cooldownSec ?? DEFAULT_CONFIG.cooldownSec, 0, 3600),
    ...(Array.isArray(c.roundNames)
      ? { roundNames: c.roundNames.map((n) => String(n ?? '').slice(0, 40)) }
      : {}),
  }
}

/** Expand a config into the ordered list of phases the timer will run through. */
export function buildSequence(config: TabataConfig): Phase[] {
  const c = normalizeConfig(config)
  const phases: Phase[] = []

  if (c.prepareSec > 0) {
    phases.push({ kind: 'prepare', durationSec: c.prepareSec })
  }

  if (c.steps) {
    const flat = flattenSteps(c.steps)
    flat.forEach((w, i) => {
      const round = i + 1
      phases.push({
        kind: 'work',
        durationSec: w.step.workSec,
        round,
        set: 1,
        name: w.name,
        note: w.step.note,
        description: w.step.description,
        media: w.step.media,
        video: w.step.video,
      })
      if (w.restSec > 0 && round < flat.length) phases.push({ kind: 'rest', durationSec: w.restSec, round, set: 1 })
    })
    if (c.cooldownSec > 0) phases.push({ kind: 'cooldown', durationSec: c.cooldownSec })
    phases.push({ kind: 'done', durationSec: 0 })
    return phases
  }

  for (let set = 1; set <= c.sets; set++) {
    for (let round = 1; round <= c.rounds; round++) {
      const name = c.roundNames?.[round - 1]?.trim() || undefined
      phases.push({ kind: 'work', durationSec: c.workSec, round, set, name })
      const isLastRoundOfLastSet = set === c.sets && round === c.rounds
      // Skip the trailing rest at the very end so the timer ends on work.
      if (c.restSec > 0 && !isLastRoundOfLastSet) {
        phases.push({ kind: 'rest', durationSec: c.restSec, round, set })
      }
    }
    if (set < c.sets && c.restBetweenSetsSec > 0) {
      phases.push({ kind: 'rest-set', durationSec: c.restBetweenSetsSec, set })
    }
  }

  if (c.cooldownSec > 0) {
    phases.push({ kind: 'cooldown', durationSec: c.cooldownSec })
  }

  phases.push({ kind: 'done', durationSec: 0 })
  return phases
}

export function totalDurationSec(config: TabataConfig): number {
  return buildSequence(config).reduce((sum, p) => sum + p.durationSec, 0)
}

const NUMERIC_KEYS = [
  'prepareSec',
  'workSec',
  'restSec',
  'rounds',
  'sets',
  'restBetweenSetsSec',
  'cooldownSec',
] as const

const stepsKey = (c: TabataConfig) =>
  c.steps
    ? JSON.stringify(
        c.steps.map((s) => [
          s.name, s.workSec, s.restSec, s.repeat ?? 1, s.restAfterSec ?? s.restSec, JSON.stringify(s.circuit ?? null),
          s.note ?? '', s.description ?? '', s.media ?? '',
        ]),
      )
    : ''

/**
 * Two configs are "the same" if all their numeric fields match (name/id aside)
 * and, for routines, their steps match too.
 */
export function sameConfig(a: TabataConfig, b: TabataConfig): boolean {
  return NUMERIC_KEYS.every((k) => a[k] === b[k]) && stepsKey(a) === stepsKey(b)
}

/**
 * A short human label derived from a config, e.g. "20/10 × 8" or "20/10 × 8 × 2".
 * A routine is labelled by its name and length, e.g. "Posture (morning) · 13:10".
 */
export function configLabel(config: TabataConfig): string {
  const c = normalizeConfig(config)
  if (c.steps) return `${c.name} · ${formatClock(totalDurationSec(c))}`
  const base = `${c.workSec}/${c.restSec} × ${c.rounds}`
  return c.sets > 1 ? `${base} × ${c.sets}` : base
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds))
  const hh = Math.floor(s / 3600)
  const mm = Math.floor((s % 3600) / 60)
  const ss = s % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return hh > 0 ? `${pad(hh)}:${pad(mm)}:${pad(ss)}` : `${pad(mm)}:${pad(ss)}`
}

// Defined last: it runs normalizeConfig at module load, which needs the helpers above.
const step = (name: string, workSec: number, restSec: number, note?: string): RoutineStep =>
  note ? { name, workSec, restSec, note } : { name, workSec, restSec }

/** Built-in routines: each exercise has its own name and length. */
export const ROUTINE_PRESETS: Preset[] = [
  {
    id: 'posture-morning',
    nameKey: 'pPosture',
    name: 'Posture (morning)',
    ...DEFAULT_CONFIG,
    steps: [
      step('Upper-back opener over roller', 60, 5),
      step('Doorway chest stretch', 30, 5),
      step('Doorway chest stretch (other foot)', 30, 5),
      step('Floor angels', 60, 5),
      step('Chin tucks', 90, 5, '10 s holds × 9'),
      step('2-minute band raise', 120, 5),
      step('Prone Y-T raises', 50, 10),
      step('Prone Y-T raises', 50, 5),
      step('Band pull-aparts', 40, 10),
      step('Band pull-aparts', 40, 5),
      step('Band external rotation right', 40, 5),
      step('Band external rotation left', 40, 5),
      step('Dead bug', 60, 0),
    ],
  },
].map((p) => ({ ...normalizeConfig(p), nameKey: p.nameKey }))
