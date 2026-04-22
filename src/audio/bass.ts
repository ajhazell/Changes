import { ParsedChord } from "./parseChord";
import { Style } from "../llm/schema";

export type BassNote = {
  beat: number; // 0-based within the bar
  midi: number;
  durationBeats: number;
};

const BASS_LO = 28; // E1
const BASS_HI = 52; // E3

function placeInRange(pc: number, near: number): number {
  let n = pc + 12;
  while (n < BASS_LO) n += 12;
  while (n > BASS_HI) n -= 12;
  // pull near `near`
  while (Math.abs(n + 12 - near) < Math.abs(n - near) && n + 12 <= BASS_HI)
    n += 12;
  while (Math.abs(n - 12 - near) < Math.abs(n - near) && n - 12 >= BASS_LO)
    n -= 12;
  return n;
}

function approachTo(target: number): number {
  // chromatic from below
  const cand = target - 1;
  return cand >= BASS_LO ? cand : target + 1;
}

export function bassForBar(
  current: ParsedChord,
  next: ParsedChord | null,
  beatsInBar: number,
  style: Style,
  prevMidi: number | null,
): BassNote[] {
  const rootPc = current.bass; // honour slash
  const fifthPc = (current.bass + 7) % 12;
  const root = placeInRange(rootPc, prevMidi ?? 36);
  const fifth = placeInRange(fifthPc, root);

  if (style === "bossa" || style === "latin") {
    // root–fifth pattern (4/4): 1, 3& or 2-3 son-ish. Keep simple per beat:
    if (beatsInBar === 4) {
      return [
        { beat: 0, midi: root, durationBeats: 1.5 },
        { beat: 1.5, midi: fifth, durationBeats: 1 },
        { beat: 2.5, midi: root, durationBeats: 1 },
        { beat: 3.5, midi: fifth, durationBeats: 0.5 },
      ];
    }
    return [
      { beat: 0, midi: root, durationBeats: 1 },
      { beat: 1, midi: fifth, durationBeats: 1 },
      { beat: 2, midi: root, durationBeats: 1 },
    ].slice(0, beatsInBar);
  }

  // walking line (swing/ballad/funk fall back to walking when bar is whole-chord)
  const notes: BassNote[] = [];
  const targetNextRoot = next
    ? placeInRange(next.bass, root)
    : root;
  for (let b = 0; b < beatsInBar; b++) {
    let midi: number;
    if (b === 0) midi = root;
    else if (b === Math.floor(beatsInBar / 2)) midi = fifth;
    else if (b === beatsInBar - 1) midi = approachTo(targetNextRoot);
    else {
      // chord tone: third
      const thirdPc =
        current.quality === "min" ||
        current.quality === "halfDim" ||
        current.quality === "dim"
          ? (current.root + 3) % 12
          : (current.root + 4) % 12;
      midi = placeInRange(thirdPc, root);
    }
    notes.push({ beat: b, midi, durationBeats: 0.8 });
  }
  return notes;
}
