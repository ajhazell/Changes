<script lang="ts">
  import {
    library,
    currentId,
    selectTrack,
    upsertTrack,
    deleteTrack,
    newBlankTrack,
    settings,
  } from "../state/store";
  import { TrackSchema } from "../llm/schema";
  import type { Settings } from "../state/persist";

  let fileInput: HTMLInputElement;

  async function handleImport(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const text = await file.text();
    try {
      const parsed = TrackSchema.parse(JSON.parse(text));
      upsertTrack(parsed);
    } catch (err) {
      alert(`Import failed: ${(err as Error).message}`);
    }
    input.value = "";
  }

  function updateMixer<P extends "piano" | "bass" | "drums">(
    part: P,
    patch: Partial<Settings["mixer"][P]>,
  ) {
    settings.update((s) => ({
      ...s,
      mixer: { ...s.mixer, [part]: { ...s.mixer[part], ...patch } },
    }));
  }
</script>

<aside class="sidebar">
  <h3 style="margin-top: 0">Library</h3>
  <div>
    {#each $library as t (t.id)}
      <div
        class="library-item {t.id === $currentId ? 'current' : ''}"
        role="button"
        tabindex="0"
        onclick={() => selectTrack(t.id)}
        onkeydown={(e) => e.key === "Enter" && selectTrack(t.id)}
      >
        <span>{t.title}</span>
        <button
          class="del"
          aria-label={`Delete ${t.title}`}
          onclick={(e) => {
            e.stopPropagation();
            if (confirm(`Delete "${t.title}"?`)) deleteTrack(t.id);
          }}
        >
          ×
        </button>
      </div>
    {/each}
  </div>
  <div style="display: flex; gap: 6px; margin-top: 8px">
    <button onclick={() => upsertTrack(newBlankTrack())}>+ New</button>
    <input
      bind:this={fileInput}
      type="file"
      accept="application/json"
      style="display: none"
      onchange={handleImport}
    />
    <button onclick={() => fileInput.click()}>Import</button>
  </div>

  <h3 style="margin-top: 24px">Settings</h3>
  <div class="field">
    <label for="apikey">Anthropic API key</label>
    <input
      id="apikey"
      type="password"
      value={$settings.apiKey}
      oninput={(e) => settings.update((s) => ({ ...s, apiKey: (e.currentTarget as HTMLInputElement).value }))}
      placeholder="sk-ant-..."
    />
    <small style="color: var(--muted)">
      Stored in localStorage. Sent only to api.anthropic.com.
    </small>
    {#if $settings.apiKey}
      <button
        style="margin-top: 4px"
        onclick={() => settings.update((s) => ({ ...s, apiKey: "" }))}
      >
        Forget key
      </button>
    {/if}
  </div>
  <div class="field">
    <label for="model">Model</label>
    <select
      id="model"
      value={$settings.model}
      onchange={(e) => settings.update((s) => ({ ...s, model: (e.currentTarget as HTMLSelectElement).value }))}
    >
      <option value="claude-sonnet-4-6">Sonnet 4.6 (default)</option>
      <option value="claude-opus-4-7">Opus 4.7</option>
      <option value="claude-haiku-4-5-20251001">Haiku 4.5</option>
    </select>
  </div>

  <div class="field">
    <label style="display: flex; gap: 6px; align-items: center; cursor: pointer">
      <input
        type="checkbox"
        checked={$settings.randomiseVariation}
        onchange={(e) => settings.update((s) => ({ ...s, randomiseVariation: (e.currentTarget as HTMLInputElement).checked }))}
      />
      <span>Randomise variation</span>
    </label>
    <small style="color: var(--muted)">
      Off: same chart plays the same way every time. On: comping, walking
      bass, and pattern choices vary each play-through.
    </small>
  </div>

  <h3 style="margin-top: 24px">Mixer</h3>
  <div class="mixer">
    {#each ["piano", "bass", "drums"] as const as p (p)}
      <span>{p}</span>
      <input
        type="range"
        min="-30"
        max="6"
        value={$settings.mixer[p].volumeDb}
        oninput={(e) => updateMixer(p, { volumeDb: Number((e.currentTarget as HTMLInputElement).value) })}
        aria-label={`${p} volume`}
      />
      <button
        onclick={() => updateMixer(p, { muted: !$settings.mixer[p].muted })}
        aria-pressed={$settings.mixer[p].muted}
      >
        {$settings.mixer[p].muted ? "unmute" : "mute"}
      </button>
    {/each}
  </div>
</aside>
