<script>
  import {
    hasTitle,
    typeColor,
    titleOf,
    withType,
  } from '../../lib/choreography.js';
  import {
    controlsFor,
    optionsOf,
    textControls,
    setOptions,
  } from '../../lib/layout-options.js';
  import { resolveAppearance } from '../../lib/appearance.js';
  import TextList from './TextList.svelte';
  import { textOnly } from '../../lib/kinetic.js';
  export let selectedType = '';
  $: kinetic = textOnly(slide);
  $: ink =
    slide.ink || typeColor(resolveAppearance(publication, slide).background);
  import ValueSlider from './ValueSlider.svelte';
  export let slide, publication, index, onChange, onType;
  $: o = optionsOf(slide);
  $: specs = controlsFor[slide.layout];
  $: standard = !withType(slide.layout);
  const placements = [
    ['Top', -460],
    ['Center', 0],
    ['Bottom', 460],
  ];
  function place(y) {
    const adding = !hasTitle(slide);
    set({ showTitle: 1, titleY: y || undefined, titleX: undefined });
    if (adding) onType('title', index);
  }
  $: caption =
    ['chapter', 'poster', 'folio', 'catalogue', 'proof', 'byline'].includes(
      slide.layout,
    ) && slide.materials[index];
  function set(patch) {
    setOptions(slide, patch);
    onChange();
  }
  function begin(key) {
    if (key === 'title' && !hasTitle(slide)) set({ showTitle: 1 });
    onType(key, index);
  }
</script>

<div class="type-controls">
  {#if kinetic}
    <TextList cards {slide} bind:selectedType {onChange} {onType} {ink} />
    <ValueSlider
      spec={textControls.titleSize}
      value={o.titleSize ?? 100}
      onValue={(v) => set({ titleSize: v })}
    />
    {#if o.titleX || o.titleY}<button
        class="plain"
        on:click={() => set({ titleX: undefined, titleY: undefined })}
      >
        Reset position
      </button>{/if}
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
            ? titleOf({ ...slide, projectTitle: publication.title })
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
    {#if hasTitle(slide)}
      <ValueSlider
        spec={textControls.titleSize}
        value={o.titleSize ?? 100}
        onValue={(v) => set({ titleSize: v })}
      />
      {#if specs.band}
        <ValueSlider
          spec={specs.band}
          value={o.band ?? specs.band.value}
          onValue={(v) => set({ band: v })}
        />
      {/if}
      {#if !standard && (o.titleX || o.titleY)}
        <button
          class="plain"
          on:click={() => set({ titleX: undefined, titleY: undefined })}
        >
          Reset position
        </button>{/if}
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
              onChange();
            }}
          >
            Clear
          </button>{/if}
      </div>
      {#if caption.label}
        <ValueSlider
          spec={textControls.captionSize}
          value={o.captionSize ?? 100}
          onValue={(v) => set({ captionSize: v })}
        />
        <button
          class="plain"
          disabled={!o.captionX && !o.captionY}
          on:click={() => set({ captionX: undefined, captionY: undefined })}
        >
          Reset caption position
        </button>
      {/if}
    {/if}
    {#if specs.count}
      <h3>Labels</h3>
      {#each ['count', 'arrow'] as key}
        {#if specs[key]}
          <label>
            {specs[key].label}
            <input
              type="checkbox"
              checked={!o[key]}
              on:change={(e) =>
                set({ [key]: e.currentTarget.checked ? undefined : 1 })}
            />
          </label>
        {/if}
      {/each}
    {/if}
  {/if}
  {#if kinetic || hasTitle(slide) || caption}
    <h3>
      {kinetic
        ? 'Card style'
        : caption
          ? 'Title and photo style'
          : 'Title style'}
    </h3>
    <label>
      Typeface
      <select
        style:font-family={slide.typeface === 'serif'
          ? 'Georgia,serif'
          : 'Arial,sans-serif'}
        style:font-style={slide.typeface === 'serif' ? 'italic' : 'normal'}
        value={slide.typeface || 'sans'}
        on:change={(e) => {
          slide.typeface = e.currentTarget.value;
          onChange();
        }}
      >
        <option value="sans">Grotesk</option><option value="serif">
          Serif italic
        </option>
      </select>
    </label>
    <label>
      Text color<span>
        {(
          slide.ink ||
          typeColor(resolveAppearance(publication, slide).background)
        ).toUpperCase()}<input
          type="color"
          value={slide.ink ||
            typeColor(resolveAppearance(publication, slide).background)}
          on:input={(e) => {
            slide.ink = e.currentTarget.value;
            onChange();
          }}
        />
      </span>
    </label>
    {#if !kinetic}<p>
        Click text to edit, drag to move. Shift + Enter adds a line.
      </p>{/if}
  {/if}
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
  input[type='checkbox'] {
    width: 16px;
    height: 16px;
    margin: 0;
    accent-color: var(--ink);
  }
  .edit,
  label {
    display: flex;
    align-items: center;
    gap: 12px;
    justify-content: space-between;
    margin-bottom: 10px;
  }
  label {
    min-height: var(--control-height);
    margin-bottom: 0;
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
  label span {
    display: flex;
    align-items: center;
    gap: 10px;
    font: var(--caption);
    font-variant-numeric: tabular-nums;
  }
  p {
    font: var(--caption);
    color: #535750;
  }
</style>
