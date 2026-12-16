import { describe, expect, it } from 'vitest'
import { greeting } from './greeting'

const at = (hour: number, minute = 0) => new Date(2026, 11, 11, hour, minute)

describe('the home greeting', () => {
  it('speaks DJ for each part of the night', () => {
    expect(greeting('Alex', at(18))).toBe('Last-minute set, Alex?')
    expect(greeting('Alex', at(21))).toBe('Now headlining: Alex')
    expect(greeting('Alex', at(23, 30))).toBe('Peak time, Alex.')
    expect(greeting('Alex', at(2))).toBe('Afters, Alex?')
    expect(greeting('Alex', at(6))).toBe('Open to close, Alex?')
  })

  it('changes exactly on the hour', () => {
    expect(greeting('Alex', at(19, 59))).toBe('Last-minute set, Alex?')
    expect(greeting('Alex', at(20))).toBe('Now headlining: Alex')
    expect(greeting('Alex', at(0, 59))).toBe('Peak time, Alex.')
    expect(greeting('Alex', at(1))).toBe('Afters, Alex?')
  })

  it('has something for the daytime too', () => {
    expect(greeting('Alex', at(10))).toBe('Crate digging, Alex?')
    expect(greeting('Alex', at(14))).toBe('Soundcheck, Alex?')
  })
})
