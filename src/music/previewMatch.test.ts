import { describe, expect, it } from 'vitest'
import { firstArtist, pickPreview, searchCandidates } from './previewMatch'

const result = (title: string, artist: string, preview = `https://cdn.example/${title}.mp3`) => ({
  title,
  artist: { name: artist },
  preview,
})

describe('pickPreview', () => {
  it('picks the same song by the same artist', () => {
    const results = [
      result('Never Gonna Give You Up (Cover)', 'Someone Else'),
      result('Never Gonna Give You Up', 'Rick Astley'),
    ]
    expect(pickPreview(results, 'Never Gonna Give You Up', 'Rick Astley')).toBe(
      'https://cdn.example/Never Gonna Give You Up.mp3',
    )
  })

  it('matches through extras like "feat." and "- Original Mix" and accents', () => {
    const results = [result('Prayer (feat. Somebody)', 'Prospa')]
    expect(pickPreview(results, 'Prayer - Original Mix', 'Prospa, Kettama')).not.toBeNull()
    expect(pickPreview([result('Café', 'Rosé')], 'Cafe', 'Rose')).not.toBeNull()
  })

  it('gives null when no result is that song', () => {
    expect(pickPreview([result('Other Song', 'Rick Astley')], 'Never Gonna', 'Someone')).toBeNull()
    expect(pickPreview([], 'Anything', 'Anyone')).toBeNull()
  })

  it('ignores results without a usable preview link', () => {
    expect(pickPreview([result('Song', 'Artist', '')], 'Song', 'Artist')).toBeNull()
    expect(pickPreview([result('Song', 'Artist', 'http://plain')], 'Song', 'Artist')).toBeNull()
  })
})

describe('firstArtist', () => {
  it('takes the first name from a list of artists', () => {
    expect(firstArtist('Sonny Fodera & D.O.D')).toBe('Sonny Fodera')
    expect(firstArtist('Prospa, Kettama')).toBe('Prospa')
    expect(firstArtist('John Summit')).toBe('John Summit')
  })
})

describe('searchCandidates', () => {
  it('tries the artist in an "Artist - Title" upload before the account that posted it', () => {
    expect(
      searchCandidates({ title: 'Prospa - Prayer (Official Video)', artists: 'Defected Records' }),
    ).toEqual([
      { artists: 'Prospa', title: 'Prayer (Official Video)' },
      { artists: 'Defected Records', title: 'Prospa - Prayer (Official Video)' },
    ])
  })

  it('drops what channels add to names and uploaders add to titles', () => {
    expect(
      searchCandidates({ title: 'Flickermood [Free Download]', artists: 'Forss - Topic' }),
    ).toEqual([{ artists: 'Forss', title: 'Flickermood' }])
    expect(searchCandidates({ title: 'Song', artists: 'ArtistVEVO' })[0].artists).toBe('Artist')
  })
})

describe('pickPreview with extended titles', () => {
  it('matches when only one title carries an extra like "(Extended Mix)"', () => {
    const results = [result('Prayer', 'Prospa')]
    expect(pickPreview(results, 'Prayer (Extended Mix)', 'Prospa')).not.toBeNull()
  })

  it("doesn't take the original for someone's edit or bootleg of it", () => {
    const results = [result('Prayer', 'Prospa')]
    expect(pickPreview(results, 'Prayer (Kettama Edit)', 'Prospa')).toBeNull()
  })
})
