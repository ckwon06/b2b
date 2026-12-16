import type { CSSProperties } from 'react'

/** A big statement whose words light up one after another as it scrolls into view. */
export function ScrollReveal({ id, text }: { id: string; text: string }) {
  const words = text.split(' ')
  return (
    <p id={id} className="scroll-reveal">
      {words.map((word, index) => (
        <span key={index} style={{ '--word': index / words.length } as CSSProperties}>
          {word}{' '}
        </span>
      ))}
    </p>
  )
}
