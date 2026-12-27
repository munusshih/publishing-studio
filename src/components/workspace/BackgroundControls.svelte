<script>
  import Shuffle from 'lucide-svelte/icons/shuffle';
  import { sizeOf } from '../../lib/size.js';
  import { onDestroy, tick } from 'svelte';
  import {
    ChevronDown,
    Images,
    Upload,
    Play,
    ArrowUpDown,
    RotateCcw,
  } from 'lucide-svelte';
  import {
    paperTone,
    colorIdeas,
    similarColor,
    swatches,
    defaultAngle,
    gradients,
    patterns,
    marginOf,
    animatedPaper,
    movingPaper,
  } from '../../lib/backdrop.js';
  import { samplePhoto, stillPalette } from '../../lib/photo-colors.js';
  import { letters } from '../../lib/lettering.js';
  import { hasTitle } from '../../lib/choreography.js';
  import { textOnly } from '../../lib/kinetic.js';
  import {
    rememberBackground,
    resolveAppearance,
  } from '../../lib/appearance.js';
  import { mediaLayout } from '../../lib/layouts.js';
  import MediaLibrary from './MediaLibrary.svelte';
  import PositionPicker from './PositionPicker.svelte';
  import { printStyles } from '../../lib/print.js';
  import PrintControls from './PrintControls.svelte';
  import ValueSlider from './ValueSlider.svelte';
  import BackgroundTile from './BackgroundTile.svelte';
  export let publication, slide, resolveAsset, library, base, onApply;
  export let temporaryAsset = null,
    stills = null;
  export let standalone = false,
    series = false,
    onRestored;
  let expanded = standalone,
    advanced = false,
    drop = false,
    sample,
    photo,
    root,
    hovered = '',
    picker,
    dialog,
    error = '',
    busy = false,
    task = 0;
  let cancelSample;
  const styles = { ...gradients, rings: patterns.rings, pleat: patterns.pleat };
  $: paper = slide.backdrop;
  $: print = paper?.effect === 'print';
  $: solid = !paper || paper.style === 'solid';
  $: kind = solid
    ? 'solid'
    : print
      ? 'print'
      : paper.style === 'media'
        ? 'media'
        : 'gradient';
  $: selectedStyle = paper?.style === 'drift' ? 'halo' : paper?.style;
  $: media = paper?.style === 'media';
  $: file = media
    ? temporaryAsset || publication.assets.find((a) => a.id === paper.assetId)
    : undefined;
  $: video = file?.type === 'video/mp4';
  $: moving = movingPaper(publication, paper) || video;
  $: ink = mediaLayout(slide)
    ? (hasTitle(slide) && slide.layout !== 'ticker') || textOnly(slide)
      ? letters(slide, textOnly(slide) ? 'cards' : 'title', base).ink
      : slide.textLayers?.find((layer) => layer.text.trim())?.ink || ''
    : resolveAppearance(publication, slide).textColor;
  $: tone = paperTone(ink);
  $: suggestions = swatches(kind, base, sample, tone);
  $: colors = paper?.colors || suggestions[0].colors;
  $: firstPhoto =
    media && !video
      ? file
      : [
          ...(slide.materials || []),
          { assetId: slide.assetId },
          ...(slide.artwork || []),
        ]
          .map((m) =>
            publication.assets.find(
              (a) =>
                a.id === m?.assetId &&
                ['image/png', 'image/jpeg'].includes(a.type),
            ),
          )
          .find(Boolean);
  $: source =
    expanded && firstPhoto
      ? stills?.get(firstPhoto.id) || resolveAsset(firstPhoto)
      : null;
  $: readPalette(source);
  function readPalette(input) {
    cancelSample?.();
    photo = sample = undefined;
    if (input)
      cancelSample = samplePhoto(input, (palette, img) => {
        sample = palette;
        photo = img;
      });
  }
  $: composition =
    mediaLayout(slide) && stills
      ? {
          ...slide,
          projectTitle: publication.title,
          materials: (slide.materials || []).map((m) =>
            m?.browserFrame
              ? {
                  ...m,
                  website: publication.assets.find((a) => a.id === m.assetId)
                    ?.website,
                }
              : m,
          ),
        }
      : {};
  // A plain color should be visible even under a full-bleed layout.
  // Only suggest an inset when choosing a new background. Older layouts
  // with no saved margin keep their original framing until edited.
  $: newMargin =
    paper?.margin ??
    (['gate', 'passage', 'mount', 'cadence'].includes(slide.layout) &&
    slide.materials?.some(Boolean)
      ? 60
      : undefined);
  $: margin = newMargin ?? marginOf({ ...slide, backdrop: { style: 'solid' } });
  $: solidOption =
    mediaLayout(slide) && margin && slide.materials?.some(Boolean)
      ? { style: 'solid', margin }
      : undefined;
  $: gradientOption =
    kind === 'gradient'
      ? paper
      : {
          style: 'wash',
          colors: swatches('gradient', base, sample, tone)[0].colors,
          margin: newMargin,
        };
  $: printOption = print
    ? paper
    : firstPhoto && {
        style: 'media',
        effect: 'print',
        assetId: firstPhoto.id,
        colors: swatches('print', base, sample, tone)[0].colors,
        zoom: media && !video ? paper.zoom : 150,
        x: media && !video ? paper.x : undefined,
        y: media && !video ? paper.y : undefined,
        margin: newMargin,
      };
  // All styles are one click away. Changing a gradient keeps the chosen inks.
  $: activeStyle = kind === 'gradient' ? selectedStyle : kind;
  $: choices = [
    ['solid', 'Solid', solid ? paper : solidOption],
    ...Object.entries(styles).map(([style, name]) => [
      style,
      name,
      style === activeStyle
        ? paper
        : {
            ...gradientOption,
            style,
            angle: defaultAngle(style),
            animated:
              !!gradientOption.animated || ['rings', 'pleat'].includes(style),
          },
    ]),
    ['print', 'Print', printOption],
  ];
  const effects = ['Original', 'Mono', 'Soft', 'Light', 'Dark'];
  let trial;
  // A manual edit, Undo, or another slide's settings end the shuffle.
  $: if (trial && trial.key !== JSON.stringify([base, paper])) trial = null;
  function newIdeas() {
    // The layout gallery has already decoded small frames, including videos.
    const ids = new Set((slide.materials || []).map((m) => m?.assetId));
    if (sample) ids.delete(firstPhoto?.id);
    const samples = [
      sample,
      ...Array.from(ids)
        .map((id) => stills?.get(id))
        .filter(Boolean)
        .slice(0, 3)
        .map(stillPalette),
    ].filter(Boolean);
    const project = publication.slides
      .filter((s) => s.id !== slide.id)
      .map((s) => s.settings?.background);
    return colorIdeas(kind, samples, tone, project);
  }
  function shuffle() {
    if (busy) return;
    error = '';
    const restore =
      trial?.restore || rememberBackground(publication, slide, series);
    let next = paper,
      fill,
      ideas = trial?.ideas;
    if (kind === 'media') {
      const current = paper.effect || 'original';
      const i = effects.findIndex((e) => e.toLowerCase() === current);
      next = {
        ...paper,
        effect: effects[(i + 1) % effects.length].toLowerCase(),
      };
    } else {
      const current = solid ? [base] : colors;
      if (!ideas?.length)
        ideas = newIdeas().filter(
          (pair) => !current.every((color, i) => similarColor(color, pair[i])),
        );
      const pair = ideas.shift();
      if (solid) {
        next = solidOption;
        fill = pair[0];
      } else next = { ...paper, colors: pair };
    }
    trial = { restore, ideas, key: JSON.stringify([fill || base, next]) };
    onApply(next, fill);
  }
  function restoreOriginal() {
    trial.restore(publication, slide);
    trial = null;
    onRestored();
  }
  function apply(next, solid, asset) {
    if (busy) return;
    trial = null;
    error = '';
    if (next)
      next = Object.fromEntries(
        Object.entries(next).filter(([, value]) => value !== undefined),
      );
    onApply(next, solid, asset);
  }
  function edit(patch) {
    apply({ ...paper, ...patch });
  }
  let choosingPrint = false;
  function select(key, option) {
    if (key === 'print' && !option) {
      choosingPrint = true;
      dialog.open(true);
      return;
    }
    if (activeStyle === key) return;
    advanced = false;
    apply(option);
  }
  function setEffect(effect) {
    const {
      colors,
      screen,
      animated,
      density,
      pitch,
      movement,
      cycles,
      ...rest
    } = paper;
    apply({ ...rest, effect });
  }
  function useMedia(asset, asPrint = false) {
    advanced = false;
    if (asPrint) {
      apply(
        {
          style: 'media',
          effect: 'print',
          assetId: asset.id,
          colors: swatches('print', base, sample, tone)[0].colors,
          zoom: 150,
          margin: newMargin,
        },
        undefined,
        asset,
      );
      return;
    }
    const keepPrint = print && asset.type !== 'video/mp4';
    apply(
      {
        style: 'media',
        assetId: asset.id,
        effect: keepPrint ? 'print' : tone,
        ...(keepPrint ? { ...paper, assetId: asset.id } : {}),
        margin: newMargin,
      },
      undefined,
      asset,
    );
  }
  async function upload(file) {
    if (!file || busy) return;
    const id = ++task,
      original = slide;
    busy = true;
    error = '';
    try {
      const asset = await library.storeBackground(file);
      if (id !== task || slide !== original) return;
      busy = false;
      useMedia(asset);
      expanded = true;
    } catch (e) {
      if (id === task) error = e.message;
    } finally {
      if (id === task) busy = false;
    }
  }
  onDestroy(() => {
    task++;
    cancelSample?.();
  });
  export async function open() {
    expanded = true;
    await tick();
    const pane = root?.closest('.controls');
    if (pane && pane.scrollHeight > pane.clientHeight) {
      const delta =
        root.getBoundingClientRect().top -
        pane.getBoundingClientRect().top -
        64;
      if (delta > 0) pane.scrollTop += delta;
    }
  }
  function dropFile(e) {
    drop = false;
    expanded = true;
    upload(e.dataTransfer.files[0]);
  }
