import { describe, expect, it } from 'vitest'
import { dropIndex } from './useDragToReorder'

// Four rows, 50 pixels apart.
const centers = [25, 75, 125, 175]

describe('dropIndex', () => {
  it('stays put for a small nudge', () => {
    expect(dropIndex(centers, 1, 10)).toBe(1)
    expect(dropIndex(centers, 1, -10)).toBe(1)
  })

  it('lands past each row whose middle it crosses', () => {
    expect(dropIndex(centers, 0, 60)).toBe(1)
    expect(dropIndex(centers, 0, 110)).toBe(2)
    expect(dropIndex(centers, 3, -110)).toBe(1)
  })

  it('stops at either end of the list', () => {
    expect(dropIndex(centers, 0, 1000)).toBe(3)
    expect(dropIndex(centers, 3, -1000)).toBe(0)
  })
})
