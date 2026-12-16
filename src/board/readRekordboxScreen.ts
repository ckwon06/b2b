/**
 * Reads a frame of the rekordbox window: crops each spot from SCREEN_SPOTS,
 * cleans it up for reading, and reads its text with Tesseract (which runs in a
 * web worker, downloading its English data the first time).
 */

import { createWorker, PSM, type Worker } from 'tesseract.js'
import type { Deck } from './flx4'
import {
  type Box,
  type DeckScreen,
  deckScreenFrom,
  SCREEN_SPOTS,
  type ScreenRead,
  type Stem,
  STEMS,
  stemIsLit,
  TEXT_FIELDS,
  type TextField,
} from './rekordboxScreen'

/** Fields read as free text; the rest hold only numbers, keys and signs. */
const FREE_TEXT: ReadonlySet<TextField> = new Set(['title', 'artist'])
/** Small text reads best around this height, in pixels. */
const READ_HEIGHT = 72

interface Readers {
  text: Worker
  numbers: Worker
}

let readers: Promise<Readers> | null = null

function startReaders(): Promise<Readers> {
  readers ??= (async () => {
    const [text, numbers] = await Promise.all([createWorker('eng'), createWorker('eng')])
    await text.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_LINE })
    await numbers.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_LINE,
      tessedit_char_whitelist: '0123456789:.-+±AB<> ',
    })
    return { text, numbers }
  })().catch((error: unknown) => {
    readers = null // so the next read tries again
    throw error
  })
  return readers
}

/** A still copy of the source as it looks right now, so later reading can't drift in time. */
export function grabFrame(source: HTMLVideoElement | HTMLImageElement): HTMLCanvasElement {
  const width = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth
  const height = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight
  const frame = document.createElement('canvas')
  frame.width = width
  frame.height = height
  frame.getContext('2d')?.drawImage(source, 0, 0)
  return frame
}

function pixelsOf(frame: HTMLCanvasElement, spot: Box) {
  return {
    x: Math.round(spot.x * frame.width),
    y: Math.round(spot.y * frame.height),
    width: Math.max(1, Math.round(spot.width * frame.width)),
    height: Math.max(1, Math.round(spot.height * frame.height)),
  }
}

/**
 * The spot enlarged, as dark text on white: rekordbox's text is light on dark, and
 * some of it is coloured (the blue key), so each pixel's brightest colour is used.
 */
function cleanedSpot(frame: HTMLCanvasElement, spot: Box): HTMLCanvasElement {
  const area = pixelsOf(frame, spot)
  const scale = READ_HEIGHT / area.height
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(area.width * scale)
  canvas.height = READ_HEIGHT
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return canvas
  context.imageSmoothingQuality = 'high'
  context.drawImage(
    frame,
    area.x,
    area.y,
    area.width,
    area.height,
    0,
    0,
    canvas.width,
    canvas.height,
  )
  const image = context.getImageData(0, 0, canvas.width, canvas.height)
  const pixels = image.data
  for (let index = 0; index < pixels.length; index += 4) {
    const brightest = Math.max(pixels[index], pixels[index + 1], pixels[index + 2])
    const ink = Math.min(255, Math.max(0, (brightest - 45) * 1.8)) // the dark background drops out
    pixels[index] = pixels[index + 1] = pixels[index + 2] = 255 - ink
  }
  context.putImageData(image, 0, 0)
  return canvas
}

function stemLit(frame: HTMLCanvasElement, spot: Box): boolean {
  const area = pixelsOf(frame, spot)
  const context = frame.getContext('2d', { willReadFrequently: true })
  if (!context) return false
  return stemIsLit(context.getImageData(area.x, area.y, area.width, area.height).data)
}

async function readDeck(frame: HTMLCanvasElement, deck: Deck, use: Readers): Promise<DeckScreen> {
  const spots = SCREEN_SPOTS[deck]
  const texts = await Promise.all(
    TEXT_FIELDS.map(async (field) => {
      const reader = FREE_TEXT.has(field) ? use.text : use.numbers
      const { data } = await reader.recognize(cleanedSpot(frame, spots.text[field]))
      return [field, data.text] as const
    }),
  )
  const stems = Object.fromEntries(
    STEMS.map((stem) => [stem, stemLit(frame, spots.stems[stem])]),
  ) as Record<Stem, boolean>
  return deckScreenFrom(Object.fromEntries(texts) as Record<TextField, string>, stems)
}

/** What a frame of the rekordbox window shows on both decks. */
export async function readFrame(frame: HTMLCanvasElement, atMs: number): Promise<ScreenRead> {
  const use = await startReaders()
  const [deck1, deck2] = await Promise.all([readDeck(frame, 1, use), readDeck(frame, 2, use)])
  return { atMs, decks: { 1: deck1, 2: deck2 } }
}
