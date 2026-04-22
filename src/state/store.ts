import { create } from "zustand";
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

type State = {
  library: Track[];
  currentId: string | null;
  status: PlaybackStatus;
  playhead: { section: number; bar: number; beat: number };
  settings: Settings;

  selectTrack: (id: string) => void;
  upsertTrack: (track: Track) => void;
  deleteTrack: (id: string) => void;
  updateTrack: (patch: Partial<Track>) => void;

  setStatus: (s: PlaybackStatus) => void;
  setPlayhead: (p: { section: number; bar: number; beat: number }) => void;
  setSettings: (s: Settings) => void;
};

const initialLib = loadLibrary();
const initialSettings = loadSettings();
const initialId = loadLastOpenedId();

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

export const useStore = create<State>((set, get) => ({
  library: initialLib,
  currentId: initialId && initialLib.some((t) => t.id === initialId) ? initialId : initialLib[0]?.id ?? null,
  status: "stopped",
  playhead: { section: 0, bar: 0, beat: 0 },
  settings: initialSettings,

  selectTrack: (id) => {
    set({ currentId: id, playhead: { section: 0, bar: 0, beat: 0 } });
    saveLastOpenedId(id);
  },
  upsertTrack: (track) => {
    const lib = get().library;
    const idx = lib.findIndex((t) => t.id === track.id);
    const next = idx >= 0 ? lib.map((t, i) => (i === idx ? track : t)) : [...lib, track];
    set({ library: next, currentId: track.id });
    saveLibrary(next);
    saveLastOpenedId(track.id);
  },
  deleteTrack: (id) => {
    const next = get().library.filter((t) => t.id !== id);
    set({
      library: next,
      currentId: next[0]?.id ?? null,
      playhead: { section: 0, bar: 0, beat: 0 },
    });
    saveLibrary(next);
  },
  updateTrack: (patch) => {
    const id = get().currentId;
    if (!id) return;
    const lib = get().library.map((t) => (t.id === id ? { ...t, ...patch } : t));
    set({ library: lib });
    saveLibrary(lib);
  },

  setStatus: (s) => set({ status: s }),
  setPlayhead: (p) => set({ playhead: p }),
  setSettings: (s) => {
    set({ settings: s });
    saveSettings(s);
  },
}));

export function currentTrack(): Track | null {
  const { library, currentId } = useStore.getState();
  return library.find((t) => t.id === currentId) ?? null;
}
