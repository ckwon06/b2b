/*
 * b2b's landing page: a scroll story in seven scenes, the first thing anyone sees at b2b's link.
 *
 * Adapted from the Glyph Fan Motion template by Kedhareswer Naidu (https://kedhar.pages.dev),
 * MIT License, Copyright (c) 2026 Kedhareswer Naidu. The animation engine is the template's; the
 * words, the drawn CDJ, the cards (screenshots of b2b), the song notes in place of client quotes,
 * and the closing PLAY button are b2b's. The idea: the page is a track, and scrolling plays it.
 *
 *   1. Intro: a pixel paper plane lands and pixel icons turn into "back 2 back", while a drawn
 *      CDJ rises from below.
 *   2. Scroll: the headline lifts away and the CDJ fills the screen. Scrolling plays its "track":
 *      the waveform passes the playhead, the time counts and the platter turns. At each hot cue
 *      A to H the pad lights and a card of b2b's screens flies out of the display.
 *   3. The CDJ shrinks into the second headline, its centre label becoming the chip in "From
 *      crate ◉ to set", and the cards gather into a fan that turns as you scroll.
 *   4. The label grows into a full-screen sky with the platter spinning, then the camera dives
 *      into the label until the screen goes black.
 *   5. Black: a sentence about b2b runs past a CDJ playhead, letters tumbling as they cross it.
 *   6. Song notes fly up out of the dark while their memory cues light along a waveform.
 *   7. A glowing PLAY button opens b2b.
 *
 * Scroll input is eased for every scroll-driven scene. With reduced motion the intro and the
 * letter tumbling are skipped and scroll is followed directly.
 */

import * as React from 'react'
import { Link } from 'react-router'
import { Cdj, Platter, PlatterLabel, Waveform } from './Cdj'
import { CDJ_DISPLAY_CENTRE, CDJ_JOG, CDJ_SIZE, HOT_CUES } from './cdjLayout'
import './LandingPage.css'

const CARD_FOLDER = '/landing/'
/* A space that keeps its width inside the inline-block letters (a plain one collapses). */
const NBSP = '\u00a0'

type Tone = 'w' | 'g'
type Card = { id: string; alt: string }

/* Screenshots of b2b itself, so the cards show what the app does. */
const CARDS: Card[] = [
  { id: 'home', alt: 'b2b’s home page: “wanna b2b?” above your playlists' },
  { id: 'playlist', alt: 'A b2b playlist with each song’s BPM and key' },
  { id: 'board', alt: 'The on-screen FLX4 that moves with the real controller' },
  { id: 'discover', alt: 'Discover: new tunes picked from the artists you play' },
  { id: 'take', alt: 'A recorded transition with both songs and what changed' },
  { id: 'ibiza', alt: 'b2b’s home page in the Ibiza theme' },
  { id: 'themes', alt: 'b2b’s themes page' },
  { id: 'login', alt: 'Signing in to b2b with Google or email' },
]

/* scatter: x, y as fractions of the screen, rotation. Wide screens, then narrow. */
const SCATTER_WIDE = [
  [0.095, 0.585, -16],
  [0.29, 0.86, 13],
  [0.79, 0.25, -14],
  [0.69, 0.92, -9],
  [1.22, 0.85, 20],
  [0.2, 0.235, 12],
  [0.9, 0.58, 15],
  [-0.24, 0.9, -10],
]
const SCATTER_NARROW = [
  [0.17, 0.235, -12],
  [0.2, 0.83, 10],
  [0.83, 0.235, 12],
  [0.55, 1.0, 6],
  [1.4, 0.85, 20],
  [-0.4, 0.5, 12],
  [0.82, 0.84, -12],
  [-0.4, 0.9, -10],
]
/* fan slot each card takes when the fan forms (0 = centre) */
const FAN_SLOT = [1, -1, -2, 3, -3, 2, 0, 4]

type Px = '.' | 'k' | 'b' | 'w'
const PIX: Record<string, string[]> = {
  plane: [
    '..........',
    '........kk',
    '......kkbk',
    '....kkbbk.',
    '..kkbbbbk.',
    'kkbbbbbk..',
    '..kkkbbk..',
    '....kbk...',
    '.....kk...',
    '..........',
  ],
  folder: [
    '..........',
    '.kkkk.....',
    'kbbbbkkkkk',
    'kbbbbbbbbk',
    'kkkkkkkkkk',
    'kbbbbbbbbk',
    'kbbwbbbbbk',
    'kbbbbbbbbk',
    'kkkkkkkkkk',
    '..........',
  ],
  bunny: [
    '.k.....k..',
    'kbk...kbk.',
    'kbk...kbk.',
    'kbk...kbk.',
    '.kkkkkkk..',
    'kwwwwwwwk.',
    'kwkwwwkwk.',
    'kwwwbwwwk.',
    '.kwwwwwk..',
    '..kkkkk...',
  ],
  floppy: [
    'kkkkkkkkk.',
    'kbbkkkkbbk',
    'kbbkwwkbbk',
    'kbbkkkkbbk',
    'kbbbbbbbbk',
    'kbwwwwwwbk',
    'kbwkkkkwbk',
    'kbwwwwwwbk',
    'kbwwwwwwbk',
    'kkkkkkkkkk',
  ],
  lock: [
    '...kkkk...',
    '..k....k..',
    '..k....k..',
    '..k....k..',
    '.kkkkkkkk.',
    '.kbbbbbbk.',
    '.kbbkkbbk.',
    '.kbbkkbbk.',
    '.kbbbbbbk.',
    '.kkkkkkkk.',
  ],
  monitor: [
    'kkkkkkkkkk',
    'kbbbbbbbbk',
    'kbwbbbbbbk',
    'kbbbbbbbbk',
    'kbbbbbbbbk',
    'kbbbbbbbbk',
    'kkkkkkkkkk',
    '....kk....',
    '..kkkkkk..',
    '..........',
  ],
  radio: [
    '......k...',
    '.....k....',
    'kkkkkkkkkk',
    'kwwwwwwwwk',
    'kwkkwwkkwk',
    'kkbbkkbbkk',
    'kkbbkkbbkk',
    'kwkkwwkkwk',
    'kwwwwwwwwk',
    'kkkkkkkkkk',
  ],
  crown: [
    '..........',
    'k...k...k.',
    'kk.kkk.kk.',
    'kbkbbbkbk.',
    'kbbbbbbbk.',
    'kbbwbwbbk.',
    'kbbbbbbbk.',
    'kkkkkkkkk.',
    'kbbbbbbbk.',
    'kkkkkkkkk.',
  ],
  diamond: [
    '..........',
    '..kkkkkk..',
    '.kbwbbwbk.',
    'kkkkkkkkkk',
    '.kbbbbbbk.',
    '..kbbbbk..',
    '...kbbk...',
    '....kk....',
    '..........',
    '..........',
  ],
  eye: [
    '..........',
    '...kkkk...',
    '.kkwwwwkk.',
    'kwwbbbbwwk',
    'kwbbkkbbwk',
    'kwbbkkbbwk',
    'kwwbbbbwwk',
    '.kkwwwwkk.',
    '...kkkk...',
    '..........',
  ],
  cloud: [
    '..........',
    '...kkk....',
    '..kwwwk...',
    '.kwwwwwkk.',
    '.kwwwwwwwk',
    'kwwwwwwwwk',
    'kwwbwwwbwk',
    '.kkkkkkkk.',
    '..........',
    '..........',
  ],
  tv: [
    '..k...k...',
    '...k.k....',
    'kkkkkkkkkk',
    'kbbbbbbbkk',
    'kbwbbbbbkk',
    'kbbbbbbbkw',
    'kbbbbbbbkk',
    'kkkkkkkkkk',
    '.k......k.',
    '..........',
  ],
  heart: [
    '..........',
    '.kk...kk..',
    'kbbk.kbbk.',
    'kbwbkbbbk.',
    'kbbbbbbbk.',
    '.kbbbbbk..',
    '..kbbbk...',
    '...kbk....',
    '....k.....',
    '..........',
  ],
}
const ICON_ORDER = [
  'radio',
  'heart',
  'floppy',
  'monitor',
  'crown',
  'eye',
  'cloud',
  'tv',
  'diamond',
  'bunny',
  'folder',
  'lock',
]

