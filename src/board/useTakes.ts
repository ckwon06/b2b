import { useState } from 'react'
import { type KeptTake, keepTake, loadTakes, saveTakes, type Take } from './takes'

function initialTakes(): { takes: KeptTake[]; loadError: string | null } {
  try {
    return { takes: loadTakes(localStorage), loadError: null }
  } catch (error) {
    return { takes: [], loadError: (error as Error).message }
  }
}

/** The kept takes, saved in this browser. */
export function useTakes() {
  const [{ takes, loadError }, setState] = useState(initialTakes)

  const save = (updated: KeptTake[]) => {
    saveTakes(localStorage, updated)
    setState({ takes: updated, loadError })
  }

  return {
    takes,
    loadError,
    /** Throws TakeStorageError if the browser can't save it. */
    keep: (take: Take, name: string) => {
      const kept = keepTake(take, name)
      save([kept, ...takes])
      return kept
    },
    remove: (id: string) => save(takes.filter((take) => take.id !== id)),
  }
}
