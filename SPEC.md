# Changes — Jazz Backing-Track Web App

## 1. Overview

Changes is a single-page web app that plays a jazz backing track (piano
comping, walking bass, drums) from a chord chart the user types or generates
with Claude. It runs entirely in the browser: audio via Tone.js, LLM via the
Anthropic TypeScript SDK against the user's own API key.

Out of scope for v1: audio recording/export, MIDI export, melody/solo
generation, multi-user collaboration, server-side persistence.

## 2. Target environment

- Modern evergreen browsers (Chrome, Firefox, Safari, Edge — last two
  majors). No IE, no mobile-first optimisation (desktop works; mobile tolerated).
- Static site. Built with Vite; deployable to any static host (Netlify,
  Vercel static, GitHub Pages, S3).
- No backend. All state lives in the browser.

## 3. Tech stack

| Concern        | Choice                                         |
| -------------- | ---------------------------------------------- |
| UI             | React 18 + TypeScript                          |
| Build          | Vite                                           |
| Audio          | Tone.js (latest 14.x)                          |
| LLM            | `@anthropic-ai/sdk` (browser) with `dangerouslyAllowBrowser: true` |
| State          | Zustand (one store)                            |
| Styling        | CSS modules; no UI kit                         |
| Tests          | Vitest + Testing Library                       |
| Lint/format    | ESLint + Prettier                              |

Rationale for `dangerouslyAllowBrowser`: there is no backend. The API key is
the user's own, entered in the UI, never sent anywhere except to
api.anthropic.com. This is acceptable for a personal/local tool and is
documented in the README and the settings UI.

## 4. Data model

### 4.1 Track

```ts
type Track = {
  id: string;           // nanoid, stable across edits
  title: string;
  composer?: string;
  key: Key;             // e.g. "Bb", "F#m"
  style: Style;         // "swing" | "bossa" | "ballad" | "latin" | "funk"
  tempoBpm: number;     // 40..320
  timeSig: [number, number]; // [4,4] or [3,4]; v1 supports 4/4 and 3/4 only
  sections: Section[];
  version: 1;           // schema version for migrations
};

type Section = {
  id: string;
  label: string;        // "A", "B", "Bridge", "Intro"
  bars: Bar[];
  repeats: number;      // default 1
};

type Bar = {
  id: string;
  chords: ChordSegment[]; // 1..N segments per bar; beats sum to bar length
};

type ChordSegment = {
  symbol: string;       // "Cmaj7", "F7#11", "Bbm7b5/Eb"
  beats: number;        // fractional ok; sum across a bar == timeSig[0]
};

type Style = "swing" | "bossa" | "ballad" | "latin" | "funk";
type Key = string;      // "C", "C#", "Db", ..., with optional "m" suffix
```

`ChordSegment.symbol` is parsed at play time (§6.1). The raw string is the
source of truth so it round-trips exactly through save/share.

### 4.2 UI state (not persisted)

```ts
type PlaybackState = {
  status: "stopped" | "playing" | "paused";
  sectionIndex: number;
  barIndex: number;
  beat: number;       // 0..timeSig[0]
};

type Mixer = {
  piano:  { volumeDb: number; muted: boolean };
  bass:   { volumeDb: number; muted: boolean };
  drums:  { volumeDb: number; muted: boolean };
  master: { volumeDb: number };
};
```

## 5. Persistence

### 5.1 Local (library)

- `localStorage` key `changes.library.v1` holds an array of `Track`.
- `localStorage` key `changes.settings.v1` holds `{ apiKey, model, mixer }`.
- `localStorage` key `changes.lastOpened.v1` holds the last track id.

API key is stored in plaintext in localStorage. The settings UI warns the
user and offers a "forget key" button that clears it.

### 5.2 Share link

- URL hash format: `#t=<base64url(gzip(JSON.stringify(track)))>`.
- Opening such a link imports (does not overwrite) the track into the
  library after a confirmation prompt.
- Size budget: keep tracks under ~8 KB compressed to stay well inside
  browser URL limits (~32 KB in Chrome, 2 KB in some proxies); warn if over.

### 5.3 Export / import

