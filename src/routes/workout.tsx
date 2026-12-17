import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { TopLeft, TopRight, Logo } from '../components/Chrome'
import { useTabataTimer } from '../lib/useTabataTimer'
import { useSettings } from '../lib/useSettings'
import { useWakeLock } from '../lib/platform'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { celebrate } from '../lib/confetti'
import { TimeText } from '../components/TimeText'
import { useLang, type TFunction } from '../lib/i18n'
import { DEFAULT_CONFIG, configLabel, formatClock, type PhaseKind } from '../lib/tabata'
import { loadConfig } from '../lib/storage'
import { isVideo, mediaUrl } from '../lib/media'
import { openDoneUrl } from '../lib/doneUrl'
import { recordSession } from '../lib/sessions'
import { howToLabel } from '../lib/trainingsText'

export const Route = createFileRoute('/workout')({
  head: () => ({
    meta: [
      { title: 'Tabata Workout — Running Interval Timer' },
      { name: 'robots', content: 'noindex' },
    ],
  }),
  // A routine link aimed here (`/workout?r=…`) opens on the config screen, so
  // the user's tap on Start unlocks audio before the countdown begins.
  validateSearch: (search: Record<string, unknown>): { r?: string } =>
    typeof search.r === 'string' ? { r: search.r } : {},
  beforeLoad: ({ search }) => {
    if (search.r) throw redirect({ to: '/tabata', search: { r: search.r }, replace: true })
  },
  component: Workout,
})

function phaseLabel(kind: PhaseKind, t: TFunction): string {
  if (kind === 'prepare') return t('getReady')
  if (kind === 'work') return t('work')
  if (kind === 'rest') return t('rest')
  if (kind === 'rest-set') return t('setRest')
  if (kind === 'cooldown') return t('cooldown')
  return t('done')
}

// Subtle full-screen tint that adapts to the active theme via color-mix.
function tint(kind: PhaseKind): string {
  if (kind === 'work') return 'color-mix(in srgb, var(--work) 9%, var(--bg))'
  if (kind === 'rest' || kind === 'rest-set')
    return 'color-mix(in srgb, var(--rest) 9%, var(--bg))'
  return 'var(--bg)'
}

function labelColor(kind: PhaseKind): string {
  if (kind === 'work') return 'text-work-bright'
  if (kind === 'rest' || kind === 'rest-set') return 'text-rest-bright'
  return 'text-fg-tertiary'
}

function progressColor(kind: PhaseKind): string {
  if (kind === 'work') return 'bg-work-bright'
  if (kind === 'rest' || kind === 'rest-set') return 'bg-rest-bright'
  return 'bg-fg'
}

/** A looping, silent clip (or a picture) of the exercise; hidden if it fails to load. */
function StepMedia({ src, upcoming }: { src: string; upcoming: boolean }) {
  const [failed, setFailed] = useState(false)
  if (failed) return null
  const className = `max-h-[30dvh] w-auto max-w-[min(92vw,560px)] rounded-xl border border-border bg-black object-contain transition-opacity ${
    upcoming ? 'opacity-60' : ''
  }`
  return isVideo(src) ? (
    <video
      data-testid="step-media"
      className={className}
      src={src}
      autoPlay
      loop
      muted
      playsInline
      preload="auto"
      onError={() => setFailed(true)}
    />
  ) : (
    <img data-testid="step-media" className={className} src={src} alt="" onError={() => setFailed(true)} />
  )
}

