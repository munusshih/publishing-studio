<script>
  import { ChevronDown } from 'lucide-svelte';
  import { familyOf, layoutHint } from '../../lib/layout-menu.js';
  import {
    controlsFor,
    optionsOf,
    setOptions,
  } from '../../lib/layout-options.js';
  import { resolveAppearance } from '../../lib/appearance.js';
  import BackgroundControls from './BackgroundControls.svelte';
  export let library, resolveAsset, onApply, stills;
  let background;
  export function editBackground() {
    return background?.open();
  }
  import ValueSlider from './ValueSlider.svelte';
  export let slide, publication, onChange, onVariant;
  const extra = new Set([
    'offsetX',
    'offsetY',
    'border',
    'tilt',
    'depth',
    'delay',
    'swing',
    'count',
    'arrow',
    'speed',
    'radius',
    'x',
    'y',
    'gap',
    'zoom',
    'order',
  ]);
  let expanded = false;
  $: family = familyOf(slide.layout);
  $: slider = ['carousel', 'vertical'].includes(slide.layout);
  $: crossAxis =
    slider ||
    ['gallery', 'domino', 'shutters', 'slices'].includes(slide.layout);
  $: styles =
    family.root === 'carousel'
      ? { carousel: 'Slide', strip: 'Filmstrip' }
      : family.variants;
  $: strips = ['shutters', 'slices'].includes(slide.layout);
  $: vertical = slider
    ? slide.layout === 'vertical'
    : slide.layout === 'gallery'
      ? !!slide.verticalGallery
      : strips
        ? !values.axis
        : !!values.axis;
  $: primary = Object.keys(specs)
    .filter(
      (key) =>
        !(crossAxis && key === 'axis') &&
        (!extra.has(key) ||
          (key === 'order' &&
            ['sequence', 'reverse', 'shuffle'].includes(slide.layout))),
    )
    .sort((a, b) => Number(b === 'direction') - Number(a === 'direction'))
    .slice(0, styles ? 2 : 3);
  $: secondary = Object.keys(specs).filter(
    (key) => !primary.includes(key) && !(crossAxis && key === 'axis'),
  );
  function direction(value) {
    const upDown = value >= 2;
    if (slider) {
      if (vertical !== upDown)
        onVariant(upDown ? 'vertical' : 'carousel', value % 2);
      else update('direction', value % 2);
      return;
    }
    if (slide.layout === 'gallery') slide.verticalGallery = upDown;
    else setOptions(slide, { axis: Number(strips ? !upDown : upDown) });
    update('direction', value % 2);
  }
  $: specs = controlsFor[slide.layout];
  $: values = optionsOf(slide);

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
  function chooseVariant(id) {
    expanded = false;
    onVariant(id);
  }
</script>

<section aria-label="Layout settings">
  <header>
    <h3>{family.name}</h3>
    <button
      aria-label="Reset layout settings"
      on:click={reset}
      disabled={!Object.keys(specs).some((key) => values[key] != null) &&
        !(globalFields[slide.layout] || []).some((k) => slide[k] != null)}
    >
      Reset
    </button>
  </header>
  <p>{layoutHint(slide)}</p>
  {#if styles}
    <label>
      {slide.layout === 'overlay' || slide.layout === 'inset'
        ? 'Layer order'
        : 'Style'}
      <select
        aria-label="Layout style"
        value={slider ? 'carousel' : slide.layout}
        on:change={(e) => chooseVariant(e.currentTarget.value)}
      >
        {#each Object.entries(styles) as [id, name]}
          <option value={id}>{name}</option>
        {/each}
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
  {/if}
  {#each [primary, secondary] as fields, row}
    {#if row}
      <button
        class="more"
        aria-expanded={expanded}
        on:click={() => (expanded = !expanded)}
      >
        More controls
        <ChevronDown size={15} />
      </button>
    {/if}
    {#if !row || expanded}
      {#each fields as key (key)}
        {@const spec = specs[key]}
        {#if key === 'direction' && crossAxis}
          <label>
            Direction
            <select
              aria-label="Direction"
              value={(vertical ? 2 : 0) + (values.direction ?? 0)}
              on:change={(e) => direction(+e.currentTarget.value)}
            >
              {#each ['Left', 'Right', 'Up', 'Down'] as text, j}
                <option value={j}>{text}</option>
              {/each}
            </select>
          </label>
        {:else if spec.choices}
          <label>
            {spec.label}<select
              aria-label={spec.label}
              value={values[key] ?? spec.value}
              on:change={(e) => update(key, +e.currentTarget.value)}
            >
              {#each spec.choices as text, j}<option value={j}>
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
      {#if row && slide.layout === 'overlay'}
        <label>
          Full-height artwork<input
            type="checkbox"
            checked={!!slide.fullHeight}
            on:change={(e) => change('fullHeight', e.currentTarget.checked)}
          />
        </label>
      {/if}
      {#if !row && ['rows', 'grid'].includes(slide.layout)}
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
    {/if}
  {/each}
  {#if expanded}
    <ValueSlider
      spec={{ label: 'Padding', min: 0, max: 80, unit: 'px' }}
      value={slide.gap || 0}
      onValue={(v) => change('gap', v)}
    />
  {/if}
  <div class="paper">
    <BackgroundControls
      bind:this={background}
      {stills}
      {library}
      {resolveAsset}
      {publication}
      {slide}
      base={resolveAppearance(publication, slide).background}
      temporaryAsset={slide.trialAsset}
      {onApply}
    />
  </div>
</section>

<style>
  section {
    padding: 0 0 2px;
  }
  header,
  label {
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
    height: 30px;
  }
  p {
    margin: -3px 0 9px;
    color: #595c55;
    font: 12px/1.4 var(--font);
  }
  button.more {
    width: 100%;
    display: flex;
    justify-content: space-between;
    align-items: center;
    min-height: 37px;
    padding-right: 2px;
    color: #595c55;
    border-radius: 0;
  }
  button.more[aria-expanded='true'] :global(svg) {
    transform: rotate(180deg);
  }
  button.more:hover {
    text-decoration: none;
    color: var(--ink);
  }
  .paper {
    border-block: 1px solid var(--line);
    margin-top: 4px;
  }
  input[type='checkbox'] {
    margin: 0;
    width: 16px;
    height: 16px;
    accent-color: var(--ink);
  }
</style>
