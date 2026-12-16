import { describe, expect, it } from 'vitest'
import { applyMidiMessage, type BoardState, fraction, initialBoard, MAX_14_BIT } from './flx4'

function play(...messages: number[][]): BoardState {
  return messages.reduce((board, message) => applyMidiMessage(board, message).board, initialBoard())
}

describe('FLX4 MIDI messages', () => {
  it('moves the crossfader from its high and low bytes', () => {
    expect(fraction(play([0xb6, 0x1f, 0x7f], [0xb6, 0x3f, 0x7f]).crossfader)).toBe(1)
    expect(play([0xb6, 0x1f, 0x00], [0xb6, 0x3f, 0x00]).crossfader).toBe(0)
  })

  it('a high byte alone sets the coarse position', () => {
    expect(play([0xb6, 0x1f, 0x40]).crossfader).toBe(0x40 << 7)
  })

  it("moves only the deck's own channel fader", () => {
    const board = play([0xb1, 0x13, 0x7f], [0xb1, 0x33, 0x7f])
    expect(board.decks[2].knobs.channelFader).toBe(MAX_14_BIT)
    expect(board.decks[1].knobs.channelFader).toBe(0)
  })

  it('turns the EQ knobs', () => {
    const board = play([0xb0, 0x0f, 0x00], [0xb0, 0x07, 0x7f])
    expect(board.decks[1].knobs.eqLow).toBe(0)
    expect(board.decks[1].knobs.eqHigh).toBe(0x7f << 7)
  })

  it('turns the filter knobs, which send on the mixer channel', () => {
    expect(play([0xb6, 0x18, 0x00]).decks[2].knobs.filter).toBe(0)
  })

  it('a quarter turn of the jog wheel is 180 ticks', () => {
    const forward = Array(180).fill([0xb0, 0x22, 0x41])
    expect(play(...forward).decks[1].jogDegrees).toBe(90)
    expect(play([0xb1, 0x21, 0x3e]).decks[2].jogDegrees).toBe(-1)
  })

  it('lights the jog wheel while it is touched', () => {
    expect(play([0x90, 0x36, 0x7f]).decks[1].jogTouched).toBe(true)
    expect(play([0x90, 0x36, 0x7f], [0x90, 0x36, 0x00]).decks[1].jogTouched).toBe(false)
  })

  it('lights a pad while it is held, in any pad mode and with SHIFT', () => {
    expect(play([0x97, 0x03, 0x7f]).decks[1].pads[3]).toBe(true)
    expect(play([0x97, 0x03, 0x7f], [0x97, 0x03, 0x00]).decks[1].pads[3]).toBe(false)
    expect(play([0x99, 0x27, 0x7f]).decks[2].pads[7]).toBe(true) // beat jump mode
    expect(play([0x9a, 0x05, 0x7f]).decks[2].pads[5]).toBe(true) // SHIFT held
    expect(play([0x97, 0x00, 0x7f], [0x87, 0x00, 0x40]).decks[1].pads[0]).toBe(false) // note off
  })

  it('lights PLAY whether or not SHIFT is held', () => {
    expect(play([0x91, 0x0b, 0x7f]).decks[2].buttons.play).toBe(true)
    expect(play([0x91, 0x0e, 0x7f]).decks[2].buttons.play).toBe(true)
  })

  it('lights each LOAD button on its own deck', () => {
    const board = play([0x96, 0x47, 0x7f])
    expect(board.decks[2].buttons.load).toBe(true)
    expect(board.decks[1].buttons.load).toBe(false)
  })

  it('reports messages it does not know without changing the board', () => {
    const board = initialBoard()
    const result = applyMidiMessage(board, [0xb6, 0x40, 0x41]) // the browse knob
    expect(result.recognized).toBe(false)
    expect(result.board).toBe(board)
  })
})
