import { describe, it, expect, beforeEach } from "vitest";
import {
  encodeShareLink,
  decodeShareLink,
  loadLibrary,
  saveLibrary,
} from "../src/state/persist";
import { Track } from "../src/llm/schema";

const sample: Track = {
  id: "t1",
  title: "Autumn Sample",
  composer: "X",
  key: "Bb",
  style: "swing",
  tempoBpm: 140,
  timeSig: [4, 4],
  sections: [
    {
      id: "s1",
      label: "A",
      repeats: 1,
      bars: [
        { id: "b1", chords: [{ symbol: "Cm7", beats: 4 }] },
        { id: "b2", chords: [{ symbol: "F7", beats: 4 }] },
      ],
    },
  ],
  version: 1,
};

beforeEach(() => {
  localStorage.clear();
});

describe("share link codec", () => {
  it("round-trips a track", () => {
    const enc = encodeShareLink(sample);
    const dec = decodeShareLink(enc);
    expect(dec).toEqual(sample);
  });

  it("rejects garbage payload", () => {
    expect(() => decodeShareLink("not-a-real-payload!!!")).toThrow();
  });

  it("rejects payload with wrong version", () => {
    const bad = { ...sample, version: 2 } as unknown as Track;
    const enc = encodeShareLink(bad);
    expect(() => decodeShareLink(enc)).toThrow();
  });

  it("rejects payload whose bar beats don't sum to time sig", () => {
    const bad: Track = {
      ...sample,
      sections: [
        {
          ...sample.sections[0],
          bars: [{ id: "b1", chords: [{ symbol: "Cm7", beats: 3 }] }],
        },
      ],
    };
    const enc = encodeShareLink(bad);
    expect(() => decodeShareLink(enc)).toThrow();
  });
});

describe("library localStorage", () => {
  it("round-trips through localStorage", () => {
    saveLibrary([sample]);
    const back = loadLibrary();
    expect(back).toEqual([sample]);
  });

  it("ignores invalid library entries", () => {
    localStorage.setItem(
      "changes.library.v1",
      JSON.stringify([sample, { not: "a track" }]),
    );
    const back = loadLibrary();
    expect(back).toEqual([sample]);
  });
});
