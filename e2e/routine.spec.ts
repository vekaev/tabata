import { test, expect, type Page } from '@playwright/test'
import { encodeRoutineParam, parseRoutineParam, type RoutineLink } from '../src/lib/routine'
import {
  ROUTINE_PRESETS,
  buildSequence,
  configLabel,
  normalizeConfig,
  sameConfig,
  totalDurationSec,
} from '../src/lib/tabata'

const ROUTINE: RoutineLink = {
  name: 'Posture test',
  prepareSec: 3,
  steps: [
    { name: 'Floor angels', workSec: 5, restSec: 2, note: 'Slow, ribs down' },
    { name: 'Chin tucks', workSec: 4, restSec: 3 },
    { name: 'Dead bug', workSec: 3, restSec: 9 },
  ],
}

// Pure logic: no browser needed (these run in Node via the Playwright runner).
test.describe('routine model', () => {
  test('expands steps into work/rest phases with names and cues', () => {
    const config = normalizeConfig({ name: 'R', prepareSec: 3, cooldownSec: 4, steps: ROUTINE.steps })
    const seq = buildSequence(config)
    expect(seq.map((p) => `${p.kind}:${p.durationSec}:${p.name ?? ''}`)).toEqual([
      'prepare:3:',
      'work:5:Floor angels',
      'rest:2:',
      'work:4:Chin tucks',
      'rest:3:',
      'work:3:Dead bug', // no rest after the last step
      'cooldown:4:',
      'done:0:',
    ])
    expect(seq[1].note).toBe('Slow, ribs down')
    expect(config.rounds).toBe(3)
    expect(config.sets).toBe(1)
    expect(totalDurationSec(config)).toBe(3 + 5 + 2 + 4 + 3 + 3 + 4)
  })

  test('round-trips through the link parameter, including non-ASCII text', () => {
    const param = encodeRoutineParam({ ...ROUTINE, name: 'Осанка — утро ✓' })
    expect(param).toMatch(/^[A-Za-z0-9_-]+$/)
    const config = parseRoutineParam(param)
    expect(config?.name).toBe('Осанка — утро ✓')
    expect(config?.prepareSec).toBe(3)
    expect(config?.steps).toEqual(ROUTINE.steps)
  })

  test('rejects or cleans bad input', () => {
    expect(parseRoutineParam(undefined)).toBeNull()
    expect(parseRoutineParam('')).toBeNull()
    expect(parseRoutineParam('not base64 !!')).toBeNull()
    expect(parseRoutineParam(encodeRoutineParam({ name: 'x', steps: [] }))).toBeNull()
    expect(parseRoutineParam('x'.repeat(20_000))).toBeNull()

    const messy = parseRoutineParam(
      encodeRoutineParam({
        name: '  Messy  ',
        prepareSec: 999,
        steps: [
          { name: '', workSec: 10, restSec: 0 }, // no name → dropped
          { name: 'Bad time', workSec: -5, restSec: 0 }, // no work time → dropped
          { name: 'Long'.repeat(40), workSec: 99999, restSec: -3, note: 'n'.repeat(500) },
          ...Array.from({ length: 80 }, (_, i) => ({ name: `S${i}`, workSec: 10, restSec: 5 })),
        ],
      } as RoutineLink),
    )
    expect(messy?.name).toBe('Messy')
    expect(messy?.prepareSec).toBe(60)
    expect(messy?.steps?.[0].name.length).toBe(60)
    expect(messy?.steps?.[0].workSec).toBe(3600)
    expect(messy?.steps?.[0].restSec).toBe(0)
    expect(messy?.steps?.[0].note?.length).toBe(120)
    expect(messy?.steps?.length).toBe(48) // 50-entry cap, two of which were invalid
  })

  test('routines compare by their steps and label by name', () => {
    const a = normalizeConfig({ steps: ROUTINE.steps, name: 'A' })
    const b = normalizeConfig({ steps: [...ROUTINE.steps].reverse(), name: 'A' })
    expect(sameConfig(a, a)).toBe(true)
    expect(sameConfig(a, b)).toBe(false)
    expect(configLabel(a)).toBe('A · 00:27')

    const posture = ROUTINE_PRESETS[0]
    expect(posture.steps).toHaveLength(11) // Y-T raises and pull-aparts fold into × 2
    expect(posture.rounds).toBe(13)
    expect(totalDurationSec(posture)).toBe(10 + 710 + 70) // prepare + work + rests
  })
})

async function openLink(page: Page, path: string) {
  await page.clock.install()
  await page.clock.pauseAt(new Date('2030-01-01T00:00:00'))
  await page.goto(path)
}

test.describe('routine links', () => {
  test('a link opens the routine; Start runs it step by step', async ({ page }) => {
    await openLink(page, `/tabata?r=${encodeRoutineParam(ROUTINE)}`)

    const routine = page.getByTestId('routine')
    await expect(routine.getByText('Posture test')).toBeVisible()
    await expect(routine.getByText('Chin tucks')).toBeVisible()
    await expect(page).toHaveURL(/\/tabata$/) // param dropped after reading
    // A routine sets its own lengths: no Rounds/Work steppers.
    await expect(page.getByTestId('rounds')).toHaveCount(0)

    await page.getByRole('button', { name: 'Start' }).click()
    const phase = page.getByTestId('phase-label')
    const name = page.getByTestId('step-name')
    await expect(phase).toHaveText('Get Ready')
    await expect(name).toHaveText('Next: Floor angels')

    await page.clock.runFor(3100)
    await expect(phase).toHaveAttribute('data-phase', 'work')
    await expect(name).toHaveText('Floor angels')
    await expect(page.getByTestId('step-note')).toHaveText('Slow, ribs down')
    await expect(page.getByText('Exercise 1 / 3')).toBeVisible()

    await page.clock.runFor(5000)
    await expect(phase).toHaveAttribute('data-phase', 'rest')
    await expect(name).toHaveText('Next: Chin tucks')
    await expect(page.getByTestId('time-remaining')).toHaveText('00:02')

    await page.clock.runFor(2000)
    await expect(name).toHaveText('Chin tucks')
    await expect(page.getByTestId('time-remaining')).toHaveText('00:04')
  })

  test('a link aimed at /workout lands on the routine too', async ({ page }) => {
    await openLink(page, `/workout?r=${encodeRoutineParam(ROUTINE)}`)
    await expect(page).toHaveURL(/\/tabata$/)
    await expect(page.getByTestId('routine').getByText('Posture test')).toBeVisible()
  })

  test('a bad link is ignored', async ({ page }) => {
    await openLink(page, '/tabata?r=%%%garbage')
    await expect(page.getByTestId('rounds')).toBeVisible()
    await expect(page.getByTestId('routine')).toHaveCount(0)
  })

  test('a routine from a link can be saved as a preset', async ({ page }) => {
    // Real clock here: the save dialog's close animation needs time to pass.
    await page.goto(`/tabata?r=${encodeRoutineParam(ROUTINE)}`)
    await page.getByRole('button', { name: 'Save preset' }).click()
    await expect(page.getByTestId('preset-name')).toHaveValue('Posture test · 00:20')
    await page.getByTestId('preset-name').fill('My posture')
    await page.getByTestId('preset-name').press('Enter')

    await page.getByRole('button', { name: /Clear routine/ }).click()
    await expect(page.getByTestId('routine')).toHaveCount(0)
    await page.getByRole('button', { name: 'My posture', exact: true }).click()
    await expect(page.getByTestId('routine').getByText('Dead bug')).toBeVisible()
  })
})
