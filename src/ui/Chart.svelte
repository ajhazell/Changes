<script lang="ts">
  import type { Track, Bar } from "../llm/schema";
  import { playhead, updateCurrentTrack } from "../state/store";
  import BarCell from "./BarCell.svelte";

  let { track }: { track: Track } = $props();

  const beatsInBar = $derived(track.timeSig[0]);

  function setBars(sectionIdx: number, bars: Bar[]) {
    const sections = track.sections.map((s, i) =>
      i === sectionIdx ? { ...s, bars } : s,
    );
    updateCurrentTrack({ sections });
  }
</script>

<div>
  {#each track.sections as section, si (section.id)}
    <div class="section">
      <div class="section-label">{section.label} · ×{section.repeats}</div>
      <div class="bars">
        {#each section.bars as bar, bi (bar.id)}
          <BarCell
            {bar}
            {beatsInBar}
            isCurrent={si === $playhead.section && bi === $playhead.bar}
            onChange={(updated: Bar) => {
              const next = section.bars.map((b, i) => (i === bi ? updated : b));
              setBars(si, next);
            }}
          />
        {/each}
      </div>
    </div>
  {/each}
</div>
