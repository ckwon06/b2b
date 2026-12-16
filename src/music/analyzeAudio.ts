import type { AnalysisResult } from './analysis.worker'
import { parseKey } from './keys'
import { djTempo, type MusicInfo } from './musicInfo'

const SAMPLE_RATE = 44100 // the rate the worker expects (analysis.worker.ts)
const LONGEST = 5 * 60 // seconds; the first five minutes are plenty to find tempo and key

/** Measures tempo and key from an audio file's bytes. Throws an Error with a message for the user. */
export async function analyzeAudio(bytes: ArrayBuffer): Promise<MusicInfo> {
  // An offline context decodes at its own sample rate, which resamples the file for Essentia.
  const decoder = new OfflineAudioContext(1, SAMPLE_RATE, SAMPLE_RATE)
  let audio: AudioBuffer
  try {
    audio = await decoder.decodeAudioData(bytes)
  } catch {
    throw new Error("The song's audio couldn't be read.")
  }
  const length = Math.min(audio.length, LONGEST * SAMPLE_RATE)
  const samples = new Float32Array(length)
  for (let channel = 0; channel < audio.numberOfChannels; channel++) {
    const data = audio.getChannelData(channel)
    for (let i = 0; i < length; i++) samples[i] += data[i] / audio.numberOfChannels
  }

  const worker = new Worker(new URL('./analysis.worker.ts', import.meta.url), { type: 'module' })
  try {
    const result = await new Promise<AnalysisResult>((resolve, reject) => {
      worker.onmessage = ({ data }) => resolve(data)
      worker.onerror = () => reject(new Error("The song's tempo and key couldn't be measured."))
      worker.postMessage({ samples }, [samples.buffer])
    })
    if ('problem' in result) throw new Error("The song's tempo and key couldn't be measured.")
    return {
      from: 'audio',
      bpm: djTempo(result.bpm),
      key: parseKey(`${result.key} ${result.scale}`) ?? undefined,
    }
  } finally {
    worker.terminate()
  }
}
