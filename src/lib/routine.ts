// Routine links: another site can open a routine with one tap via
// `/tabata?r=<payload>`, where the payload is base64url-encoded UTF-8 JSON:
//
//   { "name": "Posture (morning)", "prepareSec": 10, "cooldownSec": 0,
//     "steps": [{ "name": "Floor angels", "workSec": 60, "restSec": 5, "note": "Slow" }] }
//
// Everything is validated and clamped by normalizeConfig; bad input yields null.

import { normalizeConfig, type RoutineStep, type TabataConfig } from './tabata'

/** Longest payload we try to decode (a 50-step routine fits comfortably). */
export const MAX_PARAM_LENGTH = 12_000

export interface RoutineLink {
  name: string
  prepareSec?: number
  cooldownSec?: number
  steps: RoutineStep[]
  /** Opened when the routine is finished. Read from desktop routine files only, never from a link. */
  doneUrl?: string
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return Uint8Array.from(bin, (ch) => ch.charCodeAt(0))
}

/** Encode a routine as the `r` link parameter. */
export function encodeRoutineParam(routine: RoutineLink): string {
  return toBase64Url(new TextEncoder().encode(JSON.stringify(routine)))
}

/** Decode the `r` link parameter into a ready-to-run config, or null if unusable. */
export function parseRoutineParam(param: unknown): TabataConfig | null {
  if (typeof param !== 'string' || !param || param.length > MAX_PARAM_LENGTH) return null
  try {
    // A link can come from anyone, so it never gets to name a done link.
    return parseRoutineJson(new TextDecoder('utf-8', { fatal: true }).decode(fromBase64Url(param.trim())), false)
  } catch {
    return null
  }
}

/** Longest routine file the desktop app takes (50 steps with how-to text fit several times over). */
export const MAX_ROUTINE_JSON_LENGTH = 200_000

/**
 * Routine JSON (a link's payload, or a routine file on the desktop) into a
 * ready-to-run config. Only a `trusted` source, the user's own routine files,
 * keeps its `doneUrl`.
 */
export function parseRoutineJson(json: unknown, trusted: boolean): TabataConfig | null {
  if (typeof json !== 'string' || !json || json.length > MAX_ROUTINE_JSON_LENGTH) return null
  try {
    const raw: unknown = JSON.parse(json)
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
    const r = raw as Record<string, unknown>
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
    const config = normalizeConfig({
      id: 'custom',
      name: typeof r.name === 'string' ? r.name : undefined,
      prepareSec: num(r.prepareSec),
      cooldownSec: num(r.cooldownSec),
      steps: r.steps as RoutineStep[],
      doneUrl: trusted && typeof r.doneUrl === 'string' ? r.doneUrl : undefined,
    })
    return config.steps ? config : null
  } catch {
    return null
  }
}
