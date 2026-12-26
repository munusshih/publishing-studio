<script>
  import { hasTitle, typeColor, titleOf } from '../../lib/choreography.js';
  import {
    optionsOf,
    textControls,
    setOptions,
  } from '../../lib/layout-options.js';
  import { resolveAppearance } from '../../lib/appearance.js';
  import ValueSlider from './ValueSlider.svelte';
  export let slide, publication, index, onChange, onType;
  $: o = optionsOf(slide);
  $: caption =
    ['chapter', 'poster'].includes(slide.layout) && slide.materials[index];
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
  <h3>Title</h3>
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
  {#if hasTitle(slide)}
    <ValueSlider
      spec={textControls.titleSize}
      value={o.titleSize ?? 100}
      onValue={(v) => set({ titleSize: v })}
    />
    <button
      class="plain"
      disabled={!o.titleX && !o.titleY}
      on:click={() => set({ titleX: undefined, titleY: undefined })}
    >
      Reset position
    </button>
  {/if}
  {#if caption}
    <h3>Photo text</h3>
    <label>
      Material<select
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
  {#if hasTitle(slide) || caption}
    <h3>Style</h3>
    <label>
      Typeface
      <select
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
    <p>Click text to edit, drag to move. Shift + Enter adds a line.</p>
  {/if}
</div>

<style>
  .type-controls {
    font: 12px var(--font);
  }
  h3 {
    font: 600 13px var(--font);
    margin: 0 0 12px;
  }
  h3:first-child {
    font-size: 15px;
    letter-spacing: -0.025em;
    line-height: 28px;
    margin-bottom: 7px;
  }
  h3:not(:first-child) {
    margin-top: 18px;
    padding-top: 16px;
    border-top: 1px solid var(--line);
  }
  .edit,
  label {
    display: flex;
    align-items: center;
    gap: 12px;
    justify-content: space-between;
    margin-bottom: 10px;
  }
  select,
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
    font-size: 12px;
  }
  label span {
    display: flex;
    align-items: center;
    gap: 10px;
    font:
      11px ui-monospace,
      monospace;
  }
  p {
    line-height: 1.5;
    color: #535750;
  }
</style>
