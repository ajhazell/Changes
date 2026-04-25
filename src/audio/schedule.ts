import { Track } from "../llm/schema";
import { parseChord } from "./parseChord";
import { voiceChord, applyVoicePolicy } from "./voicings";
import { bassForBar } from "./bass";
import { drumsForBar } from "./drums";
import { compPatternFor, BarContext } from "./comping";

export type Event =
  | {
      time: number;
      type: "piano";
      midis: number[];
      durationBeats: number;
      velocity: number;
      bar: number;
      section: number;
    }
  | {
      time: number;
      type: "bass";
      midi: number;
      durationBeats: number;
      bar: number;
      section: number;
    }
  | {
      time: number;
      type: "drum";
      inst: "kick" | "snare" | "hat" | "ride" | "rim";
      velocity: number;
      bar: number;
      section: number;
    }
  | { time: number; type: "barline"; bar: number; section: number };

export type ScheduleOptions = {
  randomise?: boolean;
};

export function buildSchedule(
  track: Track,
  opts: ScheduleOptions = {},
): { events: Event[]; totalBeats: number } {
  const beatsInBar = track.timeSig[0];
  const events: Event[] = [];
  let cursor = 0;
  let prevVoicing: number[] | null = null;
  let prevBassMidi: number | null = null;
  const randomise = !!opts.randomise;

  type FlatBar = {
    sectionIdx: number;
    barIdx: number;
    bar: Track["sections"][number]["bars"][number];
    nextChordParsed: ReturnType<typeof parseChord> | null;
    ctx: BarContext;
  };
  const flat: FlatBar[] = [];
  track.sections.forEach((section, si) => {
    for (let r = 0; r < section.repeats; r++) {
      section.bars.forEach((bar, bi) => {
        const ctx: BarContext = {
          barInSection: bi,
          repeatIndex: r,
          repeats: section.repeats,
          barsInSection: section.bars.length,
          isLastBarOfRepeat: bi === section.bars.length - 1,
          isLastBarOfSection:
            bi === section.bars.length - 1 && r === section.repeats - 1,
          randomise,
        };
        flat.push({
          sectionIdx: si,
          barIdx: bi,
          bar,
          nextChordParsed: null,
          ctx,
        });
      });
    }
  });
  for (let i = 0; i < flat.length; i++) {
    const next = flat[(i + 1) % flat.length];
    const nextSym = next.bar.chords[0]?.symbol ?? "";
    flat[i].nextChordParsed = parseChord(nextSym);
  }

  for (const f of flat) {
    events.push({
      time: cursor,
      type: "barline",
      bar: f.barIdx,
      section: f.sectionIdx,
    });
    let segCursor = cursor;
    for (let segIdx = 0; segIdx < f.bar.chords.length; segIdx++) {
      const seg = f.bar.chords[segIdx];
      const parsed = parseChord(seg.symbol);
      if (!parsed) {
        segCursor += seg.beats;
        continue;
      }
      // A vs B form alternation by bar position (deterministic)
      const form: "A" | "B" =
        (f.ctx.barInSection + f.ctx.repeatIndex) % 2 === 0 ? "A" : "B";
      const voicing = voiceChord(parsed, prevVoicing, { form });

      // Comping pattern for this segment
      const hits = compPatternFor(track.style, f.ctx, seg.beats);
      for (const h of hits) {
        const sliced = applyVoicePolicy(voicing, h.voicePolicy);
        if (sliced.length === 0) continue;
        events.push({
          time: segCursor + h.beat,
          type: "piano",
          midis: sliced,
          durationBeats: h.durationBeats * 0.95,
          velocity: h.velocity,
          bar: f.barIdx,
          section: f.sectionIdx,
        });
      }
      prevVoicing = voicing.length ? voicing : prevVoicing;

      // Bass for this segment
      const segNext =
        segIdx + 1 < f.bar.chords.length
          ? parseChord(f.bar.chords[segIdx + 1].symbol)
          : f.nextChordParsed;
      const bassNotes = bassForBar(
        parsed,
        segNext,
        Math.max(1, Math.round(seg.beats)),
        track.style,
        prevBassMidi,
        f.ctx,
      );
      for (const n of bassNotes) {
        if (n.beat >= seg.beats) continue;
        events.push({
          time: segCursor + n.beat,
          type: "bass",
          midi: n.midi,
          durationBeats: n.durationBeats,
          bar: f.barIdx,
          section: f.sectionIdx,
        });
        prevBassMidi = n.midi;
      }
      segCursor += seg.beats;
    }
    // drums for the bar
    const drums = drumsForBar(track.style, beatsInBar, f.ctx);
    for (const d of drums) {
      events.push({
        time: cursor + d.beat,
        type: "drum",
        inst: d.inst,
        velocity: d.velocity,
        bar: f.barIdx,
        section: f.sectionIdx,
      });
    }
    cursor += beatsInBar;
  }

  events.sort((a, b) => a.time - b.time);
  return { events, totalBeats: cursor };
}
