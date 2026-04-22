import { describe, it, expect } from "vitest";
import { TrackSchema } from "../src/llm/schema";

const good = {
  id: "x",
  title: "T",
  key: "C",
  style: "swing",
  tempoBpm: 140,
  timeSig: [4, 4],
  sections: [
    {
      id: "s",
      label: "A",
      repeats: 1,
      bars: [{ id: "b", chords: [{ symbol: "Cmaj7", beats: 4 }] }],
    },
  ],
  version: 1,
};

describe("TrackSchema", () => {
  it("accepts a valid payload", () => {
    expect(TrackSchema.safeParse(good).success).toBe(true);
  });

  it("rejects missing title", () => {
    const bad = { ...good, title: "" };
    expect(TrackSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects out-of-range tempo", () => {
    expect(TrackSchema.safeParse({ ...good, tempoBpm: 10 }).success).toBe(false);
    expect(TrackSchema.safeParse({ ...good, tempoBpm: 1000 }).success).toBe(false);
  });

  it("rejects bar beats that don't sum to time sig", () => {
    const bad = {
      ...good,
      sections: [
        {
          ...good.sections[0],
          bars: [{ id: "b", chords: [{ symbol: "Cmaj7", beats: 3 }] }],
        },
      ],
    };
    expect(TrackSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects unknown style", () => {
    expect(TrackSchema.safeParse({ ...good, style: "metal" }).success).toBe(false);
  });

  it("rejects wrong version", () => {
    expect(TrackSchema.safeParse({ ...good, version: 2 }).success).toBe(false);
  });

  it("rejects unsupported time signature", () => {
    expect(TrackSchema.safeParse({ ...good, timeSig: [5, 4] }).success).toBe(false);
  });
});
