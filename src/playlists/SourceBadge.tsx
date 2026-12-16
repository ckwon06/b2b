import { SOURCE_NAMES, type SongSource } from './playlists'

/** A small colored tag saying which service a song is from. */
export function SourceBadge({ source }: { source: SongSource }) {
  return (
    <span className={`source-badge source-${source}`} title={`From ${SOURCE_NAMES[source]}`}>
      {SOURCE_NAMES[source]}
    </span>
  )
}
