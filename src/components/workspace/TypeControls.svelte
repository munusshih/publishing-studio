<script>
  import AlignVerticalJustifyStart from 'lucide-svelte/icons/align-vertical-justify-start';
  import AlignVerticalJustifyCenter from 'lucide-svelte/icons/align-vertical-justify-center';
  import AlignVerticalJustifyEnd from 'lucide-svelte/icons/align-vertical-justify-end';

  import {
    hasTitle,
    titleOf,
    withType,
    supportsCaption,
  } from '../../lib/choreography.js';
  import {
    controlsFor,
    typeTiming,
    optionsOf,
    textControls,
    setOptions,
  } from '../../lib/layout-options.js';
  import { resolveAppearance } from '../../lib/appearance.js';
  import { details } from '../../lib/marks.js';
  import {
    letters,
    cardKey,
    setLetters,
    setTextFit,
    getTextFit,
    alternating,
  } from '../../lib/lettering.js';
  import { tickerMotions, typeMotionOf } from '../../lib/poster-motion.js';
  import { textOnly } from '../../lib/kinetic.js';
  import Lettering from './Lettering.svelte';
  import TypeMotion from './TypeMotion.svelte';
  import MarkControls from './MarkControls.svelte';
  import TextPosition from './TextPosition.svelte';
  import TextList from './TextList.svelte';
  import TypeSection from './TypeSection.svelte';
  import ValueSlider from './ValueSlider.svelte';
  export let slide,
    publication,
    index,
    onChange,
    onType,
    selectedType = '';

  $: kinetic = textOnly(slide);
  $: base = resolveAppearance(publication, slide).background;
  $: o = optionsOf(slide);
  $: standard = !kinetic && !withType(slide.layout);
  $: title =
    kinetic || (standard && !hasTitle(slide))
      ? null
      : hasTitle(slide)
        ? titleOf({ ...slide, projectTitle: publication.title })
        : '';
  $: caption = supportsCaption(slide.layout) && slide.materials[index];

  // One active target owns the style, size and position controls.
  $: mark = details[slide.layout]?.includes(selectedType);
  function activeText(slide, key, kinetic, hasCaption) {
    if (details[slide.layout]?.includes(key)) return key;
    if (key.startsWith('layer') && slide.textLayers?.[Number(key.slice(5))])
      return key;
    if (kinetic)
      return cardKey(key) && slide.textCards?.[Number(key.slice(4))] != null
        ? key
        : 'cards';
    if (key === 'caption' && hasCaption) return key;
    if (hasTitle(slide)) return 'title';
    if (slide.textLayers?.length) return 'layer0';
    return hasCaption ? 'caption' : '';
  }
  $: active = activeText(slide, selectedType, kinetic, !!caption);
  $: card = cardKey(active);
  $: targetIndex = active.startsWith('layer') ? Number(active.slice(5)) : index;
  $: free = active.startsWith('layer');
  $: style = free
    ? slide.textLayers[targetIndex]
    : letters(slide, active, base);
  $: name = free
    ? 'Layer'
    : card
      ? 'Card'
      : active === 'cards'
        ? 'Cards'
        : active === 'caption'
          ? 'Caption'
          : 'Title';
  $: position = active === 'caption' ? 'caption' : 'title';
  $: spec = textControls[position + 'Size'];
  // Shared timing lives on All cards. Individual cards only own their own effect.
  $: timing =
    active === 'cards' ||
    (slide.layout === 'chapter' && ['title', 'caption'].includes(active)) ||
    (active === 'title' &&
      Object.hasOwn(tickerMotions, typeMotionOf(slide, 'title')))
      ? typeTiming[slide.layout]
      : undefined;
  $: size = free
    ? style.size
    : card
      ? (style.scale ?? 100)
      : (o[position + 'Size'] ?? 100);
  $: ink = letters(slide, kinetic ? 'cards' : 'title', base).ink;
  $: fitted = (
    active === 'cards'
      ? (slide.textCards || []).map((_, i) => 'card' + i)
      : [active]
  ).filter(
    (key) =>
      getTextFit(slide, key, targetIndex)?.layout ===
      (free ? 'full' : slide.layout),
  );
  const placements = [
    ['Top', -460, AlignVerticalJustifyStart],
    ['Center', 0, AlignVerticalJustifyCenter],
    ['Bottom', 460, AlignVerticalJustifyEnd],
  ];

  function set(patch) {
    setOptions(slide, patch);
    onChange();
  }
  function patchStyle(patch) {
    if (free) slide.textLayers[targetIndex] = { ...style, ...patch };
    else setLetters(slide, active, patch);
    onChange();
  }
  function setTypeMotion(value) {
    if (active === 'caption') {
      slide.materials[index].labelMotion = value;
      onChange();
    } else patchStyle({ typeMotion: value });
  }
  function resize(n) {
    if (free) patchStyle({ size: n });
    else if (card) patchStyle({ scale: n });
    else set({ [position + 'Size']: n });
  }
  function move(x, y) {
    if (free || card)
      patchStyle(free ? { x, y } : { x: x || undefined, y: y || undefined });
    else
      set({
        [position + 'X']: x || undefined,
        [position + 'Y']: y || undefined,
      });
  }
  function select(key, i, edit = true) {
    selectedType = key;
    if (key === 'title' && !hasTitle(slide)) set({ showTitle: 1 });
    if (edit) onType(key, i);
  }
  function place(y) {
    const adding = !hasTitle(slide);
    selectedType = 'title';
    set({ showTitle: 1, titleY: y || undefined, titleX: undefined });
    if (adding) onType('title', index);
  }
  function clearCaption() {
    delete slide.materials[index].label;
    delete slide.materials[index].labelFit;
    delete slide.materials[index].labelMotion;
    onChange();
  }
  function resetCard() {
    const copy = { ...slide.lettering };
    delete copy[active];
    slide.lettering = copy;
    onChange();
  }
  function releaseFit() {
    for (const key of fitted) setTextFit(slide, key, targetIndex, undefined);
    onChange();
  }
