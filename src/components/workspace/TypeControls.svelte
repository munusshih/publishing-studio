<script>
  import { studyTitles } from '../../lib/studies.js';
  import { hasTitle, titleOf, withType } from '../../lib/choreography.js';
  import {
    optionsOf,
    textControls,
    setOptions,
  } from '../../lib/layout-options.js';
  import { resolveAppearance } from '../../lib/appearance.js';
  import Lettering from './Lettering.svelte';
  import { details } from '../../lib/marks.js';
  import MarkControls from './MarkControls.svelte';
  import TextPosition from './TextPosition.svelte';
  import {
    letters,
    cardKey,
    setLetters,
    setTextFit,
    getTextFit,
    alternating,
  } from '../../lib/lettering.js';
  import TextList from './TextList.svelte';
  import { textOnly } from '../../lib/kinetic.js';
  export let selectedType = '';
  $: kinetic = textOnly(slide);
  $: base = resolveAppearance(publication, slide).background;
  $: card = cardKey(selectedType) ? selectedType : '';
  let single = false;
  $: single = !!card;
  $: role = kinetic
    ? single && card
      ? card
      : 'cards'
    : selectedType === 'caption' && caption
      ? 'caption'
      : hasTitle(slide)
        ? 'title'
        : 'caption';
  $: style = letters(slide, role, base);
  function patchStyle(patch) {
    setLetters(slide, role, patch);
    onChange();
  }
  function resetCard() {
    const copy = { ...slide.lettering };
    delete copy[card];
    slide.lettering = copy;
    onChange();
  }
  $: ink = letters(slide, kinetic ? 'cards' : 'title', base).ink;
  import ValueSlider from './ValueSlider.svelte';
  export let slide, publication, index, onChange, onType;
  $: o = optionsOf(slide);

  $: standard = !withType(slide.layout);
  const placements = [
    ['Top', -460],
    ['Center', 0],
    ['Bottom', 460],
  ];
  function place(y) {
    selectedType = 'title';
    const adding = !hasTitle(slide);
    set({ showTitle: 1, titleY: y || undefined, titleX: undefined });
    if (adding) onType('title', index);
  }
  $: caption =
    (studyTitles.has(slide.layout) ||
      ['chapter', 'poster', 'folio', 'catalogue', 'proof', 'byline'].includes(
        slide.layout,
      )) &&
    slide.materials[index];
  function set(patch) {
    setOptions(slide, patch);
    onChange();
  }
  function begin(key) {
    selectedType = key;
    if (key === 'title' && !hasTitle(slide)) set({ showTitle: 1 });
    onType(key, index);
  }
</script>