</script>

<section
  class="paper"
  class:drop
  aria-label="Background settings"
  bind:this={root}
  on:dragover|preventDefault={(e) => {
    if (e.dataTransfer.types.includes('Files')) drop = true;
  }}
  on:dragleave={(e) => {
    if (!root.contains(e.relatedTarget)) drop = false;
  }}
  on:drop|preventDefault|stopPropagation={dropFile}
>
  <div class="summary" class:standalone>
    {#if standalone}<h3>Background</h3>{:else}
      <button
        class="toggle"
        aria-label="Background options"
        aria-expanded={expanded}
        on:click={() => (expanded ? (expanded = false) : open())}
      >
        <strong>Background</strong>
        {#if !expanded}<span class="value">
            {print
              ? 'Print'
              : media
                ? video
                  ? 'Video'
                  : 'Photo'
                : solid
                  ? 'Solid'
                  : styles[selectedStyle]}
          </span>{/if}
        {#if !solid && !expanded}
          <span class="sample">
            {#if file}
              {#if print && stills?.has(file.id)}
                <BackgroundTile {paper} {base} photo={stills.get(file.id)} />
              {:else if video}<video
                  muted
                  playsinline
                  preload="metadata"
                  src={resolveAsset(file)}
                ></video>
              {:else}<img src={resolveAsset(file)} alt="" />{/if}
            {:else if !media}<BackgroundTile {paper} {base} />{/if}
          </span>
        {/if}
      </button>
    {/if}
    {#if expanded}
      {#if trial}<button
          class="restore"
          type="button"
          aria-label="Restore original background"
          title="Restore the background from before shuffling"
          on:click={restoreOriginal}
          disabled={busy}
        >
          <RotateCcw size={15} />
        </button>{/if}
      <button
        class="shuffle"
        type="button"
        aria-label="Shuffle background"
        title={kind === 'media'
          ? 'Try another photo or video effect'
          : print
            ? 'Try another pair of inks'
            : 'Try another background color'}
        disabled={busy}
        on:click={shuffle}
      >
        <Shuffle size={14} />Shuffle
      </button>
      <span class="sr-only" role="status">
        {trial
          ? solid
            ? base
            : kind === 'media'
              ? paper.effect
              : colors.join(', ')
          : ''}
      </span>
    {/if}
    {#if solid}<input
        type="color"
        aria-label="Background"
        value={base}
        on:input={(e) => apply(solidOption, e.currentTarget.value)}
      />{/if}
    {#if !standalone}<button
        class="arrow"
        aria-label={expanded ? 'Collapse background' : 'Expand background'}
        aria-expanded={expanded}
        on:click={() => (expanded ? (expanded = false) : open())}
        tabindex="-1"
      >
        <ChevronDown size={15} />
      </button>{/if}
  </div>
  {#if expanded}
    <div class="body">
      <div
        class="grid"
        class:composed={mediaLayout(slide) && slide.materials?.some(Boolean)}
      >
        {#each choices as [key, name, option] (key)}
          <button
            class="paper-tile"
            aria-label={key === 'solid' ? name : name + ' background'}
            aria-pressed={activeStyle === key}
            title={key === 'print'
              ? 'Print / ' + Object.keys(printStyles).length + ' screens'
              : name}
            on:click={() => select(key, option)}
            on:mouseenter={() => (hovered = key)}
            on:mouseleave={() => (hovered = '')}
            on:focus={() => (hovered = key)}
            on:blur={() => (hovered = '')}
          >
            <span class="preview" class:dots={key === 'print' && !option}>
              {#if key !== 'print' || option}<BackgroundTile
                  {base}
                  {stills}
                  size={sizeOf(publication)}
                  slide={hovered === key ? composition : {}}
                  paper={option}
                  photo={key === 'print'
                    ? stills?.get(firstPhoto?.id) || photo
                    : null}
                  hover={hovered === key}
                />{/if}
            </span>
            <span class="label">
              {#if option && animatedPaper(option)}<Play
                  size={9}
                  fill="currentColor"
                />{/if}{key === 'print'
                ? 'Print (' + Object.keys(printStyles).length + ')'
                : name}
            </span>
          </button>
        {/each}
      </div>
      {#if !media || print}
        <div class="pairs" role="group" aria-label="Background colors">
          {#each suggestions as { label, colors: pair }}
            <button
              class="pair"
              title={label}
              aria-label={label + ' palette'}
              aria-pressed={!solid
                ? colors.join() === pair.join()
                : base === pair[0]}
              on:click={() =>
                !solid ? edit({ colors: pair }) : apply(solidOption, pair[0])}
            >
              <i
                style:background={!solid
                  ? 'linear-gradient(115deg,' +
                    pair[0] +
                    (print ? ' 49%,' : ' 10%,') +
                    pair[1] +
                    (print ? ' 51%)' : ' 90%)')
                  : pair[0]}
              ></i>
            </button>
          {/each}
        </div>
      {/if}
      <div class="row">
        <button
          class:chosen={kind === 'media'}
          aria-pressed={kind === 'media'}
          on:click={() => {
            choosingPrint = false;
            dialog.open();
          }}
        >
          <Images size={14} />{print ? 'Change print photo' : 'Photo or video'}
        </button>
        <button
          aria-label="Upload background"
          title="Upload photo, video or GIF"
          disabled={busy}
          on:click={() => picker.click()}
        >
          <Upload size={15} />
        </button>
      </div>
      <input
        type="file"
        hidden
        bind:this={picker}
        aria-label="Background file"
        accept="image/jpeg,image/png,image/webp,image/gif,video/*"
        on:change={(e) => {
          upload(e.currentTarget.files[0]);
          e.currentTarget.value = '';
        }}
      />
      <MediaLibrary
        bind:this={dialog}
        {library}
        {publication}
        {resolveAsset}
        onPick={(asset) => useMedia(asset, choosingPrint)}
        addToProject={false}
      />
      {#if busy}<p role="status">Preparing background…</p>{/if}
      {#if error}<p role="alert">{error}</p>{/if}
      {#if kind === 'media'}
        <div class="effects" role="group" aria-label="Media treatment">
          {#each effects as effect}
            <button
              aria-pressed={(paper.effect || 'original') ===
                effect.toLowerCase()}
              on:click={() => setEffect(effect.toLowerCase())}
            >
              {effect}
            </button>
          {/each}
        </div>
      {/if}
      {#if !solid}
        {#if !media || print}
          <label class="animate">
            Animate background<input
              type="checkbox"
              checked={moving}
              on:change={(e) => edit({ animated: e.currentTarget.checked })}
            />
          </label>
        {/if}
        {#if print}<PrintControls
            {paper}
            photo={stills?.get(firstPhoto?.id) || photo}
            {edit}
          />{/if}
        {#if moving && (slide.motion === 'freeze' || (slide.output && slide.output !== 'mp4'))}<p
            role="status"
          >
            {slide.motion === 'freeze'
              ? 'Still frame is on.'
              : 'This slide exports as a still.'}
            <button
              class="enable"
              on:click={() => onApply(paper, undefined, undefined, true)}
            >
              Enable video
            </button>
          </p>{/if}
      {/if}
      {#if mediaLayout(slide) && slide.materials?.some(Boolean)}
        <ValueSlider
          name="Background margin"
          spec={{ label: 'Outer margin', min: 0, max: 200, unit: 'px' }}
          value={marginOf(slide)}
          onValue={(margin) =>
            solid
              ? apply(margin ? { style: 'solid', margin } : undefined)
              : edit({ margin })}
        />
      {/if}
      {#if !solid}
        <button
          class="more"
          aria-expanded={advanced}
          on:click={() => (advanced = !advanced)}
        >
          Adjust {print
            ? 'inks and crop'
            : media
              ? 'crop'
              : 'colors and ' + (moving ? 'motion' : 'angle')}
          <ChevronDown size={14} />
        </button>
        {#if advanced}
          {#if print}
            <button class="plain-photo" on:click={() => setEffect('original')}>
              Use unprinted photo
            </button>
          {/if}
          {#if !media || print}
            <div class="stops">
              {#each colors as color, i}
                <label>
                  <input
                    type="color"
                    aria-label={'Background color ' + (i + 1)}
                    value={color}
                    on:input={(e) =>
                      edit({
                        colors: colors.map((v, j) =>
                          j === i ? e.currentTarget.value : v,
                        ),
                      })}
                  />{color.toUpperCase()}
                </label>
                {#if i === 0}<button
                    aria-label="Swap colors"
                    on:click={() => edit({ colors: [colors[1], colors[0]] })}
                  >
                    <ArrowUpDown size={14} />
                  </button>{/if}
              {/each}
            </div>
          {/if}
          {#if media}
            <PositionPicker
              name="Background position"
              x={paper.x ?? 50}
              y={paper.y ?? 50}
              onChange={(x, y) => edit({ x, y })}
            />
            {#each [['zoom', 'Zoom', 100, 200, 100], ['x', 'Horizontal', 0, 100, 50], ['y', 'Vertical', 0, 100, 50]] as [key, label, min, max, defaultValue]}
              <ValueSlider
                name={'Background ' + label.toLowerCase()}
                spec={{ label, min, max, unit: '%' }}
                value={paper[key] ?? defaultValue}
                onValue={(n) => edit({ [key]: n })}
              />
            {/each}
          {:else}
            <ValueSlider
              name="Background angle"
              spec={{ label: 'Angle', min: 0, max: 360, unit: '°' }}
              value={paper.angle ?? defaultAngle(paper.style)}
              onValue={(angle) => edit({ angle })}
            />
            {#if moving}
              <ValueSlider
                name="Background cycles"
                spec={{ label: 'Cycles', min: 1, max: 4, unit: '×' }}
                value={paper.cycles ?? 1}
                onValue={(cycles) => edit({ cycles })}
              />
            {/if}
          {/if}
        {/if}
      {/if}
    </div>
  {/if}
</section>

<style>
  .paper {
    font: var(--control);
    color: var(--ink);
    padding-bottom: 3px;
  }
  .paper.drop {
    outline: 2px dashed var(--ink);
    outline-offset: 2px;
  }
  button {
    background: none;
    border: 0;
    border-radius: var(--radius);
    color: inherit;
    font: inherit;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
  }
  button:hover {
    background: var(--surface);
  }
  .summary,
  .toggle,
  .stops,
  .stops label,
  .more,
  .row,
  .label,
  .pairs,
  .effects {
    display: flex;
    align-items: center;
  }
  .summary {
    min-height: 50px;
    gap: 6px;
  }
  .standalone {
    min-height: 28px;
    margin-bottom: 8px;
  }
  h3 {
    font: var(--heading);
    margin: 0 auto 0 0;
  }
  .shuffle,
  .restore {
    height: 30px;
    flex-shrink: 0;
  }
  .shuffle {
    border: 1px solid var(--edge);
    gap: 5px;
    font: var(--caption);
    padding: 0 8px;
  }
  .restore {
    width: 28px;
  }
  .toggle {
    flex: 1;
    min-width: 0;
    height: 35px;
    gap: 9px;
  }
  .toggle strong {
    margin-right: auto;
    font: var(--heading);
  }
  .toggle[aria-expanded='true'] strong {
    font-weight: 600;
  }
  .value {
    font-size: 12px;
    color: #595c55;
  }
  .arrow {
    height: 30px;
    width: 19px;
  }
  [aria-expanded='true'] :global(svg.lucide-chevron-down) {
    transform: rotate(180deg);
  }
  .sample,
  .summary input[type='color'] {
    width: 34px;
    height: 26px;
  }
  .sample {
    border-radius: 3px;
    overflow: hidden;
  }
  .sample img,
  .sample video {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .body {
    padding: 6px 0 9px;
  }
  .row {
    display: grid;
    grid-template-columns: 1fr 32px;
    gap: 6px;
  }
  .row button {
    height: 32px;
    border: 1px solid var(--edge);
    font-size: 12px;
    white-space: nowrap;
    gap: 5px;
  }
  .row .chosen {
    border-color: var(--ink);
  }
  .animate {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 35px;
  }
  .animate input {
    width: 16px;
    height: 16px;
    margin: 0;
    accent-color: var(--ink);
  }

  .plain-photo {
    width: 100%;
    padding: 7px;
    border: 1px solid var(--edge);
    margin: 4px 0;
  }
  .dots {
    background: radial-gradient(circle, #232320 1.6px, #efece2 1.8px) 0 0 / 7px
      7px;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px 8px;
    margin-bottom: 14px;
  }
  .composed .preview {
    aspect-ratio: var(--ratio, 0.8);
    height: auto;
    max-width: 116px;
    border-radius: 0;
  }
  .paper-tile:hover {
    background: none;
  }
  .paper-tile {
    flex-direction: column;
    gap: 5px;
    font: var(--caption);
  }
  .label {
    gap: 4px;
  }
  .preview {
    outline: 1px solid var(--preview-edge);
    outline-offset: -1px;
    width: 100%;
    height: clamp(38px, 5vh, 48px);
    box-shadow: inset 0 0 0 1px var(--line);
    overflow: hidden;
    border-radius: 3px;
    position: relative;
  }
  .paper-tile[aria-pressed='true'] .preview,
  .pair[aria-pressed='true'] i {
    outline: 1.5px solid var(--ink);
    outline-offset: 2px;
  }
  .paper-tile[aria-pressed='true'] .label {
    font-weight: 650;
  }
  .pairs {
    gap: 8px;
    margin: 0 0 14px;
  }
  .pair {
    flex: 1;
    height: 24px;
  }
  .pair i {
    width: 100%;
    height: 100%;
    border-radius: 3px;
    box-shadow: inset 0 0 0 1px var(--preview-edge);
  }
  p {
    font: var(--caption);
    color: #5a5d57;
    display: block;
    margin: 5px 0;
  }
  p[role='alert'] {
    color: #902b15;
  }
  .enable {
    display: inline;
    text-decoration: underline;
  }
  .more,
  .stops {
    justify-content: space-between;
    width: 100%;
    height: 35px;
  }
  .more {
    border-top: 1px solid var(--line);
    margin-top: 5px;
    border-radius: 0;
    font-weight: 500;
  }
  .stops label {
    font:
      11px ui-monospace,
      monospace;
    gap: 4px;
  }
  .stops button {
    width: 24px;
    height: 28px;
  }
  .effects {
    gap: 3px;
    margin: 10px 0;
  }
  .effects button {
    font-size: 12px;
    padding: 6px 0;
    flex: 1;
  }
  .effects button[aria-pressed='true'] {
    color: white;
    background: var(--ink);
  }
</style>
