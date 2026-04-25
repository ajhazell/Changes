import { describe, it, expect } from "vitest";
import { parseChord } from "../src/audio/parseChord";
import { voiceChord, RANGE } from "../src/audio/voicings";

function voiceProgression(symbols: string[]): number[][] {
  const out: number[][] = [];
  let prev: number[] | null = null;
  for (const s of symbols) {
    const p = parseChord(s)!;
    const v = voiceChord(p, prev);
    out.push(v);
    prev = v;
  }
  return out;
}

describe("voicings", () => {
  it("stays within F3..E5", () => {
    const prog = voiceProgression(["Cmaj7", "Dm7", "G7", "Cmaj7"]);
    for (const v of prog) {
      for (const n of v) {
        expect(n).toBeGreaterThanOrEqual(RANGE.min);
        expect(n).toBeLessThanOrEqual(RANGE.max);
      }
    }
  });

  it("no voice jumps more than a tritone between adjacent chords", () => {
    const keys = ["C", "F", "Bb", "Eb"];
    for (const k of keys) {
      const root = { C: 0, F: 5, Bb: 10, Eb: 3 }[k]!;
      const ii = ["Dm7", "Gm7", "Cm7", "Fm7"][["C", "F", "Bb", "Eb"].indexOf(k)];
      const V = ["G7", "C7", "F7", "Bb7"][["C", "F", "Bb", "Eb"].indexOf(k)];
      const I = `${k}maj7`;
      const prog = voiceProgression([ii, V, I]);
      for (let i = 1; i < prog.length; i++) {
        const prev = prog[i - 1];
        const cur = prog[i];
        // for each voice in cur, find min distance to any voice in prev
        for (const n of cur) {
          let min = Infinity;
          for (const m of prev) min = Math.min(min, Math.abs(n - m));
          expect(min, `key ${k} (root ${root}) jump too large`).toBeLessThanOrEqual(6);
        }
      }
    }
  });

  it("ii-V-I in C minimises total motion vs random voicing", () => {
    const prog = voiceProgression(["Dm7", "G7", "Cmaj7"]);
    // Sum of voice distances should be small (heuristic)
    let total = 0;
    for (let i = 1; i < prog.length; i++) {
      for (const n of prog[i]) {
        let min = Infinity;
        for (const m of prog[i - 1]) min = Math.min(min, Math.abs(n - m));
        total += min;
      }
    }
    expect(total).toBeLessThan(20);
  });

  it("emits 3 or more voices when extensions allow", () => {
    for (const sym of ["Cmaj7", "G7b9", "Dm9", "F13", "Bbmaj7"]) {
      const p = parseChord(sym)!;
      expect(voiceChord(p, null).length).toBeGreaterThanOrEqual(3);
    }
  });
});
