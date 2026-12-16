# Setting up b2b

A web app for DJs who play together. Friends share vaults and sets of songs and leave notes at points in a song, either in words or as a recorded transition replayed on an on-screen Pioneer DDJ-FLX4 that mirrors the real controller live.

The plan and history are in [`PLAN.md`](PLAN.md).

## Requirements

- Chrome or Edge on macOS or Windows. Safari cannot read MIDI devices, so the board does not work there.
- A Pioneer DDJ-FLX4 connected over USB, for the board.

- Node.js 24 or newer, for building and running it locally.

## Install

```bash
npm install
```

## Run

```bash
npm run dev
```

Then open http://127.0.0.1:5173 in Chrome (use 127.0.0.1, not localhost: Spotify sign-in only accepts the first). For the board, click **Allow** when it asks to use MIDI devices, and plug in the FLX4. rekordbox can stay open; both apps hear the controller.

## Connect Spotify

b2b reads a Spotify library through a Spotify app that you register once. Since February 2026 Spotify requires that app's owner to have Spotify Premium, and a development-mode app can have at most 5 users.

1. Sign in at https://developer.spotify.com/dashboard and click **Create app**.
2. Give it any name and description, add the redirect URI `http://127.0.0.1:5173/callback`, tick **Web API**, accept the terms and save.
3. Copy the app's **Client ID** into a file named `.env.local` in this folder (see `.env.example`):

   ```
   VITE_SPOTIFY_CLIENT_ID=your-client-id
   ```

4. Restart `npm run dev`.
5. To let a friend connect, add their Spotify account's name and email under **User Management** in the app's settings.

The Client ID is not a secret (sign-in uses PKCE, which needs no client secret), but `.env.local` stays out of git anyway.

## Play songs

Clicking any song plays it in the bar along the bottom, using each service's own player. SoundCloud and YouTube play whole songs. Spotify plays whole songs if you are signed in to Spotify in the same browser (open.spotify.com), and 30-second previews if not. The small ↗ next to a song opens it on its service.

## BPM and key

Each song in a b2b playlist gets BPM and Key columns. Keys show in Camelot notation (8A, like rekordbox) by default; the switch above the list changes them to classic names (Am), and b2b remembers the choice.

b2b looks songs up on [GetSongBPM](https://getsongbpm.com) by title and artist when it has a key in `.env.local`. Otherwise it measures them from their audio in the browser with [essentia.js](https://mtg.github.io/essentia.js/) (AGPL-3.0): YouTube and SoundCloud songs (bootlegs and edits included) from the song itself through the download server below, when it's running, and everything else from the same song's 30-second Deezer preview (`api/preview-audio.ts`). Hover over a number to see where it came from.

To turn the lookup on, get a free API key at https://getsongbpm.com/api and add it to `.env.local`, then restart `npm run dev`:

```
VITE_GETSONGBPM_API_KEY=your-key
```

## Download YouTube songs for rekordbox (optional, Mac)

rekordbox can't play YouTube, so the **MP3** button on a YouTube song converts it to an MP3 in your Downloads folder. Only download songs you have the rights to, such as your own tracks or ones the artist gives away. The conversion runs in [yt-audio-api](https://github.com/alperensumeroglu/yt-audio-api) on your own computer, so it works only when b2b runs locally with `npm run dev`, not from a hosted link.

One-time setup (needs Python 3 and [Homebrew](https://brew.sh)):

```bash
brew install ffmpeg
```

```bash
git clone https://github.com/alperensumeroglu/yt-audio-api.git ~/b2b-tools/yt-audio-api
```

```bash
python3 -m venv ~/b2b-tools/yt-audio-api/.venv
```

```bash
~/b2b-tools/yt-audio-api/.venv/bin/pip install "Flask>=3" "Werkzeug>=3" yt-dlp
```

Then, each time, in a second terminal next to `npm run dev`:

```bash
npm run yt-audio
```

It runs on port 5055 (macOS keeps 5000 for AirPlay), and b2b reaches it at `/yt-audio`. `scripts/yt_audio_server.py` starts it and adapts it to current Flask; the API's own pinned 2020 versions don't run on Python 3.14. Converted files are deleted from `~/b2b-tools` after 5 minutes.

## Deploy

b2b is live at **https://b2b-tau-lac.vercel.app**, on Vercel's free plan. It's built on this laptop and uploaded, so Vercel never needs access to the GitHub repo, and the build uses the keys in `.env.local`. To publish the current code:

```bash
npx vercel@latest build --prod
```

```bash
npx vercel@latest deploy --prebuilt --prod
```

The first time on a new computer, run `npx vercel@latest login` and `npx vercel@latest link --project b2b` first. `vercel.json` sends every page address to the app, so links like `/playlists/…` open directly. The hosted site has no MP3 button or audio analysis, since those need the download server on this laptop. The Discover page's news and "What's the ID?" suggestions come from server functions in `api/` (Vercel runs them when hosted; `npm run dev` runs the same files locally), which read the DJ news sites' RSS feeds and Deezer's public API, so they need no keys.

For Spotify sign-in on the hosted site, the Spotify app's settings must also list the redirect URI `https://b2b-tau-lac.vercel.app/callback`.

## Test, lint and format

```bash
npm test
```

```bash
npx oxlint
```

```bash
npm run format
```

## Layout

- `src/board/flx4.ts`: the FLX4's MIDI messages and the board state they produce (tests in `flx4.test.ts`).
- `src/board/useFlx4.ts`: connects to the FLX4 through the browser's Web MIDI API.
- `src/board/Board.tsx`: draws the on-screen FLX4.
- `src/board/BoardPage.tsx`: the Board page, including the controller's connection status.
- `src/App.tsx`: the pages and their addresses; `src/layout/Layout.tsx` is the sidebar around them.
- `src/home/HomePage.tsx`: the welcome page with your playlists.
- `src/playlists/`: b2b's own playlists, saved in this browser, including reading song links (`songLinks.ts`) and YouTube downloads (`youtubeDownload.ts`).
- `src/player/`: the bar along the bottom that plays songs through Spotify's, SoundCloud's and YouTube's players.
- `src/theme/`: the themes (Studio, Ibiza, House Party, Club) and the Themes page.
- `scripts/yt_audio_server.py`: starts the YouTube download server (see above).
- `src/spotify/`: Spotify sign-in (`auth.ts`), the API calls b2b makes (`api.ts`), keeping the library in sync (`SpotifyProvider.tsx`), and its pages.
