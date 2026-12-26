<script>
  import { layouts } from '../../lib/layouts.js';
  import {
    controlsFor,
    optionsOf,
    setOptions,
  } from '../../lib/layout-options.js';
  import { resolveAppearance } from '../../lib/appearance.js';
  import ValueSlider from './ValueSlider.svelte';
  export let slide, publication, onChange;
  $: specs = controlsFor[slide.layout];
  $: values = optionsOf(slide);
  $: vertical =
    (slide.layout === 'gallery' && slide.verticalGallery) ||
    (['domino', 'slices', 'shutters'].includes(slide.layout) && values.axis);
  const globalFields = {
    gallery: ['verticalGallery'],
    overlay: ['overlayWidth', 'overlayY', 'fullHeight'],
    rows: ['cuts'],
    grid: ['cuts'],
  };
  function reset() {
    const patch = Object.fromEntries(
      Object.keys(specs).map((k) => [k, undefined]),
    );
    setOptions(slide, patch);
    for (const key of globalFields[slide.layout] || []) delete slide[key];
    onChange();
  }
  function update(key, value) {
    setOptions(slide, { [key]: value });
    onChange();
  }
  function change(key, value) {
    slide[key] = value;
    onChange();
  }
  function choices(key, opts, flipped) {
    if (key !== 'direction' || !flipped) return opts;
    return slide.layout === 'gallery' || slide.layout === 'domino'
      ? ['Up', 'Down']
      : ['Left', 'Right'];
  }
</script>

<section aria-label="Layout settings">
  <header>
    <h3>{layouts[slide.layout].name}</h3>
    <button
      aria-label="Reset layout settings"
      on:click={reset}
      disabled={!Object.keys(specs).some((key) => values[key] != null) &&
        !(globalFields[slide.layout] || []).some((k) => slide[k] != null)}
    >
      Reset
    </button>
  </header>
  {#if slide.layout === 'gallery'}
    <label>
      Axis<select
        aria-label="Gallery direction"
        value={slide.verticalGallery ? 'vertical' : 'horizontal'}
        on:change={(e) =>
          change('verticalGallery', e.currentTarget.value === 'vertical')}
      >
        <option value="horizontal">Horizontal</option><option value="vertical">
          Vertical
        </option>
      </select>
    </label>
  {/if}
  {#if slide.layout === 'overlay'}
    <ValueSlider
      spec={{ label: 'Width', min: 360, max: 1080, unit: 'px' }}
      name="Foreground width"
      value={slide.overlayWidth ?? 800}
      onValue={(v) => change('overlayWidth', v)}
    />
    <ValueSlider
      spec={{ label: 'Vertical position', min: 0, max: 100, unit: '%' }}
      name="Foreground position"
      value={Math.round((slide.overlayY ?? 0.07) * 100)}
      onValue={(v) => change('overlayY', v / 100)}
    />
    <label>
      Full-height artwork<input
        type="checkbox"
        checked={!!slide.fullHeight}
        on:change={(e) => change('fullHeight', e.currentTarget.checked)}
      />
    </label>
  {/if}
  {#each Object.entries(specs) as [key, spec]}
    {#if spec.choices}
      <label>
        {spec.label}<select
          aria-label={spec.label}
          value={values[key] ?? spec.value}
          on:change={(e) => update(key, +e.currentTarget.value)}
        >
          {#each choices(key, spec.choices, vertical) as text, j}<option
              value={j}
            >
              {text}
            </option>{/each}
        </select>
      </label>
    {:else}
      <ValueSlider
        {spec}
        value={values[key] ?? spec.value}
        onValue={(v) => update(key, v)}
      />
    {/if}
  {/each}
  {#if ['rows', 'grid'].includes(slide.layout)}
    <label>
      {slide.layout === 'rows'
        ? 'Cycle bottom images'
        : 'Cycle bottom right'}<input
        type="checkbox"
        checked={!!slide.cuts}
        on:change={(e) => change('cuts', e.currentTarget.checked)}
      />
    </label>
  {/if}
  <div class="paper">
    <ValueSlider
      spec={{ label: 'Padding', min: 0, max: 80, unit: 'px' }}
      value={slide.gap || 0}
      onValue={(v) => change('gap', v)}
    />
    <label>
      Background
      <span>
        {resolveAppearance(publication, slide).background.toUpperCase()}
        <input
          type="color"
          value={resolveAppearance(publication, slide).background}
          on:input={(e) =>
            change('settings', {
              ...slide.settings,
              background: e.currentTarget.value,
            })}
        />
      </span>
    </label>
  </div>
</section>

<style>
  section {
    padding: 0 0 12px;
  }
  header,
  label,
  span {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  header {
    height: 28px;
    margin: 0 0 7px;
  }
  h3 {
    font: 600 15px var(--font);
    margin: 0;
    letter-spacing: -0.025em;
  }
  button {
    font: 12px var(--font);
    padding: 5px 0;
    border: none;
    background: none;
    color: var(--ink);
  }
  button:hover {
    text-decoration: underline;
  }
  button:disabled {
    color: #92958e;
    text-decoration: none;
    cursor: default;
  }
  label {
    font: 12px var(--font);
    min-height: 36px;
    gap: 8px;
  }
  select {
    background: #fff;
    border: 1px solid var(--edge);
    color: var(--ink);
    font: inherit;
    min-width: 0;
    width: 55%;
    padding: 5px 7px;
    border-radius: 4px;
    height: 29px;
  }
  .paper {
    border-top: 1px solid var(--line);
    padding-top: 8px;
    margin-top: 10px;
  }
  span {
    gap: 10px;
    font:
      11px ui-monospace,
      monospace;
  }
  input[type='color'] {
    width: 33px;
    height: 25px;
    border: 1px solid #cdcfc8;
    background: white;
    cursor: pointer;
    padding: 1px;
  }
  input[type='color']::-webkit-color-swatch-wrapper {
    padding: 0;
  }
  input[type='color']::-webkit-color-swatch {
    border: none;
  }
  input[type='checkbox'] {
    margin: 0;
    width: 16px;
    height: 16px;
    accent-color: var(--ink);
  }
</style>
