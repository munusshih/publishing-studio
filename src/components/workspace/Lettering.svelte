<script>
  import FontPicker from './FontPicker.svelte';
  export let target;
  import { typeColor } from '../../lib/lettering.js';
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
  <FontPicker
    name={name === 'Text' ? 'Typeface' : name + ' typeface'}
    {target}
    value={value.typeface || 'sans'}
    template={!italic}
    onPick={(typeface) => onPatch({ typeface })}
  />
  <slot />
  <div class="tool-field">
    Color
    <Ink
      name={name + ' color'}
      value={value.ink}
      onValue={(ink) => onPatch({ ink })}
    />
  </div>
  <div class="modes tool-choices" role="group" aria-label={name + ' treatment'}>
    {#each choices as [id, label]}
      <button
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
      <div class="tool-field">
        Stroke color <Ink
          name={name + ' stroke color'}
          value={stroke}
          onValue={(stroke) => onPatch({ stroke })}
        />
      </div>
    {:else if mode === 'alternate'}
      <div class="tool-field">
        Outline color <Ink
          name={name + ' outline color'}
          value={value.edge || value.ink}
          onValue={(edge) => onPatch({ edge })}
        />
      </div>
      {#if value.weight || value.edge}
        <button
          class="tool-action"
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

  .modes {
    margin: 5px 0 4px;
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
  @container (max-width:285px) {
    .modes button span {
      display: none;
    }
  }
</style>
