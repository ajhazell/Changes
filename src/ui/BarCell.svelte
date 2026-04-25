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

  const invalidSymbols = $derived(
    bar.chords.filter((c) => parseChord(c.symbol) === null).map((c) => c.symbol),
  );

  function commit() {
    // Normalise whitespace around "/" so "C / D" is parsed as one slash chord
    // rather than three separate tokens.
    const normalised = text.replace(/\s*\/\s*/g, "/");
    const tokens = normalised.trim().split(/\s+/).filter(Boolean);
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
    <div class="bar-hint">
      <code>Cmaj7</code> · <code>Cmaj7 G7</code> (split evenly) ·
      <code>Cmaj7:3 A7:1</code> (explicit beats) ·
      <code>C/E</code> (slash chord)
    </div>
  </div>
{:else}
  <div
    class="bar {isCurrent ? 'current' : ''} {invalidSymbols.length > 0 ? 'has-invalid' : ''}"
    role="button"
    tabindex="0"
    onclick={() => (editing = true)}
    onkeydown={(e) => e.key === "Enter" && (editing = true)}
    title="Click or press Enter to edit"
  >
    <div class="chord-row">
      {#each bar.chords as c, i (i)}
        {@const valid = parseChord(c.symbol) !== null}
        <span
          class="chord {valid ? '' : 'invalid'}"
          title={valid ? "" : `"${c.symbol}" couldn't be parsed — plays as a major triad on the parsed root, if any`}
        >
          {c.symbol}
        </span>
      {/each}
    </div>
    {#if invalidSymbols.length > 0}
      <div class="bar-error" role="alert">
        ⚠ couldn't parse: {invalidSymbols.map((s) => `"${s}"`).join(", ")}
      </div>
    {/if}
  </div>
{/if}

<style>
  .bar { flex-direction: column; align-items: stretch; }
  .chord-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .bar.has-invalid { outline-color: var(--error); outline-style: dashed; outline-width: 1px; outline-offset: -1px; }
  .bar-error {
    margin-top: 6px;
    font-size: 11px;
    color: var(--error);
    line-height: 1.3;
  }
  .bar-hint {
    margin-top: 6px;
    font-size: 11px;
    color: var(--muted);
    line-height: 1.4;
  }
  .bar-hint code {
    background: rgba(255, 255, 255, 0.06);
    padding: 1px 4px;
    border-radius: 3px;
    font-size: 11px;
  }
</style>
