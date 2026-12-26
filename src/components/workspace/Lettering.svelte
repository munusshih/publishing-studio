<script>
  import { typeColor, displayFaces } from '../../lib/lettering.js';
  import Ink from './Ink.svelte';
  import ValueSlider from './ValueSlider.svelte';
  export let value, onPatch;
  export let name = 'Text',
    mixed = false,
    italic = true;
  $: mode = value.mode || 'fill';
  $: choices = [
    ['fill', 'Fill'],
    ['outline', 'Outline'],
    ['both', 'Both'],
    ...(mixed ? [['alternate', 'Mixed']] : []),
  ];
  $: stroke = value.stroke || typeColor(value.ink);
</script>

<div class="letters" role="group" aria-label={name + ' style'}>
  <div class="face">
    <select
      aria-label={name === 'Text' ? 'Typeface' : name + ' typeface'}
      style:font-family={displayFaces[value.typeface] ||
        (value.typeface === 'serif'
          ? 'Georgia,serif'
          : value.typeface === 'mono'
            ? 'monospace'
            : 'Arial,sans-serif')}
      style:font-style={italic && value.typeface === 'serif'
        ? 'italic'
        : 'normal'}
      value={value.typeface || 'sans'}
      on:change={(e) => onPatch({ typeface: e.currentTarget.value })}
    >
      <option value="sans">Grotesk</option><option value="serif">
        {italic ? 'Serif italic' : 'Serif'}
      </option><option value="mono">Mono</option>
      {#if italic}{#each Object.entries(displayFaces) as [id, label]}<option
            value={id}
          >
            {label}
          </option>{/each}{/if}
    </select>
    <Ink
      name={name + ' color'}
      value={value.ink}
      onValue={(ink) => onPatch({ ink })}
    />
  </div>
  <div class="modes" role="group" aria-label={name + ' treatment'}>
    {#each choices as [id, label]}
      <button
        class:active={mode === id}
        aria-pressed={mode === id}
        aria-label={name + ' ' + label.toLowerCase()}
        title={id === 'alternate'
          ? 'Mix filled and outlined rows'
          : id === 'both'
            ? 'Fill with a stroke'
            : label}
        on:click={() => onPatch({ mode: id })}
      >
        <span aria-hidden="true" class={id}>
          A{#if id === 'alternate'}<i>a</i>{:else}a{/if}
        </span>{label}
      </button>
    {/each}
  </div>
  {#if mode !== 'fill'}
    <ValueSlider
      name={name + ' stroke width'}
      spec={{ label: 'Stroke width', min: 1, max: 24, unit: 'px' }}
      value={value.weight ?? 3}
      onValue={(weight) => onPatch({ weight })}
    />
    {#if mode === 'both'}
      <div class="stroke">
        Stroke color <Ink
          name={name + ' stroke color'}
          value={stroke}
          onValue={(stroke) => onPatch({ stroke })}
        />
      </div>
    {:else if mode === 'alternate'}
      <div class="stroke">
        Outline color <Ink
          name={name + ' outline color'}
          value={value.edge || value.ink}
          onValue={(edge) => onPatch({ edge })}
        />
      </div>
      {#if value.weight || value.edge}
        <button
          class="restore"
          on:click={() => onPatch({ weight: undefined, edge: undefined })}
        >
          Reset mixed style
        </button>
      {:else}<span class="note">
          Stroke width adapts to the type until adjusted.
        </span>{/if}
    {/if}
  {/if}
</div>

<style>
  .letters {
    font: var(--control);
    margin: 9px 0 0;
  }
  .face,
  .stroke,
  .modes {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .face {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .face select {
    width: 100%;
    min-width: 0;
  }
  .restore {
    display: block;
    margin: 4px 0;
    font: var(--caption);
    background: none;
    color: var(--ink);
    border: 0;
    text-decoration: underline;
    padding: 0;
  }
  .stroke {
    font: var(--control);
    justify-content: space-between;
    height: var(--control-height);
  }
  .modes {
    margin: 10px 0 6px;
    gap: 5px;
  }
  button {
    display: grid;
    justify-items: center;
    gap: 3px;
    flex: 1;
    min-width: 0;
    padding: 6px 0;
    color: var(--muted);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--paper);
    font: var(--caption);
  }
  button:hover,
  button.active {
    background: var(--surface);
    color: var(--ink);
    border-color: var(--ink);
  }
  button span {
    font:
      bold 20px/22px Arial,
      sans-serif;
    letter-spacing: -1px;
    color: var(--ink);
  }
  i {
    font-style: normal;
  }
  .outline,
  .alternate i {
    -webkit-text-stroke: 1px var(--ink);
    color: white;
  }
  .both {
    -webkit-text-stroke: 1px var(--ink);
    color: #aaa;
  }
  .note {
    font: var(--caption);
    color: var(--muted);
  }
</style>
