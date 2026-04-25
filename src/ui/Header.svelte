<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import {
    currentTrack,
    updateCurrentTrack,
    status,
    playhead,
    settings,
  } from "../state/store";
  import type { Style, TimeSig } from "../llm/schema";
  import * as engine from "../audio/engine";
  import { encodeShareLink } from "../state/persist";
  import HelpDialog from "./HelpDialog.svelte";

  let helpOpen = $state(false);

  onMount(() => {
    engine.setPlayheadCallback((p) => playhead.set(p));
  });
  onDestroy(() => engine.setPlayheadCallback(null));

  async function doPlay() {
    const t = $currentTrack;
    if (!t) return;
    const s = $settings;
    engine.setMute("piano", s.mixer.piano.muted);
    engine.setMute("bass", s.mixer.bass.muted);
    engine.setMute("drums", s.mixer.drums.muted);
    engine.setVolume("piano", s.mixer.piano.volumeDb);
    engine.setVolume("bass", s.mixer.bass.volumeDb);
    engine.setVolume("drums", s.mixer.drums.volumeDb);
    engine.setVolume("master", s.mixer.master.volumeDb);
    engine.setRandomiseVariation(s.randomiseVariation);
    engine.loadTrack(t, true);
    await engine.start();
    status.set("playing");
  }

  function doStop() {
    engine.stop();
    status.set("stopped");
    playhead.set({ section: 0, bar: 0, beat: 0 });
  }

  onMount(() => {
    const onP = () => doPlay();
    const onS = () => doStop();
    window.addEventListener("transport:play", onP);
    window.addEventListener("transport:stop", onS);
    return () => {
      window.removeEventListener("transport:play", onP);
      window.removeEventListener("transport:stop", onS);
    };
  });

  function doShare() {
    if (!$currentTrack) return;
    const payload = encodeShareLink($currentTrack);
    const url = `${window.location.origin}${window.location.pathname}#t=${payload}`;
    navigator.clipboard.writeText(url).then(
      () => alert(`Share link copied (${url.length} chars).`),
      () => prompt("Copy this share link:", url),
    );
  }

  function doExport() {
    if (!$currentTrack) return;
    const blob = new Blob([JSON.stringify($currentTrack, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${$currentTrack.title}.changes.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
</script>

{#if $currentTrack}
  <header class="header">
    <input
      class="title-input"
      value={$currentTrack.title}
      oninput={(e) => updateCurrentTrack({ title: (e.currentTarget as HTMLInputElement).value })}
      aria-label="Track title"
    />
    <input
      placeholder="composer"
      value={$currentTrack.composer ?? ""}
      oninput={(e) => updateCurrentTrack({ composer: (e.currentTarget as HTMLInputElement).value })}
      style="width: 140px"
      aria-label="Composer"
    />
    <label>
      Key
      <input
        value={$currentTrack.key}
        oninput={(e) => updateCurrentTrack({ key: (e.currentTarget as HTMLInputElement).value })}
        style="width: 56px"
      />
    </label>
    <label>
      Tempo
      <input
        type="number"
        min="40"
        max="320"
        value={$currentTrack.tempoBpm}
        oninput={(e) => updateCurrentTrack({ tempoBpm: Number((e.currentTarget as HTMLInputElement).value) })}
        style="width: 70px"
      />
    </label>
    <label>
      Style
      <select
        value={$currentTrack.style}
        onchange={(e) => updateCurrentTrack({ style: (e.currentTarget as HTMLSelectElement).value as Style })}
      >
        <option value="swing">swing</option>
        <option value="bossa">bossa</option>
        <option value="ballad">ballad</option>
        <option value="latin">latin</option>
        <option value="funk">funk</option>
      </select>
    </label>
    <label>
      Time
      <select
        value={$currentTrack.timeSig.join("/")}
        onchange={(e) => {
          const [a, b] = (e.currentTarget as HTMLSelectElement).value.split("/").map(Number);
          updateCurrentTrack({ timeSig: [a, b] as TimeSig });
        }}
      >
        <option value="4/4">4/4</option>
        <option value="3/4">3/4</option>
      </select>
    </label>
    <div class="transport" style="margin-left: auto">
      {#if $status !== "playing"}
        <button class="primary" onclick={doPlay}>Play</button>
      {:else}
        <button onclick={doStop}>Stop</button>
      {/if}
      <button onclick={doShare}>Share</button>
      <button onclick={doExport}>Export</button>
      <button onclick={() => (helpOpen = true)} aria-label="Help" title="Help (chord syntax, shortcuts)">?</button>
    </div>
  </header>
{:else}
  <header class="header"></header>
{/if}

<HelpDialog open={helpOpen} onClose={() => (helpOpen = false)} />
