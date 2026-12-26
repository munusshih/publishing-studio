<script>
  import { tick } from 'svelte';
  import Plus from 'lucide-svelte/icons/plus';
  import Trash from 'lucide-svelte/icons/trash-2';
  import ArrowUp from 'lucide-svelte/icons/arrow-up';
  import ArrowDown from 'lucide-svelte/icons/arrow-down';
  import Type from 'lucide-svelte/icons/type';
  import Lettering from './Lettering.svelte';
  import TextPosition from './TextPosition.svelte';
  import { reorderCardStyles } from '../../lib/lettering.js';
  import { hasTitle } from '../../lib/choreography.js';
  import { optionsOf } from '../../lib/layout-options.js';
  import { cardLimit, layerLimit } from '../../lib/kinetic.js';
  import { textControls } from '../../lib/layout-options.js';
  import ValueSlider from './ValueSlider.svelte';
  export let slide, selectedType, onChange, onType, ink;
  export let cards = false;
  $: prefix = cards ? 'card' : 'layer';
  $: field = cards ? 'textCards' : 'textLayers';
  $: entries = slide[field] || [];
  $: selected = selectedType.startsWith(prefix)
    ? Number(selectedType.slice(prefix.length))
    : -1;
  $: current = entries[selected];

  async function edit(i) {
    selectedType = prefix + i;
    await tick();
    onType(selectedType, i);
  }
  function add() {
    const i = entries.length;
    const taken = (slide.textLayers || []).map((l) => l.y);
    if (hasTitle(slide)) taken.push(optionsOf(slide).titleY || 0);
    const offset =
      [0, 165, -165, 330, -330, 495, -495].find((y) =>
        taken.every((old) => Math.abs(y - old) > 125),
      ) ?? 0;
    const layer = {
      text: 'New text',
      ink,
      typeface: slide.typeface || 'sans',
      size: 55,
      x: i > 6 ? (i % 2 ? -250 : 250) : 0,
      y: offset,
    };

    slide[field] = [...entries, cards ? 'New card' : layer];
    onChange();
    edit(i);
  }
  function remove(i) {
    if (cards)
      reorderCardStyles(
        slide,
        entries.map((_, j) => j).filter((j) => j !== i),
      );
    slide[field] = entries.filter((_, j) => i !== j);
    selectedType = '';
    onChange();
  }
  function shift(i, j) {
    if (cards)
      reorderCardStyles(
        slide,
        entries.map((_, k) => (k === i ? j : k === j ? i : k)),
      );
    const copy = entries.slice();
    [copy[i], copy[j]] = [copy[j], copy[i]];
    slide[field] = copy;
    selectedType = prefix + j;
    onChange();
  }
  function patch(changes) {
    slide.textLayers[selected] = { ...current, ...changes };
    onChange();
  }
</script>

<section class="text-list" class:cards>
  <header>
    <h3>{cards ? 'Text cards' : 'Text layers'}</h3>
    <button
      class="add quiet"
      disabled={entries.length >= (cards ? cardLimit : layerLimit)}
      on:click={add}
    >
      <Plus size={15} />{cards ? 'Add card' : 'Add text'}
    </button>
  </header>
  {#each entries as item, i}
    <div class="row" class:active={i === selected}>
      <button
        class="name"
        aria-label={'Edit ' + (cards ? 'card ' : 'text layer ') + (i + 1)}
        title="Edit on canvas"
        on:click={() => edit(i)}
      >
        {#if cards}<small>{String(i + 1).padStart(2, '0')}</small>{:else}<Type
            size={15}
          />{/if}
        <span
          style:font-family={item.typeface === 'serif' ? 'Georgia,serif' : null}
        >
          {(cards ? item : item.text) || 'Empty'}
        </span>
      </button>
      {#if entries.length > 1}
        <button
          disabled={!i}
          aria-label={'Move ' + prefix + ' ' + (i + 1) + ' up'}
          title={cards ? 'Play earlier' : 'Send backward'}
          on:click={() => shift(i, i - 1)}
        >
          <ArrowUp size={14} />
        </button>
        <button
          disabled={i === entries.length - 1}
          aria-label={'Move ' + prefix + ' ' + (i + 1) + ' down'}
          title={cards ? 'Play later' : 'Bring forward'}
          on:click={() => shift(i, i + 1)}
        >
          <ArrowDown size={14} />
        </button>
      {/if}
      <button
        disabled={cards && entries.length === 1}
        aria-label={'Remove ' + prefix + ' ' + (i + 1)}
        title="Remove"
        on:click={() => remove(i)}
      >
        <Trash size={14} />
      </button>
    </div>
  {/each}
  {#if !cards && current}
    <div data-focus="true">
      {#if current.fit}
        <button class="plain" on:click={() => patch({ fit: undefined })}>
          Auto-fit text
        </button>
      {/if}
      <Lettering name="Layer" value={current} onPatch={patch} />
      <ValueSlider
        spec={{ ...textControls.titleSize, label: 'Layer size' }}
        value={current.size}
        onValue={(size) => patch({ size })}
      />
      <TextPosition
        name="Layer"
        x={current.x}
        y={current.y}
        onMove={(x, y) => patch({ x, y })}
      />
    </div>
  {/if}
  {#if cards || entries.length}<p>
      {cards
        ? 'Drag a card to move it. Shift-drag moves all cards.'
        : 'Click to type or drag text on the canvas.'}
    </p>{/if}
</section>

<style>
  .text-list.cards:has(+ section[aria-label='Layout details']) {
    border-bottom: 0;
    padding-bottom: 0;
  }
  .text-list.cards {
    border-bottom: 1px solid var(--line);
    margin: 0 0 16px;
    padding-bottom: 12px;
  }
  .text-list:not(.cards):last-child {
    margin-top: 16px;
    padding-top: 16px;
    border-top: 1px solid var(--line);
  }
  header,
  .row,
  button {
    display: flex;
    align-items: center;
  }
  header {
    justify-content: space-between;
    margin-bottom: 9px;
  }
  h3 {
    margin: 0;
    font: var(--heading);
  }
  button {
    background: white;
    color: var(--ink);
    padding: 0;
    min-height: 32px;
    min-width: 29px;
    border: 0;
    font: var(--control);
    justify-content: center;
    gap: 6px;
  }
  button:hover:enabled,
  .active button {
    background: var(--surface);
  }
  button:disabled {
    color: #babcb8;
  }
  .add {
    padding: 0 9px;
    border: 1px solid var(--line);
    border-radius: 4px;
  }
  .row {
    margin: 0 0 5px;
    border: 1px solid var(--line);
    border-radius: 4px;
    overflow: hidden;
  }
  .active {
    border-color: var(--ink);
  }
  .name {
    flex: 1;
    min-width: 0;
    padding: 0 8px;
    justify-content: flex-start;
    gap: 10px;
  }
  .name :global(svg) {
    flex-shrink: 0;
  }
  .name span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  p,
  small {
    font: var(--caption);
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  p {
    margin: 9px 0 2px;
  }
</style>
