<script>
  import { tick } from 'svelte';
  import Plus from 'lucide-svelte/icons/plus';
  import Trash from 'lucide-svelte/icons/trash';
  import ReorderHandle from './ReorderHandle.svelte';
  import { reorder as reorderList } from './reorder.js';
  import Eye from 'lucide-svelte/icons/eye';
  import Type from 'lucide-svelte/icons/type';
  import Layers from 'lucide-svelte/icons/layers';
  import Heading from 'lucide-svelte/icons/heading';
  import Captions from 'lucide-svelte/icons/captions';
  import { reorderCardStyles } from '../../lib/lettering.js';
  import { hasTitle } from '../../lib/choreography.js';
  import { optionsOf } from '../../lib/layout-options.js';
  import { cardLimit, layerLimit } from '../../lib/kinetic.js';
  export let slide,
    active,
    onChange,
    onSelect,
    ink,
    kinetic,
    index,
    title,
    caption,
    onHide,
    onClear;
  $: cards = kinetic ? slide.textCards || [] : [];
  $: layers = slide.textLayers || [];
  function items(cards, layers, title, caption, index) {
    const rows = [];
    if (cards.length)
      rows.push({
        key: 'cards',
        icon: Layers,
        text: 'All cards',
        label: 'All cards',
      });
    cards.forEach((text, i) =>
      rows.push({
        key: 'card' + i,
        i,
        text,
        kind: 'card',
        label: 'Edit card ' + (i + 1),
      }),
    );
    if (title !== null)
      rows.push({
        key: 'title',
        icon: Heading,
        text: title || 'Add title',
        i: index,
        label: title ? 'Edit title' : 'Add title',
      });
    if (caption)
      rows.push({
        key: 'caption',
        icon: Captions,
        text: caption.label || 'Add photo text',
        i: index,
        label: 'Edit photo text',
      });
    layers.forEach(({ text }, i) =>
      rows.push({
        key: 'layer' + i,
        icon: Type,
        i,
        text,
        kind: 'layer',
        label: 'Edit text layer ' + (i + 1),
      }),
    );
    return rows;
  }
  $: rows = items(cards, layers, title, caption, index);
  let list,
    announcement = '';
  async function move(i, to, focus, kind) {
    const entries = kind === 'card' ? cards : layers;
    if (to < 0 || to >= entries.length || i === to) return;
    reorder({ i, kind }, to);
    announcement = 'Moved ' + kind + ' ' + (i + 1) + ' to position ' + (to + 1);
    await tick();
    reveal(kind + to);
    if (focus)
      list
        ?.querySelector('[data-item="' + kind + to + '"] .handle')
        ?.focus({ preventScroll: true });
  }
  function reveal(key) {
    const container = list;
    const row = container?.querySelector('[data-item="' + key + '"]');
    if (!row) return;
    const pinned =
      container.querySelector('[data-item="cards"]')?.offsetHeight ?? 0;
    if (key === 'cards') return;
    if (row.offsetTop < container.scrollTop + pinned)
      container.scrollTop = row.offsetTop - pinned;
    else if (
      row.offsetTop + row.offsetHeight >
      container.scrollTop + container.clientHeight
    )
      container.scrollTop =
        row.offsetTop + row.offsetHeight - container.clientHeight;
  }
  $: if (list && active) tick().then(() => reveal(active));

  async function add(card) {
    const i = card ? cards.length : layers.length;
    if (card) slide.textCards = [...cards, 'New card'];
    else {
      const taken = layers.map((l) => l.y);
      if (hasTitle(slide)) taken.push(optionsOf(slide).titleY || 0);
      const y =
        [0, 165, -165, 330, -330, 495, -495].find((v) =>
          taken.every((old) => Math.abs(v - old) > 125),
        ) ?? 0;
      slide.textLayers = [
        ...layers,
        {
          text: 'New text',
          // Newly added layers don't inherit the old slide-wide animation.
          ...(slide.typeMotion ? { typeMotion: 'none' } : {}),
          ink,
          typeface: slide.typeface || 'dm',
          size: 55,
          x: i > 6 ? (i % 2 ? -250 : 250) : 0,
          y,
        },
      ];
    }
    onChange();
    await tick();
    onSelect((card ? 'card' : 'layer') + i, i);
  }

  // Use the same permutation for the text and its per-card appearance.
  function reorder({ kind, i }, to) {
    const card = kind === 'card';
    const entries = card ? cards : layers;
    const order = entries.map((_, j) => j);
    if (to == null) order.splice(i, 1);
    else order.splice(to, 0, ...order.splice(i, 1));
    if (card) reorderCardStyles(slide, order);
    slide[card ? 'textCards' : 'textLayers'] = order.map((j) => entries[j]);
    if (to != null) onSelect(kind + to, to, false);
    else if (active.startsWith(kind) && active !== 'cards') {
      const next = order.indexOf(Number(active.slice(kind.length)));
      onSelect(next < 0 ? '' : kind + next, next, false);
    }
    onChange();
  }
</script>

