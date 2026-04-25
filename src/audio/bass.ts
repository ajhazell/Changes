import { ParsedChord, chordTones } from "./parseChord";
import { Style } from "../llm/schema";
import { BarContext } from "./comping";

export type BassNote = {
  beat: number;
  midi: number;
  durationBeats: number;
};

const BASS_LO = 28; // E1
const BASS_HI = 52; // E3

function placeInRange(pc: number, near: number): number {
  let n = pc + 12;
  while (n < BASS_LO) n += 12;
  while (n > BASS_HI) n -= 12;
  while (Math.abs(n + 12 - near) < Math.abs(n - near) && n + 12 <= BASS_HI)
    n += 12;
  while (Math.abs(n - 12 - near) < Math.abs(n - near) && n - 12 >= BASS_LO)
    n -= 12;
  return n;
}

function approachTo(target: number, style: "chromatic" | "scalar" | "leap"): number {
  if (style === "chromatic") {
    return target - 1 >= BASS_LO ? target - 1 : target + 1;
  }
  if (style === "leap") {
    return target + 5 <= BASS_HI ? target + 5 : target - 7;
  }
  return target - 2 >= BASS_LO ? target - 2 : target + 2;
}

type WalkVariation = "chord-tone" | "scalar" | "chromatic" | "pedal";

function pickVariation(ctx: BarContext): WalkVariation {
  if (ctx.randomise) {
    const opts: WalkVariation[] = ["chord-tone", "scalar", "chromatic", "chord-tone"];
    return opts[Math.floor(Math.random() * opts.length)];
  }
  const rotation: WalkVariation[] = ["chord-tone", "scalar", "chord-tone", "chromatic"];
  return rotation[(ctx.barInSection + ctx.repeatIndex) % rotation.length];
}

export function bassForBar(
  current: ParsedChord,
  next: ParsedChord | null,
  beatsInBar: number,
  style: Style,
  prevMidi: number | null,
  ctx: BarContext,
): BassNote[] {
  const rootPc = current.bass;
  const fifthPc = (current.bass + 7) % 12;
  const root = placeInRange(rootPc, prevMidi ?? 36);
  const fifth = placeInRange(fifthPc, root);

  if (style === "bossa" || style === "latin") {
    if (beatsInBar === 4) {
      // Slight per-bar rhythmic variation: every other bar invert root/fifth on beat 1
      const swapRoot = (ctx.barInSection % 2 === 1) && !ctx.randomise;
      const a = swapRoot ? fifth : root;
      const b = swapRoot ? root : fifth;
      return [
        { beat: 0, midi: a, durationBeats: 1.5 },
        { beat: 1.5, midi: b, durationBeats: 1 },
        { beat: 2.5, midi: a, durationBeats: 1 },
        { beat: 3.5, midi: b, durationBeats: 0.5 },
      ];
    }
    return [
      { beat: 0, midi: root, durationBeats: 1 },
      { beat: 1, midi: fifth, durationBeats: 1 },
      { beat: 2, midi: root, durationBeats: 1 },
    ].slice(0, beatsInBar);
  }

  // Walking line for swing / ballad / funk (when no segment subdivision).
  const variation = pickVariation(ctx);
  const targetNextRoot = next ? placeInRange(next.bass, root) : root;

  // Choose chord tones for middle beats based on variation.
  const cs = chordTones(current);
  const middleTones = cs
    .map((pc) => placeInRange(pc, root))
    .filter((m) => m !== root);

  const notes: BassNote[] = [];
  for (let b = 0; b < beatsInBar; b++) {
    let midi: number;
    const isLast = b === beatsInBar - 1;
    const approachStyle: "chromatic" | "scalar" | "leap" =
      variation === "chromatic"
        ? "chromatic"
        : variation === "scalar"
          ? "scalar"
          : ctx.isLastBarOfRepeat
            ? "chromatic"
            : "scalar";

    if (b === 0) {
      midi = root;
    } else if (isLast && next && next.bass !== current.bass) {
      midi = approachTo(targetNextRoot, approachStyle);
    } else if (b === Math.floor(beatsInBar / 2)) {
      midi = variation === "pedal" ? root : fifth;
    } else {
      // pick a chord tone that isn't the root, varied by beat & bar
      const idx = (b + ctx.barInSection) % Math.max(1, middleTones.length);
      midi = middleTones[idx] ?? fifth;
    }
    notes.push({ beat: b, midi, durationBeats: 0.8 });
  }
  return notes;
}