- "Export JSON" downloads the current track as `<title>.changes.json`.
- "Import JSON" reads a file and adds it to the library.
- Schema `version` is checked; unknown versions refuse to import with a
  clear error.

## 6. Audio engine

### 6.1 Chord parsing

A pure function `parseChord(symbol: string): ParsedChord | null` returns:

```ts
type ParsedChord = {
  root: number;          // 0..11, C=0
  bass: number;          // same; === root unless slash chord
  quality: Quality;      // "maj" | "min" | "dom" | "dim" | "halfDim" | "aug" | "sus"
  extensions: Extension[]; // ["7", "9", "#11", "b13"] etc.
};
```

Supported inputs (case-insensitive root, exact case for qualities):

- Roots: `A`..`G`, optional `#`/`b`.
- Qualities: `maj`, `M`, `m`, `min`, `-`, `dim`, `°`, `ø`, `m7b5`, `aug`, `+`,
  `sus2`, `sus4`, `sus`.
- Extensions: `6`, `7`, `maj7`, `9`, `11`, `13`, with `#`/`b` alterations.
- Slash bass: trailing `/<note>`.

Unknown symbols fall back to a major triad on the parsed root and surface a
non-fatal warning in the UI.

### 6.2 Voicings

Rootless, 3-and-7-based left-hand shell voicings (A/B form) for piano, in the
range F3..E5. Voicing choice per chord is deterministic from the parsed
chord + previous voicing (voice-leading by minimum total semitone motion,
ties broken by preferring common tones).

### 6.3 Bass

- Swing / ballad / funk: walking line. Per beat: root on beat 1, fifth on
  beat 3, approach tones (chromatic or scalar) elsewhere, targeting the next
  chord's root on the next downbeat.
- Bossa / latin: root–fifth pattern with syncopation per style preset.
- Notes are quarter-note length with a short articulation (80% gate) except
  for style-specific syncopations.

### 6.4 Drums

Per style, a one- or two-bar loop pattern built from Tone.MembraneSynth
(kick), Tone.NoiseSynth (snare, hats), Tone.MetalSynth (ride). Patterns:

- **swing**: ride `1 2& 3 4&` with hihat on 2/4, brush-ish snare ghost.
- **ballad**: brushes, ride on every beat, no backbeat.
- **bossa**: cross-stick on 2 and the "and" of 3, kick bossa pattern.
- **latin**: 2-3 son clave on rim, tumbao-ish kick.
- **funk**: kick on 1 and "e of 3", snare on 2 and 4, 16th hats.

### 6.5 Scheduling

- `Tone.Transport` drives the clock. `Transport.bpm = track.tempoBpm`.
- `Transport.swing = 0.5` when `style === "swing"` (and `ballad`), else `0`.
  `Transport.swingSubdivision = "8n"`.
- Scheduling is done one section at a time, scheduling the next section when
  the current one enters its final bar (look-ahead ≥ 1 bar). The engine must
  emit a seamless loop: no audible gap between the last beat of a section
  and the first beat of the next (covered by a test — §10).
- Each instrument has its own `Tone.Channel` for volume and mute; channels
  feed `Tone.Destination` via a master `Tone.Channel`.

### 6.6 UI sync

Use `Tone.Draw.schedule(callback, time)` from inside scheduled events to
update the playhead (`PlaybackState.barIndex`, `beat`) on animation frames.
Never use `setTimeout`/`setInterval` for UI sync — they drift against audio
time.

## 7. UI

### 7.1 Layout

- Header: title + composer (editable), key, tempo, style, time sig, transport
  (play/stop, loop toggle, section jump).
- Chart: grid of sections; each section a grid of bars; each bar shows its
  chord segments. The current bar is highlighted; the current beat pulses.
- Sidebar: library (list of tracks), settings (API key, model, mute/volume),
  share/export buttons.
- Footer: a "Generate with Claude" prompt box (see §8).

### 7.2 Chord entry

- Click a bar to edit. Bar editor accepts a string like `Cmaj7 | F7 A7` where
  `|` separates bars (split into following bars) and spaces separate chord
  segments within a bar.
- Segment beats default to `timeSig[0] / segments.length`. The editor lets
  the user override per-segment beats (e.g. `Cmaj7:3 A7:1`).