</script>

<TextList
  {slide}
  {kinetic}
  {active}
  {title}
  {caption}
  {index}
  {ink}
  {onChange}
  onSelect={select}
  onHide={() => {
    selectedType = '';
    set({ showTitle: 0 });
  }}
  onClear={clearCaption}
/>

{#if standard && (active === 'title' || !active)}
  <div class="placements" role="group" aria-label="Title placement">
    <span>{hasTitle(slide) ? 'Title position' : 'Add title'}</span>
    {#each placements as [label, y, icon]}
      <button
        aria-pressed={hasTitle(slide) && (o.titleY || 0) === y && !o.titleX}
        on:click={() => place(y)}
        aria-label={'Title at ' + label.toLowerCase()}
        title={label}
      >
        <svelte:component this={icon} size={15} />{label}
      </button>
    {/each}
  </div>
{:else if standard && !hasTitle(slide)}
  <button class="extra" on:click={() => place(0)}>+ Add title</button>
{/if}

{#if active && !mark}
  <section class="format" data-focus="true" aria-label={name + ' formatting'}>
    {#if active === 'caption' && caption}
      <label>
        Photo
        <select
          aria-label="Photo for caption"
          value={index}
          on:change={(e) => {
            index = +e.currentTarget.value;
            select('caption', index);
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
    {/if}
    <Lettering
      target={active}
      name={free ? 'Layer' : 'Text'}
      value={style}
      mixed={kinetic && !free && alternating(slide.layout)}
      onPatch={patchStyle}
    >
      <ValueSlider
        name={free ? 'Layer size' : card ? 'Card size' : spec.label}
        spec={{ ...spec, label: 'Size' }}
        value={size}
        onValue={resize}
      />
    </Lettering>
    <TypeMotion {slide} target={active} {index} onValue={setTypeMotion} />
    {#if timing?.length}
      <div class="sequence">
        {#each timing as key}
          {@const field = controlsFor[slide.layout][key]}
          {@const value =
            o[key] ??
            (key === 'textDirection' ? o.direction : undefined) ??
            field.value}
          {#if field.choices}
            <label>
              {kinetic ? 'Card direction' : field.label}
              <select
                aria-label={kinetic ? 'Card direction' : field.label}
                {value}
                on:change={(e) => set({ [key]: +e.currentTarget.value })}
              >
                {#each field.choices as choice, j}
                  <option value={j}>{choice}</option>
                {/each}
              </select>
            </label>
          {:else}
            <ValueSlider
              spec={field}
              {value}
              onValue={(v) => set({ [key]: v })}
            />
          {/if}
        {/each}
      </div>
    {/if}
    {#if fitted.length || (card && slide.lettering?.[active])}
      <div class="links">
        {#if fitted.length}
          <button on:click={releaseFit}>
            {active === 'cards' ? 'Auto-fit all cards' : 'Auto-fit text'}
          </button>
        {/if}
        {#if card && slide.lettering?.[active]}<button on:click={resetCard}>
            Use group style
          </button>{/if}
      </div>
    {/if}
  </section>
  <TypeSection label="Position">
    <TextPosition
      {name}
      x={free || card ? style.x : o[position + 'X']}
      y={free || card ? style.y : o[position + 'Y']}
      onMove={move}
    />
    {#if free}
      <ValueSlider
        name="Text rotation"
        spec={{ label: 'Rotation', min: -180, max: 180, unit: '°' }}
        value={style.rotation ?? 0}
        onValue={(rotation) => patchStyle({ rotation })}
      />
    {/if}
  </TypeSection>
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

<style>
  .format {
    padding: 12px 0;
    border-top: 1px solid var(--line);
  }
  .placements,
  label,
  .placements button,
  .links {
    display: flex;
    align-items: center;
  }
  label {
    justify-content: space-between;
    min-height: var(--control-height);
  }
  .placements {
    gap: 3px;
    margin: 10px 0 16px;
  }
  .sequence {
    display: grid;
    gap: 6px;
    margin-top: 6px;
  }
  .placements span {
    margin-right: auto;
  }
  .placements button {
    gap: 4px;
    padding: 0 7px;
    min-height: 32px;
    color: var(--ink);
    font: var(--caption);
    background: white;
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }
  .placements button:hover,
  .placements button[aria-pressed='true'] {
    background: var(--surface);
    border-color: var(--ink);
  }
  .extra,
  .links button {
    color: var(--muted);
    font: var(--caption);
    padding: 5px 0;
    border: 0;
    background: none;
  }
  .extra {
    margin-bottom: 10px;
  }
  .links {
    gap: 16px;
    margin-top: 5px;
  }
  .extra:hover,
  .links button:hover {
    color: var(--ink);
    text-decoration: underline;
  }
  @media (max-width: 1200px) {
    .placements button :global(svg) {
      display: none;
    }
  }
</style>
