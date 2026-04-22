import { Style } from "../llm/schema";

export type DrumHit = {
  beat: number;
  inst: "kick" | "snare" | "hat" | "ride" | "rim";
  velocity: number;
};

export function drumsForBar(style: Style, beatsInBar: number): DrumHit[] {
  if (beatsInBar === 4) {
    switch (style) {
      case "swing":
        return [
          { beat: 0, inst: "ride", velocity: 0.9 },
          { beat: 1, inst: "ride", velocity: 0.7 },
          { beat: 1.66, inst: "ride", velocity: 0.6 },
          { beat: 1, inst: "hat", velocity: 0.5 },
          { beat: 2, inst: "ride", velocity: 0.9 },
          { beat: 3, inst: "ride", velocity: 0.7 },
          { beat: 3.66, inst: "ride", velocity: 0.6 },
          { beat: 3, inst: "hat", velocity: 0.5 },
        ];
      case "ballad":
        return [
          { beat: 0, inst: "ride", velocity: 0.6 },
          { beat: 1, inst: "ride", velocity: 0.6 },
          { beat: 2, inst: "ride", velocity: 0.6 },
          { beat: 3, inst: "ride", velocity: 0.6 },
        ];
      case "bossa":
        return [
          { beat: 0, inst: "kick", velocity: 0.8 },
          { beat: 1, inst: "rim", velocity: 0.6 },
          { beat: 1.5, inst: "kick", velocity: 0.6 },
          { beat: 2.5, inst: "rim", velocity: 0.6 },
          { beat: 3, inst: "kick", velocity: 0.7 },
        ];
      case "latin":
        return [
          { beat: 0, inst: "kick", velocity: 0.85 },
          { beat: 1.5, inst: "rim", velocity: 0.7 },
          { beat: 2, inst: "kick", velocity: 0.7 },
          { beat: 2.5, inst: "rim", velocity: 0.7 },
          { beat: 3, inst: "rim", velocity: 0.7 },
        ];
      case "funk":
        return [
          { beat: 0, inst: "kick", velocity: 0.95 },
          { beat: 1, inst: "snare", velocity: 0.9 },
          { beat: 2.25, inst: "kick", velocity: 0.7 },
          { beat: 3, inst: "snare", velocity: 0.9 },
          { beat: 0, inst: "hat", velocity: 0.5 },
          { beat: 0.5, inst: "hat", velocity: 0.4 },
          { beat: 1, inst: "hat", velocity: 0.5 },
          { beat: 1.5, inst: "hat", velocity: 0.4 },
          { beat: 2, inst: "hat", velocity: 0.5 },
          { beat: 2.5, inst: "hat", velocity: 0.4 },
          { beat: 3, inst: "hat", velocity: 0.5 },
          { beat: 3.5, inst: "hat", velocity: 0.4 },
        ];
    }
  }
  // 3/4: simple jazz waltz / generic
  return Array.from({ length: beatsInBar }, (_, b) => ({
    beat: b,
    inst: "ride" as const,
    velocity: b === 0 ? 0.85 : 0.6,
  }));
}
