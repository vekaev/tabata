// Trainings: a gallery of the owner's trainings with the streak on top (like Language Memory's home:
// days in a row, this week as seven circles, total days, best streak). A card opens a preview drawer
// (from the right on wide screens, from the bottom on a phone) with every exercise and Start.
import { useEffect, useMemo, useRef, useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { TopLeft, TopRight } from '../components/Chrome'
import { CloseIcon } from '../components/icons'
import { TRAININGS, type TrainingCard } from '../content/trainings'
import { unlockAudio } from '../lib/audio'
import { useLang } from '../lib/i18n'
import { loadSessions, stats, weekday } from '../lib/sessions'
import { pushHistory, saveConfig } from '../lib/storage'
import { clearWorkoutState } from '../lib/timerState'
import { formatClock, normalizeConfig, totalDurationSec, type RoutineStep } from '../lib/tabata'
import { trainingsText } from '../lib/trainingsText'

export const Route = createFileRoute('/trainings')({
  head: () => ({ meta: [{ title: 'Trainings · Tabata' }] }),
  component: Trainings,
})

const minutes = (sec: number) => Math.round(sec / 60)

function Trainings() {
  const { lang } = useLang()
  const tx = trainingsText(lang)
  const navigate = useNavigate()
  const [open, setOpen] = useState<TrainingCard | null>(null)
  // Read once per visit: a finished workout returns here through navigation, which remounts.
  const st = useMemo(() => stats(loadSessions()), [])
  const today = weekday(new Date())

  const start = (card: TrainingCard) => {
    unlockAudio()
    const config = normalizeConfig(card.config)
    saveConfig(config)
    pushHistory(config)
    clearWorkoutState()
    navigate({ to: '/workout' })
  }

  const byToday = (a: TrainingCard, b: TrainingCard) =>
    Number(b.days.includes(today)) - Number(a.days.includes(today))
  const week = TRAININGS.filter((c) => c.collection === 'week').sort(byToday)
  const extra = TRAININGS.filter((c) => c.collection === 'extra')

  return (
    <div className="screen justify-start gap-0 pb-10 pt-20">
      <TopLeft title={tx.open} />
      <TopRight />
      <div className="flex w-[min(1040px,92vw)] flex-col gap-6 text-start">
        <header className="flex flex-col gap-1">
          <h1 className="m-0 font-ui text-[1.9rem] font-bold lowercase leading-tight tracking-[-0.025em] text-fg">
            {tx.title}
          </h1>
          <p className="m-0 font-ui text-[0.95rem] text-fg-tertiary">{tx.sub}</p>
        </header>

        <section
          data-testid="streak"
          aria-label={tx.week}
          className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-2xl bg-surface p-4 sm:p-5"
        >
          <div className="flex items-baseline gap-3">
            <Flame lit={st.doneToday} />
            <span className="font-display text-[2.6rem] font-semibold leading-none tabular-nums text-fg">
              {st.streak}
            </span>
            <span className="font-ui text-[0.95rem] text-fg-tertiary">{tx.streak}</span>
          </div>
          <ol className="m-0 flex list-none gap-2 p-0" aria-label={tx.week}>
            {st.week.map((d, i) => (
              <li key={d.day} className="flex flex-col items-center gap-1">
                <span
                  data-done={d.done || undefined}
                  className={`block h-7 w-7 rounded-full border-2 ${
                    d.done ? 'border-fg bg-fg' : d.today ? 'border-fg' : 'border-border'
                  } ${d.future ? 'opacity-50' : ''}`}
                  aria-label={`${tx.days[i]}${d.done ? ' ✓' : ''}`}
                />
                <span className={`font-ui text-[0.7rem] ${d.today ? 'font-semibold text-fg' : 'text-fg-tertiary'}`}>
                  {tx.days[i]}
                </span>
              </li>
            ))}
          </ol>
          <dl className="m-0 flex gap-6">
            <Stat label={tx.totalDays} value={st.totalDays} />
            <Stat label={tx.best} value={st.best} />
          </dl>
        </section>

        <Gallery title={tx.myWeek} cards={week} today={today} onOpen={setOpen} />
        <Gallery title={tx.extra} cards={extra} today={today} onOpen={setOpen} />
      </div>

      <Drawer card={open} onClose={() => setOpen(null)} onStart={start} />
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col">
      <dt className="font-ui text-[0.72rem] font-semibold text-fg-tertiary">{label}</dt>
      <dd className="m-0 font-display text-[1.5rem] font-semibold tabular-nums text-fg">{value}</dd>
    </div>
  )
}

function Flame({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-7 w-7 self-center ${lit ? 'text-accent' : 'text-fg-tertiary'}`} aria-hidden>
      <path
        fill="currentColor"
        d="M12 2c.6 3.2-1.2 5-2.6 6.6C8 10.2 7 11.7 7 14a5 5 0 0 0 10 0c0-1.6-.6-3-1.5-4.1-.2 1.3-.9 2.3-2 2.8.4-2.7-.3-5.5-1.5-10.7Z"
      />
    </svg>
  )
}

function Gallery({
  title,
  cards,
  today,
  onOpen,
}: {
  title: string
  cards: TrainingCard[]
  today: number
  onOpen: (c: TrainingCard) => void
}) {
  const { lang } = useLang()
  const tx = trainingsText(lang)
  if (cards.length === 0) return null
  return (
    <section className="flex flex-col gap-2">
      <h2 className="m-0 font-ui text-[0.8rem] font-semibold text-fg-tertiary">{title}</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="gallery">
        {cards.map((card) => {
          const isToday = card.days.includes(today)
          const sec = totalDurationSec(card.config)
          return (
            <button
              key={card.config.id}
              data-testid="training-card"
              onClick={() => onOpen(card)}
              className={`focus-ring group flex min-h-[168px] flex-col justify-between gap-6 rounded-2xl p-5 text-start transition-transform active:scale-[0.99] ${
                isToday ? 'bg-fg text-bg' : 'bg-surface text-fg hover:bg-hover'
              }`}
            >
              <div className="flex flex-wrap gap-1.5">
                {card.days.map((d) => (
                  <span
                    key={d}
                    className={`rounded-full px-2.5 py-0.5 font-ui text-[0.72rem] font-semibold ${
                      isToday ? 'bg-bg/15' : 'bg-bg'
                    }`}
                  >
                    {d === today ? tx.today : tx.days[d - 1]}
                  </span>
                ))}
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-display text-[1.9rem] font-semibold leading-[1.05]">{card.config.name}</span>
                <span className={`font-ui text-[0.88rem] ${isToday ? 'opacity-75' : 'text-fg-tertiary'}`}>
                  {card.focus}
                </span>
                <span className={`font-ui text-[0.82rem] tabular-nums ${isToday ? 'opacity-75' : 'text-fg-secondary'}`}>
                  {minutes(sec)} {tx.min} · {card.config.steps?.length ?? card.config.rounds} {tx.exercises}
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}

/** Rows for the preview: circuits get a header line above their exercises. */
function rows(steps: RoutineStep[]) {
  const out: { step: RoutineStep; index: number; circuitHead?: RoutineStep['circuit']; inCircuit: boolean }[] = []
  let left = 0
  steps.forEach((step, index) => {
    const head = step.circuit
    if (head) left = head.steps
    out.push({ step, index, circuitHead: head, inCircuit: left > 0 })
    if (left > 0) left--
  })
  return out
}

function Drawer({
  card,
  onClose,
  onStart,
}: {
  card: TrainingCard | null
  onClose: () => void
  onStart: (c: TrainingCard) => void
}) {
  const { lang } = useLang()
  const tx = trainingsText(lang)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!card) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    panelRef.current?.querySelector<HTMLElement>('button')?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [card, onClose])

  if (!card) return null
  const steps = card.config.steps ?? []
  const sec = totalDurationSec(card.config)

  return (
    <div className="fixed inset-0 z-50">
      <button aria-label={tx.close} className="absolute inset-0 bg-black/45" onClick={onClose} tabIndex={-1} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={card.config.name}
        data-testid="drawer"
        className="text-start absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-2xl bg-bg shadow-2xl sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[min(460px,92vw)] sm:rounded-none sm:rounded-l-2xl"
      >
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="m-0 font-display text-[1.9rem] font-semibold leading-[1.05] text-fg">{card.config.name}</h2>
            <p className="m-0 font-ui text-[0.88rem] text-fg-tertiary">
              {formatClock(sec)} · {card.focus}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label={tx.close}
            className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border text-fg"
          >
            <CloseIcon />
          </button>
        </div>

        <ol className="m-0 flex-1 list-none overflow-y-auto px-5 pb-4" data-testid="drawer-steps">
          {rows(steps).map(({ step, index, circuitHead, inCircuit }) => (
            <li key={index} className={inCircuit ? 'border-s-2 border-fg ps-3' : ''}>
              {circuitHead && (
                <p className="m-0 pb-1 pt-4 font-ui text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-fg">
                  {circuitHead.rounds} {tx.rounds} · {tx.restBetween} {circuitHead.restSec} {tx.sec}
                </p>
              )}
              <div className="flex items-center gap-3 border-b border-border py-3">
                <div className="min-w-0 flex-1">
                  <div className="font-ui text-[0.98rem] font-medium text-fg">{step.name}</div>
                  {step.note && <div className="font-ui text-[0.8rem] leading-snug text-fg-tertiary">{step.note}</div>}
                  {step.video && (
                    <a
                      href={step.video}
                      target="_blank"
                      rel="noreferrer"
                      className="focus-ring mt-1 inline-block font-ui text-[0.78rem] font-semibold text-fg underline underline-offset-2"
                    >
                      ▶ {tx.howTo}
                    </a>
                  )}
                </div>
                <div className="shrink-0 text-end font-ui text-[0.82rem] tabular-nums text-fg-secondary">
                  {(step.repeat ?? 1) > 1 && (
                    <span className="me-1.5 rounded-full border border-border px-2 py-0.5 text-fg">× {step.repeat}</span>
                  )}
                  {formatClock(step.workSec)}
                </div>
              </div>
            </li>
          ))}
        </ol>

        <div className="border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            data-testid="drawer-start"
            onClick={() => onStart(card)}
            className="focus-ring h-[50px] w-full rounded-2xl bg-fg font-ui text-[1rem] font-semibold text-bg active:scale-[0.99]"
          >
            {tx.start} · {minutes(sec)} {tx.min}
          </button>
        </div>
      </div>
    </div>
  )
}
