import { test, expect } from '@playwright/test'
import { encodeRoutineParam, parseRoutineJson, parseRoutineParam, type RoutineLink } from '../src/lib/routine'
import { buildSequence, cleanDoneUrl, cleanMedia, normalizeConfig, sameConfig } from '../src/lib/tabata'

const RICH: RoutineLink = {
  name: 'Утро',
  prepareSec: 3,
  doneUrl: 'prelude://habit/done?name=Posture',
  steps: [
    {
      name: 'Открытая книга',
      workSec: 5,
      restSec: 2,
      note: '5 медленных повторов',
      description: 'Лягте на бок, колени согнуты. Верхняя рука описывает дугу, взгляд идёт за ладонью.',
      media: '/og-image.png',
    },
    { name: 'Кивок', workSec: 4, restSec: 0, description: 'Маленький кивок «да».', media: '/favicon.svg' },
  ],
}

// Pure logic: no browser needed.
test.describe('previews and the done link: model', () => {
  test('a step keeps its how-to text and preview through a link', () => {
    const config = parseRoutineParam(encodeRoutineParam(RICH))
    expect(config?.steps).toEqual(RICH.steps)
    const work = buildSequence(config!).filter((p) => p.kind === 'work')
    expect(work[0].description).toBe(RICH.steps[0].description)
    expect(work[0].media).toBe('/og-image.png')
    expect(work[1].media).toBe('/favicon.svg')
  })

  test('a preview is kept only as https, a same-origin path or a plain file name', () => {
    expect(cleanMedia('https://example.com/a.mp4')).toBe('https://example.com/a.mp4')
    expect(cleanMedia('/clips/a.mp4')).toBe('/clips/a.mp4')
    expect(cleanMedia('open_book.mp4')).toBe('open_book.mp4')
    for (const bad of [
      'http://example.com/a.mp4',
      'javascript:alert(1)',
      'file:///etc/passwd',
      '//evil.example/a.mp4',
      '../secret.mp4',
      '/a/../../b.mp4',
      'a b.mp4',
      'data:image/png;base64,AAAA',
      'x'.repeat(400),
      42,
    ]) {
      expect(cleanMedia(bad), String(bad)).toBe('')
    }
  })

  test('a done link is kept only for an allowed app, and only on a routine', () => {
    expect(cleanDoneUrl('prelude://habit/done?name=Posture')).toBe('prelude://habit/done?name=Posture')
    for (const bad of ['https://example.com', 'javascript:alert(1)', 'file:///x', 'prelude:x', 'prelude://a b', 7]) {
      expect(cleanDoneUrl(bad), String(bad)).toBe('')
    }
    // Only the user's own routine files may name one: a link from anywhere never does.
    expect(parseRoutineJson(JSON.stringify(RICH), true)?.doneUrl).toBe(RICH.doneUrl)
    expect(parseRoutineJson(JSON.stringify(RICH), false)?.doneUrl).toBeUndefined()
    expect(parseRoutineParam(encodeRoutineParam(RICH))?.doneUrl).toBeUndefined()
    expect(parseRoutineJson(JSON.stringify({ ...RICH, doneUrl: 'https://evil.example' }), true)?.doneUrl).toBeUndefined()
    // Plain intervals never carry one.
    expect(normalizeConfig({ workSec: 20, doneUrl: 'prelude://x' }).doneUrl).toBeUndefined()
  })

  test('routine files parse like links; text and previews tell routines apart', () => {
    const fromFile = parseRoutineJson(JSON.stringify(RICH), true)
    expect(fromFile?.name).toBe('Утро')
    expect(parseRoutineJson('not json', true)).toBeNull()
    expect(parseRoutineJson('x'.repeat(300_000), true)).toBeNull()
    const plain = normalizeConfig({ steps: RICH.steps.map(({ name, workSec, restSec }) => ({ name, workSec, restSec })) })
    expect(sameConfig(fromFile!, plain)).toBe(false)
  })
})

test.describe('previews and the done link: on screen', () => {
  test('the preview and how-to follow the exercise; the next one shows while waiting', async ({ page }) => {
    await page.clock.install()
    await page.clock.pauseAt(new Date('2030-01-01T00:00:00'))
    await page.goto(`/tabata?r=${encodeRoutineParam(RICH)}`)
    await page.getByRole('button', { name: 'Start' }).click()

    const media = page.getByTestId('step-media')
    const how = page.getByTestId('step-description')
    // Get ready: the first exercise, shown as what is coming.
    await expect(page.getByTestId('phase-label')).toHaveText('Get Ready')
    await expect(media).toHaveAttribute('src', '/og-image.png')
    await expect(how).toContainText('Лягте на бок')

    await page.clock.runFor(3100)
    await expect(page.getByTestId('step-name')).toHaveText('Открытая книга')
    await expect(media).toHaveAttribute('src', '/og-image.png')
    await expect(media).toBeVisible()

    await page.clock.runFor(5000) // rest: the next exercise's preview
    await expect(page.getByTestId('phase-label')).toHaveAttribute('data-phase', 'rest')
    await expect(media).toHaveAttribute('src', '/favicon.svg')
    await expect(how).toHaveText('Маленький кивок «да».')

    // Everything still fits the screen.
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
    expect(overflow).toBe(false)
  })

  test('a routine without previews looks as before', async ({ page }) => {
    await page.clock.install()
    await page.goto(
      `/tabata?r=${encodeRoutineParam({ name: 'Plain', prepareSec: 0, steps: [{ name: 'Squat', workSec: 5, restSec: 0 }] })}`,
    )
    await page.getByRole('button', { name: 'Start' }).click()
    await expect(page.getByTestId('step-name')).toHaveText('Squat')
    await expect(page.getByTestId('step-media')).toHaveCount(0)
    await expect(page.getByTestId('step-description')).toHaveCount(0)
  })

  test('a finished routine opens its done link once, and not again on reload', async ({ page }) => {
    // Stand in for the desktop bridge so the link is caught instead of leaving the page.
    await page.addInitScript(() => {
      const w = window as unknown as { electron: unknown; __done: string[] }
      w.__done = JSON.parse(sessionStorage.getItem('done') ?? '[]')
      w.electron = {
        isElectron: true,
        platform: 'test',
        openDoneUrl: async (url: string) => {
          w.__done.push(url)
          sessionStorage.setItem('done', JSON.stringify(w.__done))
        },
      }
    })
    await page.clock.install()
    await page.clock.pauseAt(new Date('2030-01-01T00:00:00'))
    // As the desktop does for a routine file: make it the current config.
    await page.addInitScript((json) => {
      if (!localStorage.getItem('tabata.config')) localStorage.setItem('tabata.config', json)
    }, JSON.stringify(parseRoutineJson(JSON.stringify(RICH), true)))
    await page.goto('/#/tabata')
    await page.getByRole('button', { name: 'Start' }).click()
    const done = () => page.evaluate(() => (window as unknown as { __done: string[] }).__done)

    await page.clock.runFor(3100 + 5000)
    expect(await done()).toEqual([]) // not before the end
    await page.clock.runFor(2000 + 4100)
    await expect(page.getByText('Done', { exact: true }).first()).toBeVisible()
    expect(await done()).toEqual(['prelude://habit/done?name=Posture'])

    await page.reload()
    await expect(page.getByText('Done', { exact: true }).first()).toBeVisible()
    expect(await done()).toEqual(['prelude://habit/done?name=Posture'])
  })
})
