import { ParsedChord, chordTones } from "./parseChord";

const MIN_MIDI = 53; // F3
const MAX_MIDI = 76; // E5

function liftToRange(pc: number, target: number): number {
  let n = pc + 60;
  while (n < target - 6) n += 12;
  while (n > target + 6) n -= 12;
  if (n < MIN_MIDI) n += 12;
  if (n > MAX_MIDI) n -= 12;
  return n;
}

function shellTones(p: ParsedChord): number[] {
  // Pick 3, 7, plus one colour tone from chordTones, in pitch-class space.
  const pcs = chordTones(p);
  const root = p.root;
  const third = (() => {
    if (p.quality === "min" || p.quality === "halfDim" || p.quality === "dim")
      return (root + 3) % 12;
    if (p.quality === "sus") return (root + 5) % 12;
    if (p.quality === "aug") return (root + 4) % 12;
    return (root + 4) % 12;
  })();
  const has = (e: string) => p.extensions.includes(e);
  const sevenish = has("7") || has("9") || has("11") || has("13");
  const seventh = (() => {
    if (p.quality === "maj" && sevenish) return (root + 11) % 12;
    if (p.quality === "maj") return null; // bare major triad
    if (p.quality === "dom") return (root + 10) % 12;
    if (p.quality === "min") return sevenish ? (root + 10) % 12 : null;
    if (p.quality === "halfDim") return (root + 10) % 12;
    if (p.quality === "dim") return (root + 9) % 12;
    return null;
  })();
  const tones = [third];
  if (seventh !== null) tones.push(seventh);
  // colour tone preference: 9 > 13 > 5
  const colourPref = [
    p.extensions.includes("9") ? (root + 2) % 12 : -1,
    p.extensions.includes("b9") ? (root + 1) % 12 : -1,
    p.extensions.includes("#11") ? (root + 6) % 12 : -1,
    p.extensions.includes("13") ? (root + 9) % 12 : -1,
  ].filter((n) => n >= 0);
  if (colourPref.length > 0) tones.push(colourPref[0]);
  // dedupe and ensure root excluded (rootless)
  return Array.from(new Set(tones.filter((n) => n !== root && pcs.includes(n))));
}

function totalDistance(a: number[], b: number[]): number {
  // sum of min pairwise distances (semitones); voices are pitch midis
  if (b.length === 0) return 0;
  const sorted = [...b].sort((x, y) => x - y);
  return a.reduce((sum, n) => {
    let best = Infinity;
    for (const m of sorted) best = Math.min(best, Math.abs(n - m));
    return sum + best;
  }, 0);
}

export function voiceChord(
  p: ParsedChord,
  prev: number[] | null,
): number[] {
  const pcs = shellTones(p);
  if (pcs.length === 0) return [];
  // For each pc, candidate midi values within range
  const candidatesPerPc = pcs.map((pc) => {
    const out: number[] = [];
    for (let m = MIN_MIDI; m <= MAX_MIDI; m++) {
      if (((m % 12) + 12) % 12 === pc) out.push(m);
    }
    return out;
  });
  // Enumerate (small fan-out: ~2 octaves, 2-3 voices)
  const target = prev && prev.length ? prev : [60, 64, 67];
  let best: number[] | null = null;
  let bestScore = Infinity;
  const enumerate = (idx: number, acc: number[]) => {
    if (idx === candidatesPerPc.length) {
      const score = totalDistance(acc, target);
      if (score < bestScore) {
        bestScore = score;
        best = [...acc];
      }
      return;
    }
    for (const m of candidatesPerPc[idx]) {
      enumerate(idx + 1, [...acc, m]);
    }
  };
  enumerate(0, []);
  return (best ?? []).sort((a, b) => a - b).map((m) => liftToRange(m % 12, m));
}

export const RANGE = { min: MIN_MIDI, max: MAX_MIDI };
