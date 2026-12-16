/** Picking a song's 30-second preview from Deezer's search results, by artist and title. */

// With its .ts ending, so the server function in api/ can load it on Vercel.
import { plainTitle } from './titles.ts'

export interface PreviewCandidate {
  title: string
  artist: { name: string }
  preview?: string
}

const simple = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** The first artist of a list like "Prospa, Kettama" or "Sonny Fodera & D.O.D". */
export function firstArtist(artists: string): string {
  return artists.split(/,|&| x | vs\.? | feat\.? /i)[0].trim()
}

export interface SongName {
  title: string
  artists: string
}

// What YouTube channels and SoundCloud accounts add to an artist's name.
const ACCOUNT_EXTRAS = /\s*(-\s*topic|vevo|official|music)\s*$/i
// Bracketed extras uploaders add to titles, like "[Free Download]" or "(Out Now)".
const UPLOAD_EXTRAS =
  /\s*[([][^)\]]*(free|download|premiere|out now|exclusive|preview)[^)\]]*[)\]]/gi

/**
 * The ways to look a song up, best first. YouTube videos and SoundCloud uploads
 * are often titled "Artist - Title" and posted by a label or channel, so the
 * artist in the title is tried before the account's name.
 */
export function searchCandidates({ title, artists }: SongName): SongName[] {
  const cleanTitle = title.replace(UPLOAD_EXTRAS, '').trim()
  const account = artists.replace(ACCOUNT_EXTRAS, '').trim()
  const candidates: SongName[] = []
  const split = cleanTitle.match(/^(.+?)\s+[-–—]\s+(.+)$/)
  if (split) candidates.push({ artists: split[1].trim(), title: split[2].trim() })
  candidates.push({ artists: account, title: cleanTitle })
  return candidates.filter((candidate) => candidate.title && candidate.artists)
}

/**
 * The preview link of the result that is the same song: its artist matches the
 * first artist, and its title starts with the song's plain title. Null if none is.
 */
export function pickPreview(
  results: PreviewCandidate[],
  title: string,
  artists: string,
): string | null {
  const wantedArtist = simple(firstArtist(artists))
  const wantedTitle = simple(plainTitle(title))
  const match = results.find((result) => {
    const foundTitle = simple(plainTitle(result.title))
    return (
      result.preview?.startsWith('https://') &&
      simple(result.artist.name).includes(wantedArtist) &&
      // Only this way round: "Song (Someone Edit)" is a different recording from "Song".
      foundTitle.startsWith(wantedTitle)
    )
  })
  return match?.preview ?? null
}
