<script>
  import { Check, ChevronDown } from 'lucide-svelte';
  import { formats, sameSize, sizeError, ratioLabel } from '../../lib/size.js';
  export let size, panel, onToggle, onChange, disabled;
  const names = {
    feed: 'Post',
    story: 'Story',
    square: 'Square',
    wide: 'Widescreen',
    portrait: 'Portrait',
    landscape: 'Landscape',
    print: 'Tall photo',
    photo: 'Wide photo',
  };
  let width, height;
  $: issue = sizeError({ width, height });
  $: label = ratioLabel(size);
  function initFields() {
    width = size.width;
    height = size.height;
  }
  function choose(next) {
    if (disabled || sizeError(next)) return;
    panel.open = false;
    panel.querySelector('summary').focus();
    if (!sameSize(next, size)) onChange({ ...next });
  }
  const shape = ({ width, height }) =>
    'width:' +
    Math.round(16 * Math.min(1, width / height)) +
    'px;height:' +
    Math.round(16 * Math.min(1, height / width)) +
    'px';
</script>

<details bind:this={panel} inert={disabled} on:toggle={onToggle}>
  <summary
    on:click={initFields}
    aria-label="Canvas size"
    title={'Canvas size / ' + size.width + ' × ' + size.height}
  >
    <i style={shape(size)}></i>
    <span>{label.length > 5 ? 'Custom' : label}</span>
    <ChevronDown size={13} />
  </summary>
  <div class="menu" role="group" aria-label="Canvas sizes">
    <div class="heading">
      <strong>Canvas size</strong><small>All slides</small>
    </div>
    {#each Object.entries(formats) as [key, option], i}
      {@const active = sameSize(size, option)}
      <button
        class="preset"
        class:divide={i === 4}
        aria-pressed={active}
        aria-label={names[key] + ' ' + ratioLabel(option)}
        on:click={() => choose(option)}
      >
        <i style={shape(option)}></i><span>{names[key]}</span>
        <span>{ratioLabel(option)}</span><small>
          {option.width} × {option.height}
        </small>
        {#if active}<Check size={14} />{/if}
      </button>
    {/each}
    <form on:submit|preventDefault={() => choose({ width, height })}>
      <label for="canvas-width">Custom <small>px</small></label>
      <input
        type="number"
        id="canvas-width"
        aria-label="Width in pixels"
        min="320"
        max="2160"
        step="2"
        bind:value={width}
        required
      />
      <small>×</small>
      <input
        type="number"
        aria-label="Height in pixels"
        min="320"
        max="2160"
        step="2"
        bind:value={height}
        required
      />
      <button disabled={!!issue || sameSize(size, { width, height })}>
        Apply
      </button>
      {#if issue}<small class="issue" role="status">{issue}</small>{/if}
    </form>
  </div>
</details>

<style>
  details {
    position: relative;
    flex: none;
    margin: 0 6px 0 0;
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
  summary {
    display: flex;
    align-items: center;
    gap: 7px;
    cursor: pointer;
    height: 34px;
    font-size: 13px;
    color: var(--ink);
    padding: 0 9px;
    list-style: none;
    border-radius: var(--radius);
  }
  details > summary::before {
    content: none;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  i {
    display: block;
    border: 1.4px solid currentColor;
    border-radius: 1.5px;
    justify-self: center;
  }
  summary:hover,
  details[open] summary,
  .preset:hover {
    background: var(--surface);
  }
  .menu {
    position: absolute;
    z-index: 7;
    right: 0;
    top: calc(100% + 7px);
    padding: 6px;
    border: 1px solid #dadcd7;
    border-radius: var(--panel-radius);
    width: min(322px, calc(100vw - 20px));
    background: white;
    box-shadow: var(--panel-shadow);
    max-height: calc(100dvh - var(--bar) - 16px);
    overflow: auto;
  }
  .heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 6px 10px 10px;
  }
  strong {
    font-weight: 550;
  }
  small {
    font-size: 11px;
    color: #62645f;
  }
  .preset {
    display: grid;
    grid-template-columns: 20px 1fr 44px 80px 14px;
    gap: 6px;
    align-items: center;
    text-align: left;
    width: 100%;
    padding: 9px 8px;
    font-size: 13px;
    background: none;
    color: var(--ink);
    border: 0;
    border-radius: var(--radius);
  }
  .preset[aria-pressed='true'] {
    font-weight: 600;
    background: #ebede7;
  }
  .preset[aria-pressed='true']:hover {
    background: #e4e6df;
  }
  .divide {
    margin-top: 9px;
    position: relative;
  }
  .divide::before {
    content: '';
    position: absolute;
    inset: -5px 8px auto;
    border-top: 1px solid var(--line);
  }
  form {
    display: grid;
    grid-template-columns: 1fr 58px auto 58px auto;
    align-items: center;
    gap: 6px;
    border-top: 1px solid var(--line);
    margin: 5px 6px 0;
    padding: 12px 0 6px;
    font-size: 12px;
  }
  input {
    padding: 6px;
    border: 1px solid #c6cac2;
    border-radius: var(--radius);
    width: 100%;
    appearance: textfield;
  }
  input::-webkit-inner-spin-button {
    appearance: none;
  }
  form button {
    padding: 6px 9px;
  }
  .issue {
    grid-column: 1/-1;
    color: #953e27;
  }
  @media (max-width: 1080px) {
    .menu {
      right: auto;
      left: 50%;
      transform: translateX(-50%);
    }
  }
  @media (max-width: 800px) {
    details {
      position: static;
      margin: 0;
    }
    .menu {
      top: calc(100% + 4px);
    }
  }
  @media (max-width: 600px) {
    summary {
      gap: 3px;
      padding: 0 5px;
      font-size: 12px;
    }
    summary i {
      display: none;
    }
  }
  @media (max-width: 370px) {
    summary :global(svg) {
      display: none;
    }
    form {
      gap: 3px;
    }
    label small {
      display: none;
    }
  }
</style>
