/*
 * A media player drawn in code for b2b's landing page, laid out like a club CDJ seen from above:
 * a tall display, eight hot cues, loop buttons, a big jog wheel, CUE and PLAY, and a tempo
 * fader. It carries no maker's logo or model name. The landing page moves its parts every frame
 * (the waveform, the time, the lit hot cues and the platter), so the parts are found by class.
 *
 * Everything is placed in a fixed 600 × 860 box (CDJ_SIZE) and the page scales the whole box,
 * which keeps it sharp at any size because nothing in it is a picture.
 */

import type { CSSProperties } from 'react'
import { HOT_CUES } from './cdjLayout'
import './Cdj.css'

const BAR_COUNT = 220
/* Bar heights from a fixed pattern, so the "track" looks the same on every visit: quiet
   intro, builds, a break, a big drop, and a tail. */
const BARS = Array.from({ length: BAR_COUNT }, (_, i) => {
  const t = i / BAR_COUNT
  const noise = Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1
  const energy =
    t < 0.12 ? 0.35 : t < 0.38 ? 0.55 + t : t < 0.46 ? 0.3 : t < 0.86 ? 0.95 : 0.5 - (t - 0.86)
  return Math.max(0.08, Math.min(1, energy * (0.55 + noise * 0.55)))
})

/** The track's waveform as thin bars, mirrored around the middle like a player's display. */
export function Waveform({ className = '' }: { className?: string }) {
  return (
    <svg
      className={'gf-wave ' + className}
      viewBox={`0 0 ${BAR_COUNT * 3} 100`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {BARS.map((height, i) => (
        <rect key={i} x={i * 3} y={50 - height * 48} width={2} height={height * 96} />
      ))}
    </svg>
  )
}

/** The disc in the middle of the jog wheel: b2b's own "record label". */
export function PlatterLabel() {
  return (
    <span className="gf-label" aria-hidden="true">
      <span className="gf-label-art">
        <span className="gf-label-text">b2b</span>
      </span>
    </span>
  )
}

/** The jog wheel: a dimpled ring around a grooved platter that turns. */
export function Platter() {
  return (
    <span className="gf-platter" aria-hidden="true">
      <span className="gf-platter-disc">
        <PlatterLabel />
        <span className="gf-platter-mark" />
      </span>
    </span>
  )
}

function Key({ label, className = '' }: { label: string; className?: string }) {
  return <span className={'gf-key ' + className}>{label}</span>
}

export function Cdj() {
  return (
    <div className="gf-cdj" aria-hidden="true">
      <div className="gf-cdj-body" />
      <div className="gf-cdj-screen">
        <div className="gf-cdj-tabs">
          {['SOURCE', 'BROWSE', 'TAG LIST', 'PLAYLIST', 'SEARCH', 'MENU'].map((tab) => (
            <Key key={tab} label={tab} />
          ))}
        </div>
        <div className="gf-display">
          <div className="gf-display-head">
            <span className="gf-display-art" />
            <span className="gf-display-title">
              <b>back 2 back</b>
              <small>b2b · 124.0 · 9A</small>
            </span>
            <span className="gf-display-modes">
              <i>BEAT LOOP</i>
              <i>KEY SHIFT</i>
              <i>BEAT JUMP</i>
            </span>
          </div>
          <div className="gf-display-wave">
            <div className="gf-wave-move">
              <Waveform className="gf-wave-ahead" />
              <Waveform className="gf-wave-played" />
            </div>
            <span className="gf-playhead" />
          </div>
          <div className="gf-display-info">
            <span className="gf-display-box">
              <small>PLAYER</small>1
            </span>
            <span className="gf-display-cell">
              <small>TRACK</small>08
            </span>
            <span className="gf-display-time">00:00.000</span>
            <span className="gf-display-cell">
              <small>TEMPO</small>+0.25%
            </span>
            <span className="gf-display-box gf-display-bpm">
              <small>BPM</small>124.0
            </span>
          </div>
          <div className="gf-display-overview">
            <Waveform className="gf-wave-mini" />
            {HOT_CUES.map((cue, i) => (
              <span
                key={cue.letter}
                className="gf-overview-cue"
                style={{ left: ((i + 0.5) / HOT_CUES.length) * 100 + '%', background: cue.colour }}
              />
            ))}
            <span className="gf-overview-pos" />
          </div>
        </div>
      </div>

      <span className="gf-cdj-caption gf-cdj-hotcue">HOT CUE</span>
      <div className="gf-pads">
        {HOT_CUES.map((cue) => (
          <span
            key={cue.letter}
            className="gf-pad"
            style={{ ['--cue' as string]: cue.colour } as CSSProperties}
          >
            {cue.letter}
          </span>
        ))}
      </div>

      <div className="gf-cdj-left">
        <Key label="QUANTIZE" className="gf-key-red" />
        <Key label="SLIP" className="gf-key-red" />
      </div>
      <div className="gf-loops">
        <span className="gf-ring-button gf-ring-orange">IN</span>
        <span className="gf-ring-button gf-ring-orange">OUT</span>
        <span className="gf-ring-button">RELOOP</span>
      </div>
      <div className="gf-cdj-memory">
        <Key label="◀" />
        <Key label="▶" />
        <Key label="DELETE" />
        <Key label="MEMORY" />
      </div>
      <div className="gf-cdj-jumps">
        <Key label="4" className="gf-key-round" />
        <Key label="8" className="gf-key-round" />
        <Key label="◀ JUMP" />
        <Key label="JUMP ▶" />
        <Key label="⏮" />
        <Key label="⏭" />
      </div>

      <div className="gf-jog">
        <Platter />
      </div>

      <span className="gf-big-button gf-big-cue">CUE</span>
      <span className="gf-big-button gf-big-play">▶❚❚</span>

      <div className="gf-cdj-right">
        <span className="gf-knob" />
        <Key label="VINYL" className="gf-key-blue" />
        <Key label="BEAT SYNC" />
        <Key label="MASTER" className="gf-key-orange" />
        <Key label="KEY SYNC" className="gf-key-blue" />
      </div>
      <div className="gf-tempo">
        <span className="gf-tempo-cap" />
      </div>
      <span className="gf-cdj-name">b2b</span>
    </div>
  )
}
