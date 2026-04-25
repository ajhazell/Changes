import { gzip, ungzip } from "pako";
import { Track, TrackSchema } from "../llm/schema";

const LIB_KEY = "changes.library.v1";
const SETTINGS_KEY = "changes.settings.v1";
const LAST_OPENED_KEY = "changes.lastOpened.v1";

export type Settings = {
  apiKey: string;
  model: string;
  randomiseVariation: boolean;
  mixer: {
    piano: { volumeDb: number; muted: boolean };
    bass: { volumeDb: number; muted: boolean };
    drums: { volumeDb: number; muted: boolean };
    master: { volumeDb: number };
  };
};

export const defaultSettings = (): Settings => ({
  apiKey: "",
  model: "claude-sonnet-4-6",
  randomiseVariation: false,
  mixer: {
    piano: { volumeDb: -6, muted: false },
    bass: { volumeDb: -8, muted: false },
    drums: { volumeDb: -10, muted: false },
    master: { volumeDb: 0 },
  },
});

export function loadLibrary(): Track[] {
  try {
    const raw = localStorage.getItem(LIB_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter((t) => TrackSchema.safeParse(t).success);
  } catch {
    return [];
  }
}

export function saveLibrary(tracks: Track[]) {
  localStorage.setItem(LIB_KEY, JSON.stringify(tracks));
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultSettings();
    return { ...defaultSettings(), ...JSON.parse(raw) };
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(s: Settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

export function loadLastOpenedId(): string | null {
  return localStorage.getItem(LAST_OPENED_KEY);
}

export function saveLastOpenedId(id: string) {
  localStorage.setItem(LAST_OPENED_KEY, id);
}

function base64UrlEncode(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(s: string): Uint8Array {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  const std = s.replace(/-/g, "+").replace(/_/g, "/") + pad;
  const bin = atob(std);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function encodeShareLink(track: Track): string {
  const json = JSON.stringify(track);
  const compressed = gzip(json);
  return base64UrlEncode(compressed);
}

export function decodeShareLink(payload: string): Track {
  const bytes = base64UrlDecode(payload);
  const json = new TextDecoder().decode(ungzip(bytes));
  const parsed = JSON.parse(json);
  const result = TrackSchema.safeParse(parsed);
  if (!result.success) {
    throw new Error(`Invalid track payload: ${result.error.message}`);
  }
  return result.data;
}
