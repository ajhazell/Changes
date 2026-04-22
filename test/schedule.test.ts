import { describe, it, expect } from "vitest";
import { buildSchedule } from "../src/audio/schedule";
import { Track } from "../src/llm/schema";

const track: Track = {
  id: "t1",
  title: "Test",
  key: "C",
  style: "swing",
  tempoBpm: 120,
  timeSig: [4, 4],
  sections: [
    {
      id: "s1",
      label: "A",
      repeats: 2,
      bars: [
        { id: "b1", chords: [{ symbol: "Cmaj7", beats: 4 }] },
        { id: "b2", chords: [{ symbol: "Am7", beats: 4 }] },
        { id: "b3", chords: [{ symbol: "Dm7", beats: 4 }] },
        { id: "b4", chords: [{ symbol: "G7", beats: 4 }] },
      ],
    },
  ],
  version: 1,
};

describe("buildSchedule", () => {
  const { events, totalBeats } = buildSchedule(track);

  it("totalBeats = bars * beatsInBar * repeats", () => {
    expect(totalBeats).toBe(4 * 4 * 2);
  });

  it("emits one barline per bar instance", () => {
    const barlines = events.filter((e) => e.type === "barline");
    expect(barlines.length).toBe(8);
    barlines.forEach((b, i) => expect(b.time).toBe(i * 4));
  });

  it("seam between repeats: no gap, no overlap on barlines", () => {
    const barlines = events.filter((e) => e.type === "barline").map((b) => b.time);
    for (let i = 1; i < barlines.length; i++) {
      expect(barlines[i] - barlines[i - 1]).toBe(4);
    }
  });

  it("piano event exists for each bar", () => {
    const piano = events.filter((e) => e.type === "piano");
    expect(piano.length).toBeGreaterThanOrEqual(8);
  });

  it("events are sorted by time", () => {
    for (let i = 1; i < events.length; i++) {
      expect(events[i].time).toBeGreaterThanOrEqual(events[i - 1].time);
    }
  });

  it("bass events stay within E1..E3", () => {
    for (const e of events) {
      if (e.type === "bass") {
        expect(e.midi).toBeGreaterThanOrEqual(28);
        expect(e.midi).toBeLessThanOrEqual(52);
      }
    }
  });
});
