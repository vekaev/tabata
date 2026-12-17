// The owner's own trainings: a coached morning week (20–30 min, kettlebell 14–40 lb / 6–18 kg at home,
// a gym in the building) built 2026-12-17 for a strong back, posture, neck, no forward head, a lean trained
// core; plus the owner's own kettlebell circuit from ~/Documents/training.txt. Russian, the owner's language.
// Weights are suggestions inside the owner's 6–18 kg range. Not medical advice; stop on dizziness, numbness
// or pain that runs into the arm (posture-notes Part VI).

import { normalizeConfig, type RoutineStep, type TabataConfig } from '../lib/tabata'

export interface TrainingCard {
  config: TabataConfig
  /** Weekdays this training is planned for, 1 = Monday … 7 = Sunday. */
  days: number[]
  /** One line under the name on the card. */
  focus: string
  /** Collection ("подборка") the card belongs to. */
  collection: 'week' | 'extra'
}

const s = (name: string, workSec: number, restSec: number, note?: string, extra: Partial<RoutineStep> = {}): RoutineStep => ({
  name,
  workSec,
  restSec,
  ...(note ? { note } : {}),
  ...extra,
})

/** Every morning first: breathing, deep neck flexors, neck isometrics, wall slides (about 6 min). */
const NECK: RoutineStep[] = [
  s('Дыхание: рёбра вверх, макушка вверх', 90, 5, 'Руки на рёбрах. Вдох в спину, на выдохе рёбра не опускай'),
  s('Кивок, удержание', 10, 3, 'Лёжа: маленький кивок «да», язык на нёбе, голова на полу', { repeat: 8, restAfterSec: 5 }),
  s('Изометрия шеи', 20, 5, 'Лоб → левый бок → правый бок → затылок. 30 % силы, голова не двигается', { repeat: 4 }),
  s('Скольжение у стены', 40, 10, '10 медленных. Затылок, лопатки и поясница у стены'),
]

// Form videos, checked 2026-12-17 that they exist and who made them; start second = where the demo begins.
const YT = (id: string, t: number) => ({ video: `https://www.youtube.com/watch?v=${id}&t=${t}s` })
const V = {
  halo: YT('25xdtjbFPtw', 66), // Mark Wildman
  swing: YT('yHxcTn1UeAc', 36), // StrongFirst
  snatch: YT('xQqCyl-2ixQ', 131), // Mark Wildman
  goblet: YT('aEbQO49ru4Q', 7), // Dan John
  row: YT('ZeF3U4aR32U', 44), // Zack Henderson
  getup: YT('jFK8FOiLa_M', 14), // Squat University
}

const circuit = (steps: number, rounds: number, restSec: number) => ({ circuit: { steps, rounds, restSec } })

const routine = (id: string, name: string, steps: RoutineStep[]): TabataConfig =>
  normalizeConfig({ id, name, prepareSec: 10, cooldownSec: 0, steps })

