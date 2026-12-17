# b2b

b2b is a web app for DJs who play together. Friends build sets and vaults of songs from Spotify, SoundCloud and YouTube in one place. They can record a transition on a Pioneer DDJ-FLX4 and share it, and it replays on an on-screen copy of the controller. It's for DJs on the FLX4 and rekordbox who are tired of texting each other songs.

![The b2b home page, with the on-screen DDJ-FLX4](docs/screenshot.png)

## Try it

Open https://b2b-tau-lac.vercel.app in Chrome or Edge on a Mac or Windows computer, and sign in with Google. You can make playlists and add songs without a controller. Recording transitions needs a DDJ-FLX4 plugged in over USB. Safari can't read MIDI devices, so the board doesn't work there.

## Run it from the code

You need Node.js 24 or newer.

```bash
npm install
npm run dev
```

Then open http://127.0.0.1:5173. Run the tests with `npm test`. Spotify, Supabase and the other services need keys in a `.env.local` file; `.env.example` lists them, and [SETUP.md](SETUP.md) explains how to get each one.

## Built with

React, TypeScript and React Router, built with Vite. The board uses the browser's Web MIDI API. Accounts, shared transitions and saved playlists use Supabase, and the app is hosted on Vercel. Tests use Vitest.

## How it was built

I built b2b by directing [Claude Code](https://claude.com/claude-code): I described what each feature should do and tried it, and Claude Code wrote the code. The full record of those sessions is in [`.claude-sessions/`](.claude-sessions/), and the plan and history are in [PLAN.md](PLAN.md).

## License

AGPL-3.0. See [LICENSE](LICENSE).
