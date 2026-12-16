/**
 * The Pioneer DDJ-FLX4's MIDI messages, and the board state they produce.
 *
 * Message numbers come from Mixxx's FLX4 mapping
 * (res/controllers/Pioneer-DDJ-FLX4.midi.xml in github.com/mixxxdj/mixxx).
 * Deck 1 uses MIDI channel 1 and deck 2 channel 2; mixer controls shared by
 * both decks use channel 7.
 *
 * - Knobs and faders send 14-bit values as two control changes: the high 7
 *   bits on controller n, then the low 7 bits on controller n + 0x20.
 * - Jog wheels send relative control changes: 64 means no movement, 65 one
 *   tick forward, 63 one tick back. A full turn is 720 ticks.
 * - Buttons send note on with velocity 127 when pressed and 0 when released.
 *   Holding SHIFT makes most buttons send a different note number.
 */

export type Deck = 1 | 2
export const DECKS: readonly Deck[] = [1, 2]

export const DECK_KNOBS = [
  'tempo',
  'trim',
  'eqHigh',
  'eqMid',
  'eqLow',
  'filter',
  'channelFader',
] as const
export type DeckKnob = (typeof DECK_KNOBS)[number]

export const DECK_BUTTONS = [
  'shift',
  'sync',
  'cue',
  'play',
  'loopIn',
  'loopOut',
  'reloop',
  'cueLoopLeft',
  'cueLoopRight',
  'hotCueMode',
  'padFxMode',
  'beatJumpMode',
  'samplerMode',
  'headphoneCue',
  'load',
] as const
export type DeckButton = (typeof DECK_BUTTONS)[number]

export const PAD_COUNT = 8
export const MAX_14_BIT = 0x3fff
export const JOG_TICKS_PER_TURN = 720

export interface DeckState {
  knobs: Record<DeckKnob, number> // 14-bit values, 0 to MAX_14_BIT
  buttons: Record<DeckButton, boolean>
  pads: boolean[]
  jogDegrees: number // total rotation since the page loaded
  jogTouched: boolean
}

export interface BoardState {
  decks: Record<Deck, DeckState>
  crossfader: number // 14-bit
  headphoneMix: number // 14-bit
}

const CENTER = 0x2000

function initialDeck(): DeckState {
  const knobs = Object.fromEntries(DECK_KNOBS.map((knob) => [knob, CENTER])) as DeckState['knobs']
  knobs.channelFader = 0
  return {
    knobs,
    buttons: Object.fromEntries(
      DECK_BUTTONS.map((button) => [button, false]),
    ) as DeckState['buttons'],
    pads: Array(PAD_COUNT).fill(false),
    jogDegrees: 0,
    jogTouched: false,
  }
}

export function initialBoard(): BoardState {
  return { decks: { 1: initialDeck(), 2: initialDeck() }, crossfader: CENTER, headphoneMix: CENTER }
}

/** A 14-bit value as a 0-1 fraction of its travel. */
export function fraction(value: number): number {
  return value / MAX_14_BIT
}

const NOTE_ON = 0x90
const NOTE_OFF = 0x80
const CONTROL_CHANGE = 0xb0
const DECK_CHANNELS: Record<number, Deck> = { 0: 1, 1: 2 }
const MIXER_CHANNEL = 6
// Pads send on channels 8 and 10 (deck 1, deck 2), or 9 and 11 with SHIFT held.
const PAD_CHANNELS: Record<number, Deck> = { 7: 1, 8: 1, 9: 2, 10: 2 }

// High-byte controller numbers; the low byte comes on the number + 0x20.
const DECK_KNOB_CONTROLLERS: Record<number, DeckKnob> = {
  0x00: 'tempo',
  0x04: 'trim',
  0x07: 'eqHigh',
  0x0b: 'eqMid',
  0x0f: 'eqLow',
  0x13: 'channelFader',
}
const LOW_BYTE_OFFSET = 0x20
const JOG_CONTROLLERS = new Set([
  0x21, // side of the wheel
  0x22, // top of the wheel, vinyl mode on
  0x23, // top of the wheel, vinyl mode off
  0x29, // top of the wheel with SHIFT (search)
])
const JOG_TOUCH_NOTES = new Set([0x36, 0x67])

type MixerTarget = 'crossfader' | 'headphoneMix' | { deck: Deck; knob: 'filter' }
const MIXER_CONTROLLERS: Record<number, MixerTarget> = {
  0x1f: 'crossfader',
  0x0c: 'headphoneMix',
  0x17: { deck: 1, knob: 'filter' },
  0x18: { deck: 2, knob: 'filter' },
}

