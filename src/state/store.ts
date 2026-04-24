import { writable, derived, get } from "svelte/store";
import { nanoid } from "nanoid";
import { Track } from "../llm/schema";
import {
  loadLibrary,
  saveLibrary,
  loadSettings,
  saveSettings,
  loadLastOpenedId,
  saveLastOpenedId,
  Settings,
} from "./persist";

export type PlaybackStatus = "stopped" | "playing" | "paused";

export const newBlankTrack = (): Track => ({
  id: nanoid(),
  title: "Untitled",
  key: "C",
  style: "swing",
  tempoBpm: 140,
  timeSig: [4, 4],
  sections: [
    {
      id: nanoid(),
      label: "A",
      repeats: 2,
      bars: Array.from({ length: 4 }, () => ({
        id: nanoid(),
        chords: [{ symbol: "Cmaj7", beats: 4 }],
      })),
    },
  ],
  version: 1,
});

const initialLib = loadLibrary();
const initialSettings = loadSettings();
const initialId = loadLastOpenedId();

export const library = writable<Track[]>(initialLib);
export const currentId = writable<string | null>(
  initialId && initialLib.some((t) => t.id === initialId) ? initialId : initialLib[0]?.id ?? null,
);
export const status = writable<PlaybackStatus>("stopped");
export const playhead = writable<{ section: number; bar: number; beat: number }>({
  section: 0,
  bar: 0,
  beat: 0,
});
export const settings = writable<Settings>(initialSettings);

export const currentTrack = derived(
  [library, currentId],
  ([$lib, $id]) => $lib.find((t) => t.id === $id) ?? null,
);

library.subscribe((lib) => saveLibrary(lib));
settings.subscribe((s) => saveSettings(s));
currentId.subscribe((id) => {
  if (id) saveLastOpenedId(id);
});

export function selectTrack(id: string) {
  currentId.set(id);
  playhead.set({ section: 0, bar: 0, beat: 0 });
}

export function upsertTrack(track: Track) {
  library.update((lib) => {
    const idx = lib.findIndex((t) => t.id === track.id);
    return idx >= 0 ? lib.map((t, i) => (i === idx ? track : t)) : [...lib, track];
  });
  currentId.set(track.id);
}

export function deleteTrack(id: string) {
  library.update((lib) => lib.filter((t) => t.id !== id));
  const remaining = get(library);
  currentId.set(remaining[0]?.id ?? null);
  playhead.set({ section: 0, bar: 0, beat: 0 });
}

export function updateCurrentTrack(patch: Partial<Track>) {
  const id = get(currentId);
  if (!id) return;
  library.update((lib) => lib.map((t) => (t.id === id ? { ...t, ...patch } : t)));
}
