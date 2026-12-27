<script>
  import Eye from 'lucide-svelte/icons/eye';
  import EyeOff from 'lucide-svelte/icons/eye-off';
  import {
    detailNames,
    details,
    detailOption,
    visibleMark,
    labelStyle,
  } from '../../lib/marks.js';
  import { shapes, setLetters } from '../../lib/lettering.js';
  import {
    controlsFor,
    optionsOf,
    setOptions,
  } from '../../lib/layout-options.js';
  import ValueSlider from './ValueSlider.svelte';
  import TypeSection from './TypeSection.svelte';
  import Lettering from './Lettering.svelte';
  import TypeMotion from './TypeMotion.svelte';
  import TextPosition from './TextPosition.svelte';
  export let slide, selectedType, onType, onChange, base, index, title;
  export let line = false;
  let open = false;
  $: if (selection) open = true;
  $: keys = (details[slide.layout] || []).filter(
    (k) => (k === 'rule') === line,
  );
  $: shape = keys.length === 1 && shapes.includes(keys[0]);
  $: group = shape ? (line ? 'Line' : 'Text band') : 'Labels';
  $: selection = keys.includes(selectedType) ? selectedType : '';
  $: key = shape ? keys[0] : selection;
  $: o = optionsOf(slide);
  $: name = detailNames[key];
  $: style = labelStyle(slide, key, base);
  $: source = { ...slide, projectTitle: title };
  function patch(values) {
    setLetters(slide, key, values);
    onChange();
  }
  function set(values) {
    setOptions(slide, values);
    onChange();
  }
</script>

{#if keys.length}
  <TypeSection
    label={group}
    bind:open
    onClose={() => {
      if (selection) selectedType = '';
    }}
  >
    <section aria-label={group} data-focus={!!selection}>
      {#if shape}
        {@const shown = visibleMark(o, key, source, index)}
        <label>
          Show {name.toLowerCase()}
          <input
            type="checkbox"
            checked={shown}
            on:change={(e) =>
              set({ [detailOption(key)]: e.currentTarget.checked ? 0 : 1 })}
          />
        </label>
      {:else}
        <div class="marks">
          {#each keys as item}
            {@const shown = visibleMark(o, item, source, index)}
            <div class:active={key === item}>
              <button
                aria-pressed={item === key}
                on:click={() => {
                  if (!shown) set({ [detailOption(item)]: 0 });
                  selectedType = shown && key === item ? '' : item;
                }}
              >
                {detailNames[item]}
              </button>
              <button
                class="eye"
                aria-label={(shown ? 'Hide ' : 'Show ') +
                  detailNames[item].toLowerCase()}
                title={shown ? 'Hide' : 'Show'}
                on:click={() => set({ [detailOption(item)]: shown ? 1 : 0 })}
              >
                {#if shown}<Eye size={14} />{:else}<EyeOff size={14} />{/if}
              </button>
            </div>
          {/each}
        </div>
      {/if}
      {#if key && visibleMark(o, key, source, index)}
        {#if shapes.includes(key)}
          {@const color =
            key === 'band' ? slide.lettering?.band?.ink || base : style.ink}
          <label>
            {name} color<input
              type="color"
              aria-label={name + ' color'}
              value={color}
              on:input={(e) => patch({ ink: e.currentTarget.value })}
            />
          </label>
          {#if key === 'band'}
            {@const spec = controlsFor.ticker.band}
            <ValueSlider
              {spec}
              value={o.band ?? spec.value}
              onValue={(band) => set({ band })}
            />
            <ValueSlider
              spec={{
                label: 'Vertical offset',
                min: -1350,
                max: 1350,
                unit: 'px',
              }}
              value={o.titleY ?? 0}
              onValue={(titleY) => set({ titleY })}
            />
          {:else if key === 'rule'}
            {#if ['poster', 'splitType'].includes(slide.layout)}<label>
                Progress indicator<input
                  type="checkbox"
                  checked={!o.indicator}
                  on:change={(e) =>
                    set({ indicator: e.currentTarget.checked ? 0 : 1 })}
                />
              </label>{/if}
            <ValueSlider
              spec={{ label: 'Thickness', min: 1, max: 24, unit: 'px' }}
              value={style.weight ??
                ({ proof: 5, catalogue: 3 }[slide.layout] || 2)}
              onValue={(weight) => patch({ weight })}
            />
            <ValueSlider
              spec={{ label: 'Length', min: 20, max: 220, unit: '%' }}
              value={style.scale ?? 100}
              onValue={(scale) => patch({ scale })}
            />
          {/if}
        {:else}
          <div class="edit">
            <button
              aria-label={'Edit ' + name.toLowerCase()}
              on:click={() => onType(key, 0)}
            >
              {style.text || 'Edit ' + name.toLowerCase()}
            </button>
            {#if style.text != null}<button
                on:click={() => patch({ text: undefined })}
              >
                Automatic
              </button>{/if}
          </div>
          <Lettering target={key} value={style} {name} onPatch={patch}>
            <ValueSlider
              name={name + ' size'}
              spec={{ label: 'Size', min: 20, max: 220, unit: '%' }}
              value={style.scale ?? 100}
              onValue={(scale) => patch({ scale })}
            />
          </Lettering>
          <TypeMotion
            {slide}
            target={key}
            onValue={(typeMotion) => patch({ typeMotion })}
          />
        {/if}
        {#if key !== 'band'}<TextPosition
            {name}
            x={o[key + 'X']}
            y={o[key + 'Y']}
            onMove={(x, y) => set({ [key + 'X']: x, [key + 'Y']: y })}
          />{/if}
      {/if}
    </section>
  </TypeSection>
{/if}

<style>
  .marks,
  .marks div,
  label,
  .edit,
  button {
    display: flex;
    align-items: center;
  }
  .marks,
  .edit {
    gap: 5px;
    margin: 9px 0;
  }
  .marks div,
  .edit button {
    border: 1px solid var(--edge);
    flex: 1;
    min-width: 0;
    border-radius: var(--radius);
    overflow: hidden;
  }
  .marks .active {
    border-color: var(--ink);
  }
  button {
    font: var(--caption);
    height: 31px;
    flex: 1;
    justify-content: center;
    color: var(--ink);
    border: 0;
    background: white;
    padding: 0 2px;
  }
  button:hover,
  .active button {
    background: var(--surface);
  }
  button.eye {
    flex: 0 0 27px;
  }
  .edit button {
    white-space: nowrap;
    text-overflow: ellipsis;
    padding: 0 6px;
    display: block;
  }
  label {
    font: var(--control);
    justify-content: space-between;
  }
</style>
