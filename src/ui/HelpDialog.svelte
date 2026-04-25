<script lang="ts">
  let { open, onClose }: { open: boolean; onClose: () => void } = $props();

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") onClose();
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
  <div
    class="backdrop"
    role="dialog"
    aria-modal="true"
    aria-labelledby="help-title"
    onclick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    onkeydown={(e) => e.key === "Escape" && onClose()}
    tabindex="-1"
  >
    <div class="dialog" role="document">
      <div class="header-row">
        <h2 id="help-title">Help</h2>
        <button onclick={onClose} aria-label="Close help">×</button>
      </div>

      <h3>Editing chords</h3>
      <p>Click any bar (or focus and press <kbd>Enter</kbd>) to edit it.
      Type one or more chord symbols separated by spaces:</p>
      <ul>
        <li><code>Cmaj7</code> — one chord for the whole bar.</li>
        <li><code>Cmaj7 G7</code> — two chords, splitting the bar evenly
        (2 beats each in 4/4).</li>
        <li><code>Cmaj7:3 A7:1</code> — explicit beats per chord. The
        numbers must sum to the time signature; if they don't, the last
        chord is padded or trimmed.</li>
        <li><code>Cmaj7 G7 Am F</code> — four chords in a 4/4 bar
        (1 beat each).</li>
      </ul>
      <p>Press <kbd>Enter</kbd> to commit, <kbd>Esc</kbd> to cancel.</p>

      <h3>Slash chords</h3>
      <p>Append <code>/&lt;note&gt;</code> to put a different note in the
      bass. Spaces around the slash are tolerated:</p>
      <ul>
        <li><code>C/E</code>, <code>D/F#</code>, <code>Bbm7b5/Eb</code>,
        <code>G7/B</code></li>
        <li><code>C / E</code> — also fine; spaces are stripped.</li>
      </ul>

      <h3>Chord symbol grammar</h3>
      <table>
        <tbody>
          <tr><th>Roots</th><td><code>A</code>–<code>G</code> with optional <code>#</code> or <code>b</code></td></tr>
          <tr><th>Qualities</th><td><code>maj</code>, <code>M</code>, <code>m</code>, <code>min</code>, <code>-</code>, <code>dim</code>, <code>°</code>, <code>m7b5</code>, <code>ø</code>, <code>aug</code>, <code>+</code>, <code>sus</code>, <code>sus2</code>, <code>sus4</code></td></tr>
          <tr><th>Extensions</th><td><code>6</code>, <code>7</code>, <code>9</code>, <code>11</code>, <code>13</code>, with <code>#</code> / <code>b</code> alterations (e.g. <code>7b9</code>, <code>7#11</code>, <code>13b9</code>)</td></tr>
          <tr><th>Slash bass</th><td>append <code>/&lt;note&gt;</code></td></tr>
        </tbody>
      </table>
      <p>Examples: <code>Cmaj7</code>, <code>Dm9</code>, <code>G7b9</code>,
      <code>F#m7b5</code>, <code>Bb13</code>, <code>Ab/Eb</code>,
      <code>C7sus</code>, <code>E°7</code>.</p>
      <p>If a symbol can't be parsed it shows in red with a warning under
      the bar; the engine falls back to a major triad on the parsed root.</p>

      <h3>Transport</h3>
      <ul>
        <li><kbd>Space</kbd> — play / stop (when no input is focused).</li>
        <li><strong>Play</strong> always loops the entire chart. Audio
        starts on the first user gesture (browser policy).</li>
      </ul>

      <h3>Generating with Claude</h3>
      <p>Paste your Anthropic API key in the sidebar. The key is stored in
      <code>localStorage</code> and sent only to <code>api.anthropic.com</code>.
      Then type a prompt at the bottom (e.g. <em>"a 32-bar AABA medium swing
      in Bb with a Rhythm Changes bridge"</em>) and click
      <strong>Generate</strong>, or <strong>Edit current</strong> to modify
      the loaded track.</p>

      <h3>Sharing</h3>
      <p><strong>Share</strong> copies a link with the entire track encoded
      in the URL hash. Anyone opening it gets a one-click prompt to import.
      <strong>Export</strong> downloads the track as JSON; <strong>Import</strong>
      in the sidebar reads it back.</p>
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 100;
    padding: 16px;
  }
  .dialog {
    background: var(--panel);
    border: 1px solid #2a2e36;
    border-radius: 10px;
    max-width: 720px;
    width: 100%;
    max-height: 90vh;
    overflow-y: auto;
    padding: 24px 28px;
    box-shadow: 0 12px 48px rgba(0, 0, 0, 0.5);
  }
  .header-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;
  }
  .header-row h2 { margin: 0; font-size: 22px; }
  .header-row button {
    font-size: 22px;
    padding: 0 10px;
    line-height: 1;
  }
  h3 { margin-top: 20px; margin-bottom: 8px; font-size: 14px; color: var(--accent); text-transform: uppercase; letter-spacing: 0.04em; }
  p, li { line-height: 1.5; }
  code {
    background: rgba(255, 255, 255, 0.08);
    padding: 1px 5px;
    border-radius: 3px;
    font-size: 0.9em;
  }
  kbd {
    background: var(--panel-2);
    border: 1px solid #3a3f48;
    border-bottom-width: 2px;
    border-radius: 4px;
    padding: 1px 6px;
    font-size: 0.85em;
    font-family: inherit;
  }
  table { border-collapse: collapse; margin: 8px 0; }
  th, td { text-align: left; padding: 4px 12px 4px 0; vertical-align: top; }
  th { color: var(--muted); font-weight: 500; white-space: nowrap; }
  ul { margin: 6px 0 12px 20px; padding: 0; }
  li { margin: 3px 0; }
</style>
