import { describe, expect, it } from 'vitest'
import { camelot } from './keys'
import { parseRekordboxXml, RekordboxXmlError } from './rekordboxXml'

/** A small export in the shape rekordbox writes from File → Export Collection in xml format. */
const EXPORT = `<?xml version="1.0" encoding="UTF-8"?>
<DJ_PLAYLISTS Version="1.0.0">
  <PRODUCT Name="rekordbox" Version="7.0.4" Company="AlphaTheta"/>
  <COLLECTION Entries="2">
    <TRACK TrackID="11" Name="Love Songs" Artist="Prospa &amp; Kosmo Kint" Album="Love Songs"
      TotalTime="198" AverageBpm="126.00" Tonality="Am"
      Location="file://localhost/Users/alex/Music/Prospa%20-%20Love%20Songs.mp3">
      <TEMPO Inizio="0.050" Bpm="126.00" Metro="4/4" Battito="1"/>
      <POSITION_MARK Name="drop" Type="0" Start="61.000" Num="1" Red="40" Green="226" Blue="20"/>
      <POSITION_MARK Name="" Type="0" Start="0.050" Num="0" Red="230" Green="40" Blue="40"/>
      <POSITION_MARK Name="" Type="0" Start="90.500" Num="-1"/>
    </TRACK>
    <TRACK TrackID="12" Name="Good Girl" Artist="Cloonee" TotalTime="185" AverageBpm="0.00"
      Tonality="8A" Location="file://localhost/Users/alex/Music/Good%20Girl.mp3"/>
  </COLLECTION>
  <PLAYLISTS>
    <NODE Type="0" Name="ROOT" Count="2">
      <NODE Type="0" Name="Sets" Count="1">
        <NODE Name="Friday b2b" Type="1" KeyType="0" Entries="2">
          <TRACK Key="12"/>
          <TRACK Key="11"/>
        </NODE>
      </NODE>
      <NODE Name="Empty" Type="1" KeyType="0" Entries="0"/>
    </NODE>
  </PLAYLISTS>
</DJ_PLAYLISTS>`

describe('reading a rekordbox XML export', () => {
  const collection = parseRekordboxXml(EXPORT)
  const loveSongs = collection.tracks.find((track) => track.id === '11')!

  it('reads each track with its tempo, key and length', () => {
    expect(collection.tracks).toHaveLength(2)
    expect(loveSongs).toMatchObject({
      name: 'Love Songs',
      artist: 'Prospa & Kosmo Kint',
      bpm: 126,
      durationMs: 198_000,
    })
    expect(camelot(loveSongs.key!)).toBe('8A')
  })

  it('reads keys written the Camelot way too', () => {
    const goodGirl = collection.tracks.find((track) => track.id === '12')!
    expect(camelot(goodGirl.key!)).toBe('8A')
  })

  it('leaves out a tempo rekordbox has not analyzed', () => {
    expect(collection.tracks.find((track) => track.id === '12')!.bpm).toBeUndefined()
  })

  it('reads hot cues in order, with their names, and counts memory cues', () => {
    expect(loveSongs.hotCues).toEqual([
      { letter: 'A', name: '', atMs: 50 },
      { letter: 'B', name: 'drop', atMs: 61_000 },
    ])
    expect(loveSongs.memoryCues).toBe(1)
  })

  it('never keeps where the file is on the computer', () => {
    expect(JSON.stringify(collection)).not.toMatch(/Users|file:/)
  })

  it('reads playlists inside folders, with their tracks in order', () => {
    expect(collection.playlists).toEqual([
      { name: 'Friday b2b', folder: 'Sets', trackIds: ['12', '11'] },
      { name: 'Empty', folder: '', trackIds: [] },
    ])
  })

  it('turns away a file that is not a rekordbox export', () => {
    expect(() => parseRekordboxXml('<html><body>hi</body></html>')).toThrow(RekordboxXmlError)
    expect(() => parseRekordboxXml('')).toThrow(/rekordbox/)
  })
})
