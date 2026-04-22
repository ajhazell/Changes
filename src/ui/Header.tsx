import { useEffect } from "react";
import { useStore, currentTrack } from "../state/store";
import { Style, TimeSig } from "../llm/schema";
import * as engine from "../audio/engine";
import { encodeShareLink } from "../state/persist";

export function Header() {
  const update = useStore((s) => s.updateTrack);
  const status = useStore((s) => s.status);
  const setStatus = useStore((s) => s.setStatus);
  const setPlayhead = useStore((s) => s.setPlayhead);
  const settings = useStore((s) => s.settings);
  const track = currentTrack();

  useEffect(() => {
    engine.setPlayheadCallback((p) => setPlayhead(p));
    return () => engine.setPlayheadCallback(null);
  }, [setPlayhead]);

  useEffect(() => {
    const onPlay = () => doPlay();
    const onStop = () => doStop();
    window.addEventListener("transport:play", onPlay);
    window.addEventListener("transport:stop", onStop);
    return () => {
      window.removeEventListener("transport:play", onPlay);
      window.removeEventListener("transport:stop", onStop);
    };
  });

  async function doPlay() {
    const t = currentTrack();
    if (!t) return;
    engine.setMute("piano", settings.mixer.piano.muted);
    engine.setMute("bass", settings.mixer.bass.muted);
    engine.setMute("drums", settings.mixer.drums.muted);
    engine.setVolume("piano", settings.mixer.piano.volumeDb);
    engine.setVolume("bass", settings.mixer.bass.volumeDb);
    engine.setVolume("drums", settings.mixer.drums.volumeDb);
    engine.setVolume("master", settings.mixer.master.volumeDb);
    engine.loadTrack(t, true);
    await engine.start();
    setStatus("playing");
  }

  function doStop() {
    engine.stop();
    setStatus("stopped");
    setPlayhead({ section: 0, bar: 0, beat: 0 });
  }

  function doShare() {
    if (!track) return;
    const payload = encodeShareLink(track);
    const url = `${window.location.origin}${window.location.pathname}#t=${payload}`;
    navigator.clipboard.writeText(url).then(
      () => alert(`Share link copied (${url.length} chars).`),
      () => prompt("Copy this share link:", url),
    );
  }

  function doExport() {
    if (!track) return;
    const blob = new Blob([JSON.stringify(track, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${track.title}.changes.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  if (!track) return <header className="header" />;
  return (
    <header className="header">
      <input
        className="title-input"
        value={track.title}
        onChange={(e) => update({ title: e.target.value })}
        aria-label="Track title"
      />
      <input
        placeholder="composer"
        value={track.composer ?? ""}
        onChange={(e) => update({ composer: e.target.value })}
        style={{ width: 140 }}
        aria-label="Composer"
      />
      <label>
        Key{" "}
        <input
          value={track.key}
          onChange={(e) => update({ key: e.target.value })}
          style={{ width: 56 }}
        />
      </label>
      <label>
        Tempo{" "}
        <input
          type="number"
          min={40}
          max={320}
          value={track.tempoBpm}
          onChange={(e) => update({ tempoBpm: Number(e.target.value) })}
          style={{ width: 70 }}
        />
      </label>
      <label>
        Style{" "}
        <select
          value={track.style}
          onChange={(e) => update({ style: e.target.value as Style })}
        >
          <option value="swing">swing</option>
          <option value="bossa">bossa</option>
          <option value="ballad">ballad</option>
          <option value="latin">latin</option>
          <option value="funk">funk</option>
        </select>
      </label>
      <label>
        Time{" "}
        <select
          value={track.timeSig.join("/")}
          onChange={(e) => {
            const [a, b] = e.target.value.split("/").map(Number);
            update({ timeSig: [a, b] as TimeSig });
          }}
        >
          <option value="4/4">4/4</option>
          <option value="3/4">3/4</option>
        </select>
      </label>
      <div className="transport" style={{ marginLeft: "auto" }}>
        {status !== "playing" ? (
          <button className="primary" onClick={doPlay}>Play</button>
        ) : (
          <button onClick={doStop}>Stop</button>
        )}
        <button onClick={doShare}>Share</button>
        <button onClick={doExport}>Export</button>
      </div>
    </header>
  );
}
