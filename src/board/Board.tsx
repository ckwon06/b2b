import type { CSSProperties } from 'react'
import { type BoardState, type Deck, type DeckState, fraction, PAD_COUNT } from './flx4'
import './Board.css'

const KNOB_SWEEP_DEGREES = 270

function Knob({ label, value }: { label: string; value: number }) {
  const angle = -KNOB_SWEEP_DEGREES / 2 + KNOB_SWEEP_DEGREES * fraction(value)
  return (
    <div className="knob">
      <div className="knob-dial" style={{ '--angle': `${angle}deg` } as CSSProperties} />
      <span className="control-label">{label}</span>
    </div>
  )
}

function Fader({
  label,
  value,
  orientation,
}: {
  label: string
  value: number
  orientation: 'vertical' | 'horizontal'
}) {
  return (
    <div className={`fader fader-${orientation}`}>
      <div className="fader-track">
        <div className="fader-cap" style={{ '--position': fraction(value) } as CSSProperties} />
      </div>
      <span className="control-label">{label}</span>
    </div>
  )
}

function Button({
  label,
  lit,
  shape = 'rect',
}: {
  label: string
  lit: boolean
  shape?: 'rect' | 'round'
}) {
  return (
    <div className={`button button-${shape}${lit ? ' lit' : ''}`} aria-pressed={lit}>
      {label}
    </div>
  )
}

function JogWheel({ deck }: { deck: DeckState }) {
  return (
    <div className={`jog${deck.jogTouched ? ' touched' : ''}`}>
      <div className="jog-platter" style={{ '--angle': `${deck.jogDegrees}deg` } as CSSProperties}>
        <div className="jog-marker" />
      </div>
    </div>
  )
}

function DeckSection({ number, deck }: { number: Deck; deck: DeckState }) {
  const { buttons } = deck
  return (
    <section className={`deck deck-${number}`} aria-label={`Deck ${number}`}>
      <div className="deck-top">
        <Button label="IN" lit={buttons.loopIn} />
        <Button label="OUT" lit={buttons.loopOut} />
        <Button label="EXIT" lit={buttons.reloop} />
        <Button label="◀" lit={buttons.cueLoopLeft} />
        <Button label="▶" lit={buttons.cueLoopRight} />
        <Button label="SYNC" lit={buttons.sync} />
      </div>
      <div className="deck-middle">
        <JogWheel deck={deck} />
        <Fader label="TEMPO" value={deck.knobs.tempo} orientation="vertical" />
      </div>
      <div className="deck-bottom">
        <div className="transport">
          <Button label="SHIFT" lit={buttons.shift} />
          <Button label="CUE" lit={buttons.cue} shape="round" />
          <Button label="▶❚❚" lit={buttons.play} shape="round" />
        </div>
        <div className="pad-area">
          <div className="pad-modes">
            <Button label="HOT CUE" lit={buttons.hotCueMode} />
            <Button label="PAD FX" lit={buttons.padFxMode} />
            <Button label="BEAT JUMP" lit={buttons.beatJumpMode} />
            <Button label="SAMPLER" lit={buttons.samplerMode} />
          </div>
          <div className="pads">
            {Array.from({ length: PAD_COUNT }, (_, pad) => (
              <div key={pad} className={`pad${deck.pads[pad] ? ' lit' : ''}`} />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function ChannelStrip({ number, deck }: { number: Deck; deck: DeckState }) {
  return (
    <div className="channel" aria-label={`Channel ${number}`}>
      <Button label={`LOAD ${number}`} lit={deck.buttons.load} />
      <Knob label="TRIM" value={deck.knobs.trim} />
      <Knob label="HI" value={deck.knobs.eqHigh} />
      <Knob label="MID" value={deck.knobs.eqMid} />
      <Knob label="LOW" value={deck.knobs.eqLow} />
      <Knob label="CFX" value={deck.knobs.filter} />
      <Button label="CUE" lit={deck.buttons.headphoneCue} />
      <Fader label={`CH ${number}`} value={deck.knobs.channelFader} orientation="vertical" />
    </div>
  )
}

/** An on-screen DDJ-FLX4 drawn from the board state. */
export function Board({ board }: { board: BoardState }) {
  return (
    <div className="board-scroll">
      <div className="board">
        <DeckSection number={1} deck={board.decks[1]} />
        <section className="mixer" aria-label="Mixer">
          <div className="channels">
            <ChannelStrip number={1} deck={board.decks[1]} />
            <div className="mixer-center">
              <Knob label="HEADPHONE MIX" value={board.headphoneMix} />
            </div>
            <ChannelStrip number={2} deck={board.decks[2]} />
          </div>
          <Fader label="CROSSFADER" value={board.crossfader} orientation="horizontal" />
        </section>
        <DeckSection number={2} deck={board.decks[2]} />
      </div>
    </div>
  )
}
