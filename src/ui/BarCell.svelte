<script lang="ts">
  import type { Bar } from "../llm/schema";
  import { parseChord } from "../audio/parseChord";

  let {
    bar,
    beatsInBar,
    isCurrent,
    onChange,
  }: {
    bar: Bar;
    beatsInBar: number;
    isCurrent: boolean;
    onChange: (b: Bar) => void;
  } = $props();

  let editing = $state(false);
  // svelte-ignore state_referenced_locally
  let text = $state(
    bar.chords
      .map((c) =>
        c.beats === beatsInBar / bar.chords.length ? c.symbol : `${c.symbol}:${c.beats}`,
      )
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
      editing = false;
      return;
    }
    const sum = chords.reduce((a, c) => a + c.beats, 0);
    if (Math.abs(sum - beatsInBar) > 1e-6) {
      chords[chords.length - 1].beats += beatsInBar - sum;
    }
    onChange({ ...bar, chords });
    editing = false;
  }
</script>

{#if editing}
  <div class="bar editing">
    <!-- svelte-ignore a11y_autofocus -->
    <input
      autofocus
      bind:value={text}
      onblur={commit}
      onkeydown={(e) => {
        if (e.key === "Enter") commit();
        if (e.key === "Escape") editing = false;
      }}
      aria-label="Edit bar chords"
    />
  </div>
{:else}
  <div
    class="bar {isCurrent ? 'current' : ''}"
    role="button"
    tabindex="0"
    onclick={() => (editing = true)}
    onkeydown={(e) => e.key === "Enter" && (editing = true)}
    title="Click or press Enter to edit"
  >
    {#each bar.chords as c, i (i)}
      {@const valid = parseChord(c.symbol) !== null}
      <span
        class="chord {valid ? '' : 'invalid'}"
        title={valid ? "" : "Unknown chord — plays as triad"}
      >
        {c.symbol}
      </span>
    {/each}
  </div>
{/if}
