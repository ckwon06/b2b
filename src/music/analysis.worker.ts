/**
 * Measures a song's tempo and key from its audio with Essentia (essentia.upf.edu),
 * the analysis library Tunebat uses, in a worker so the page stays responsive.
 */

import { EssentiaWASM } from 'essentia.js/dist/essentia-wasm.es.js'
import Essentia from 'essentia.js/dist/essentia.js-core.es.js'

export interface AnalysisRequest {
  samples: Float32Array // mono, at SAMPLE_RATE
}

export type AnalysisResult =
  | { bpm: number; key: string; scale: string } // key like "Bb", scale "major" or "minor"
  | { problem: string }

export const SAMPLE_RATE = 44100

const essentia = new Essentia(EssentiaWASM)

self.onmessage = ({ data }: MessageEvent<AnalysisRequest>) => {
  try {
    const signal = essentia.arrayToVector(data.samples)
    const { bpm } = essentia.RhythmExtractor2013(signal, 208, 'degara', 40)
    // The "edma" profile is tuned for electronic dance music.
    const { key, scale } = essentia.KeyExtractor(
      signal,
      true,
      4096,
      4096,
      12,
      3500,
      60,
      25,
      0.2,
      'edma',
      SAMPLE_RATE,
    )
    signal.delete()
    self.postMessage({ bpm, key, scale } satisfies AnalysisResult)
  } catch (error) {
    self.postMessage({ problem: String(error) } satisfies AnalysisResult)
  }
}
