<script>
  import ArrowLeft from 'lucide-svelte/icons/arrow-left';
  import ArrowRight from 'lucide-svelte/icons/arrow-right';
  import ArrowUp from 'lucide-svelte/icons/arrow-up';
  import ArrowDown from 'lucide-svelte/icons/arrow-down';
  import RotateCw from 'lucide-svelte/icons/rotate-cw';
  import RotateCcw from 'lucide-svelte/icons/rotate-ccw';
  import { familyOf } from '../../lib/layout-menu.js';
  import {
    controlsFor,
    typeTiming,
    optionsOf,
    setOptions,
  } from '../../lib/layout-options.js';
  import ValueSlider from './ValueSlider.svelte';
  export let slide, onChange, onVariant;
  export let movement = false;
  const directions = {
    Left: ArrowLeft,
    Right: ArrowRight,
    Up: ArrowUp,
    Down: ArrowDown,
    Clockwise: RotateCw,
    Counterclockwise: RotateCcw,
    Forward: ArrowRight,
    Reverse: ArrowLeft,
  };
  const axes = ['Left', 'Right', 'Up', 'Down'];
  const moving = new Set([
    'direction',
    'order',
    'variation',
    'delay',
    'axis',
    'travel',
    'swing',
    'pause',
    'speed',
  ]);
  const typography = new Set(['count', 'arrow', 'band']);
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
  $: owned = Object.keys(specs).filter(
    (key) =>
      !typography.has(key) &&
      !typeTiming[slide.layout]?.includes(key) &&
      moving.has(key) === movement,
  );
  $: fields = owned.filter((key) => {
    if (crossAxis && key === 'axis') return false;
    if (values.variation && slide.layout === 'chapter' && key === 'direction')
      return false;
    if (values.variation && slide.layout === 'elbow' && key === 'gap')
      return false;
    return true;
  });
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

  $: cycle = ['rows', 'grid'].includes(slide.layout);
  $: other = movement
    ? cycle
      ? ['cuts']
      : slide.layout === 'gallery'
        ? ['verticalGallery']
        : []
    : [
        'gap',
        ...(slide.layout === 'overlay'
          ? ['overlayWidth', 'overlayY', 'fullHeight']
          : []),
      ];
  function reset() {
    setOptions(slide, Object.fromEntries(owned.map((k) => [k, undefined])));
    for (const key of other) delete slide[key];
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
</script>

{#if !movement || fields.length || cycle}
  <section aria-label={movement ? 'Layout movement' : 'Layout settings'}>
    <header>
      <h3>{movement ? 'Movement' : 'Arrangement'}</h3>
      <button
        aria-label={movement ? 'Reset movement' : 'Reset layout settings'}
        on:click={reset}
        disabled={!owned.some((key) => values[key] != null) &&
          !other.some((k) => slide[k] != null)}
      >
        Reset
      </button>
    </header>
    {#if !movement && styles}
      <label>
        {slide.layout === 'overlay' || slide.layout === 'inset'
          ? 'Layer order'
          : 'Style'}
        <select
          aria-label="Layout style"
          value={slider ? 'carousel' : slide.layout}
          on:change={(e) => onVariant(e.currentTarget.value)}
        >
          {#each Object.entries(styles) as [id, name]}
            <option value={id}>{name}</option>
          {/each}
        </select>
      </label>
    {/if}
    {#if !movement && slide.layout === 'overlay'}
      <ValueSlider
        spec={{ label: 'Width', min: 360, max: 1080, unit: 'px' }}
        name="Foreground width"
        value={slide.overlayWidth ?? 800}
        onValue={(v) => change('overlayWidth', v)}
      />
      <ValueSlider
        spec={{ label: 'Vertical position', min: 0, max: 100, unit: '%' }}
        name="Foreground position"
        value={Math.round((slide.overlayY ?? 0.5) * 100)}
        onValue={(v) => change('overlayY', v / 100)}
      />
    {/if}
    {#each fields as key (key)}
      {@const spec = specs[key]}
      {#if key === 'direction' && crossAxis}
        <label>
          <span>
            <svelte:component
              this={directions[
                axes[(vertical ? 2 : 0) + (values.direction ?? 0)]
              ]}
              size={16}
            />Direction
          </span>
          <select
            aria-label="Direction"
            value={(vertical ? 2 : 0) + (values.direction ?? 0)}
            on:change={(e) => direction(+e.currentTarget.value)}
          >
            {#each axes as text, j}
              <option value={j}>{text}</option>
            {/each}
          </select>
        </label>
      {:else if spec.choices}
        {@const icon = directions[spec.choices[values[key] ?? spec.value]]}
        <label>
          <span>
            {#if icon}<svelte:component
                this={icon}
                size={16}
              />{/if}{spec.label}
          </span><select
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
    {#if !movement && slide.layout === 'overlay'}
      <label>
        Full-height artwork<input
          type="checkbox"
          checked={!!slide.fullHeight}
          on:change={(e) => change('fullHeight', e.currentTarget.checked)}
        />
      </label>
    {/if}
    {#if movement && cycle}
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
    {#if !movement}
      <ValueSlider
        spec={{ label: 'Padding', min: 0, max: 80, unit: 'px' }}
        value={slide.gap || 0}
        onValue={(v) => change('gap', v)}
      />
    {/if}
  </section>
{/if}

<style>
  label span {
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }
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
    font: var(--heading);
    margin: 0;
  }
  button {
    font: var(--control);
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
    font: var(--control);
    min-height: var(--control-height);
    gap: 8px;
  }
  input[type='checkbox'] {
    margin: 0;
    width: 16px;
    height: 16px;
    accent-color: var(--ink);
  }
</style>