<div class="type-controls">
  {#if kinetic}
    <TextList cards {slide} bind:selectedType {onChange} {onType} {ink} />
  {:else}
    <TextList {slide} bind:selectedType {onChange} {onType} {ink} />
    <h3>{!hasTitle(slide) && standard ? 'Title placement' : 'Title'}</h3>
    {#if hasTitle(slide) || !standard}
      <div class="edit">
        <button
          class="quiet"
          aria-label={hasTitle(slide) ? 'Edit title' : 'Add title'}
          on:click={() => begin('title')}
        >
          {hasTitle(slide)
            ? titleOf({ ...slide, projectTitle: publication.title }) ||
              'Edit title'
            : '+ Add title'}
        </button>
        {#if hasTitle(slide)}<button
            class="plain"
            on:click={() => set({ showTitle: 0 })}
          >
            Hide
          </button>{/if}
      </div>
    {/if}
    {#if standard}
      <div class="placements" role="group" aria-label="Title placement">
        {#each placements as [label, y]}
          <button
            aria-pressed={hasTitle(slide) && (o.titleY || 0) === y && !o.titleX}
            on:click={() => place(y)}
            aria-label={'Title at ' + label.toLowerCase()}
          >
            <span
              aria-hidden="true"
              style:align-items={y < 0 ? 'start' : y > 0 ? 'end' : 'center'}
            >
              Aa
            </span>{label}
          </button>
        {/each}
      </div>
      {#if !hasTitle(slide)}<p>
          Choose a position to start typing on the canvas.
        </p>{/if}
    {/if}
    {#if caption}
      <h3>Photo text</h3>
      <label>
        Media<select
          value={index}
          on:change={(e) => {
            index = +e.currentTarget.value;
            begin('caption');
          }}
        >
          {#each slide.materials as mat, i}
            {#if mat}<option value={i}>
                {i + 1} / {publication.assets.find((a) => a.id === mat.assetId)
                  ?.originalName || 'Photo'}
              </option>{/if}
          {/each}
        </select>
      </label>
      <div class="edit">
        <button
          class="quiet"
          aria-label="Edit photo text"
          on:click={() => begin('caption')}
        >
          {caption.label || '+ Add photo text'}
        </button>
        {#if caption.label}<button
            class="plain"
            on:click={() => {
              delete slide.materials[index].label;
              delete slide.materials[index].labelFit;
              onChange();
            }}
          >
            Clear
          </button>{/if}
      </div>
    {/if}
  {/if}
  {#if (kinetic || hasTitle(slide) || caption) && !selectedType.startsWith('layer') && !details[slide.layout]?.includes(selectedType)}
    <section class="styling" data-focus={selectedType === role || !!card}>
      {#if kinetic && card}
        <div class="scope">
          <button aria-pressed={!single} on:click={() => (single = false)}>
            All cards
          </button>
          <button aria-pressed={single} on:click={() => (single = true)}>
            Card {Number(card.slice(4)) + 1}
          </button>
        </div>
      {:else if !kinetic && caption && hasTitle(slide)}
        <div class="scope">
          <button
            aria-pressed={role === 'title'}
            on:click={() => (selectedType = 'title')}
          >
            Title
          </button>
          <button
            aria-pressed={role === 'caption'}
            on:click={() => (selectedType = 'caption')}
          >
            Photo text
          </button>
        </div>
      {:else}
        <h3>
          {kinetic
            ? 'Card style'
            : role === 'caption'
              ? 'Photo text style'
              : 'Title style'}
        </h3>
      {/if}
      <Lettering
        value={style}
        mixed={alternating(slide.layout)}
        onPatch={patchStyle}
      />
      {#if role === 'cards' && slide.textCards?.some((_, i) => getTextFit(slide, 'card' + i, i)?.layout === slide.layout)}
        <button
          class="plain"
          on:click={() => {
            slide.textCards.forEach((_, i) => {
              const key = 'card' + i;
              if (getTextFit(slide, key, i)?.layout === slide.layout)
                setTextFit(slide, key, i, undefined);
            });
            onChange();
          }}
        >
          Auto-fit all cards
        </button>
      {:else if getTextFit(slide, role, index)?.layout === slide.layout}
        <button
          class="plain"
          on:click={() => {
            setTextFit(slide, role, index, undefined);
            onChange();
          }}
        >
          Auto-fit text
        </button>
      {/if}
      {#if cardKey(role)}
        <ValueSlider
          spec={{ label: 'Card size', min: 20, max: 220, unit: '%' }}
          value={style.scale ?? 100}
          onValue={(scale) => patchStyle({ scale })}
        />
        <TextPosition
          name="Card"
          x={style.x}
          y={style.y}
          onMove={(x, y) =>
            patchStyle({ x: x || undefined, y: y || undefined })}
        />
        {#if slide.lettering?.[role]}<button class="plain" on:click={resetCard}>
            Use group style
          </button>{/if}
      {:else}
        {@const position = role === 'caption' ? 'caption' : 'title'}
        <ValueSlider
          spec={textControls[position + 'Size']}
          value={o[position + 'Size'] ?? 100}
          onValue={(v) => set({ [position + 'Size']: v })}
        />
        <TextPosition
          name={kinetic ? 'Cards' : role === 'caption' ? 'Caption' : 'Title'}
          x={o[position + 'X']}
          y={o[position + 'Y']}
          onMove={(x, y) =>
            set({
              [position + 'X']: x || undefined,
              [position + 'Y']: y || undefined,
            })}
        />
      {/if}
    </section>
  {/if}
  <MarkControls
    {slide}
    bind:selectedType
    {onChange}
    {onType}
    {base}
    {index}
    title={publication.title}
  />
  {#if kinetic}<TextList
      {slide}
      bind:selectedType
      {onChange}
      {onType}
      {ink}
    />{/if}
</div>

<style>
  h3 {
    font: var(--heading);
    line-height: 28px;
    margin: 0 0 8px;
  }
  h3:not(:first-child) {
    margin-top: 18px;
    padding-top: 16px;
    border-top: 1px solid var(--line);
  }
  .styling {
    margin-top: 14px;
  }
  .scope {
    display: flex;
    gap: 3px;
    margin: 10px 0;
    background: var(--surface);
    padding: 3px;
    border-radius: var(--radius);
  }
  .scope button {
    flex: 1;
    padding: 6px 3px;
    background: none;
    border: 1px solid transparent;
    color: var(--muted);
    font: var(--control);
  }
  .scope button[aria-pressed='true'] {
    background: white;
    border-color: var(--edge);
    color: var(--ink);
  }
  .placements {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    margin: 16px 0 12px;
  }
  .placements button {
    font: var(--caption);
    border: 0;
    background: white;
    color: var(--muted);
    padding: 0;
  }
  .placements span {
    display: grid;
    justify-items: center;
    height: 76px;
    padding: 7px;
    margin-bottom: 5px;
    color: var(--ink);
    border: 1px solid var(--preview-edge);
    background: var(--surface);
    font: 600 19px/1 var(--font);
    letter-spacing: -0.05em;
  }
  .placements [aria-pressed='true'] span {
    outline: 2px solid var(--ink);
    outline-offset: 1px;
  }
  .placements [aria-pressed='true'] {
    color: var(--ink);
    font-weight: 600;
  }
  .placements button:hover span {
    border-color: var(--ink);
  }
  .edit {
    display: flex;
    align-items: center;
    gap: 12px;
    justify-content: space-between;
    margin-bottom: 10px;
  }
  .edit button.quiet {
    font: inherit;
    color: var(--ink);
    border: 1px solid var(--line);
    background: white;
    border-radius: 4px;
    padding: 5px 7px;
    min-width: 0;
    width: 55%;
    height: 30px;
  }
  .edit button.quiet {
    flex: 1;
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
    height: 36px;
    padding: 8px 10px;
  }
  .edit button.quiet:hover {
    border-color: var(--ink);
  }
  .plain {
    padding: 5px 0;
    background: none;
    border: none;
    color: var(--ink);
    font: var(--control);
  }
  p {
    font: var(--caption);
    color: #535750;
  }
</style>