/* the black scene's sentence */
type Tok =
  | { k: 'w'; s: string; t: Tone }
  | { k: 'two'; a: [string, Tone][]; b: [string, Tone][] }
  | { k: 'emoji'; s: string; h: number; dy?: number }
  | { k: 'svg'; id: 'aster' | 'pixel'; h: number; dy?: number }
  | { k: 'stk'; w: number; items: { s: string; c: string; x: number; y: number; r: number }[] }
  | { k: 'float'; s: string; h: number; x: number; y: number }

const PINK = '#f4a3ef',
  PEACH = '#f8d08f',
  SKY = '#a6cdf8',
  ORANGE = '#f7ad6e',
  VIOLET = '#e49cf4'
/* stickers around "Building sets / with your friends.", in the line's em */
const TWO_STK = [
  { s: 'No more texting links', c: PINK, x: 0.05, y: -0.66, r: 4 },
  { s: 'Every song in one place', c: PEACH, x: 3.9, y: -0.78, r: -9 },
  { s: 'Made for the FLX4', c: SKY, x: 0.35, y: 2.15, r: 5 },
]

const SENTENCE: Tok[] = [
  {
    k: 'two',
    a: [
      ['Building', 'g'],
      ['sets', 'w'],
    ],
    b: [
      ['with your', 'w'],
      ['friends.', 'g'],
    ],
  },
  { k: 'emoji', s: '🎧', h: 1.15, dy: -0.05 },
  { k: 'emoji', s: '💿', h: 1.6, dy: 0.05 },
  { k: 'svg', id: 'aster', h: 0.55, dy: 0.85 },
  { k: 'w', s: 'Sharing', t: 'g' },
  {
    k: 'stk',
    w: 4.4,
    items: [
      { s: 'songs', c: ORANGE, x: 0, y: -0.52, r: -5 },
      { s: 'and sets', c: VIOLET, x: 0.55, y: 0.32, r: 7 },
    ],
  },
  { k: 'w', s: 'from every', t: 'g' },
  { k: 'w', s: 'service.', t: 'w' },
  { k: 'emoji', s: '👀', h: 1.1 },
  { k: 'w', s: 'Record', t: 'w' },
  { k: 'w', s: 'a transition', t: 'g' },
  { k: 'stk', w: 3.6, items: [{ s: 'on your FLX4', c: PINK, x: 0.1, y: 0.05, r: -8 }] },
  { k: 'emoji', s: '🎛️', h: 0.95 },
  { k: 'w', s: 'and b2b keeps', t: 'g' },
  { k: 'w', s: 'every knob,', t: 'w' },
  { k: 'w', s: 'fader', t: 'w' },
  { k: 'stk', w: 2.9, items: [{ s: 'and stem', c: SKY, x: 0, y: -0.55, r: 6 }] },
  { k: 'w', s: 'with the songs', t: 'g' },
  { k: 'w', s: 'you mixed,', t: 'w' },
  { k: 'float', s: '🔥', h: 0.9, x: -1.5, y: 1.15 },
  { k: 'w', s: 'so your', t: 'g' },
  { k: 'w', s: 'b2b', t: 'w' },
  { k: 'w', s: 'partner', t: 'w' },
  { k: 'w', s: 'can', t: 'g' },
  { k: 'emoji', s: '🤝', h: 1.1 },
  { k: 'w', s: 'replay it,', t: 'w' },
  { k: 'float', s: '✨', h: 0.85, x: 0.3, y: -1.35 },
  { k: 'w', s: 'learn it,', t: 'g' },
  { k: 'w', s: 'and', t: 'g' },
  { k: 'float', s: '💫', h: 0.7, x: -0.6, y: 1.2 },
  { k: 'svg', id: 'pixel', h: 0.62, dy: 0.05 },
  { k: 'w', s: 'flip it.', t: 'w' },
]

/* Notes like the ones DJs leave at a point in a song. Examples, not quotes from real people. */
const NOTES = [
  {
    c: '#f6e37a',
    q: 'Kill the bass here and let the next track’s drums carry it in.',
    title: 'Talking Body',
    role: 'Tove Lo · note at 1:52',
    av: '1:52',
  },
  {
    c: '#8fc3f2',
    q: 'Key shift −1 on deck 2 so the vocals sit together in 9A.',
    title: 'Whisper My Name',
    role: 'octobersveryown · note at 0:32',
    av: '0:32',
  },
  {
    c: '#f29ad8',
    q: 'I recorded the whole transition. Press play and watch the faders.',
    title: 'Transition 3',
    role: 'Recorded take · 0:24',
    av: '▶',
  },
  {
    c: '#9de57c',
    q: 'Bootleg edit, but b2b still read it at 124 BPM. Perfect after the drop.',
    title: 'Friday b2b set',
    role: 'Shared playlist',
    av: 'B2B',
  },
  {
    c: '#f5a861',
    q: 'Save this one for the very end of the night. Trust me.',
    title: 'Closers',
    role: 'Shared playlist',
    av: '★',
  },
]

