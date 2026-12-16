/**
 * The sound of a take: what rekordbox played while it recorded, captured through Chrome's
 * screen share with system audio. The sound is too big for localStorage, so it is saved in
 * this browser's IndexedDB under an id the take keeps.
 */

/** Where a take's sound is saved, and how it lines up with the take's moves. */
export interface TakeSound {
  id: string
  /** How long after recording started the sound began (negative if it began before). */
  offsetMs: number
  /** Where to fetch it instead, for a take someone shared (its sound isn't in this browser). */
  url?: string
}

/**
 * Where the replay is, in ms after recording started, judged by the sound's own clock: the
 * sound is what the listener hears, so the board follows it rather than the other way round.
 * Never moves backwards, so the board doesn't jump when the sound starts slightly behind.
 */
export function replayTimeFromSound(
  soundSeconds: number,
  offsetMs: number,
  previousMs: number,
): number {
  return Math.max(previousMs, offsetMs + soundSeconds * 1000)
}

/** Whether the sound should start yet: once the replay reaches the moment it began. */
export function soundIsDue(elapsedMs: number, offsetMs: number): boolean {
  return elapsedMs >= Math.max(0, offsetMs)
}

/** The format Chrome records audio in; Safari only offers mp4. */
export function soundFormat(supports: (type: string) => boolean): string | undefined {
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(supports)
}

const DATABASE = 'b2b'
const STORE = 'take-sounds'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error("This browser can't save sound."))
  })
}

async function inStore<T>(
  mode: IDBTransactionMode,
  use: (store: IDBObjectStore) => IDBRequest,
): Promise<T> {
  const database = await openDatabase()
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = use(database.transaction(STORE, mode).objectStore(STORE))
      request.onsuccess = () => resolve(request.result as T)
      request.onerror = () => reject(request.error ?? new Error('The sound store failed.'))
    })
  } finally {
    database.close()
  }
}

export const saveSound = (id: string, sound: Blob) =>
  inStore<void>('readwrite', (store) => store.put(sound, id))

/** The saved sound, or null if this browser doesn't have it (say, a take from another computer). */
export const loadSound = async (id: string): Promise<Blob | null> =>
  (await inStore<Blob | undefined>('readonly', (store) => store.get(id))) ?? null

export const deleteSound = (id: string) => inStore<void>('readwrite', (store) => store.delete(id))

/** A shared take's sound, downloaded from where it was uploaded. */
export async function fetchSound(url: string): Promise<Blob> {
  const answer = await fetch(url)
  if (!answer.ok) throw new Error("The shared take's sound couldn't be downloaded.")
  return answer.blob()
}
