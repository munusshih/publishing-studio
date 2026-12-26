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
  <label class="face">
    Font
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
  </label>
  <slot />
  <div class="stroke">
    Color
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
        </span>
        {label}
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
      {/if}
    {/if}
  {/if}
</div>

<style>
  .letters {
    container-type: inline-size;
    font: var(--control);
  }
  .face,
  .stroke,
  .modes,
  button {
    display: flex;
    align-items: center;
  }
  .face,
  .stroke {
    min-height: var(--control-height);
    justify-content: space-between;
  }
  .face select {
    width: var(--field-width);
    min-width: 0;
  }
  .modes {
    gap: 2px;
    margin: 5px 0 4px;
    background: var(--surface);
    padding: 3px;
    min-height: 36px;
    border-radius: var(--radius);
  }
  button {
    font: var(--caption);
    border-radius: var(--radius);
    border: 1px solid transparent;
    background: none;
    color: var(--ink);
    gap: 5px;
    padding: 0 3px;
    min-width: 0;
    height: 30px;
    flex: 1;
    justify-content: center;
  }
  button.active {
    border-color: var(--edge);
    background: var(--paper);
  }
  button:hover {
    background: var(--paper);
  }
  button span:first-child {
    font:
      bold 16px/1 Arial,
      sans-serif;
    letter-spacing: -1px;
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
    color: #898989;
  }
  .restore {
    margin-top: 5px;
    color: var(--muted);
    padding: 0;
    height: 24px;
  }
  .restore:hover {
    text-decoration: underline;
  }
  @container (max-width:285px) {
    .modes button span {
      display: none;
    }
  }
</style>