/* where each note's memory cue sits along the notes scene's waveform */
const CUE_MARKS = [0.12, 0.3, 0.5, 0.68, 0.86]

/* ---------------------------------------------------------------- helpers */

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const ease = (t: number) => 1 - Math.pow(1 - clamp(t), 3)
const easeBack = (t: number) => {
  const c = 1.4,
    x = clamp(t) - 1
  return 1 + (c + 1) * x * x * x + c * x * x
}
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

function PixelIcon({ name }: { name: string }) {
  const rows = PIX[name] || PIX.plane
  const rects: React.ReactNode[] = []
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const c = row[x] as Px
      let e = x
      while (e < row.length && row[e] === c) e++
      if (c !== '.') {
        // b2b's accent colour in place of the template's blue
        const fill = c === 'k' ? 'currentColor' : c === 'b' ? 'var(--accent)' : '#ffffff'
        rects.push(<rect key={y + '-' + x} x={x} y={y} width={e - x} height={1} style={{ fill }} />)
      }
      x = e
    }
  })
  return (
    <svg viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden="true">
      {rects}
    </svg>
  )
}

function Aster({ h }: { h: number }) {
  return (
    <svg viewBox="0 0 24 24" style={{ height: h + 'em', width: h + 'em' }} aria-hidden="true">
      {[0, 30, 60, 90, 120, 150].map((a) => (
        <rect
          key={a}
          x="11"
          y="1.5"
          width="2"
          height="21"
          rx="1"
          fill="#f58ac9"
          transform={'rotate(' + a + ' 12 12)'}
        />
      ))}
    </svg>
  )
}
function PixelMark({ h }: { h: number }) {
  return (
    <svg
      viewBox="0 0 6 6"
      shapeRendering="crispEdges"
      style={{ height: h + 'em', width: h + 'em' }}
      aria-hidden="true"
    >
      <rect x="4" y="0" width="2" height="2" fill="#ff4fa3" />
      <rect x="2" y="2" width="2" height="2" fill="#ff4fa3" />
      <rect x="0" y="4" width="2" height="2" fill="#ff4fa3" />
      <rect x="2" y="4" width="2" height="2" fill="#b0306f" />
    </svg>
  )
}

/* When each headline slot pops in as an icon and when it turns into its letter (ms after load).
   The first 8 icons pop in a quick run; later ones pop a little before their turn. Letters turn
   strictly left to right, one at a time; a space opens with the letter before it. */
const SCHEDULE = { pop0: 1300, popStep: 85, morph0: 2600, morphStep: 370, lead: 8 }
function schedule(chars: string[]) {
  const S = SCHEDULE
  const nonSpace = chars.map((c, i) => (c === ' ' ? -1 : i)).filter((i) => i >= 0)
  const popAt: number[] = [],
    morphAt: number[] = []
  nonSpace.forEach((ci, k) => {
    morphAt[ci] = S.morph0 + k * S.morphStep
    popAt[ci] = k < S.lead ? S.pop0 + k * S.popStep : morphAt[ci] - S.lead * S.morphStep + 400
  })
  chars.forEach((c, i) => {
    if (c === ' ') {
      const prev = nonSpace.filter((j) => j < i).pop()
      popAt[i] = prev !== undefined ? morphAt[prev] + 60 : 0
      morphAt[i] = popAt[i]
    }
  })
  return { popAt, morphAt, introEnd: Math.max(0, ...morphAt) + 500 }
}
/* A card's place on the fan: its starting slot minus how far the fan has turned, wrapped into
   [-4, 4) so a card leaving one end re-enters at the other, off-screen. */
function fanSlot(start: number, off: number) {
  return ((((start - off + 4) % 8) + 8) % 8) - 4
}

type Cache = Record<string, string>
/* Sets a style only when it changed, since every scene updates every frame. */
const put = (el: HTMLElement, prop: string, v: string) => {
  const holder = el as unknown as { __gf?: Cache }
  const m = holder.__gf ?? (holder.__gf = {})
  if (m[prop] === v) return
  m[prop] = v
  el.style.setProperty(prop, v)
}

/** How long the landing page's "track" runs, shown on the CDJ's display as you scroll. */
const TRACK_MS = 155_000

/** A time as the CDJ's display writes it: 02:35.000. */
function clockText(ms: number): string {
  const total = Math.max(0, Math.round(ms))
  const minutes = Math.floor(total / 60_000)
  const seconds = Math.floor((total % 60_000) / 1000)
  const thousandths = total % 1000
  return (
    String(minutes).padStart(2, '0') +
    ':' +
    String(seconds).padStart(2, '0') +
    '.' +
    String(thousandths).padStart(3, '0')
  )
}

/** Where along the scroll's "track" each hot cue sits, 0 to 1. */
const cueAt = (i: number) => (i + 0.5) / HOT_CUES.length

/* ---------------------------------------------------------------- component */

export interface LandingPageProps {
  /** Height of one screen. Every pinned scene is this tall. A definite length, never a percentage. */
  height?: string
  /** The intro headline. Every non-space character starts as a pixel icon. */
  headline?: string
  /** Play the plane, the icon row and the card rise on load. */
  playIntro?: boolean
}