function Workout() {
  const navigate = useNavigate()
  const { settings, toggleSound } = useSettings()
  const { t, lang } = useLang()

  // Config is read once from localStorage (the cross-screen sync mechanism).
  const config = useMemo(
    () => loadConfig({ id: 'custom', name: 'Custom', ...DEFAULT_CONFIG }),
    [],
  )

  const { snapshot, totalSec, sequence, start, reset, toggle, skip, restored } =
    useTabataTimer(config)
  const { status, phase, phaseIndex, remainingDisplay, totalRemainingSec, phaseProgress } = snapshot

  const isRoutine = !!config.steps
  // The label for the current work round, or a "Next: …" preview otherwise.
  // Routines also show the step's cue (the upcoming one while resting).
  const upcoming = sequence.slice(phaseIndex + 1).find((p) => p.kind === 'work')
  const roundName =
    phase.kind === 'work'
      ? phase.name
      : phase.kind !== 'done' && upcoming?.name
        ? `${t('next')}: ${upcoming.name}`
        : undefined
  const roundNote = phase.kind === 'work' ? phase.note : phase.kind !== 'done' ? upcoming?.note : undefined
  // Preview and how-to: the current exercise while working, the next one while
  // resting or getting ready.
  const shown = phase.kind === 'work' ? phase : phase.kind !== 'done' ? upcoming : undefined
  const mediaSrc = isRoutine ? mediaUrl(shown?.media) : undefined
  const description = isRoutine ? shown?.description : undefined
  const video = isRoutine ? shown?.video : undefined
  const roundWord = isRoutine ? t('exercise') : t('round')
  const modeTitle = isRoutine ? config.name : t('tabata')

  useWakeLock(status === 'running')

  // Live countdown in the browser tab, e.g. "00:12 · Work".
  useDocumentTitle(
    status === 'done'
      ? `${t('done')} · ${modeTitle}`
      : `${formatClock(remainingDisplay)} · ${phaseLabel(phase.kind, t)}`,
  )

  // Auto-start on mount so arriving from the config screen begins immediately —
  // unless this mount restored a persisted run (a mid-workout reload), in which
  // case the engine is already running/paused/done and must not reset.
  useEffect(() => {
    if (!restored) start()
  }, [start, restored])

  // Confetti once, when the workout completes. A ref guard keeps it from
  // re-firing on re-render, and restart() re-arms it.
  const celebratedRef = useRef(false)
  // Only a run that was seen running here reports itself as done: a reload of
  // the finished screen must not report it twice.
  const ranRef = useRef(false)
  useEffect(() => {
    if (status === 'running') ranRef.current = true
    if (status === 'done' && !celebratedRef.current) {
      celebratedRef.current = true
      celebrate()
      if (ranRef.current) {
        ranRef.current = false
        recordSession({ id: config.id, name: config.steps ? config.name : configLabel(config), sec: totalSec })
        openDoneUrl(config.doneUrl)
      }
    }
  }, [status, config, totalSec])

  const restart = useCallback(() => {
    celebratedRef.current = false
    reset()
    start()
  }, [reset, start])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault()
        toggle()
      } else if (e.key.toLowerCase() === 'r') {
        restart()
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 's') {
        skip()
      } else if (e.key === 'ArrowLeft') {
        navigate({ to: '/' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggle, restart, skip, navigate])

  const isDone = status === 'done'

  return (
    <div
      className="screen gap-[clamp(12px,3vmin,20px)]"
      style={{ backgroundColor: isDone ? 'var(--bg)' : tint(phase.kind) }}
    >
      <TopLeft
        title={
          phase.set && config.sets > 1
            ? `${modeTitle} · ${t('set')} ${phase.set}/${config.sets}`
            : modeTitle
        }
      />
      <TopRight muted={settings.soundPack === 'off'} onToggleMuted={toggleSound} />
      <Logo />
      <h1 className="sr-only">Tabata Workout</h1>

      {isDone ? (
        <div className="flex flex-col items-center gap-[18px]">
          <div className="display m-0 font-bold uppercase tracking-[0.05em] text-work-bright text-[clamp(5rem,20vmin,14rem)]">
            {t('done')}
          </div>
          <p className="m-0 font-ui text-base uppercase tracking-[0.18em] text-fg-tertiary">
            {formatClock(totalSec)} ·{' '}
            {isRoutine
              ? `${config.rounds} ${t('exercises')}`
              : `${config.rounds * config.sets} ${t('roundsLower')}`}
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-3.5">
            <button className="btn btn-solid min-w-[160px] text-[1.2rem]" onClick={restart}>
              {t('again')}
            </button>
            <button
              className="btn min-w-[160px] text-[1.2rem]"
              onClick={() => navigate({ to: '/tabata' })}
            >
              {t('edit')}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div
            data-testid="phase-label"
            data-phase={phase.kind}
            className={`display font-semibold uppercase tracking-[0.35em] text-[clamp(1.4rem,5vmin,2.6rem)] ${labelColor(phase.kind)}`}
          >
            {phaseLabel(phase.kind, t)}
          </div>

          {mediaSrc && <StepMedia key={mediaSrc} src={mediaSrc} upcoming={phase.kind !== 'work'} />}

          {roundName &&
            (isRoutine ? (
              // Routines: the exercise name is the headline (up to 2 lines).
              <div className="flex max-w-[min(92vw,1100px)] flex-col items-center gap-1 text-center">
                <div
                  data-testid="step-name"
                  className={`line-clamp-2 font-display font-semibold leading-tight ${
                    phase.kind === 'work'
                      ? 'text-fg text-[clamp(1.7rem,7vmin,4.2rem)]'
                      : 'text-fg-secondary text-[clamp(1.2rem,4.5vmin,2.4rem)]'
                  }`}
                >
                  {roundName}
                </div>
                {roundNote && (
                  <div
                    data-testid="step-note"
                    className="line-clamp-2 font-ui text-[clamp(0.9rem,2.6vmin,1.3rem)] text-fg-tertiary"
                  >
                    {roundNote}
                  </div>
                )}
                {description && (
                  <p
                    data-testid="step-description"
                    className="m-0 mt-1 line-clamp-4 max-w-[min(92vw,720px)] font-ui text-[clamp(0.85rem,2.2vmin,1.1rem)] leading-snug text-fg-secondary"
                  >
                    {description}
                  </p>
                )}
                {video && (
                  <a
                    href={video}
                    target="_blank"
                    rel="noreferrer"
                    data-testid="step-video"
                    onClick={() => {
                      if (status === 'running') toggle()
                    }}
                    className="focus-ring mt-1 inline-flex min-h-11 items-center rounded-full border border-border px-4 font-ui text-[0.8rem] uppercase tracking-[0.12em] text-fg-secondary hover:text-fg"
                  >
                    ▶ {howToLabel(lang)}
                  </a>
                )}
              </div>
            ) : (
              <div className="max-w-[90vw] truncate font-display text-[clamp(1.1rem,4vmin,2rem)] text-fg-secondary">
                {roundName}
              </div>
            ))}

          <div className="flex items-center justify-center gap-[clamp(20px,6vw,70px)]">
            {phase.round != null && (
              <span
                className={`display font-bold text-accent ${mediaSrc ? 'text-[clamp(2.5rem,9vmin,7rem)]' : 'text-[clamp(3.5rem,16vmin,12rem)]'}`}
                aria-label={`${roundWord} ${phase.round} / ${config.rounds}`}
              >
                {phase.round}
              </span>
            )}
            <span
              data-testid="time-remaining"
              className={`display font-semibold ${mediaSrc ? 'text-[clamp(3.2rem,15vmin,12rem)]' : 'text-[clamp(4rem,26vmin,22rem)]'}`}
            >
              <TimeText value={formatClock(remainingDisplay)} />
            </span>
            {/* Invisible mirror of the round number so the clock stays dead-centered. */}
            {phase.round != null && (
              <span
                aria-hidden
                className={`invisible display font-bold ${mediaSrc ? 'text-[clamp(2.5rem,9vmin,7rem)]' : 'text-[clamp(3.5rem,16vmin,12rem)]'}`}
              >
                {phase.round}
              </span>
            )}
          </div>

          <div className="flex gap-7 font-ui text-[0.85rem] uppercase tracking-[0.16em] text-fg-tertiary">
            {phase.round != null && (
              <span>
                {roundWord} {phase.round} / {config.rounds}
              </span>
            )}
            <span>
              {t('total')} {formatClock(totalRemainingSec)}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap justify-center gap-3.5">
            <button className="btn btn-solid min-w-[150px] text-[1.2rem]" onClick={toggle}>
              {status === 'running' ? t('pause') : t('resume')}
            </button>
            <button className="btn min-w-[150px] text-[1.2rem]" onClick={skip}>
              {t('skip')}
            </button>
            <button className="btn btn-danger min-w-[150px] text-[1.2rem]" onClick={restart}>
              {t('restart')}
            </button>
          </div>
          <p
            className={`font-ui text-[0.72rem] uppercase tracking-[0.14em] text-fg-tertiary ${mediaSrc ? 'hidden' : ''}`}
          >
            Space {t('pause')} / {t('resume')} · → {t('skip')} · R {t('restart')}
          </p>
        </>
      )}

      <div className="fixed bottom-0 left-0 h-1 w-full bg-[rgb(255_255_255_/_0.08)]" aria-hidden>
        <div
          className={`h-full transition-[width] duration-100 ease-linear ${progressColor(phase.kind)}`}
          style={{ width: `${Math.min(100, Math.max(0, phaseProgress * 100))}%` }}
        />
      </div>
    </div>
  )
}
