# Changes

A jazz backing-track web app. Type or generate a chord chart, press Play,
and the app comps piano shells, walks a bass line, and plays a per-style
drum pattern — all in the browser, all from a few hundred KB of static
JavaScript.

- **Static**: builds to plain HTML/CSS/JS. No backend, no database.
- **LLM-assisted**: paste your own Anthropic API key to generate or edit
  charts with Claude.
- **Audio in browser**: [Tone.js](https://tonejs.github.io) Transport with
  per-instrument channels.
- **Shareable**: every track encodes to a URL hash you can paste into chat.

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
```

Click a bar to edit chords. Click **Play** (audio needs a user gesture to
start). Paste an API key into the sidebar to use the **Generate** button.

```bash
npm test             # 54 unit tests
npm run build        # produces ./dist
npm run preview      # serve the production build
```

## Features

- Chord chart editor with sections, repeats, time signatures (4/4 and 3/4),
  and per-segment beats (e.g. `Cmaj7:3 A7:1` puts Cmaj7 on beats 1-3 and
  A7 on beat 4).
- Five styles: **swing**, **ballad**, **bossa**, **latin**, **funk**. Style
  drives the bass pattern, drum pattern, and Transport swing feel.
- Rootless shell-voiced piano with deterministic voice-leading (minimum
  total semitone motion, ties broken by common tones), constrained to
  F3–E5.
- Walking bass with chromatic approach to the next downbeat for swing /
  ballad / funk; root–fifth patterns for bossa / latin.
- Per-instrument **mute** and **volume** via dedicated Tone.js channels.
- Generate or edit a track with Claude (Sonnet 4.6 default; Opus 4.7 and
  Haiku 4.5 selectable).
- Share via URL hash: `#t=<base64url(gzip(json))>`.
- Import / export as JSON files.
- Library of saved tracks in `localStorage`.
- Keyboard shortcuts: **Space** = play/stop.

## How it works

```
                      ┌──────────────┐
                      │  Svelte 5 UI │
                      └───────┬──────┘
                              │
                ┌─────────────┼─────────────┐
                ▼             ▼             ▼
        ┌────────────┐ ┌────────────┐ ┌────────────┐
        │ src/state  │ │ src/audio  │ │  src/llm   │
        │            │ │            │ │            │
        │ stores +   │ │ parseChord │ │ Anthropic  │
        │ persist +  │ │ voicings   │ │ SDK call   │
        │ share-link │ │ bass/drums │ │ + Zod      │
        │ codec      │ │ schedule   │ │ validation │
        └────────────┘ │ engine →   │ └────────────┘
                       │ Tone.js    │
                       └────────────┘
```

### Audio engine

`src/audio/schedule.ts` builds a deterministic, framework-free list of
`Event`s (piano, bass, drum, barline) from a `Track`. `src/audio/engine.ts`
hands those events to `Tone.Transport.schedule()`, with `Tone.Draw.schedule`
driving the UI playhead so it stays locked to audio time. Each instrument
group routes through its own `Tone.Channel` so mute and volume don't tear
playback.

### LLM integration

`src/llm/client.ts` calls the Anthropic Messages API directly from the
browser using `dangerouslyAllowBrowser: true`. The system prompt
(`src/llm/prompts.ts`) describes the JSON schema and demands JSON-only
responses; the response is validated with Zod (`src/llm/schema.ts`),
including the cross-field invariant that per-bar chord beats must sum to
the time signature. On validation failure the call is retried once with
the error appended to the user message; a second failure surfaces the raw
response.

### Persistence

| Concern    | Storage                                       |
| ---------- | --------------------------------------------- |
| Library    | `localStorage["changes.library.v1"]`          |
| Settings   | `localStorage["changes.settings.v1"]`         |
| Last open  | `localStorage["changes.lastOpened.v1"]`       |
| Share link | URL hash: `#t=<base64url(gzip(track JSON))>`  |
| Export     | Download as `<title>.changes.json`            |

Shared links are the only cross-device path — there is no server.

## Project layout

```
src/
  audio/
    engine.ts       Tone.Transport wiring; per-instrument channels
    schedule.ts     Track → ordered Event list (pure)
    parseChord.ts   Chord-symbol parser + chord-tone calculation
    voicings.ts     Rootless piano shells with voice-leading
    bass.ts         Walking + style-specific bass patterns
    drums.ts        Per-style drum patterns
  llm/
    client.ts       Anthropic SDK wrapper, retry + extract
    prompts.ts      System prompt and user templates
    schema.ts       Zod TrackSchema (single source of truth)
  state/
    store.ts        Svelte writable stores + actions
    persist.ts      localStorage adapters + share-link codec
  ui/
    App.svelte             Shell, hash-import, keyboard shortcuts
    Header.svelte          Title/key/tempo/style/transport
    Sidebar.svelte         Library, settings, mixer
    Chart.svelte           Sections + bars
    BarCell.svelte         Click-to-edit bar
    GeneratePanel.svelte   Claude generate / edit prompt
  main.ts           Mount entry
  main.css          Theme + layout

test/
  parseChord.test.ts    32 cases incl. slash chords + alterations
  voicings.test.ts      Range + voice-leading bounds + ii-V-I
  schedule.test.ts      Sorted events, seamless seam, ranges
  persist.test.ts       Round-trip through codec + localStorage
  llm-schema.test.ts    Zod accept/reject invariants
```

## Tests

```bash
npm test           # one-shot
npm run test:watch # watch mode
```

54 tests cover the pure-logic surface: chord parsing, voicings,
scheduling, persistence round-trip, and LLM-response schema validation.
The UI layer is intentionally thin — render code goes through the same
typed schema and event list that the tests exercise.

## Deployment

### GitHub Pages

A workflow at `.github/workflows/pages.yml` builds and publishes on every
push to `main`:

1. In the repo's GitHub UI, set **Settings → Pages → Source: GitHub
   Actions** (one-time, required).
2. Push to `main`. The workflow runs `npm ci && npm test && npm run
   build` with `GITHUB_PAGES=true` (which sets Vite's `base` to
   `/Changes/`) and deploys `dist/` via the official Pages actions.
3. Site appears at `https://<owner>.github.io/Changes/`.

### Anywhere static

`npm run build` produces `dist/`. Drop it on Netlify, Vercel static, S3 +
CloudFront, or any other static host. Set the appropriate base path if
the app isn't served from the domain root.

## Configuration

Settings live in the sidebar. Nothing is server-side.

- **Anthropic API key**: stored in `localStorage`. Sent only to
  `api.anthropic.com`. Use the **Forget key** button to clear it.
- **Model**: Sonnet 4.6 (default), Opus 4.7, or Haiku 4.5.
- **Mixer**: per-instrument volume (-30…+6 dB) and mute.

## Privacy and security

The Anthropic SDK is initialised with `dangerouslyAllowBrowser: true`. This
is acceptable here because:

- The key is **the user's own**, entered locally.
- It is sent **only** to `api.anthropic.com` (and the SDK is the only code
  that handles it).
- It lives in `localStorage`, plainly visible to anything else served from
  the same origin — so don't host this app on a domain you share with
  third-party scripts.

If you deploy this for someone else to use with **your** key, put a
backend in front instead.

## Tech stack

| Layer       | Choice                                      |
| ----------- | ------------------------------------------- |
| UI          | Svelte 5 (runes)                            |
| Build       | Vite 6                                      |
| Audio       | Tone.js 14                                  |
| LLM         | `@anthropic-ai/sdk` (browser)               |
| State       | Svelte writable stores                      |
| Validation  | Zod                                         |
| Tests       | Vitest + jsdom                              |
| Lang        | TypeScript (strict)                         |

Bundle (gzipped): ~130 KB JS + 1 KB CSS at the time of writing.

## Browser support

Tested on the last two majors of Chrome, Firefox, Safari, and Edge. iOS
Safari works once the user taps Play (Web Audio policy). The layout is
desktop-first; mobile is tolerated but not optimised.

## Non-goals

- No audio export (WAV/MIDI). Possible future via `Tone.Offline`.
- No microphone input, no pitch detection.
- No accounts. Share links are the only way to move tracks between
  browsers.

## Contributing

The full design is captured in [`SPEC.md`](./SPEC.md). The pure-logic
modules under `src/audio` and `src/llm` are well-tested and the natural
place to extend the app — new styles, voicings, or chord-grammar
extensions should land with tests in `test/`.
