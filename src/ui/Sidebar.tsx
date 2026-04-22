import { ChangeEvent } from "react";
import { useStore, newBlankTrack } from "../state/store";
import { TrackSchema } from "../llm/schema";
import { Settings } from "../state/persist";

export function Sidebar() {
  const library = useStore((s) => s.library);
  const currentId = useStore((s) => s.currentId);
  const select = useStore((s) => s.selectTrack);
  const upsert = useStore((s) => s.upsertTrack);
  const del = useStore((s) => s.deleteTrack);
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);

  function handleImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((text) => {
      try {
        const parsed = TrackSchema.parse(JSON.parse(text));
        upsert(parsed);
      } catch (err) {
        alert(`Import failed: ${(err as Error).message}`);
      }
    });
    e.target.value = "";
  }

  function updateMixer<P extends "piano" | "bass" | "drums">(
    part: P,
    patch: Partial<Settings["mixer"][P]>,
  ) {
    setSettings({
      ...settings,
      mixer: { ...settings.mixer, [part]: { ...settings.mixer[part], ...patch } },
    });
  }

  return (
    <aside className="sidebar">
      <h3 style={{ marginTop: 0 }}>Library</h3>
      <div>
        {library.map((t) => (
          <div
            key={t.id}
            className={`library-item ${t.id === currentId ? "current" : ""}`}
            onClick={() => select(t.id)}
            tabIndex={0}
            onKeyDown={(e) => e.key === "Enter" && select(t.id)}
          >
            <span>{t.title}</span>
            <button
              className="del"
              aria-label={`Delete ${t.title}`}
              onClick={(e) => {
                e.stopPropagation();
                if (confirm(`Delete "${t.title}"?`)) del(t.id);
              }}
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
        <button onClick={() => upsert(newBlankTrack())}>+ New</button>
        <label className="button" style={{ display: "inline-block" }}>
          <input
            type="file"
            accept="application/json"
            style={{ display: "none" }}
            onChange={handleImport}
          />
          <button onClick={(e) => (e.currentTarget.previousSibling as HTMLInputElement).click()}>
            Import
          </button>
        </label>
      </div>

      <h3 style={{ marginTop: 24 }}>Settings</h3>
      <div className="field">
        <label htmlFor="apikey">Anthropic API key</label>
        <input
          id="apikey"
          type="password"
          value={settings.apiKey}
          onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })}
          placeholder="sk-ant-..."
        />
        <small style={{ color: "var(--muted)" }}>
          Stored in localStorage. Sent only to api.anthropic.com.
        </small>
        {settings.apiKey && (
          <button
            style={{ marginTop: 4 }}
            onClick={() => setSettings({ ...settings, apiKey: "" })}
          >
            Forget key
          </button>
        )}
      </div>
      <div className="field">
        <label htmlFor="model">Model</label>
        <select
          id="model"
          value={settings.model}
          onChange={(e) => setSettings({ ...settings, model: e.target.value })}
        >
          <option value="claude-sonnet-4-6">Sonnet 4.6 (default)</option>
          <option value="claude-opus-4-7">Opus 4.7</option>
          <option value="claude-haiku-4-5-20251001">Haiku 4.5</option>
        </select>
      </div>

      <h3 style={{ marginTop: 24 }}>Mixer</h3>
      <div className="mixer">
        {(["piano", "bass", "drums"] as const).map((p) => (
          <>
            <span key={`${p}-l`}>{p}</span>
            <input
              key={`${p}-v`}
              type="range"
              min={-30}
              max={6}
              value={settings.mixer[p].volumeDb}
              onChange={(e) => updateMixer(p, { volumeDb: Number(e.target.value) })}
              aria-label={`${p} volume`}
            />
            <button
              key={`${p}-m`}
              onClick={() => updateMixer(p, { muted: !settings.mixer[p].muted })}
              aria-pressed={settings.mixer[p].muted}
            >
              {settings.mixer[p].muted ? "unmute" : "mute"}
            </button>
          </>
        ))}
      </div>
    </aside>
  );
}
