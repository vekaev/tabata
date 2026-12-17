// Words for the trainings screen. English and the owner's languages for now; every other language falls
// back to English until the screen settles (the main dictionary in i18n.ts needs all 25 at once).
import type { Lang } from './i18n'

const en = {
  title: 'trainings.',
  sub: 'Pick today’s and press Start.',
  today: 'Today',
  week: 'This week',
  streak: 'days in a row',
  totalDays: 'Total days',
  best: 'Best streak',
  myWeek: 'My week',
  extra: 'On top',
  min: 'min',
  sec: 's',
  exercises: 'exercises',
  start: 'Start',
  close: 'Close',
  rounds: 'rounds',
  restBetween: 'rest between',
  howTo: 'How to',
  doneToday: 'Done today',
  open: 'Trainings',
  days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
}
type Text = typeof en

const ru: Text = {
  title: 'тренировки.',
  sub: 'Выбери сегодняшнюю и нажми «Старт».',
  today: 'Сегодня',
  week: 'Эта неделя',
  streak: 'дней подряд',
  totalDays: 'Всего дней',
  best: 'Лучшая серия',
  myWeek: 'Моя неделя',
  extra: 'Дополнительно',
  min: 'мин',
  sec: 'с',
  exercises: 'упражнений',
  start: 'Старт',
  close: 'Закрыть',
  rounds: 'круга',
  restBetween: 'отдых между',
  howTo: 'Как делать',
  doneToday: 'Сегодня сделано',
  open: 'Тренировки',
  days: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
}

const uk: Text = {
  title: 'тренування.',
  sub: 'Обери сьогоднішнє й натисни «Старт».',
  today: 'Сьогодні',
  week: 'Цей тиждень',
  streak: 'днів поспіль',
  totalDays: 'Усього днів',
  best: 'Найкраща серія',
  myWeek: 'Мій тиждень',
  extra: 'Додатково',
  min: 'хв',
  sec: 'с',
  exercises: 'вправ',
  start: 'Старт',
  close: 'Закрити',
  rounds: 'кола',
  restBetween: 'відпочинок між',
  howTo: 'Як робити',
  doneToday: 'Сьогодні зроблено',
  open: 'Тренування',
  days: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'],
}

export const trainingsText = (lang: Lang): Text => (lang === 'ru' ? ru : lang === 'uk' ? uk : en)
export const howToLabel = (lang: Lang) => trainingsText(lang).howTo
