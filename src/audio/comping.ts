import { Style } from "../llm/schema";

export type BarContext = {
  barInSection: number;
  repeatIndex: number;
  repeats: number;
  barsInSection: number;
  isLastBarOfRepeat: boolean;
  isLastBarOfSection: boolean;
  randomise: boolean;
};

export type CompHit = {
  beat: number;          // 0-based, within the chord segment
  durationBeats: number; // length of this stab
  velocity: number;      // 0..1
  voicePolicy?: "all" | "top3" | "bottom3" | "topNote";
};

// One pattern across one segment of `beatsInSegment` beats.
// All time values are in *beats*, not seconds.
type Pattern = (beatsInSegment: number) => CompHit[];

const charleston: Pattern = (b) => [
  { beat: 0, durationBeats: 1.0, velocity: 0.85 },
  { beat: 1.5, durationBeats: 0.5, velocity: 0.7 },
  ...(b >= 4
    ? [
        { beat: 2, durationBeats: 1.0, velocity: 0.8 },
        { beat: 3.5, durationBeats: 0.5, velocity: 0.7 },
      ]
    : []),
];

const swingAnticipation: Pattern = (b) => [
  { beat: 0, durationBeats: 0.66, velocity: 0.85 },
  { beat: 1.66, durationBeats: 0.34, velocity: 0.65 },
  ...(b >= 4
    ? [
        { beat: 2, durationBeats: 0.66, velocity: 0.8 },
        { beat: 3.66, durationBeats: 0.34, velocity: 0.7 },
      ]
    : []),
];

const swingOffbeats: Pattern = (b) => [
  { beat: 0.66, durationBeats: 1.34, velocity: 0.7 },
  ...(b >= 4 ? [{ beat: 2.66, durationBeats: 1.34, velocity: 0.75 }] : []),
];

const swingHeld: Pattern = (b) => [
  { beat: 0, durationBeats: Math.max(0.5, b * 0.95), velocity: 0.7 },
];

const bossaComp: Pattern = (b) => [
  { beat: 0, durationBeats: 1.5, velocity: 0.7 },
  { beat: 1.5, durationBeats: 0.5, velocity: 0.55 },
  ...(b >= 4
    ? [
        { beat: 2.5, durationBeats: 0.5, velocity: 0.6 },
        { beat: 3, durationBeats: 1.0, velocity: 0.65 },
      ]
    : []),
];

const latinMontuno: Pattern = (b) => [
  { beat: 0, durationBeats: 0.5, velocity: 0.8, voicePolicy: "top3" as const },
  { beat: 0.5, durationBeats: 0.5, velocity: 0.6, voicePolicy: "bottom3" as const },
  ...(b >= 4
    ? ([
        { beat: 1.5, durationBeats: 0.5, velocity: 0.7, voicePolicy: "top3" as const },
        { beat: 2, durationBeats: 0.5, velocity: 0.6, voicePolicy: "bottom3" as const },
        { beat: 2.5, durationBeats: 0.5, velocity: 0.7, voicePolicy: "top3" as const },
        { beat: 3, durationBeats: 0.5, velocity: 0.6, voicePolicy: "bottom3" as const },
        { beat: 3.5, durationBeats: 0.5, velocity: 0.8, voicePolicy: "top3" as const },
      ] as CompHit[])
    : []),
];

const funkStabs: Pattern = (b) => {
  const hits: CompHit[] = [];
  const positions = b >= 4 ? [0, 0.75, 2, 2.5, 3.5] : [0, 0.75, 1.5];
  for (const p of positions) hits.push({ beat: p, durationBeats: 0.25, velocity: 0.85 });
  return hits;
};

const balladPad: Pattern = (b) => [
  { beat: 0, durationBeats: Math.max(2, b * 0.5), velocity: 0.55 },
  ...(b >= 4 ? [{ beat: 2, durationBeats: 2, velocity: 0.5 }] : []),
];

const balladArp: Pattern = (b) => [
  { beat: 0, durationBeats: 1, velocity: 0.55, voicePolicy: "bottom3" as const },
  ...(b >= 4
    ? ([
        { beat: 1, durationBeats: 1, velocity: 0.5, voicePolicy: "topNote" as const },
        { beat: 2, durationBeats: 1, velocity: 0.55, voicePolicy: "top3" as const },
        { beat: 3, durationBeats: 1, velocity: 0.5, voicePolicy: "all" as const },
      ] as CompHit[])
    : []),
];

// Per-style rotation: index = barInSection % patterns.length
const ROTATIONS: Record<Style, Pattern[]> = {
  swing: [charleston, swingAnticipation, charleston, swingOffbeats],
  ballad: [balladPad, balladArp, balladPad, balladArp],
  bossa: [bossaComp, bossaComp, bossaComp, bossaComp],
  latin: [latinMontuno, latinMontuno, latinMontuno, latinMontuno],
  funk: [funkStabs, funkStabs, funkStabs, funkStabs],
};

const HELD_FALLBACK: Record<Style, Pattern> = {
  swing: swingHeld,
  ballad: balladPad,
  bossa: bossaComp,
  latin: latinMontuno,
  funk: funkStabs,
};

function hash(...nums: number[]): number {
  let h = 2166136261;
  for (const n of nums) {
    h ^= n | 0;
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1_000_000) / 1_000_000;
}

export function compPatternFor(
  style: Style,
  ctx: BarContext,
  beatsInSegment: number,
): CompHit[] {
  const rotation = ROTATIONS[style] ?? [HELD_FALLBACK[style]];
  let idx = ctx.barInSection % rotation.length;
  if (ctx.randomise) {
    idx = Math.floor(hash(ctx.barInSection, ctx.repeatIndex, Date.now() & 0xffff) * rotation.length);
  } else {
    // deterministic but vary by repeat too: shift the rotation each repeat
    idx = (ctx.barInSection + ctx.repeatIndex) % rotation.length;
  }
  const pat = rotation[idx];
  let hits = pat(beatsInSegment).filter((h) => h.beat < beatsInSegment);
  // Velocity / micro-timing humanisation
  hits = hits.map((h) => {
    const jitter = ctx.randomise
      ? (Math.random() - 0.5) * 0.06
      : (hash(ctx.barInSection, ctx.repeatIndex, h.beat * 100) - 0.5) * 0.04;
    return {
      ...h,
      velocity: Math.min(1, Math.max(0.2, h.velocity + jitter)),
    };
  });
  return hits;
}