export function LandingPage({
  height = '100svh',
  headline = 'back 2 back',
  playIntro = true,
}: LandingPageProps) {
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const chars = React.useMemo(() => Array.from(headline), [headline])

  React.useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const q = (s: string) => root.querySelector(s) as HTMLElement
    const qa = (s: string) => Array.from(root.querySelectorAll(s)) as HTMLElement[]
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const intro = playIntro && !reduce

    const trackA = q('.gf-trackA'),
      stageA = q('.gf-stageA')
    const trackB = q('.gf-trackB'),
      trackC = q('.gf-trackC'),
      stageB = q('.gf-stageB')
    const cards = qa('.gf-card')
    const navItems = qa('.gf-nav [data-n]')
    const h1 = q('.gf-h1')
    const slots = qa('.gf-slot')
    const plane = q('.gf-plane')
    const h2 = q('.gf-h2wrap')
    const chip = q('.gf-chip')
    const chipLabel = q('.gf-chip .gf-label')
    const cdj = q('.gf-cdj')
    const waveMove = q('.gf-wave-move')
    const timeText = q('.gf-display-time')
    const pads = qa('.gf-pad')
    const cdjDisc = q('.gf-cdj .gf-platter-disc')
    const panel = q('.gf-panel')
    const dev = q('.gf-dev')
    const skyDisc = q('.gf-dev .gf-platter-disc')
    const sentenceWave = q('.gf-sentence-wave')
    const cueMarks = qa('.gf-cuebar-mark')
    const devScreen = q('.gf-devscreen')
    const skyText = q('.gf-skytext')
    const blackout = q('.gf-blackout')
    const line = q('.gf-line')
    const rings = qa('.gf-stageB .gf-ring')
    const lchars = qa('.gf-line .gf-c')
    const pops = qa('.gf-line [data-pop]')
    const notesHead = q('.gf-nhead')
    const notes = qa('.gf-note')

    /* ---- the CDJ's size when it fills the screen under the nav */
    let fitS = 0.8,
      navH = 64
    const measureCdj = () => {
      navH = q('.gf-nav').offsetHeight
      fitS = Math.min(((H - navH - 16) * 0.94) / CDJ_SIZE.height, (W * 0.92) / CDJ_SIZE.width)
    }
    let shownTime = ''

    /* ---- layout metrics */
    let W = 0,
      H = 0,
      cw = 0,
      ch = 0,
      nw = 240,
      narrow = false
    let startX = 0,
      distB = 1
    const cx: number[] = [],
      pw: number[] = []
    const measureLine = () => {
      const prev = line.style.transform
      line.style.transform = 'none'
      const lr = line.getBoundingClientRect()
      lchars.forEach((c, i) => {
        const r = c.getBoundingClientRect()
        cx[i] = r.left - lr.left + r.width / 2
      })
      pops.forEach((p, i) => {
        const r = p.getBoundingClientRect()
        pw[i] = r.left - lr.left + r.width * 0.3
      })
      const lineW = Math.max(
        lr.width,
        ...lchars.map((c) => c.getBoundingClientRect().right - lr.left),
      )
      line.style.transform = prev
      startX = W * 0.06
      distB = Math.max(1, lineW + startX - W * 0.94)
      trackB.style.height = Math.round(H + distB * 1.1) + 'px'
    }
    let ctaBottom = 0
    const measure = () => {
      const cta = q('.gf-h2wrap .gf-cta'),
        sr = stageA.getBoundingClientRect()
      ctaBottom = cta.offsetHeight
        ? cta.getBoundingClientRect().bottom -
          sr.top -
          parseFloat(getComputedStyle(cta).transform.split(',')[5] || '0') -
          (parseFloat(h2.style.marginTop) || 0)
        : 0
      W = stageA.clientWidth
      H = stageA.clientHeight
      narrow = W < 700
      cw = narrow ? Math.min(W * 0.3, H * 0.2) : Math.min(W * 0.17, H * 0.3, 290)
      ch = cw * (4 / 3)
      root.style.setProperty('--gf-cw', (cw * 1.15).toFixed(1) + 'px')
      nw = narrow ? Math.min(W * 0.46, H * 0.27) : Math.min(W * 0.22, H * 0.38, 330)
      root.style.setProperty('--gf-nw', nw.toFixed(1) + 'px')
      measureLine()
      computeScatter()
      measureCdj()
    }
    /* where each card lands when the cards fly apart: the table's spot, nudged clear of the second
       headline block and the nav band (cards may run off the screen's edges, never over text) */
    const scat: number[][] = []
    const computeScatter = () => {
      const SC = narrow ? SCATTER_NARROW : SCATTER_WIDE
      const sr = stageA.getBoundingClientRect()
      const lift = parseFloat(h2.style.marginTop) || 0
      const T = { l: 1e9, t: 1e9, r: -1e9, b: -1e9 }
      const add = (r: DOMRect) => {
        if (r.width < 1) return
        T.l = Math.min(T.l, r.left - sr.left)
        T.r = Math.max(T.r, r.right - sr.left)
        T.t = Math.min(T.t, r.top - sr.top - lift)
        T.b = Math.max(T.b, r.bottom - sr.top - lift)
      }
      qa('.gf-h2 .gf-l > span, .gf-h2wrap .gf-cta').forEach((e) => add(e.getBoundingClientRect()))
      const sub = q('.gf-sub'),
        rg = document.createRange()
      rg.selectNodeContents(sub)
      add(rg.getBoundingClientRect())
      const pad = 18
      T.l -= pad
      T.r += pad
      T.t -= pad
      T.b += pad
      const navB = q('.gf-nav').offsetHeight + 10
      const sc = 1 / 1.08,
        cwm = cw * 1.15 * sc,
        chm = ch * 1.15 * sc
      SC.forEach((p, i) => {
        let x = p[0] * W,
          y = p[1] * H
        const a = (Math.abs(p[2]) * Math.PI) / 180
        const hw = (cwm * Math.cos(a) + chm * Math.sin(a)) / 2,
          hh = (cwm * Math.sin(a) + chm * Math.cos(a)) / 2
        const onX = x + hw > 0 && x - hw < W
        if (onX && y - hh < navB) y = navB + hh
        if (x + hw > T.l && x - hw < T.r && y + hh > T.t && y - hh < T.b) {
          const dx = x < W / 2 ? T.l - hw - x : T.r + hw - x
          const dy = y < (T.t + T.b) / 2 ? T.t - hh - y : T.b + hh - y
          const upOk = y + dy - hh >= navB
          if (Math.abs(dy) < Math.abs(dx) && (dy > 0 || upOk)) y += dy
          else x += dx
        }
        scat[i] = [x, y, p[2]]
      })
    }

    /* ---- headline slots: icon width and each letter's own width, in em */
    const meas = q('.gf-h1meas')
    let letterEm: number[] = []
    const measureLetters = () => {
      const fs = parseFloat(getComputedStyle(meas).fontSize) || 1
      letterEm = Array.from(meas.children).map(
        (c) => (c as HTMLElement).getBoundingClientRect().width / fs,
      )
    }
    const ICON_EM = 0.9
    const slotState: number[] = chars.map(() => -1)
    const setSlot = (i: number, s: number, instant = false) => {
      if (slotState[i] === s) return
      slotState[i] = s
      const el = slots[i]
      const space = chars[i] === ' '
      el.classList.toggle('gf-now', instant)
      el.dataset.s = String(s)
      const w = space ? (s >= 1 ? letterEm[i] : 0) : s === 0 ? 0 : s === 1 ? ICON_EM : letterEm[i]
      el.style.width = (w || 0).toFixed(3) + 'em'
    }
    const { popAt, morphAt, introEnd } = schedule(chars)
    const POP0 = SCHEDULE.pop0

    /* ---- eased scroll */
    let sA = 0,
      sB = 0,
      sC = 0,
      first = true
    const prog = (track: HTMLElement, units: number) => {
      const r = track.getBoundingClientRect()
      const span = Math.max(1, r.height - H)
      return clamp(-r.top / span) * units
    }
    const UA = 6.6,
      UC = 2.5
    const POS_W = [
      [0.29, 0.57, -3],
      [0.71, 0.55, 3.5],
      [0.5, 0.74, 1.5],
      [0.4, 0.5, -2.5],
      [0.6, 0.62, 2.5],
    ]
    const POS_N = [
      [0.27, 0.42, -3],
      [0.73, 0.58, 3],
      [0.3, 0.82, 2],
      [0.3, 0.46, -3],
      [0.7, 0.68, 2.5],
    ]
    const AT = [0.08, 0.3, 0.52, 1.55, 1.78]

    let t0 = performance.now()
    let raf = 0,
      running = true,
      last = t0
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (!running) return
      const dt = Math.min(64, now - last)
      last = now
      const t = intro ? now - t0 : 1e9
      const k = reduce || first ? 1 : 1 - Math.pow(1 - 0.13, dt / 16.7)
      first = false
      const ta = prog(trackA, UA),
        tb = prog(trackB, 1),
        tc = prog(trackC, UC)
      sA += (ta - sA) * k
      sB += (tb - sB) * k
      sC += (tc - sC) * k
      if (Math.abs(ta - sA) < 1e-4) sA = ta
      if (Math.abs(tb - sB) < 1e-5) sB = tb
      if (Math.abs(tc - sC) < 1e-4) sC = tc
      const u = sA

      /* intro: nav, plane, slots */
      navItems.forEach((n, i) => n.classList.toggle('gf-on', t > 350 + i * 80))
      if (t < introEnd + 100 || slotState.some((s) => s < 2)) {
        chars.forEach((c, i) => {
          const s = t >= morphAt[i] ? 2 : t >= popAt[i] ? 1 : 0
          setSlot(i, c === ' ' ? (s >= 1 ? 2 : 0) : s, i === 0 && s === 1 && t < POP0 + 200)
        })
      }
      // plane: 300 → 1300 ms along a looping curve, landing exactly where slot 0's icon appears
      const pt = (t - 300) / 1000
      if (intro && pt > 0 && pt < 1) {
        const fs = parseFloat(getComputedStyle(h1).fontSize)
        const sr0 = stageA.getBoundingClientRect(),
          s0 = slots[0].getBoundingClientRect()
        const ex = s0.left - sr0.left + (ICON_EM * fs) / 2,
          ey = s0.top - sr0.top + s0.height / 2
        const e = ease(pt)
        const p0 = [-0.08 * W, 0.66 * H],
          p1 = [0.42 * W, 0.12 * H],
          p2 = [0.05 * W, 0.62 * H],
          p3 = [ex, ey]
        const bz = (a: number, b: number, c: number, d: number, s: number) =>
          (1 - s) ** 3 * a + 3 * (1 - s) ** 2 * s * b + 3 * (1 - s) * s * s * c + s ** 3 * d
        const x = bz(p0[0], p1[0], p2[0], p3[0], e),
          y = bz(p0[1], p1[1], p2[1], p3[1], e)
        const e2 = Math.min(1, e + 0.01)
        const x2 = bz(p0[0], p1[0], p2[0], p3[0], e2),
          y2 = bz(p0[1], p1[1], p2[1], p3[1], e2)
        const ang = (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI
        const sz = fs * 0.78
        put(plane, 'width', sz.toFixed(1) + 'px')
        put(plane, 'height', sz.toFixed(1) + 'px')
        put(
          plane,
          'transform',
          'translate3d(' +
            (x - sz / 2).toFixed(1) +
            'px,' +
            (y - sz / 2 + fs * 0.03).toFixed(1) +
            'px,0) rotate(' +
            (ang * (1 - smooth(0.8, 1, e))).toFixed(1) +
            'deg)',
        )
        put(plane, 'opacity', '1')
      } else put(plane, 'opacity', '0')

      /* hero headline lifts away */
      const out = Math.min(u, 0.9)
      put(h1, 'transform', 'translate3d(0,' + (-out * H * 0.95).toFixed(1) + 'px,0)')
      put(h1, 'opacity', (1 - smooth(0.12, 0.36, u)).toFixed(3))
      h2.classList.toggle('gf-on', u > 2.8 && u < 6.4)

      /* the CDJ: rises during the intro, glides up to fill the screen, plays the "track" as you
         scroll, then shrinks into the headline's chip so its centre label lands on the chip's */
      const rise = intro ? easeBack((t - 450) / 900) : 1
      const fitY = navH + (H - navH - CDJ_SIZE.height * fitS) / 2
      let cs = fitS
      let cdx = (W - CDJ_SIZE.width * cs) / 2
      let cdy = mix(H * 0.5 + (1 - rise) * H * 0.6, fitY, ease(smooth(0, 0.9, u)))
      const ek = ease(smooth(2.7, 3.2, u))
      if (ek > 0) {
        const sr = stageA.getBoundingClientRect(),
          lr = chipLabel.getBoundingClientRect()
        const endS = Math.max(0.01, lr.width / CDJ_JOG.labelDiameter)
        const jx = mix(cdx + CDJ_JOG.x * fitS, lr.left - sr.left + lr.width / 2, ek)
        const jy = mix(cdy + CDJ_JOG.y * fitS, lr.top - sr.top + lr.height / 2, ek)
        cs = fitS * Math.pow(endS / fitS, ek)
        cdx = jx - CDJ_JOG.x * cs
        cdy = jy - CDJ_JOG.y * cs
      }
      put(
        cdj,
        'transform',
        'translate3d(' +
          cdx.toFixed(1) +
          'px,' +
          cdy.toFixed(1) +
          'px,0) scale(' +
          cs.toFixed(5) +
          ')',
      )
      put(cdj, 'opacity', (1 - smooth(0.55, 1, ek)).toFixed(3))

      /* playing: the waveform passes the playhead, the time counts, the platter turns, and each
         hot cue lights as the playhead reaches it */
      const p = smooth(0.9, 2.7, u)
      put(waveMove, 'transform', 'translate3d(' + (-p * 1200).toFixed(1) + 'px,0,0)')
      put(waveMove, '--gf-played', (p * 100).toFixed(2) + '%')
      put(cdj, '--gf-pos', (p * 100).toFixed(2) + '%')
      const time = clockText(p * TRACK_MS)
      if (time !== shownTime) {
        shownTime = time
        timeText.textContent = time
      }
      put(cdjDisc, 'transform', 'rotate(' + (p * 1440).toFixed(1) + 'deg)')
      pads.forEach((pad, i) => pad.classList.toggle('gf-on', p >= cueAt(i)))

      /* cards: out of the display at each hot cue → scattered → fan (turning) */
      const e2 = smooth(3.1, 3.7, u)
      const off = smooth(3.7, 4.5, u) * 3
      const R = narrow ? Math.max(W * 0.8, (cw * 1.15 * 1.12) / 0.36) : Math.max(W * 0.64, cw * 3.8)
      const dA = (cw * 1.15 * 1.08) / R
      const lift = H * (narrow ? 0.12 : 0.17) * e2
      put(h2, 'margin-top', (-lift).toFixed(1) + 'px')
      const arcTop = Math.max(
        H * (narrow ? 0.6 : 0.57) + ch * 0.5,
        ctaBottom - H * (narrow ? 0.12 : 0.17) + 22 + ch * 0.575,
      )
      const cwm = cw * 1.15,
        chm = ch * 1.15
      const dispX = cdx + CDJ_DISPLAY_CENTRE.x * cs,
        dispY = cdy + CDJ_DISPLAY_CENTRE.y * cs
      cards.forEach((el, i) => {
        const fl = ease(smooth(cueAt(i) - 0.02, cueAt(i) + 0.1, p))
        const sc = scat[i]
        let x = mix(dispX, sc[0], fl),
          y = mix(dispY, sc[1], fl),
          r = mix(0, sc[2], fl),
          s = mix(0.12, 1 / 1.08, fl)
        const slot = fanSlot(FAN_SLOT[i], off)
        const th = slot * dA
        const fx = W / 2 + R * Math.sin(th),
          fy = arcTop + R * (1 - Math.cos(th))
        x = mix(x, fx, e2)
        y = mix(y, fy, e2)
        r = mix(r, (th * 180) / Math.PI, e2)
        s = mix(s, 1, e2)
        put(el, 'opacity', fl > 0.01 || e2 > 0 ? '1' : '0')
        put(el, 'z-index', String(e2 > 0.5 ? 10 + Math.round((slot + 4) * 2) : 10 + i))
        put(
          el,
          'transform',
          'translate3d(' +
            (x - cwm / 2).toFixed(1) +
            'px,' +
            (y - chm / 2).toFixed(1) +
            'px,0) rotate(' +
            r.toFixed(2) +
            'deg) scale(' +
            s.toFixed(4) +
            ')',
        )
      })

      /* the chip's label grows into a full-screen sky with the platter turning in it, then the
         camera dives into the label until the screen goes black */
      const e3 = ease(smooth(4.5, 5.1, u))
      if (e3 > 0.0005) {
        const sr = stageA.getBoundingClientRect()
        const cr = chip.getBoundingClientRect()
        const L = mix(cr.left - sr.left, 0, e3),
          T = mix(cr.top - sr.top, 0, e3)
        const PW = mix(cr.width, W, e3),
          PH = mix(cr.height, H, e3)
        put(panel, 'left', L.toFixed(1) + 'px')
        put(panel, 'top', T.toFixed(1) + 'px')
        put(panel, 'width', PW.toFixed(1) + 'px')
        put(panel, 'height', PH.toFixed(1) + 'px')
        put(panel, 'border-radius', mix(cr.height * 0.2, 0, smooth(0.6, 1, e3)).toFixed(1) + 'px')
        put(panel, 'opacity', '1')
        chip.classList.add('gf-gone')

        const e4 = smooth(5.75, 6.3, u)
        const dw0 = Math.min(PH * mix(0.85, 0.72, e3), PW * 0.9)
        const dw1 = (Math.max(W, H) * 1.15) / 0.36 // the label is 36% of the platter
        const dw = dw0 * Math.pow(dw1 / dw0, e4)
        const sway = reduce ? 0 : Math.sin(now / 1400) * 3
        const ry = (mix(-14, 14, smooth(4.9, 5.75, u)) + sway) * (1 - e4) * e3
        put(dev, 'width', dw.toFixed(1) + 'px')
        put(dev, 'height', dw.toFixed(1) + 'px')
        put(
          dev,
          'transform',
          'translate3d(' +
            (PW / 2 - dw / 2).toFixed(1) +
            'px,' +
            (PH / 2 - dw / 2).toFixed(1) +
            'px,0) rotateY(' +
            ry.toFixed(2) +
            'deg)',
        )
        put(dev, 'filter', e4 > 0.01 ? 'none' : '')
        const spin = u * 300 + (reduce ? 0 : now * 0.012)
        put(skyDisc, 'transform', 'rotate(' + (spin % 360).toFixed(1) + 'deg)')
        put(devScreen, 'opacity', smooth(0.25, 0.8, e4).toFixed(3))
        skyText.classList.toggle('gf-on', u > 5.1 && u < 5.8)
        put(blackout, 'opacity', smooth(6.2, 6.42, u).toFixed(3))
      } else {
        put(panel, 'opacity', '0')
        chip.classList.remove('gf-gone')
        skyText.classList.remove('gf-on')
        put(blackout, 'opacity', '0')
      }

      /* black scene: the sentence slides left; letters tumble into place as they arrive */
      const tx = startX - sB * distB
      put(line, 'transform', 'translate3d(' + tx.toFixed(1) + 'px,-50%,0)')
      put(sentenceWave, 'transform', 'translate3d(' + (tx * 0.5).toFixed(1) + 'px,-50%,0)')
      rings.forEach((rg, i) =>
        put(rg, 'transform', 'translate3d(' + (tx * (0.18 + i * 0.07)).toFixed(1) + 'px,0,0)'),
      )
      const bTop = trackB.getBoundingClientRect().top
      stageB.classList.toggle('gf-in', bTop < H * 0.12)
      if (bTop < H * 1.2 && bTop > -(H + distB * 1.1) - H) {
        const tail = smooth(0.82, 1, sB) * W * 0.45
        lchars.forEach((c, i) => {
          const xs = cx[i] + tx - tail
          const j = reduce ? 0 : smooth(W * 0.64, W * 0.94, xs)
          const o = reduce ? 1 : 1 - smooth(W * 0.82, W * 0.97, xs)
          const dy = (rnd(i) - 0.5) * 0.9 * j,
            rr = (rnd(i + 99) - 0.5) * 60 * j
          put(
            c,
            'transform',
            j < 0.002
              ? 'none'
              : 'translate3d(0,' + dy.toFixed(3) + 'em,0) rotate(' + rr.toFixed(1) + 'deg)',
          )
          put(c, 'opacity', o.toFixed(3))
        })
        pops.forEach((p, i) => p.classList.toggle('gf-on', pw[i] + tx - tail < W * 0.86))
      }

      /* song notes fly up out of the dark and land */
      const v = sC
      notesHead.classList.toggle('gf-on', v > 0.04)
      const exit = ease(smooth(1.3, 1.9, v))
      put(notesHead, 'transform', 'translate3d(0,' + (-exit * H * 1.1).toFixed(1) + 'px,0)')
      const nh = nw * 1.3
      const P = narrow ? POS_N : POS_W
      notes.forEach((n, i) => {
        const qq = ease(smooth(AT[i], AT[i] + 0.55, v))
        const gone = i < 3 ? exit : 0
        const x = P[i][0] * W - nw / 2,
          y = P[i][1] * H - nh / 2 + (1 - qq) * H * 0.85 - gone * H * 1.15
        const z = -(1 - qq) * 900
        put(
          n,
          'transform',
          'translate3d(' +
            x.toFixed(1) +
            'px,' +
            y.toFixed(1) +
            'px,' +
            z.toFixed(0) +
            'px) rotateX(' +
            ((1 - qq) * 58).toFixed(2) +
            'deg) rotate(' +
            (P[i][2] + (1 - qq) * (i % 2 ? 24 : -20)).toFixed(2) +
            'deg)',
        )
        put(n, 'opacity', clamp(qq * 4).toFixed(3))
        cueMarks[i]?.classList.toggle('gf-on', qq > 0.5)
      })
    }

    const onResize = () => {
      measure()
      measureLetters()
      chars.forEach((_, i) => {
        const s = slotState[i]
        slotState[i] = -1
        setSlot(i, s < 0 ? 0 : s, true)
      })
    }
    measure()
    measureLetters()
    if (!intro) {
      chars.forEach((_, i) => setSlot(i, 2, true))
      navItems.forEach((n) => n.classList.add('gf-on'))
    } else chars.forEach((_, i) => setSlot(i, 0, true))
    t0 = performance.now()
    raf = requestAnimationFrame(frame)

    const ro = new ResizeObserver(onResize)
    ro.observe(stageA)
    const io = new IntersectionObserver((es) => {
      running = es.some((e) => e.isIntersecting)
      last = performance.now()
    })
    io.observe(root)
    void document.fonts?.ready.then(onResize)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
    }
  }, [chars, playIntro])

  /* ---------------------------------------------------------------- render */
  const word = (s: string, t: Tone, key: string) => (
    <span key={key} className={'gf-w gf-' + t}>
      {Array.from(s).map((c, i) => (
        <span key={i} className="gf-c">
          {c === ' ' ? NBSP : c}
        </span>
      ))}
    </span>
  )
  const D = (d: number) => ({ ['--d' as string]: d }) as React.CSSProperties

  return (
    <div
      ref={rootRef}
      className="gf-root"
      style={{ ['--gf-h' as string]: height } as React.CSSProperties}
    >
      {/* ---------------- scenes 1–4: the light stage */}
      <section className="gf-trackA" id="gf-top">
        <div className="gf-stageA">
          <nav className="gf-nav" aria-label="Main">
            <a className="gf-logo" href="#gf-top" data-n="0" aria-label="b2b, top of the page">
              <span>b2b</span>
              <i />
            </a>
            <div className="gf-links">
              <a data-n="1" href="#gf-top" className="gf-cur">
                Home
              </a>
              <a data-n="2" href="#gf-work">
                How it works
              </a>
              <a data-n="3" href="#gf-notes">
                Notes
              </a>
              <Link data-n="4" to="/login">
                Sign in
              </Link>
            </div>
            <Link className="gf-pill" data-n="5" to="/home">
              Open b2b <b aria-hidden="true">→</b>
            </Link>
          </nav>

          <h1 className="gf-h1" aria-label={headline}>
            <span className="gf-h1row" aria-hidden="true">
              {chars.map((c, i) => {
                const ni = chars.slice(0, i).filter((x) => x !== ' ').length
                return (
                  <span key={i} className="gf-slot" data-s="0">
                    {c !== ' ' && (
                      <span className="gf-ic">
                        <PixelIcon name={ICON_ORDER[ni % ICON_ORDER.length]} />
                      </span>
                    )}
                    <span className="gf-ch">{c === ' ' ? NBSP : c}</span>
                  </span>
                )
              })}
            </span>
            <span className="gf-h1meas" aria-hidden="true">
              {chars.map((c, i) => (
                <span key={i}>{c === ' ' ? NBSP : c}</span>
              ))}
            </span>
          </h1>
          <span className="gf-plane" aria-hidden="true">
            <PixelIcon name="plane" />
          </span>

          <Cdj />

          {CARDS.map((c) => (
            <figure key={c.id} className="gf-card">
              <img
                src={CARD_FOLDER + 'card-' + c.id + '.jpg'}
                alt={c.alt}
                width={600}
                height={800}
                draggable={false}
              />
            </figure>
          ))}

          <div className="gf-h2wrap">
            <h2 className="gf-h2">
              <span className="gf-l">
                <span className="gf-g" style={D(0)}>
                  From
                </span>{' '}
                <span style={D(1)}>crate</span>{' '}
                <span className="gf-chip" style={D(2)} aria-hidden="true">
                  <span className="gf-sky" />
                  <PlatterLabel />
                </span>{' '}
                <span className="gf-g" style={D(3)}>
                  to
                </span>{' '}
                <span style={D(4)}>set</span>
              </span>
              <span className="gf-l">
                <span style={D(5)}>mixed</span>{' '}
                <span className="gf-g" style={D(6)}>
                  back to
                </span>{' '}
                <span style={D(7)}>back</span>
              </span>
            </h2>
            <p className="gf-sub" style={D(8)}>
              Build sets with your DJ friends, share the songs you find, and save the transitions
              you mix on your FLX4.
            </p>
            <Link className="gf-pill gf-cta" to="/home" style={D(9)}>
              Open b2b <b aria-hidden="true">→</b>
            </Link>
          </div>

          <div className="gf-panel" aria-hidden="true">
            <span className="gf-sky" />
            <div className="gf-devwrap">
              <div className="gf-dev">
                <Platter />
                <span className="gf-devscreen" />
              </div>
            </div>
          </div>
          <div className="gf-skytext">
            <p className="gf-st1">
              <span className="gf-g2">Not just</span> <span>playlists</span>
            </p>
            <p className="gf-st2">
              <span className="gf-g2">Real</span> <span>transitions</span>{' '}
              <span className="gf-g2">you can</span> <span>replay</span>
            </p>
          </div>
          <div className="gf-blackout" />
        </div>
      </section>

      {/* ---------------- scene 5: the sentence */}
      <section className="gf-trackB" id="gf-work">
        <div className="gf-stageB">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className="gf-ring"
              style={{ ['--i' as string]: i } as React.CSSProperties}
            />
          ))}
          {/* the sentence runs past a CDJ playhead, over a faint waveform */}
          <Waveform className="gf-sentence-wave" />
          <span className="gf-sentence-playhead" aria-hidden="true" />
          <p className="gf-line">
            {SENTENCE.map((tk, i) => {
              if (tk.k === 'w') return [word(tk.s, tk.t, 'w' + i), ' ']
              if (tk.k === 'two')
                return [
                  <span key={'t' + i} className="gf-two">
                    <span className="gf-tl">
                      {tk.a.map((p, j) => [
                        word(p[0], p[1], 'a' + j),
                        j < tk.a.length - 1 ? ' ' : null,
                      ])}
                    </span>
                    <span className="gf-tl">
                      {tk.b.map((p, j) => [
                        word(p[0], p[1], 'b' + j),
                        j < tk.b.length - 1 ? ' ' : null,
                      ])}
                    </span>
                    {TWO_STK.map((st, j) => (
                      <span
                        key={j}
                        className="gf-stkpos"
                        style={{ left: st.x + 'em', top: st.y + 'em' }}
                      >
                        <span
                          className="gf-stk"
                          data-pop=""
                          style={
                            {
                              ['--r' as string]: st.r + 'deg',
                              background: st.c,
                            } as React.CSSProperties
                          }
                        >
                          {st.s}
                        </span>
                      </span>
                    ))}
                  </span>,
                  ' ',
                ]
              if (tk.k === 'emoji')
                return [
                  <span
                    key={'e' + i}
                    className="gf-pop gf-icon gf-emoji"
                    data-pop=""
                    aria-hidden="true"
                    style={
                      {
                        fontSize: tk.h + 'em',
                        ['--dy' as string]: (tk.dy || 0) + 'em',
                      } as React.CSSProperties
                    }
                  >
                    {tk.s}
                  </span>,
                  ' ',
                ]
              if (tk.k === 'svg')
                return [
                  <span
                    key={'s' + i}
                    className="gf-pop gf-icon"
                    data-pop=""
                    style={
                      {
                        height: tk.h + 'em',
                        ['--dy' as string]: (tk.dy || 0) + 'em',
                      } as React.CSSProperties
                    }
                  >
                    {tk.id === 'aster' ? <Aster h={tk.h} /> : <PixelMark h={tk.h} />}
                  </span>,
                  ' ',
                ]
              if (tk.k === 'float')
                return (
                  <span key={'f' + i} className="gf-anchor">
                    <span
                      className="gf-pop gf-float gf-emoji"
                      data-pop=""
                      aria-hidden="true"
                      style={{
                        fontSize: tk.h + 'em',
                        left: tk.x / tk.h + 'em',
                        top: tk.y / tk.h + 'em',
                      }}
                    >
                      {tk.s}
                    </span>
                  </span>
                )
              return [
                <span key={'k' + i} className="gf-stkgroup" style={{ width: tk.w + 'em' }}>
                  {tk.items.map((it, j) => (
                    <span
                      key={j}
                      className="gf-stkpos"
                      style={{ left: it.x + 'em', top: 'calc(50% + ' + it.y + 'em)' }}
                    >
                      <span
                        className="gf-stk"
                        data-pop=""
                        style={
                          {
                            ['--r' as string]: it.r + 'deg',
                            background: it.c,
                          } as React.CSSProperties
                        }
                      >
                        {it.s}
                      </span>
                    </span>
                  ))}
                </span>,
                ' ',
              ]
            })}
          </p>
        </div>
      </section>

      {/* ---------------- scene 6: song notes */}
      <section className="gf-trackC" id="gf-notes">
        <div className="gf-stageC">
          <span
            className="gf-ring gf-ringC"
            style={{ ['--i' as string]: 1 } as React.CSSProperties}
          />
          <h2 className="gf-nhead">
            <span className="gf-l">
              <span style={D(0)}>Notes</span>{' '}
              <span className="gf-badges" style={D(1)} aria-hidden="true">
                <i className="gf-b1">✦</i>
                <i className="gf-b2">CUE</i>
                <i className="gf-b3">FLX4</i>
              </span>{' '}
              <span className="gf-g3" style={D(2)}>
                in the mix.
              </span>
            </span>
            <span className="gf-l">
              <span className="gf-g3" style={D(3)}>
                Right on
              </span>{' '}
              <span style={D(4)}>the drop.</span>
            </span>
          </h2>
          {/* memory cues along the track: each lights as its note lands */}
          <div className="gf-cuebar" aria-hidden="true">
            <Waveform className="gf-cuebar-wave" />
            {NOTES.map((n, i) => (
              <span
                key={n.title}
                className="gf-cuebar-mark"
                style={
                  { left: CUE_MARKS[i] * 100 + '%', ['--nc' as string]: n.c } as React.CSSProperties
                }
              >
                {n.av}
              </span>
            ))}
          </div>
          {NOTES.map((n) => (
            <figure
              key={n.title}
              className="gf-note"
              style={{ ['--nc' as string]: n.c } as React.CSSProperties}
            >
              <blockquote>{n.q}</blockquote>
              <figcaption>
                <span className="gf-av">{n.av}</span>
                <span>
                  <b>{n.title}</b>
                  <small>{n.role}</small>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* ---------------- scene 7: where to go next */}
      <section className="gf-end">
        <h2>Ready to go back to back?</h2>
        {/* the CDJ's PLAY button, glowing green */}
        <Link className="gf-play" to="/home" aria-label="Open b2b">
          <span aria-hidden="true">▶❚❚</span>
        </Link>
        <p className="gf-play-caption">Press play to open b2b</p>
        <div className="gf-end-actions">
          <Link className="gf-pill gf-pill-quiet" to="/login">
            Sign in
          </Link>
        </div>
        <p className="gf-credit">
          Intro animation adapted from{' '}
          <a
            href="https://kedhar-components.pages.dev/#glyph-fan-motion-template"
            target="_blank"
            rel="noreferrer"
          >
            Glyph Fan Motion
          </a>{' '}
          by Kedhareswer Naidu (MIT License).
        </p>
      </section>
    </div>
  )
}
