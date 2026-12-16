import { type ChangeEvent, useRef, useState } from 'react'
import { camelot } from '../music/keys'
import {
  parseRekordboxXml,
  type RekordboxCollection,
  RekordboxXmlError,
} from '../music/rekordboxXml'
import { formatTime } from '../player/time'
import { BlurIn } from '../layout/BlurIn'

const count = new Intl.NumberFormat()

function plural(amount: number, noun: string): string {
  return `${count.format(amount)} ${noun}${amount === 1 ? '' : 's'}`
}

/** Imports a rekordbox XML export and shows a playlist's tracks with their tempo, key and cues. */
export function RekordboxPanel() {
  const fileInput = useRef<HTMLInputElement>(null)
  const [collection, setCollection] = useState<RekordboxCollection | null>(null)
  const [playlistIndex, setPlaylistIndex] = useState(0)
  const [problem, setProblem] = useState<string | null>(null)
  const [reading, setReading] = useState(false)

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = '' // so choosing the same file again still counts as a change
    if (!file) return
    setReading(true)
    setProblem(null)
    try {
      setCollection(parseRekordboxXml(await file.text()))
      setPlaylistIndex(0)
    } catch (error) {
      setProblem(error instanceof RekordboxXmlError ? error.message : "That file couldn't be read.")
    } finally {
      setReading(false)
    }
  }

  const playlist = collection?.playlists[playlistIndex]
  const tracksById = new Map(collection?.tracks.map((track) => [track.id, track]))
  const shownTracks = playlist
    ? playlist.trackIds.flatMap((id) => tracksById.get(id) ?? [])
    : (collection?.tracks ?? [])

  return (
    <section className="rekordbox-panel" aria-labelledby="rekordbox-title">
      <BlurIn id="rekordbox-title" text="~rekordbox collection" />
      <div className="take-controls">
        <button
          type="button"
          className="button-secondary"
          onClick={() => fileInput.current?.click()}
          disabled={reading}
        >
          {reading ? 'Reading…' : 'Import rekordbox XML'}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".xml,text/xml,application/xml"
          hidden
          onChange={importFile}
          aria-label="Choose a rekordbox XML export"
        />
        <span className="take-hint">
          {collection
            ? `${plural(collection.tracks.length, 'track')} and ${plural(collection.playlists.length, 'playlist')} from rekordbox.`
            : 'In rekordbox: File → Export Collection in xml format, then import that file here.'}
        </span>
      </div>
      {problem && (
        <p className="notice notice-error" role="alert">
          {problem}
        </p>
      )}
      {collection && (
        <>
          {collection.playlists.length > 0 && (
            <label className="rekordbox-playlist">
              <span>Playlist</span>
              <select
                value={playlistIndex}
                onChange={(event) => setPlaylistIndex(Number(event.target.value))}
              >
                {collection.playlists.map((option, index) => (
                  <option key={`${option.folder}/${option.name}/${index}`} value={index}>
                    {option.folder ? `${option.folder} / ${option.name}` : option.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {shownTracks.length === 0 ? (
            <p className="take-hint">This playlist has no tracks.</p>
          ) : (
            <table className="rekordbox-tracks">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>BPM</th>
                  <th>Key</th>
                  <th>Hot cues</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {shownTracks.map((track, index) => (
                  <tr key={`${track.id}-${index}`}>
                    <td>
                      <span className="rekordbox-track-name">{track.name}</span>
                      <span className="take-hint">{track.artist}</span>
                    </td>
                    <td>{track.bpm ?? '—'}</td>
                    <td>{track.key ? camelot(track.key) : '—'}</td>
                    <td
                      title={track.hotCues
                        .map((cue) => `${cue.letter} ${formatTime(cue.atMs)} ${cue.name}`.trim())
                        .join('\n')}
                    >
                      {track.hotCues.map((cue) => cue.letter).join(' ') || '—'}
                    </td>
                    <td>{track.durationMs ? formatTime(track.durationMs) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </section>
  )
}
