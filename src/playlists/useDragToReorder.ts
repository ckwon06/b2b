import { type PointerEvent as ReactPointerEvent, useRef } from 'react'

const MOUSE_START_PX = 6 // a mouse must move this far before a press becomes a drag, so clicks still play
const TOUCH_HOLD_MS = 300 // a finger must rest this long first, so swiping still scrolls the page

interface Drag {
  rows: HTMLElement[]
  from: number
  to: number
  startY: number
  centers: number[] // each row's middle when the drag began
  step: number // the distance between rows
  lifted: boolean
  holdTimer?: number
}

/** Where a row dragged from `from` lands, given how far it has moved and where each row's middle is. */
export function dropIndex(centers: number[], from: number, movedBy: number): number {
  const center = centers[from] + movedBy
  let to = from
  while (to < centers.length - 1 && center > centers[to + 1]) to += 1
  while (to > 0 && center < centers[to - 1]) to -= 1
  return to
}

/**
 * Press and hold a row of a list, then move it up or down to reorder: the
 * other rows slide out of the way and it lands where it is let go. With a
 * mouse the drag starts once it moves; on a touch screen after a short hold
 * (with a small vibration where the phone supports it). Buttons and links in
 * a row keep working as usual.
 */
export function useDragToReorder(onMove: (from: number, to: number) => void) {
  const drag = useRef<Drag | null>(null)

  const place = (current: Drag, movedBy: number) => {
    current.to = dropIndex(current.centers, current.from, movedBy)
    current.rows.forEach((row, index) => {
      if (index === current.from) {
        row.style.transform = `translateY(${movedBy}px)`
        return
      }
      const between =
        current.from < current.to
          ? index > current.from && index <= current.to
          : index < current.from && index >= current.to
      row.style.transform = between
        ? `translateY(${current.from < current.to ? -current.step : current.step}px)`
        : ''
    })
  }

  const lift = (current: Drag) => {
    current.lifted = true
    current.rows.forEach((row, index) =>
      row.classList.add(index === current.from ? 'drag-lifted' : 'drag-shifting'),
    )
    navigator.vibrate?.(10)
  }

  const finish = (dropped: boolean) => {
    const current = drag.current
    drag.current = null
    if (!current) return
    window.clearTimeout(current.holdTimer)
    window.removeEventListener('pointermove', follow)
    window.removeEventListener('pointerup', drop)
    window.removeEventListener('pointercancel', cancel)
    window.removeEventListener('touchmove', holdStill)
    for (const row of current.rows) {
      row.classList.remove('drag-lifted', 'drag-shifting')
      row.style.transform = ''
    }
    if (!current.lifted) return
    // The press ends in a click on the row; it shouldn't also play the song.
    window.addEventListener('click', (event) => event.stopPropagation(), {
      capture: true,
      once: true,
    })
    if (dropped && current.to !== current.from) onMove(current.from, current.to)
  }

  function follow(event: PointerEvent) {
    const current = drag.current
    if (!current) return
    const movedBy = event.clientY - current.startY
    if (!current.lifted) {
      if (event.pointerType === 'touch' || Math.abs(movedBy) < MOUSE_START_PX) {
        // A finger that moves before the hold is scrolling, not dragging.
        if (event.pointerType === 'touch' && Math.abs(movedBy) > MOUSE_START_PX) finish(false)
        return
      }
      lift(current)
    }
    event.preventDefault()
    place(current, movedBy)
  }

  // Once a row is lifted, a finger moving it shouldn't scroll the page too.
  function holdStill(event: TouchEvent) {
    if (drag.current?.lifted) event.preventDefault()
  }

  function drop() {
    finish(true)
  }

  function cancel() {
    finish(false)
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0 || drag.current) return
    const target = event.target as HTMLElement
    if (target.closest('button, a, input')) return
    const list = event.currentTarget
    const rows = [...list.children] as HTMLElement[]
    const from = rows.findIndex((row) => row.contains(target))
    if (from === -1 || rows.length < 2) return
    const boxes = rows.map((row) => row.getBoundingClientRect())
    const current: Drag = {
      rows,
      from,
      to: from,
      startY: event.clientY,
      centers: boxes.map((box) => box.top + box.height / 2),
      step: boxes[1].top - boxes[0].top,
      lifted: false,
    }
    drag.current = current
    if (event.pointerType === 'touch') {
      current.holdTimer = window.setTimeout(() => lift(current), TOUCH_HOLD_MS)
    }
    window.addEventListener('pointermove', follow, { passive: false })
    window.addEventListener('pointerup', drop)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('touchmove', holdStill, { passive: false })
  }

  return { onPointerDown }
}
