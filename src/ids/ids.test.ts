import { describe, expect, it } from 'vitest'
import {
  type CandidateArtist,
  pagesOf,
  pickTunes,
  type Release,
  scoreArtists,
  STARTER_SEEDS,
  tasteFromLibrary,
  type Tune,
  withoutKnown,
} from './ids'

describe('working out whose music you play', () => {
  it('weighs songs in b2b playlists most, then Spotify top tracks, then the rest', () => {
    const seeds = tasteFromLibrary({
      playlistSongs: [{ artists: 'Prospa' }, { artists: 'Prospa, Kosmo Kint' }],
      top: [{ artists: 'Kettama' }],
      recent: [{ artists: 'John Summit' }],
      liked: [{ artists: 'John Summit' }],
    })
    expect(seeds).toEqual([
      { name: 'Prospa', weight: 6 },
      { name: 'Kosmo Kint', weight: 3 },
      { name: 'Kettama', weight: 2 },
      { name: 'John Summit', weight: 2 },
    ])
  })

  it('counts an artist once however their name is capitalized', () => {
    const seeds = tasteFromLibrary({
      playlistSongs: [{ artists: 'KETTAMA' }, { artists: 'Kettama' }],
    })
    expect(seeds).toEqual([{ name: 'KETTAMA', weight: 6 }])
  })

  it('keeps only the artists you play most', () => {
    const playlistSongs = Array.from({ length: 20 }, (_, index) => ({ artists: `Artist ${index}` }))
    expect(tasteFromLibrary({ playlistSongs })).toHaveLength(8)
  })

  it('starts from the DJs Alex named when it knows nothing yet', () => {
    expect(tasteFromLibrary({})).toEqual(STARTER_SEEDS)
  })
})

describe('scoring similar artists', () => {
  const seeds = [
    { name: 'Prospa', weight: 6 },
    { name: 'Kettama', weight: 2 },
  ]

  it('adds up how close an artist is to everyone you play, and credits the biggest reason', () => {
    const candidates = scoreArtists([
      {
        seed: seeds[0],
        id: 1,
        related: [
          { id: 10, name: 'Sam Alfred' },
          { id: 11, name: 'Bassboy' },
        ],
      },
      { seed: seeds[1], id: 2, related: [{ id: 11, name: 'Bassboy' }] },
    ])
    const bassboy = candidates.find((artist) => artist.name === 'Bassboy')!
    const samAlfred = candidates.find((artist) => artist.name === 'Sam Alfred')!
    expect(bassboy.score).toBeGreaterThan(samAlfred.score) // two reasons beat one closer reason
    expect(bassboy.because).toBe('Prospa')
    expect(samAlfred).toMatchObject({ id: 10, because: 'Prospa', isSeed: false })
  })

  it('includes the artists you play, so their new releases show up too', () => {
    const candidates = scoreArtists([{ seed: seeds[0], id: 1, related: [] }])
    expect(candidates).toContainEqual(
      expect.objectContaining({ id: 1, name: 'Prospa', isSeed: true }),
    )
  })

  it('ranks the closest artists first', () => {
    const candidates = scoreArtists([
      { seed: seeds[1], id: 2, related: [{ id: 20, name: 'Far' }] },
      { seed: seeds[0], id: 1, related: [{ id: 21, name: 'Near' }] },
    ])
    const scores = candidates.map((artist) => artist.score)
    expect(scores).toEqual([...scores].sort((a, b) => b - a))
  })
})

describe('picking new tunes', () => {
  const now = Date.parse('2026-11-16T12:00:00Z')
  const artist = (id: number, name: string, score: number, isSeed = false): CandidateArtist => ({
    id,
    name,
    score,
    because: 'Prospa',
    isSeed,
  })
  const release = (id: number, releaseDate: string, rank = 100_000): Release => ({
    id: `t${id}`,
    title: `Track ${id}`,
    album: `Release ${id}`,
    releaseDate,
    rank,
    coverUrl: `https://cdn.example.com/${id}.jpg`,
    deezerUrl: `https://www.deezer.com/track/${id}`,
  })

  it('keeps releases from the last four months only', () => {
    const tunes = pickTunes(
      [artist(1, 'Bassboy', 5)],
      new Map([[1, [release(1, '2026-11-01'), release(2, '2026-03-01')]]]),
      now,
    )
    expect(tunes.map((tune) => tune.title)).toEqual(['Track 1'])
  })

  it('says why each tune was picked', () => {
    const tunes = pickTunes(
      [artist(1, 'Bassboy', 5), artist(2, 'Prospa', 6, true)],
      new Map([
        [1, [release(1, '2026-11-01')]],
        [2, [release(2, '2026-11-01')]],
      ]),
      now,
    )
    expect(tunes.find((tune) => tune.artist === 'Bassboy')?.because).toBe('Because you play Prospa')
    expect(tunes.find((tune) => tune.artist === 'Prospa')?.because).toBe('New from Prospa')
  })

  it('puts closer, newer tunes first and takes at most two from one artist', () => {
    const tunes = pickTunes(
      [artist(1, 'Close', 10), artist(2, 'Distant', 1)],
      new Map([
        [1, [release(1, '2026-11-10'), release(2, '2026-11-05'), release(3, '2026-11-01')]],
        [2, [release(4, '2026-11-15')]],
      ]),
      now,
    )
    expect(tunes.map((tune) => tune.title)).toEqual(['Track 1', 'Track 2', 'Track 4'])
  })
  it('shows a song once when it came out as a single and again on an EP', () => {
    const tunes = pickTunes(
      [artist(1, 'TwoFaced', 5)],
      new Map([[1, [release(1, '2026-11-13'), { ...release(2, '2026-11-12'), title: 'Track 1' }]]]),
      now,
    )
    expect(tunes.map((tune) => tune.title)).toEqual(['Track 1'])
  })
})

describe('showing the tunes', () => {
  const tune = (title: string, artist: string): Tune => ({
    id: title,
    title,
    artist,
    album: '',
    releaseDate: '2026-11-01',
    coverUrl: '',
    deezerUrl: '',
    because: '',
  })

  it('leaves out songs you already have, however they are written', () => {
    const tunes = [tune('Love Songs (Extended Mix)', 'Prospa'), tune('New One', 'Prospa')]
    expect(
      withoutKnown(tunes, [{ name: 'love songs - extended mix', artists: 'PROSPA, Kosmo Kint' }]),
    ).toEqual([tunes[1]])
  })

  it('groups the tunes five to a column', () => {
    expect(pagesOf([1, 2, 3, 4, 5, 6, 7], 5)).toEqual([
      [1, 2, 3, 4, 5],
      [6, 7],
    ])
  })
})
