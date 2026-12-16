import { useState } from 'react'
import { formatTime } from '../player/time'
import { DECKS, type Deck } from './flx4'
import {
  type DeckScreen,
  describeChange,
  parseClock,
  type ScreenChange,
  type ScreenRead,
  STEM_NAMES,
  STEMS,
  type TakeDeck,
  type TakeScreen,
} from './rekordboxScreen'
import type { WatchStatus } from './useRekordboxScreen'

function position(ms: number | null): string {
  return ms === null ? '?' : formatTime(ms)
}

/** One deck as b2b reads it right now, so a misread spot is easy to spot. */
function LiveDeck({ deck, screen }: { deck: Deck; screen: DeckScreen }) {
  const shift = screen.keyShift ? ` ${screen.keyShift > 0 ? '+' : ''}${screen.keyShift}` : ''
  const playing = STEMS.filter((stem) => screen.stems[stem]).map((stem) => STEM_NAMES[stem])
  return (
    <li>
      <strong>Deck {deck}</strong> ·{' '}
      {screen.title ? (
        <>
          {screen.title}
          {screen.artist && <span className="take-hint"> — {screen.artist}</span>}
        </>
      ) : (
        <span className="take-hint">no song read</span>
      )}{' '}
      · {position(screen.elapsedMs)} · {screen.key ?? '?'}
      {shift} · {screen.tempoBpm ?? screen.bpm ?? '?'} BPM ·{' '}
      {playing.length === STEMS.length ? 'all stems' : playing.join(' + ') || 'all stems muted'}
    </li>
  )
}

/** Shares the rekordbox window, and shows what b2b reads off it. */
export function WatchRekordbox({
  status,
  latest,
  recording,
  onWatch,
  onStop,
}: {
  status: WatchStatus
  latest: ScreenRead | null
  recording: boolean
  onWatch: () => void
  onStop: () => void
}) {
  return (
    <section className="take-panel watch-panel" aria-label="rekordbox window">
      {status.kind === 'watching' ? (
        <>
          <div className="take-controls">
            <span className="take-recording">
              <span className="status-dot" /> Reading rekordbox
            </span>
            <button
              type="button"
              className="button-secondary"
              onClick={onStop}
              disabled={recording}
            >
              Stop sharing
            </button>
          </div>
          {latest ? (
            <ul className="watch-decks">
              {DECKS.map((deck) => (
                <LiveDeck key={deck} deck={deck} screen={latest.decks[deck]} />
              ))}
            </ul>
          ) : (
            <p className="take-hint">Reading the window…</p>
          )}
          <p className="take-hint">
            If a song or time looks wrong here, keep rekordbox in its Performance layout, filling
            the screen.
          </p>
        </>
      ) : (
        <>
          <div className="take-controls">
            <button
              type="button"
              className="button-secondary"
              onClick={onWatch}
              disabled={status.kind === 'asking'}
            >
              {status.kind === 'asking' ? 'Choose the window…' : 'Share rekordbox window'}
            </button>
            <span className="take-hint">
              So takes know which songs you mixed, where in each song, and what you changed with the
              mouse. Pick the rekordbox window when Chrome asks.
            </span>
          </div>
          {status.kind === 'problem' && (
            <p className="notice notice-error" role="alert">
              {status.message} Try sharing it again.
            </p>
          )}
        </>
      )}
    </section>
  )
}

/** What changed on the rekordbox screen during a take, with times from the take's start. */
function ChangeList({ changes }: { changes: ScreenChange[] }) {
  if (changes.length === 0) return null
  return (
    <details className="take-changes">
      <summary>Changes during the take ({changes.length})</summary>
      <ol>
        {changes.map((change) => (
          <li key={`${change.atMs}-${describeChange(change)}`}>
            <span className="take-clock">{formatTime(change.atMs)}</span> {describeChange(change)}
          </li>
        ))}
      </ol>
    </details>
  )
}

/** The take's two songs and what changed on screen during it. */
export function TakeSongs({ screen }: { screen: TakeScreen }) {
  return (
    <div className="take-songs">
      <ul className="take-decks">
        {DECKS.map((deck) => {
          const { title, artist, key, startMs, endMs } = screen.decks[deck]
          return (
            <li key={deck}>
              <span className="take-deck-label">Deck {deck}</span>{' '}
              {title ? (
                <>
                  <strong>{title}</strong>
                  {artist && <span className="take-hint"> — {artist}</span>}
                </>
              ) : (
                <span className="take-hint">song not read</span>
              )}{' '}
              <span className="take-hint">
                · {position(startMs)} → {position(endMs)}
                {key && ` · ${key}`}
              </span>
            </li>
          )
        })}
      </ul>
      <ChangeList changes={screen.changes} />
    </div>
  )
}

/** A text box for a position in a song, which only counts once it reads like 2:06. */
function PositionField({
  label,
  ms,
  onChange,
}: {
  label: string
  ms: number | null
  onChange: (ms: number | null) => void
}) {
  const [text, setText] = useState(ms === null ? '' : formatTime(ms))
  const valid = text.trim() === '' || parseClock(text) !== null
  return (
    <label className="take-field take-field-time">
      <span>{label}</span>
      <input
        value={text}
        inputMode="decimal"
        placeholder="m:ss"
        aria-invalid={!valid}
        onChange={(event) => {
          setText(event.target.value)
          const typed = event.target.value.trim()
          onChange(typed === '' ? null : parseClock(typed))
        }}
      />
    </label>
  )
}

/** The songs read off rekordbox, editable before keeping in case something was misread. */
export function TakeSongsEditor({
  screen,
  onChange,
}: {
  screen: TakeScreen
  onChange: (screen: TakeScreen) => void
}) {
  const change = (deck: Deck, update: Partial<TakeDeck>) =>
    onChange({
      ...screen,
      decks: { ...screen.decks, [deck]: { ...screen.decks[deck], ...update } },
    })

  return (
    <fieldset className="take-songs-editor">
      <legend>Songs read from rekordbox. Fix anything misread.</legend>
      {DECKS.map((deck) => {
        const deckSongs = screen.decks[deck]
        return (
          <div key={deck} className="take-controls">
            <span className="take-deck-label">Deck {deck}</span>
            <label className="take-field">
              <span>Song</span>
              <input
                value={deckSongs.title}
                onChange={(event) => change(deck, { title: event.target.value })}
              />
            </label>
            <label className="take-field">
              <span>Artist</span>
              <input
                value={deckSongs.artist}
                onChange={(event) => change(deck, { artist: event.target.value })}
              />
            </label>
            <PositionField
              label="From"
              ms={deckSongs.startMs}
              onChange={(startMs) => change(deck, { startMs })}
            />
            <PositionField
              label="To"
              ms={deckSongs.endMs}
              onChange={(endMs) => change(deck, { endMs })}
            />
          </div>
        )
      })}
      <ChangeList changes={screen.changes} />
    </fieldset>
  )
}
