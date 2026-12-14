import { test, expect } from '@playwright/test'
import { encodeRoutineParam } from '../src/lib/routine'
import { buildSequence, collapseSteps, normalizeConfig, type RoutineStep } from '../src/lib/tabata'
import { configToTraining, exerciseId, trainingToConfig } from '../src/lib/library'

// What the timer ran before repeats existed: each step once, its rest after it, none after the last.
function flatTiming(steps: RoutineStep[]): string[] {
  const out: string[] = []
  steps.forEach((s, i) => {
    out.push(`work:${s.workSec}`)
    if (s.restSec > 0 && i < steps.length - 1) out.push(`rest:${s.restSec}`)
  })
  return out
}
const timing = (steps: RoutineStep[]) =>
  buildSequence(normalizeConfig({ name: 'R', prepareSec: 0, steps }))
    .filter((p) => p.kind === 'work' || p.kind === 'rest')
    .map((p) => `${p.kind}:${p.durationSec}`)

const holds = (base: string, n: number, last = 3): RoutineStep[] =>
  Array.from({ length: n }, (_, i) => ({
    name: `${base} ${i + 1}/${n}`,
    workSec: 10,
    restSec: i === n - 1 ? last : 3,
    note: i === 0 ? 'Small yes nod' : 'Hold 10 s',
  }))

const MORNING: RoutineStep[] = [
  { name: 'Neck: nod down and up', workSec: 20, restSec: 15 },
  ...holds('Кивок, удержание', 10, 15),
  { name: 'Band pull-apart, set 1', workSec: 30, restSec: 5, note: '15 reps' },
  { name: 'Band pull-apart, set 2', workSec: 30, restSec: 5, note: '15 reps' },
  { name: 'Разведение резинки, подход 1', workSec: 30, restSec: 5, note: '15 повторов. Руки прямые' },
  { name: 'Разведение резинки, подход 2', workSec: 30, restSec: 5, note: '15 повторов' },
  { name: 'Prone Y-T raises', workSec: 50, restSec: 10 },
  { name: 'Prone Y-T raises', workSec: 50, restSec: 5 },
  { name: 'Doorway stretch, right, 1/2', workSec: 30, restSec: 5 },
  { name: 'Doorway stretch, left, 1/2', workSec: 30, restSec: 5 },
  { name: 'Doorway stretch, right, 2/2', workSec: 30, restSec: 5 },
  { name: 'Doorway stretch, left, 2/2', workSec: 30, restSec: 0 },
]

test.describe('repeat blocks', () => {
  test('folds counted runs into one step and keeps the timing identical', () => {
    const folded = collapseSteps(MORNING)
    expect(folded.map((s) => `${s.name}×${s.repeat ?? 1}`)).toEqual([
      'Neck: nod down and up×1',
      'Кивок, удержание×10',
      'Band pull-apart×2',
      'Разведение резинки×2',
      'Prone Y-T raises×2',
      // Alternating sides are not one exercise in a row: left as they are.
      'Doorway stretch, right, 1/2×1',
      'Doorway stretch, left, 1/2×1',
      'Doorway stretch, right, 2/2×1',
      'Doorway stretch, left, 2/2×1',
    ])
    expect(folded[1]).toMatchObject({ restSec: 3, restAfterSec: 15, note: 'Small yes nod' })
    expect(folded[4]).toMatchObject({ restSec: 10, restAfterSec: 5 })
    expect(timing(MORNING)).toEqual(flatTiming(MORNING))
  })

  test('the timer counts each repeat and names it k/N', () => {
    const config = normalizeConfig({ name: 'R', steps: holds('Nod hold', 3) })
    expect(config.steps).toHaveLength(1)
    expect(config.rounds).toBe(3)
    const work = buildSequence(config).filter((p) => p.kind === 'work')
    expect(work.map((p) => `${p.round}:${p.name}`)).toEqual(['1:Nod hold 1/3', '2:Nod hold 2/3', '3:Nod hold 3/3'])
    expect(work.every((p) => p.note === 'Small yes nod')).toBe(true)
  })

  test('does not fold steps whose timing or cue differs', () => {
    const steps: RoutineStep[] = [
      { name: 'Hold 1/2', workSec: 10, restSec: 3 },
      { name: 'Hold 2/2', workSec: 12, restSec: 3 },
      { name: 'Plank', workSec: 30, restSec: 5, note: 'Front' },
      { name: 'Plank', workSec: 30, restSec: 5, note: 'Side' },
      { name: 'Squat 2/3', workSec: 20, restSec: 5 },
      { name: 'Squat 3/3', workSec: 20, restSec: 5 },
      { name: 'Row 1/3', workSec: 20, restSec: 5 },
      { name: 'Row 2/3', workSec: 20, restSec: 5, note: 'Left' },
      { name: 'Row 3/3', workSec: 20, restSec: 5, note: 'Right' },
    ]
    expect(collapseSteps(steps).map((s) => s.repeat ?? 1)).toEqual([1, 1, 1, 1, 1, 1, 2, 1])
  })

  test('a link may carry repeat and rest-after directly', () => {
    const config = normalizeConfig({
      name: 'R',
      steps: [
        { name: 'Swing', workSec: 30, restSec: 15, repeat: 5, restAfterSec: 60 },
        { name: 'Goblet squat', workSec: 40, restSec: 20, repeat: 3 },
      ],
    })
    expect(config.rounds).toBe(8)
    expect(timing(config.steps!)).toEqual([
      ...['work:30', 'rest:15', 'work:30', 'rest:15', 'work:30', 'rest:15', 'work:30', 'rest:15', 'work:30', 'rest:60'],
      ...['work:40', 'rest:20', 'work:40', 'rest:20', 'work:40'],
    ])
  })

  test('a training lists each exercise once and runs the same as the routine it came from', () => {
    const routine = normalizeConfig({ id: 'am', name: 'Morning', prepareSec: 10, steps: MORNING })
    const { training, exercises } = configToTraining(routine)
    expect(exercises.map((e) => e.title)).toContain('Кивок, удержание')
    expect(new Set(exercises.map((e) => e.id)).size).toBe(exercises.length)
    expect(training.blocks.find((b) => b.exerciseId === exerciseId('Кивок, удержание'))?.repeat).toBe(10)
    const back = trainingToConfig(training, new Map(exercises.map((e) => [e.id, e])))
    expect(buildSequence(back)).toEqual(buildSequence(routine))
  })
})

test('the routine list shows a repeated exercise once with × N', async ({ page }) => {
  const r = encodeRoutineParam({ name: 'Neck control', prepareSec: 3, steps: holds('Nod hold', 10) })
  await page.goto(`/tabata?r=${r}`)
  const list = page.getByTestId('routine')
  await expect(list.locator('li')).toHaveCount(1)
  await expect(list.getByText('Nod hold', { exact: true })).toBeVisible()
  await expect(list.getByTestId('repeat')).toHaveText('× 10')
})
