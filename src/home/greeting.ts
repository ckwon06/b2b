/**
 * The home page's hello, in DJ terms for the time of night (or day) it is where the user is.
 * Hours are the user's own clock, from 0 (midnight) to 23.
 */
export function greeting(name: string, now = new Date()): string {
  const hour = now.getHours()
  if (hour < 1) return `Peak time, ${name}.` // 11 pm – 1 am
  if (hour < 4) return `Afters, ${name}?`
  if (hour < 8) return `Open to close, ${name}?`
  if (hour < 12) return `Crate digging, ${name}?`
  if (hour < 17) return `Soundcheck, ${name}?`
  if (hour < 20) return `Last-minute set, ${name}?`
  if (hour < 23) return `Now headlining: ${name}`
  return `Peak time, ${name}.`
}
