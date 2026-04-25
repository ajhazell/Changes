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

describe("bar-aware variation", () => {
  const repeatedTrack: Track = {
    id: "rep",
    title: "Repeated",
    key: "C",
    style: "swing",
    tempoBpm: 120,
    timeSig: [4, 4],
    sections: [
      {
        id: "s1",
        label: "A",
        repeats: 1,
        bars: [
          { id: "b1", chords: [{ symbol: "Cmaj7", beats: 4 }] },
          { id: "b2", chords: [{ symbol: "Cmaj7", beats: 4 }] },
          { id: "b3", chords: [{ symbol: "Cmaj7", beats: 4 }] },
          { id: "b4", chords: [{ symbol: "Cmaj7", beats: 4 }] },
        ],
      },
    ],
    version: 1,
  };

  it("piano events are not bit-identical across repeated chord bars", () => {
    const { events } = buildSchedule(repeatedTrack);
    const pianoByBar: Map<number, typeof events> = new Map();
    for (const e of events) {
      if (e.type === "piano") {
        const arr = pianoByBar.get(e.bar) ?? [];
        arr.push(e);
        pianoByBar.set(e.bar, arr);
      }
    }
    const bars = [...pianoByBar.values()];
    expect(bars.length).toBeGreaterThan(1);
    // At least two of the bars must have a different number of piano hits
    // OR different velocity/timing footprints.
    const fingerprints = bars.map((arr) =>
      arr
        .map((e) =>
          e.type === "piano" ? `${(e.time % 4).toFixed(2)}:${e.midis.length}` : "",
        )
        .join("|"),
    );
    const unique = new Set(fingerprints);
    expect(unique.size).toBeGreaterThan(1);
  });

  it("drum fill replaces base pattern on last bar of a repeat", () => {
    const fillTrack: Track = {
      ...repeatedTrack,
      sections: [
        {
          ...repeatedTrack.sections[0],
          repeats: 2,
        },
      ],
    };
    const { events } = buildSchedule(fillTrack);
    // Find the snare hits — base swing pattern has none, fill has several
    const snares = events.filter((e) => e.type === "drum" && e.inst === "snare");
    expect(snares.length).toBeGreaterThan(0);
    // Snares should only appear in the LAST bar of each repeat
    // (bar 3 within each 4-bar repeat at time 12, and bar 3 at time 28)
    for (const s of snares) {
      expect(s.bar).toBe(3);
    }
  });
});

describe("slash chords end-to-end", () => {
  const slashTrack: Track = {
    id: "slash",
    title: "Slash",
    key: "C",
    style: "swing",
    tempoBpm: 120,
    timeSig: [4, 4],
    sections: [
      {
        id: "s1",
        label: "A",
        repeats: 1,
        bars: [
          { id: "b1", chords: [{ symbol: "C/E", beats: 4 }] },
          { id: "b2", chords: [{ symbol: "D/F#", beats: 4 }] },
          { id: "b3", chords: [{ symbol: "Bbm7b5/Eb", beats: 4 }] },
          { id: "b4", chords: [{ symbol: "G7/B", beats: 4 }] },
        ],
      },
    ],
    version: 1,
  };

  it("bass plays the slash note on each bar's downbeat", () => {
    const { events } = buildSchedule(slashTrack);
    const downbeats = events
      .filter((e) => e.type === "bass" && Number.isInteger(e.time) && e.time % 4 === 0)
      .map((e) => (e as Extract<typeof events[number], { type: "bass" }>).midi % 12);
    // expected slash bass pitch classes: E(4), F#(6), Eb(3), B(11)
    expect(downbeats).toEqual([4, 6, 3, 11]);
  });

  it("piano voicing is built on the chord root, not the slash bass", () => {
    const { events } = buildSchedule(slashTrack);
    const firstPiano = events.find((e) => e.type === "piano");
    expect(firstPiano).toBeDefined();
    if (firstPiano && firstPiano.type === "piano") {
      // C/E: piano voices E and B (3rd + 7th of C... bare maj triad has no 7,
      // so just the 3rd E remains). Either way, every voice must come from C
      // major's chord tones, not E's.
      const cMajorPcs = new Set([0, 4, 7]);
      for (const m of firstPiano.midis) {
        expect(cMajorPcs.has(m % 12)).toBe(true);
      }
    }
  });
});

