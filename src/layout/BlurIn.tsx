import { type CSSProperties, Fragment } from 'react'
import { headlineWords } from './headline'
import { useInView } from './useInView'

type Tag = 'h1' | 'h2' | 'h3' | 'p'

/**
 * A heading in the landing page's style: large two-tone type whose words blur in one after
 * another when it scrolls into view. Words starting with ~ are grey, so "~Your playlists"
 * reads as a grey "Your" and a bright "playlists".
 */
export function BlurIn({
  text,
  as: Tag = 'h2',
  className = '',
  id,
  plain = false,
}: {
  text: string
  /** Text that comes from the user, such as a playlist's name: no ~ marks are read. */
  plain?: boolean
  as?: Tag
  className?: string
  id?: string
}) {
  const { ref, inView } = useInView<HTMLHeadingElement>()
  const words = plain
    ? text
        .split(' ')
        .filter(Boolean)
        .map((word) => ({ word, muted: false }))
    : headlineWords(text)
  return (
    <Tag
      ref={ref}
      id={id}
      className={`headline blur-in${inView ? ' is-in' : ''} ${className}`}
      aria-label={words.map((part) => part.word).join(' ')}
    >
      {words.map((part, index) => (
        // the space sits between the words, since a space inside an animated word collapses
        <Fragment key={index}>
          <span
            aria-hidden="true"
            className={part.muted ? 'tone-muted' : undefined}
            style={{ '--d': index } as CSSProperties}
          >
            {part.word}
          </span>
          {index < words.length - 1 && ' '}
        </Fragment>
      ))}
    </Tag>
  )
}
