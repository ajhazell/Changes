import { describe, it, expect } from "vitest";
import { parseChord } from "../src/audio/parseChord";

describe("parseChord", () => {
  const cases: Array<[string, { root: number; quality: string; bass?: number }]> = [
    ["C", { root: 0, quality: "maj" }],
    ["Cmaj7", { root: 0, quality: "maj" }],
    ["CM7", { root: 0, quality: "maj" }],
    ["C7", { root: 0, quality: "dom" }],
    ["Cm", { root: 0, quality: "min" }],
    ["Cm7", { root: 0, quality: "min" }],
    ["C-7", { root: 0, quality: "min" }],
    ["Cmin7", { root: 0, quality: "min" }],
    ["Cdim", { root: 0, quality: "dim" }],
    ["C°", { root: 0, quality: "dim" }],
    ["Cm7b5", { root: 0, quality: "halfDim" }],
    ["Cø", { root: 0, quality: "halfDim" }],
    ["Caug", { root: 0, quality: "aug" }],
    ["C+", { root: 0, quality: "aug" }],
    ["Csus", { root: 0, quality: "sus" }],
    ["Csus2", { root: 0, quality: "sus" }],
    ["Csus4", { root: 0, quality: "sus" }],
    ["F#7", { root: 6, quality: "dom" }],
    ["Bb7", { root: 10, quality: "dom" }],
    ["F#m7b5", { root: 6, quality: "halfDim" }],
    ["G7b9", { root: 7, quality: "dom" }],
    ["G7#9", { root: 7, quality: "dom" }],
    ["G7#11", { root: 7, quality: "dom" }],
    ["G13", { root: 7, quality: "maj" }],
    ["G7b13", { root: 7, quality: "dom" }],
    ["Cmaj9", { root: 0, quality: "maj" }],
    ["Bbm7b5/Eb", { root: 10, quality: "halfDim", bass: 3 }],
    ["C/E", { root: 0, quality: "maj", bass: 4 }],
    ["D/F#", { root: 2, quality: "maj", bass: 6 }],
    ["F7(#11)", { root: 5, quality: "dom" }],
  ];

  for (const [sym, expected] of cases) {
    it(sym, () => {
      const p = parseChord(sym);
      expect(p, `parse failed for ${sym}`).not.toBeNull();
      expect(p!.root).toBe(expected.root);
      expect(p!.quality).toBe(expected.quality);
      if (expected.bass !== undefined) expect(p!.bass).toBe(expected.bass);
    });
  }

  it("returns null for empty", () => {
    expect(parseChord("")).toBeNull();
    expect(parseChord("   ")).toBeNull();
  });

  it("returns null for non-note", () => {
    expect(parseChord("Hmaj7")).toBeNull();
    expect(parseChord("Z")).toBeNull();
  });
});
