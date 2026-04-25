import { ParsedChord, chordTones } from "./parseChord";

const MIN_MIDI = 53; // F3
const MAX_MIDI = 79; // G5 — extra room for 4-voice shells

function liftToRange(pc: number, target: number): number {
  let n = pc + 60;
  while (n < target - 6) n += 12;
  while (n > target + 6) n -= 12;
  if (n < MIN_MIDI) n += 12;
  if (n > MAX_MIDI) n -= 12;
  return n;
}

function shellTones(p: ParsedChord, formAB: "A" | "B"): number[] {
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
    if (p.quality === "maj") return null;
    if (p.quality === "dom") return (root + 10) % 12;
    if (p.quality === "min") return sevenish ? (root + 10) % 12 : null;
    if (p.quality === "halfDim") return (root + 10) % 12;
    if (p.quality === "dim") return (root + 9) % 12;
    return null;
  })();

  // Collect colour tones (9, 13, #11, etc.) — prefer extensions explicitly
  // present on the chord, else add a default (9 or 13 depending on quality)
  // to keep voicings full.
  const colours: number[] = [];
  if (has("b9")) colours.push((root + 1) % 12);
  if (has("9")) colours.push((root + 2) % 12);
  if (has("#9")) colours.push((root + 3) % 12);
  if (has("#11")) colours.push((root + 6) % 12);
  if (has("13")) colours.push((root + 9) % 12);
  if (has("b13")) colours.push((root + 8) % 12);

  // If no explicit colour and chord supports it, add an idiomatic default
  if (colours.length === 0) {
    if (p.quality === "maj" && sevenish) colours.push((root + 2) % 12); // 9
    else if (p.quality === "dom") colours.push((root + 2) % 12); // 9
    else if (p.quality === "min" && sevenish) colours.push((root + 2) % 12); // 9
    else if (p.quality === "halfDim") colours.push((root + 2) % 12); // 9
  }

  // Drop-2 style 4-voice shell: take 3, 7, and two colour tones (or repeat
  // the 5 if no colour available). A vs B form picks which voice is on top.
  const fifth = (root + 7) % 12;
  const tones: number[] = [];
  tones.push(third);
  if (seventh !== null) tones.push(seventh);
  // ensure 4 voices: add colour, then fifth as last resort
  for (const c of colours) {
    if (tones.length >= 3) break;
    if (!tones.includes(c)) tones.push(c);
  }
  if (tones.length < 4 && !tones.includes(fifth)) tones.push(fifth);
  for (const c of colours) {
    if (tones.length >= 4) break;
    if (!tones.includes(c)) tones.push(c);
  }

  const filtered = Array.from(
    new Set(tones.filter((n) => n !== root && pcs.includes(n))),
  );
  // A vs B form: rotate which note ends up on top (handled by the
  // enumerate-and-pick step via a target offset, see voiceChord).
  return formAB === "A" ? filtered : [...filtered].reverse();
}

function totalDistance(a: number[], b: number[]): number {
  if (b.length === 0) return 0;
  const sorted = [...b].sort((x, y) => x - y);
  return a.reduce((sum, n) => {
    let best = Infinity;
    for (const m of sorted) best = Math.min(best, Math.abs(n - m));
    return sum + best;
  }, 0);
}

export type VoicingOptions = {
  /** "A" form keeps voice-leading from prev; "B" form prefers a higher top note. */
  form?: "A" | "B";
};

export function voiceChord(
  p: ParsedChord,
  prev: number[] | null,
  opts: VoicingOptions = {},
): number[] {
  const form = opts.form ?? "A";
  const pcs = shellTones(p, form);
  if (pcs.length === 0) return [];
  const candidatesPerPc = pcs.map((pc) => {
    const out: number[] = [];
    for (let m = MIN_MIDI; m <= MAX_MIDI; m++) {
      if (((m % 12) + 12) % 12 === pc) out.push(m);
    }
    return out;
  });
  const baseTarget =
    prev && prev.length ? prev : form === "A" ? [60, 64, 67, 71] : [62, 67, 71, 74];
  let best: number[] | null = null;
  let bestScore = Infinity;
  const enumerate = (idx: number, acc: number[]) => {
    if (idx === candidatesPerPc.length) {
      const score = totalDistance(acc, baseTarget);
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

/** Slice a voicing by a comping voice-policy. */
export function applyVoicePolicy(
  voicing: number[],
  policy: "all" | "top3" | "bottom3" | "topNote" | undefined,
): number[] {
  if (!policy || policy === "all" || voicing.length === 0) return voicing;
  const sorted = [...voicing].sort((a, b) => a - b);
  switch (policy) {
    case "top3":
      return sorted.slice(-3);
    case "bottom3":
      return sorted.slice(0, 3);
    case "topNote":
      return [sorted[sorted.length - 1]];
  }
}
