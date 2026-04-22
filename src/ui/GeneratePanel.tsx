import { useState } from "react";
import { useStore, currentTrack } from "../state/store";
import { generateTrack, editTrack } from "../llm/client";

export function GeneratePanel() {
  const settings = useStore((s) => s.settings);
  const upsert = useStore((s) => s.upsertTrack);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState<{ input: number; output: number } | null>(null);

  async function run(mode: "generate" | "edit") {
    if (!prompt.trim()) return;
    if (!settings.apiKey) {
      setError("Set your API key in the sidebar first.");
      return;
    }
    setBusy(true);
    setError(null);
    setUsage(null);
    const track = currentTrack();
    const result =
      mode === "edit" && track
        ? await editTrack(settings.apiKey, settings.model, prompt, track)
        : await generateTrack(settings.apiKey, settings.model, prompt);
    setBusy(false);
    if (result.ok) {
      upsert(result.track);
      setUsage(result.usage);
      setPrompt("");
    } else {
      setError(result.error);
    }
  }

  return (
    <div>
      {error && <div className="error-banner">Claude error: {error}</div>}
      {usage && (
        <div style={{ color: "var(--muted)", fontSize: 12, marginBottom: 6 }}>
          tokens: {usage.input} in / {usage.output} out
        </div>
      )}
      <div className="gen-row">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="e.g. a 32-bar AABA medium swing in Bb with a Rhythm Changes bridge"
          aria-label="Prompt for Claude"
        />
        <button onClick={() => run("generate")} disabled={busy} className="primary">
          {busy ? "..." : "Generate"}
        </button>
        <button onClick={() => run("edit")} disabled={busy}>
          Edit current
        </button>
      </div>
    </div>
  );
}
