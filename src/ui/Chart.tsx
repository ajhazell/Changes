import { useState } from "react";
import { Track, Bar } from "../llm/schema";
import { useStore } from "../state/store";
import { parseChord } from "../audio/parseChord";

type Props = { track: Track };

export function Chart({ track }: Props) {
  const playhead = useStore((s) => s.playhead);
  const update = useStore((s) => s.updateTrack);
  const beatsInBar = track.timeSig[0];

  function setBars(sectionIdx: number, bars: Bar[]) {
    const sections = track.sections.map((s, i) =>
      i === sectionIdx ? { ...s, bars } : s,
    );
    update({ sections });
  }

  return (
    <div>
      {track.sections.map((section, si) => (
        <div key={section.id} className="section">
          <div className="section-label">
            {section.label} · ×{section.repeats}
          </div>
          <div className="bars">
            {section.bars.map((bar, bi) => (
              <BarCell
                key={bar.id}
                bar={bar}
                beatsInBar={beatsInBar}
                isCurrent={si === playhead.section && bi === playhead.bar}
                onChange={(updated) => {
                  const next = section.bars.map((b, i) => (i === bi ? updated : b));
                  setBars(si, next);
                }}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

type BarCellProps = {
  bar: Bar;
  beatsInBar: number;
  isCurrent: boolean;
  onChange: (b: Bar) => void;
};

function BarCell({ bar, beatsInBar, isCurrent, onChange }: BarCellProps) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(() =>
    bar.chords
      .map((c) => (c.beats === beatsInBar / bar.chords.length ? c.symbol : `${c.symbol}:${c.beats}`))
      .join(" "),
  );

  function commit() {
    const tokens = text.trim().split(/\s+/).filter(Boolean);
    const totalExplicit = tokens.reduce((sum, t) => {
      const m = /:(\d+(?:\.\d+)?)$/.exec(t);
      return sum + (m ? Number(m[1]) : 0);
    }, 0);
    const implicitCount = tokens.filter((t) => !/:/.test(t)).length;
    const remaining = Math.max(0, beatsInBar - totalExplicit);
    const implicitBeats = implicitCount > 0 ? remaining / implicitCount : 0;
    const chords = tokens.map((t) => {
      const m = /^(.*?):(\d+(?:\.\d+)?)$/.exec(t);
      if (m) return { symbol: m[1], beats: Number(m[2]) };
      return { symbol: t, beats: implicitBeats };
    });
    if (chords.length === 0) {
      setEditing(false);
      return;
    }
    const sum = chords.reduce((a, c) => a + c.beats, 0);
    if (Math.abs(sum - beatsInBar) > 1e-6) {
      // pad/trim last to make beats sum
      chords[chords.length - 1].beats += beatsInBar - sum;
    }
    onChange({ ...bar, chords });
    setEditing(false);
  }

  if (editing) {
    return (
      <div className="bar editing">
        <input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") setEditing(false);
          }}
          aria-label="Edit bar chords"
        />
      </div>
    );
  }
  return (
    <div
      className={`bar ${isCurrent ? "current" : ""}`}
      onClick={() => setEditing(true)}
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && setEditing(true)}
      title="Click or press Enter to edit"
    >
      {bar.chords.map((c, i) => {
        const valid = parseChord(c.symbol) !== null;
        return (
          <span
            key={i}
            className={`chord ${valid ? "" : "invalid"}`}
            title={valid ? "" : "Unknown chord — plays as triad"}
          >
            {c.symbol}
          </span>
        );
      })}
    </div>
  );
}
