<script lang="ts">
  import { onMount } from "svelte";
  import { library, upsertTrack, newBlankTrack, currentTrack, status } from "../state/store";
  import { decodeShareLink } from "../state/persist";
  import Header from "./Header.svelte";
  import Sidebar from "./Sidebar.svelte";
  import Chart from "./Chart.svelte";
  import GeneratePanel from "./GeneratePanel.svelte";

  let importNotice = $state<string | null>(null);

  onMount(() => {
    if ($library.length === 0) upsertTrack(newBlankTrack());

    const hash = window.location.hash;
    if (hash.startsWith("#t=")) {
      const payload = hash.slice(3);
      try {
        const t = decodeShareLink(payload);
        if (confirm(`Import shared track "${t.title}" into your library?`)) {
          upsertTrack(t);
          importNotice = `Imported "${t.title}".`;
        }
        window.history.replaceState(null, "", window.location.pathname);
      } catch (e) {
        importNotice = `Failed to import shared link: ${(e as Error).message}`;
      }
    }

    const keyHandler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
      if (e.code === "Space") {
        e.preventDefault();
        if ($status === "playing") {
          window.dispatchEvent(new CustomEvent("transport:stop"));
        } else {
          window.dispatchEvent(new CustomEvent("transport:play"));
        }
      }
    };
    window.addEventListener("keydown", keyHandler);
    return () => window.removeEventListener("keydown", keyHandler);
  });
</script>

<div class="app">
  <Header />
  <Sidebar />
  <main class="chart-area">
    {#if importNotice}
      <div class="warn-banner">{importNotice}</div>
    {/if}
    {#if $currentTrack}
      <Chart track={$currentTrack} />
    {:else}
      <p>No track loaded.</p>
    {/if}
  </main>
  <footer class="footer">
    <GeneratePanel />
  </footer>
</div>