- Invalid symbols keep the raw text but are shown in red and do not block
  playback (they play as a major triad on the parsed root, if any).

### 7.3 Accessibility

- All controls reachable by keyboard; transport has explicit shortcuts
  (Space = play/stop, `[` / `]` = prev/next section).
- Focus ring preserved. Colour is never the sole signal for errors (icons +
  tooltip).
- Respect `prefers-reduced-motion` for the playhead pulse.

## 8. Claude integration

### 8.1 Configuration

- API key: entered in the settings panel, stored in `changes.settings.v1`.
- Model: select from
  - `claude-sonnet-4-6` (default)
  - `claude-opus-4-7` (opt-in; slower, costlier)
  - `claude-haiku-4-5-20251001` (opt-in; fastest)
- `dangerouslyAllowBrowser: true` on the SDK client.

### 8.2 "Generate track" flow

Input: freeform prompt (e.g. "a 32-bar AABA medium swing in Bb with a
Rhythm Changes bridge").

Request: a single message with a system prompt that:

1. Describes the output JSON schema (§4.1) exactly.
2. Instructs the model to respond with JSON only, no prose.
3. Includes a compact chord-symbol grammar and 2–3 worked examples.
4. Requires seamless looping: the final bar's chord must resolve naturally
   to the first bar's chord (so repeats sound musical).

Tool use: not used in v1. The response is parsed as JSON and validated
against a runtime schema (Zod). On validation failure, retry once with the
error appended; on second failure, show the raw response in a collapsible
panel and do nothing else.

Streaming: not used in v1 (tracks are small; simpler to validate the full
response).

### 8.3 "Edit with Claude" flow

Same as §8.2 but the user's prompt is sent together with the current track
JSON, and the system prompt instructs the model to return a full replacement
track that preserves `id` and `version`.

### 8.4 Cost and errors

- 401/403 → prompt user to re-enter the key.
- 429 → exponential backoff (1s, 2s, 4s) up to 3 retries.
- Network error → single retry then a visible error with "copy details".
- Always show token usage (input/output) from the response after a call.

## 9. Project layout

```
src/
  app/               React app shell, routing (none; single view)
  audio/
    engine.ts        Transport, scheduling, mute/volume channels
    voicings.ts      Piano voice-leading
    bass.ts          Walking/bossa/latin bass generators
    drums.ts         Per-style drum patterns
    parseChord.ts    Chord symbol parser
  state/
    store.ts         Zustand store
    persist.ts       localStorage adapters + share-link codec
  llm/
    client.ts        Anthropic SDK wrapper
    prompts.ts       System prompts + schema instructions
    schema.ts        Zod schema for Track
  ui/
    Chart/           Section/Bar/Segment components
    Transport/
    Settings/
    Library/
    GeneratePanel/
  index.tsx
  main.css
test/
  parseChord.test.ts
  voicings.test.ts
  schedule.test.ts
  persist.test.ts
  llm-schema.test.ts
```

## 10. Tests (must pass in CI)

- `parseChord`: table of ~40 inputs including slash chords, alterations, and
  malformed symbols.
- `voicings`: voice-leading minimises total semitone motion over a ii-V-I in
  several keys; no voice jumps > a tritone between adjacent chords.
- `schedule`: simulated `Tone.Transport` for two full loops of a 4-bar
  section in 4/4 at 120bpm; asserts event times and that the section join
  has no gap and no overlap.
- `persist`: round-trip a `Track` through localStorage and through the
  share-link codec; malformed or wrong-`version` payloads reject cleanly.
- `llm-schema`: validator accepts sample good payloads and rejects payloads
  that are missing required fields, have out-of-range tempos, or whose bar
  beats don't sum to the time signature.

## 11. Non-goals (explicit)

- No audio export (WAV/MIDI).
- No microphone input, no pitch detection.
- No account system. Share links are the only cross-device path.
- No mobile-specific UI. Audio on iOS requires a user gesture to start —
  honoured, but layout is desktop-first.

## 12. Open questions deferred past v1

- Audio export via `Tone.Offline`.
- A simple melody/lead-sheet layer above the chord chart.
- Cloud sync (would need a backend; out of scope while the API key lives
  in the browser).
