// The library model that sync, sharing and the MCP build on (PLAN.md, "Accounts, sync and Claude").
//
// An exercise is written once: title, how-to and pictures. A training is a list of blocks; each block
// points to an exercise and says how long, how many times and a short note for this use. A routine
// (TabataConfig with steps) is what the timer runs, so trainings turn into routines and back.

import { collapseSteps, normalizeConfig, type RoutineStep, type TabataConfig } from './tabata'

export type Visibility = 'private' | 'link' | 'public'

export interface Exercise {
  id: string
  title: string
  /** Longer how-to. */
  description?: string
  /** Pictures or looping clips (https URLs or file names), the first one is shown while training. */
  media?: string[]
  tags?: string[]
}

export interface Block {
  exerciseId: string
  workSec: number
  /** Rest between repeats, and after the block unless `restAfterSec` says otherwise. */
  restSec: number
  repeat?: number
  restAfterSec?: number
  /** A short cue for this use only ("left side", "week 3: heavier bell"). */
  note?: string
}

export interface Training {
  id: string
  name: string
  /** Cover picture for the home screen card. */
  cover?: string
  prepareSec: number
  cooldownSec: number
  blocks: Block[]
  /** The training this one was copied from, for variations ("make a variation"). */
  parentId?: string
  visibility?: Visibility
  tags?: string[]
}

/** A stable id from a title, so the same exercise in two trainings becomes one library entry. */
export function exerciseId(title: string): string {
  const slug = title
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return slug || 'exercise'
}

/** Turn a training into the routine the timer runs. Unknown exercises are skipped. */
export function trainingToConfig(training: Training, exercises: Map<string, Exercise>): TabataConfig {
  const steps: RoutineStep[] = []
  for (const b of training.blocks) {
    const ex = exercises.get(b.exerciseId)
    if (!ex) continue
    steps.push({
      name: ex.title,
      workSec: b.workSec,
      restSec: b.restSec,
      ...(b.repeat && b.repeat > 1 ? { repeat: b.repeat } : {}),
      ...(b.restAfterSec != null ? { restAfterSec: b.restAfterSec } : {}),
      ...(b.note ? { note: b.note } : {}),
      ...(ex.description ? { description: ex.description } : {}),
      ...(ex.media?.[0] ? { media: ex.media[0] } : {}),
    })
  }
  return normalizeConfig({ id: training.id, name: training.name, prepareSec: training.prepareSec, cooldownSec: training.cooldownSec, steps })
}

/**
 * Turn a routine (a link, a desktop file, a preset) into a training plus the exercises it uses.
 * Repeated runs are folded into one block, and an exercise used twice is listed once.
 */
export function configToTraining(config: TabataConfig, id = config.id): { training: Training; exercises: Exercise[] } {
  const library = new Map<string, Exercise>()
  const blocks: Block[] = collapseSteps(config.steps ?? []).map((s) => {
    const exId = exerciseId(s.name)
    const known = library.get(exId)
    if (!known) {
      library.set(exId, {
        id: exId,
        title: s.name,
        ...(s.description ? { description: s.description } : {}),
        ...(s.media ? { media: [s.media] } : {}),
      })
    } else {
      // Keep the first how-to and picture found for an exercise.
      if (!known.description && s.description) known.description = s.description
      if (!known.media && s.media) known.media = [s.media]
    }
    return {
      exerciseId: exId,
      workSec: s.workSec,
      restSec: s.restSec,
      ...(s.repeat && s.repeat > 1 ? { repeat: s.repeat } : {}),
      ...(s.restAfterSec != null ? { restAfterSec: s.restAfterSec } : {}),
      ...(s.note ? { note: s.note } : {}),
    }
  })
  return {
    training: { id, name: config.name, prepareSec: config.prepareSec, cooldownSec: config.cooldownSec, blocks },
    exercises: [...library.values()],
  }
}