<header>
  <h3>Text</h3>
  {#if kinetic}
    <button
      class="quiet"
      aria-label="Add card"
      disabled={cards.length >= cardLimit}
      on:click={() => add(true)}
    >
      <Plus size={14} />Card
    </button>
  {/if}
  <button
    class="quiet"
    aria-label="Add text"
    title="Add a separate text layer"
    disabled={layers.length >= layerLimit}
    on:click={() => add(false)}
  >
    <Plus size={14} />{kinetic ? 'Layer' : 'Add text'}
  </button>
</header>
{#if rows.length}
  <div
    class="list"
    use:reorderList={{ move }}
    role="group"
    aria-label="Text on slide"
    bind:this={list}
  >
    {#each rows as row (row.key)}
      {@const count = row.kind === 'card' ? cards.length : layers.length}
      <div
        class="row"
        data-item={row.key}
        data-reorder={row.kind}
        data-row={row.kind ? row.i : undefined}
        draggable={!!row.kind && count > 1}
        class:active={active === row.key}
      >
        {#if row.kind}
          <ReorderHandle
            label={row.kind + ' ' + (row.i + 1)}
            disabled={count < 2}
          />
        {/if}
        <button
          class="pick"
          aria-label={row.label}
          aria-pressed={active === row.key}
          title={row.label +
            (row.text && row.key !== 'cards' ? ' — ' + row.text : '')}
          on:click={() => onSelect(row.key, row.i, row.key !== 'cards')}
        >
          <span class="icon">
            {#if row.icon}<svelte:component
                this={row.icon}
                size={15}
              />{:else}{String(row.i + 1).padStart(2, '0')}{/if}
          </span>
          <span class="copy">{row.text || 'Empty'}</span>
          {#if row.key === 'caption'}<small>Photo {row.i + 1}</small>{/if}
        </button>
        <div class="tools">
          {#if row.kind}
            <button
              aria-label={'Remove ' + row.kind + ' ' + (row.i + 1)}
              title="Remove"
              disabled={row.kind === 'card' && count === 1}
              on:click={() => reorder(row, null)}
            >
              <Trash size={14} />
            </button>
          {:else if row.key === 'title' && hasTitle(slide)}
            <button
              aria-label="Hide title"
              title="Hide title"
              on:click={onHide}
            >
              <Eye size={15} />
            </button>
          {:else if row.key === 'caption' && caption.label}
            <button
              aria-label="Clear photo text"
              title="Clear photo text"
              on:click={onClear}
            >
              <Trash size={14} />
            </button>
          {/if}
        </div>
      </div>
    {/each}
  </div>
  <span class="sr-only" aria-live="polite">{announcement}</span>
{/if}

<style>
  header,
  .row,
  button,
  .tools,
  .icon {
    display: flex;
    align-items: center;
  }
  header {
    gap: 7px;
    margin: 0 0 12px;
  }
  h3 {
    font: var(--heading);
    margin: 0 auto 0 0;
  }
  header button {
    font: var(--control);
    gap: 5px;
    height: 32px;
    padding: 0 9px;
    border-radius: var(--radius);
  }
  .list {
    position: relative;
    max-height: clamp(150px, 28vh, 295px);
    max-height: clamp(180px, round(nearest, 28vh, 36px), 288px);
    overflow: auto;
    scrollbar-width: thin;
    margin-bottom: 12px;
  }
  .list:has([data-item='cards']) {
    scroll-padding-top: 36px;
  }
  .row {
    border-radius: var(--radius);
    padding: 0 3px;
    min-height: 36px;
  }
  .row[data-item='cards'] {
    position: sticky;
    z-index: 1;
    top: 0;
    background: var(--paper);
  }
  .row[data-item='cards']:is(:hover, .active),
  .row:hover,
  .active {
    background: var(--surface);
  }
  .active {
    box-shadow: inset 2px 0 var(--ink);
  }
  .row button {
    font: var(--control);
    padding: 0;
    border: 0;
    background: none;
    min-width: 0;
    color: var(--ink);
    justify-content: center;
  }
  .row .pick {
    flex: 1;
    height: 36px;
    justify-content: flex-start;
    gap: 10px;
    padding: 0 7px;
  }
  [draggable='true'] .pick {
    cursor: grab;
    user-select: none;
  }
  [draggable='true'] .pick:active {
    cursor: grabbing;
  }
  .pick:focus-visible {
    outline-offset: -2px;
  }
  small,
  .icon {
    font: var(--caption);
    color: var(--muted);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  small {
    margin-left: auto;
  }
  .active .icon {
    color: var(--ink);
  }
  .icon {
    width: 18px;
    flex: none;
    justify-content: center;
  }
  .copy {
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
  }
  .tools button {
    width: 29px;
    height: 29px;
  }
  .tools button:hover:enabled {
    background: var(--paper);
    box-shadow: inset 0 0 0 1px var(--edge);
  }
  @media (hover: hover) {
    .row:not(.active, :hover, :focus-within) .tools {
      opacity: 0;
    }
  }
</style>
