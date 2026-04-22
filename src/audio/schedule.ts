import { Track } from "../llm/schema";
import { parseChord } from "./parseChord";
import { voiceChord } from "./voicings";
import { bassForBar } from "./bass";
import { drumsForBar } from "./drums";

export type Event =
  | { time: number; type: "piano"; midis: number[]; durationBeats: number; bar: number; section: number }
  | { time: number; type: "bass"; midi: number; durationBeats: number; bar: number; section: number }
  | { time: number; type: "drum"; inst: "kick" | "snare" | "hat" | "ride" | "rim"; velocity: number; bar: number; section: number }
  | { time: number; type: "barline"; bar: number; section: number };

export function buildSchedule(track: Track): { events: Event[]; totalBeats: number } {
  const beatsInBar = track.timeSig[0];
  const events: Event[] = [];
  let cursor = 0;
  let prevVoicing: number[] | null = null;
  let prevBassMidi: number | null = null;

  type FlatBar = {
    sectionIdx: number;
    barIdx: number;
    bar: Track["sections"][number]["bars"][number];
    nextChordParsed: ReturnType<typeof parseChord> | null;
  };
  const flat: FlatBar[] = [];
  track.sections.forEach((section, si) => {
    for (let r = 0; r < section.repeats; r++) {
      section.bars.forEach((bar, bi) => {
        flat.push({ sectionIdx: si, barIdx: bi, bar, nextChordParsed: null });
      });
    }
  });
  // backfill nextChordParsed (look at first chord of next bar; wrap to first overall)
  for (let i = 0; i < flat.length; i++) {
    const next = flat[(i + 1) % flat.length];
    const nextSym = next.bar.chords[0]?.symbol ?? "";
    flat[i].nextChordParsed = parseChord(nextSym);
  }

  for (const f of flat) {
    events.push({ time: cursor, type: "barline", bar: f.barIdx, section: f.sectionIdx });
    // chord segments within the bar
    let segCursor = cursor;
    for (let segIdx = 0; segIdx < f.bar.chords.length; segIdx++) {
      const seg = f.bar.chords[segIdx];
      const parsed = parseChord(seg.symbol);
      if (!parsed) {
        segCursor += seg.beats;
        continue;
      }
      const voicing = voiceChord(parsed, prevVoicing);
      events.push({
        time: segCursor,
        type: "piano",
        midis: voicing,
        durationBeats: seg.beats,
        bar: f.barIdx,
        section: f.sectionIdx,
      });
      prevVoicing = voicing.length ? voicing : prevVoicing;
      // Bass for this segment: build a per-segment walking line proportional to seg.beats
      const segNext =
        segIdx + 1 < f.bar.chords.length
          ? parseChord(f.bar.chords[segIdx + 1].symbol)
          : f.nextChordParsed;
      const bassNotes = bassForBar(parsed, segNext, Math.max(1, Math.round(seg.beats)), track.style, prevBassMidi);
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
    const drums = drumsForBar(track.style, beatsInBar);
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
