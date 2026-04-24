<script lang="ts">
  import { settings, currentTrack, upsertTrack } from "../state/store";
  import { generateTrack, editTrack } from "../llm/client";

  let prompt = $state("");
  let busy = $state(false);
  let error = $state<string | null>(null);
  let usage = $state<{ input: number; output: number } | null>(null);

  async function run(mode: "generate" | "edit") {
    if (!prompt.trim()) return;
    if (!$settings.apiKey) {
      error = "Set your API key in the sidebar first.";
      return;
    }
    busy = true;
    error = null;
    usage = null;
    const t = $currentTrack;
    const result =
      mode === "edit" && t
        ? await editTrack($settings.apiKey, $settings.model, prompt, t)
        : await generateTrack($settings.apiKey, $settings.model, prompt);
    busy = false;
    if (result.ok) {
      upsertTrack(result.track);
      usage = result.usage;
      prompt = "";
    } else {
      error = result.error;
    }
  }
</script>

<div>
  {#if error}
    <div class="error-banner">Claude error: {error}</div>
  {/if}
  {#if usage}
    <div style="color: var(--muted); font-size: 12px; margin-bottom: 6px">
      tokens: {usage.input} in / {usage.output} out
    </div>
  {/if}
  <div class="gen-row">
    <textarea
      bind:value={prompt}
      placeholder="e.g. a 32-bar AABA medium swing in Bb with a Rhythm Changes bridge"
      aria-label="Prompt for Claude"
    ></textarea>
    <button onclick={() => run("generate")} disabled={busy} class="primary">
      {busy ? "..." : "Generate"}
    </button>
    <button onclick={() => run("edit")} disabled={busy}>Edit current</button>
  </div>
</div>
