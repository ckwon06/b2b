# b2b

Notes for working on b2b with Claude Code. Read `PLAN.md` at the start of every session.

## Project

- **Vision:** **b2b**, a web app for me and my DJ friend (both on a Pioneer DDJ-FLX4 with rekordbox) to build sets and share music instead of texting songs. Friends share vaults and sets of songs, and add notes at points in a song, either in words or as a recorded transition played back on an interactive on-screen FLX4 that mirrors the real controller live. Later: AI-suggested transitions inside a playlist, and ten suggested songs every morning from what DJs are playing now, by genre. For now everyone is assumed to use the FLX4; translating between different controllers comes later.
- **Platform:** Web app, opened from a link in Chrome or Edge on Mac or Windows (Safari cannot read MIDI devices). The on-screen board reads the FLX4's MIDI messages through the browser's Web MIDI API, alongside rekordbox, with no rekordbox integration. Platform limits found on 2026-10-26: Instagram and TikTok have no API for reading feeds; new Spotify apps cannot use recommendations or Spotify-made playlists such as Daily Mixes; SoundCloud API sign-ups are limited; Apple Music needs the paid Apple developer program.
- **Stack:** React 19, React Router and TypeScript, built with Vite. Vitest for tests, oxlint for linting, Prettier for formatting. Supabase for accounts, shared transitions and playlists saved to an account (SQL in `supabase/`). Hosted on Vercel, with server functions in `api/`.
- **Where it stands:** hosted at https://b2b-tau-lac.vercel.app. Done and listed in `PLAN.md`: b2b playlists, Spotify sync, the on-screen FLX4 board, recording and replaying transitions, placing them between songs in a playlist, and sharing one by link.

## Running and testing

- `npm install`, then `npm run dev` and open http://127.0.0.1:5173 (not localhost: Spotify sign-in only accepts 127.0.0.1).
- `npm test` runs the tests, `npm run lint` the linter, `npm run build` type-checks and builds.
- Keys go in `.env.local` (git ignores it); `.env.example` lists the values needed.
- Deploy: `npx vercel@latest build --prod`, then `npx vercel@latest deploy --prebuilt --prod`.
- The project folder sits in iCloud on a nearly full disk, so files get offloaded. If commands time out (ETIMEDOUT) or get killed (exit 137), read the files back, run `npm ci`, restart Vite with `--force`, and run checks one at a time.

## Keeping PLAN.md

`PLAN.md` is the project's running plan and history, and Claude keeps it. Update it whenever something below changes, and before committing at the end of a session.

- **The app:** what it does, who it is for, and why I want it.
- **Done:** features that work, newest last, one line each.
- **Next:** what I want to build next, in order.
- **Decisions:** each significant choice with the reason and the alternatives considered, in my terms.
- **Problems:** bugs or obstacles that took real effort, what caused them, and how they were resolved.

Keep entries short and dated. Do not invent progress or reasons I did not give; if a reason is unclear, ask.

## Preferences

- **Collaboration style:** No preference between Conversational and Explained.
- **Standing corrections:**
  - I say what done looks like (what the app should do when it works) before asking for a change. If a request arrives without it, ask for the outcome before building.
- **Learning:** Teach only when I ask, as a mini lesson that relates to a computer science course, followed by a few quiz questions.

## Working together

- **Starting a feature:** ask how I will know it works: what I will do in the app and what I expect to see.
- **Finishing a feature:** check what you can yourself, then name one quick thing for me to try in the running app. A feature isn't done, in `PLAN.md` or a commit message, until I've tried it, unless I say to skip it.
- **When something is wrong:** ask what I saw before chasing my guess at the cause.
- **When you make a choice I didn't ask for,** say so in a sentence so I can overrule it.

## Conventions

- **Code:** standard formatting (Prettier), no linter warnings (fix the cause, don't suppress), descriptive names, no dead code or stale TODOs, small commits whose messages explain why.
- **Tests:** add at least one test for each feature, and a regression test for each bug fixed. Test user-facing behavior with Vitest; no fake coverage. Build and test before committing.
- **Usability:** handle loading, empty, populated and error states; give visible feedback for every action; a first-time user should know what to do without being told.
- **Security:** no secrets in source code (they go in `.env.local`), validate input (shared data and song links included), HTTPS only, don't log sensitive data.
- **Git:** never force-push, rewrite history or delete branches; never commit secrets or build output.
- **Process:** one feature at a time, end to end; don't build on a broken build; if stuck, say so with what was tried.