// Each button's note number without SHIFT, then with SHIFT.
const DECK_BUTTON_NOTES: Record<number, DeckButton> = {
  0x3f: 'shift',
  0x58: 'sync',
  0x5c: 'sync', // long press
  0x60: 'sync',
  0x0c: 'cue',
  0x48: 'cue',
  0x0b: 'play',
  0x0e: 'play',
  0x10: 'loopIn',
  0x4c: 'loopIn',
  0x11: 'loopOut',
  0x4e: 'loopOut',
  0x4d: 'reloop',
  0x50: 'reloop',
  0x51: 'cueLoopLeft',
  0x3e: 'cueLoopLeft',
  0x53: 'cueLoopRight',
  0x3d: 'cueLoopRight',
  0x1b: 'hotCueMode',
  0x69: 'hotCueMode', // keyboard mode
  0x1e: 'padFxMode',
  0x6b: 'padFxMode', // pad FX 2
  0x20: 'beatJumpMode',
  0x6d: 'beatJumpMode', // beat loop
  0x22: 'samplerMode',
  0x6f: 'samplerMode', // key shift
  0x54: 'headphoneCue',
}
// The two LOAD buttons sit by the browse knob and send on the mixer channel.
const LOAD_NOTES: Record<number, Deck> = { 0x46: 1, 0x47: 2 }

export interface MidiResult {
  board: BoardState
  recognized: boolean
}

function withDeck(board: BoardState, deck: Deck, change: Partial<DeckState>): BoardState {
  return { ...board, decks: { ...board.decks, [deck]: { ...board.decks[deck], ...change } } }
}

function setDeckKnob(board: BoardState, deck: Deck, knob: DeckKnob, value: number): BoardState {
  return withDeck(board, deck, { knobs: { ...board.decks[deck].knobs, [knob]: value } })
}

function setDeckButton(
  board: BoardState,
  deck: Deck,
  button: DeckButton,
  pressed: boolean,
): BoardState {
  return withDeck(board, deck, { buttons: { ...board.decks[deck].buttons, [button]: pressed } })
}

/** The new 14-bit value after a high byte (which resets the low byte) or a low byte. */
function update14Bit(previous: number, byte: number, isLowByte: boolean): number {
  return isLowByte ? (previous & ~0x7f) | byte : byte << 7
}

function applyControlChange(
  board: BoardState,
  channel: number,
  controller: number,
  value: number,
): BoardState | null {
  const isLowByte = controller >= LOW_BYTE_OFFSET && controller < 2 * LOW_BYTE_OFFSET
  const highController = isLowByte ? controller - LOW_BYTE_OFFSET : controller

  const deck = DECK_CHANNELS[channel]
  if (deck) {
    if (JOG_CONTROLLERS.has(controller)) {
      const degrees = ((value - 64) * 360) / JOG_TICKS_PER_TURN
      return withDeck(board, deck, { jogDegrees: board.decks[deck].jogDegrees + degrees })
    }
    const knob = DECK_KNOB_CONTROLLERS[highController]
    if (!knob) return null
    return setDeckKnob(
      board,
      deck,
      knob,
      update14Bit(board.decks[deck].knobs[knob], value, isLowByte),
    )
  }

  if (channel === MIXER_CHANNEL) {
    const target = MIXER_CONTROLLERS[highController]
    if (!target) return null
    if (typeof target === 'object') {
      const previous = board.decks[target.deck].knobs[target.knob]
      return setDeckKnob(board, target.deck, target.knob, update14Bit(previous, value, isLowByte))
    }
    return { ...board, [target]: update14Bit(board[target], value, isLowByte) }
  }
  return null
}

function applyNote(
  board: BoardState,
  channel: number,
  note: number,
  pressed: boolean,
): BoardState | null {
  const deck = DECK_CHANNELS[channel]
  if (deck) {
    if (JOG_TOUCH_NOTES.has(note)) return withDeck(board, deck, { jogTouched: pressed })
    const button = DECK_BUTTON_NOTES[note]
    return button ? setDeckButton(board, deck, button, pressed) : null
  }

  const padDeck = PAD_CHANNELS[channel]
  if (padDeck) {
    // Every pad mode uses a block of 8 note numbers, one per pad.
    const pads = [...board.decks[padDeck].pads]
    pads[note % PAD_COUNT] = pressed
    return withDeck(board, padDeck, { pads })
  }

  if (channel === MIXER_CHANNEL && LOAD_NOTES[note]) {
    return setDeckButton(board, LOAD_NOTES[note], 'load', pressed)
  }
  return null
}

/** The board after one MIDI message from the FLX4. */
export function applyMidiMessage(board: BoardState, message: ArrayLike<number>): MidiResult {
  const [status, first, second] = Array.from(message)
  const type = status & 0xf0
  const channel = status & 0x0f
  let next: BoardState | null = null
  if (type === CONTROL_CHANGE) {
    next = applyControlChange(board, channel, first, second)
  } else if (type === NOTE_ON || type === NOTE_OFF) {
    next = applyNote(board, channel, first, type === NOTE_ON && second > 0)
  }
  return next ? { board: next, recognized: true } : { board, recognized: false }
}