export const TRAININGS: TrainingCard[] = [
  {
    days: [1],
    collection: 'week',
    focus: 'Твой круг: плечи, свинг, рывок, присед, тяга',
    config: routine('kb-halo-circuit', 'Гиря: круг Halo', [
      ...NECK,
      s('Halo', 40, 20, '5 в каждую сторону. 6–8 кг. Рёбра вниз, гиря близко к голове', { ...circuit(5, 3, 60), ...V.halo }),
      s('Свинг', 40, 20, '15–20. 16–18 кг. Бёдра назад, удар тазом, руки как верёвки', V.swing),
      s('Рывок', 40, 20, '5 на руку, смена на середине. 8–12 кг. Гиря обходит запястье, не бьёт', V.snatch),
      s('Гоблет-присед', 40, 20, '8–12. 16–18 кг. Локти внутри коленей, 3 с вниз', V.goblet),
      s('Тяга к противоположному бедру', 40, 0, '8–10 на руку. 16–18 кг. Лопатку к карману', V.row),
    ]),
  },
  {
    days: [3],
    collection: 'week',
    focus: 'Сильная спина и плечи против сутулости',
    config: routine('kb-back', 'Спина и осанка', [
      ...NECK,
      s('Тяга в наклоне, правая', 40, 15, '8–10. 16–18 кг. Локоть к бедру, пауза наверху', { ...circuit(6, 3, 60), ...V.row }),
      s('Тяга в наклоне, левая', 40, 15, '8–10. 16–18 кг', V.row),
      s('Жим с колена, правая', 40, 15, '6–8. 8–12 кг. Рёбра вниз, ягодица сжата'),
      s('Жим с колена, левая', 40, 15, '6–8. 8–12 кг'),
      s('Разведения в наклоне', 40, 15, '12–15. 6 кг. Медленно вниз, шея длинная'),
      s('Прогулка с гирей в одной руке', 40, 0, 'Смена руки на середине. Плечи ровно, не заваливайся'),
    ]),
  },
  {
    days: [6],
    collection: 'week',
    focus: 'Если нет тенниса или сноуборда: присед, тяга на одной ноге, планки',
    config: routine('kb-legs-core', 'Ноги и кор', [
      ...NECK,
      s('Гоблет-присед', 40, 20, '10–12. 16–18 кг. 3 с вниз', { ...circuit(6, 3, 60), ...V.goblet }),
      s('Тяга на одной ноге, правая', 40, 15, '8. 12–18 кг. Спина прямая, таз ровно'),
      s('Тяга на одной ноге, левая', 40, 20, '8. 12–18 кг'),
      s('Свинг', 30, 20, '15. 16–18 кг', V.swing),
      s('Мёртвый жук', 40, 15, 'Медленно, поясница прижата к полу'),
      s('Боковая планка', 30, 0, 'Половину времени на каждую сторону. Тело одной линией'),
    ]),
  },
  {
    days: [7],
    collection: 'week',
    focus: 'Лёгкий день: только шея и осанка',
    config: routine('neck-posture', 'Шея и осанка', [
      ...NECK,
      s('Растяжка в дверном проёме', 30, 5, 'Локоть на уровне плеча, шаг вперёд мягко. Покалывает руку: стоп'),
      s('Открытая книга', 30, 0, 'Лёжа на боку, по 5 медленных на сторону. Взгляд за ладонью'),
    ]),
  },
  {
    days: [5],
    collection: 'week',
    focus: '100 свингов и 10 турецких подъёмов: всё тело',
    config: routine('kb-swing-getup', 'Свинги и турецкий подъём', [
      ...NECK,
      // Simple & Sinister (StrongFirst): 10 swings every 30 s for 5 min, a minute off, a get-up every minute for 10 min.
      s('Свинг', 30, 0, '10 свингов, остаток 30 с отдых. 16–18 кг', { repeat: 10, restAfterSec: 60, ...V.swing }),
      s('Турецкий подъём, правая', 60, 0, '1 медленный подъём, остаток минуты отдых. 6–12 кг. Смотри на гирю', { ...circuit(2, 5, 0), ...V.getup }),
      s('Турецкий подъём, левая', 60, 0, '1 медленный подъём. 6–12 кг', V.getup),
    ]),
  },
  // Cardio twice a week, for the brain as much as the body (owner's research 2026-12-13: regular cardio with a
  // raised pulse 3–4 times a week, strength twice; fitness (VO2max) is the marker most tied to brain health; one
  // session gives about two clearer hours, so train before the hard thinking). Tennis or snowboarding is the third.
  {
    days: [2],
    collection: 'week',
    focus: 'Кардио для головы: 5 быстрых отрезков по 2 минуты',
    config: routine('cardio-intervals', 'Интервалы', [
      ...NECK,
      s('Разминка: лёгкий бег или быстрая ходьба', 180, 0, 'Дорожка, велосипед или улица'),
      s('Быстро', 120, 90, 'Тяжело: говорить получается по слову. В отдыхе иди шагом', { repeat: 5, restAfterSec: 0 }),
      s('Заминка: шагом', 120, 0, 'Дыши носом, пульс вниз'),
    ]),
  },
  {
    days: [4],
    collection: 'week',
    focus: 'Кардио для головы: ровный темп, пульс поднят',
    config: routine('cardio-incline-walk', 'Ходьба в горку', [
      ...NECK,
      s('Ходьба в горку', 1320, 0, 'Дорожка: наклон 8–12 %, 5–5,5 км/ч. Говорить можно, но с трудом'),
    ]),
  },
  {
    days: [6],
    collection: 'extra',
    focus: 'Вместо дорожки в день без тенниса',
    config: routine('cardio-jump-rope', 'Скакалка', [
      s('Скакалка', 60, 30, 'Мягко на носках, прыжок низкий. Сбился: просто начни снова', { repeat: 10 }),
    ]),
  },
]

/** The training planned for a weekday (1 = Monday), the main one first. */
export const trainingsForDay = (weekday: number): TrainingCard[] =>
  TRAININGS.filter((t) => t.days.includes(weekday)).sort((a, b) =>
    a.collection === b.collection ? 0 : a.collection === 'week' ? -1 : 1,
  )
