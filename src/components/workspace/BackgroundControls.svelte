<script>
  import { onDestroy, tick } from 'svelte';
  import {
    ChevronDown,
    Images,
    Upload,
    Play,
    ArrowUpDown,
  } from 'lucide-svelte';
  import {
    paperTone,
    pairForTone,
    gradients,
    patterns,
    palettes,
    marginOf,
    animatedPaper,
    movingPaper,
  } from '../../lib/backdrop.js';
  import { samplePhoto } from '../../lib/photo-colors.js';
  import { hasTitle, typeColor } from '../../lib/choreography.js';
  import { resolveAppearance } from '../../lib/appearance.js';
  import { mediaLayout } from '../../lib/layouts.js';
  import MediaLibrary from './MediaLibrary.svelte';
  import ValueSlider from './ValueSlider.svelte';
  import BackgroundTile from './BackgroundTile.svelte';
  export let publication, slide, resolveAsset, library, base, onApply;
  export let temporaryAsset = null;
  let expanded = false,
    advanced = false,
    drop = false,
    sample,
    root,
    hovered = '',
    picker,
    dialog,
    error = '',
    busy = false,
    task = 0;
  let cancelSample;
  const styles = { ...gradients, rings: patterns.rings, pleat: patterns.pleat };
  $: selectedStyle = paper?.style === 'drift' ? 'halo' : paper?.style;
  function thumbnail(style, selected, current, colors) {
    if (selected === style) return current;
    const option = { style, colors };
    if (current?.animated != null) option.animated = current.animated;
    return option;
  }
  $: paper = slide.backdrop;
  $: media = paper?.style === 'media';
  $: file = media
    ? temporaryAsset || publication.assets.find((a) => a.id === paper.assetId)
    : undefined;
  $: video = file?.type === 'video/mp4';
  $: moving = movingPaper(publication, paper) || video;
  $: ink = mediaLayout(slide)
    ? hasTitle(slide) && slide.layout !== 'ticker'
      ? slide.ink || typeColor(base)
      : ''
    : resolveAppearance(publication, slide).textColor;
  $: tone = paperTone(ink);
  $: suggestions = (sample ? [sample, ...palettes] : palettes).map((pair) =>
    pairForTone(pair, tone),
  );
  $: colors = paper?.colors || suggestions[0];
  $: firstPhoto = [
    ...(slide.materials || []),
    { assetId: slide.assetId },
    ...(slide.artwork || []),
  ]
    .map((m) =>
      publication.assets.find(
        (a) =>
          a.id === m?.assetId && ['image/png', 'image/jpeg'].includes(a.type),
      ),
    )
    .find(Boolean);
  $: sampleURL = expanded && firstPhoto ? resolveAsset(firstPhoto) : '';
  $: if (sampleURL !== undefined) readPalette(sampleURL);
  function readPalette(url) {
    cancelSample?.();
    sample = undefined;
    if (url) cancelSample = samplePhoto(url, (pair) => (sample = pair));
  }
  function apply(next, solid, asset) {
    if (busy) return;
    error = '';
    onApply(next, solid, asset);
  }
  function edit(patch) {
    apply({ ...paper, ...patch });
  }
  function select(style) {
    if (selectedStyle === style) return;
    advanced = false;
    apply(
      style
        ? {
            ...thumbnail(style, selectedStyle, paper, [...colors]),
            margin: paper?.margin,
          }
        : undefined,
    );
  }
  function useMedia(asset) {
    advanced = false;
    apply(
      {
        style: 'media',
        assetId: asset.id,
        effect: tone,
        margin: paper?.margin,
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
  <div class="summary">
    <button
      class="toggle"
      aria-label="Background options"
      aria-expanded={expanded}
      on:click={() => (expanded ? (expanded = false) : open())}
    >
      <strong>Background</strong>
      {#if !expanded}<span class="value">
          {media
            ? video
              ? 'Video'
              : 'Photo'
            : paper
              ? styles[selectedStyle]
              : 'Solid'}
        </span>{/if}
      {#if paper && !expanded}
        <span class="sample">
          {#if file}
            {#if video}<video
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
    {#if !paper}<input
        type="color"
        aria-label="Background"
        value={base}
        on:input={(e) => apply(undefined, e.currentTarget.value)}
      />{/if}
    <button
      class="arrow"
      aria-label={expanded ? 'Collapse background' : 'Expand background'}
      aria-expanded={expanded}
      on:click={() => (expanded ? (expanded = false) : open())}
      tabindex="-1"
    >
      <ChevronDown size={15} />
    </button>
  </div>
  {#if expanded}
    <div class="body">
      <div class="row">
        <button
          class:chosen={media}
          aria-pressed={media}
          on:click={() => dialog.open()}
        >
          <Images size={14} />Photo or video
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
        onPick={useMedia}
        addToProject={false}
      />
      {#if busy}<p role="status">Preparing background…</p>{/if}
      {#if error}<p role="alert">{error}</p>{/if}
      {#if media}
        <div class="effects" role="group" aria-label="Media treatment">
          {#each ['Original', 'Mono', 'Soft', 'Light', 'Dark'] as effect}
            <button
              aria-pressed={(paper.effect || 'original') ===
                effect.toLowerCase()}
              on:click={() => edit({ effect: effect.toLowerCase() })}
            >
              {effect}
            </button>
          {/each}
        </div>
      {/if}
      <div class="grid">
        <button
          class="paper-tile"
          aria-pressed={!paper}
          on:click={() => select(undefined)}
        >
          <span class="preview" style:background={base}></span>
          <span class="label">Solid</span>
        </button>
        {#each Object.entries(styles) as [key, name]}
          {@const option = thumbnail(key, selectedStyle, paper, colors)}
          <button
            class="paper-tile"
            aria-label={name + ' background'}
            aria-pressed={selectedStyle === key}
            on:click={() => select(key)}
            on:mouseenter={() => (hovered = key)}
            on:mouseleave={() => (hovered = '')}
            on:focus={() => (hovered = key)}
            on:blur={() => (hovered = '')}
          >
            <span class="preview">
              <BackgroundTile {base} paper={option} hover={hovered === key} />
            </span>
            <span class="label">
              {#if animatedPaper(option)}<Play
                  size={9}
                  fill="currentColor"
                />{/if}{name}
            </span>
          </button>
        {/each}
      </div>
      {#if !media}
        <div class="caption">{paper ? 'Palette' : 'Color'}</div>
        <div class="pairs">
          {#each suggestions as pair, i}
            {@const label =
              sample && i === 0
                ? 'From photo'
                : ['Cobalt', 'Melon', 'Lime', 'Clay', 'Ink'][
                    i - (sample ? 1 : 0)
                  ]}
            <button
              class="pair"
              title={label}
              aria-label={label + ' palette'}
              aria-pressed={paper
                ? colors.join() === pair.join()
                : base === pair[0]}
              on:click={() =>
                paper ? edit({ colors: pair }) : apply(undefined, pair[0])}
            >
              <i
                style:background={paper
                  ? 'linear-gradient(116deg,' +
                    pair[0] +
                    ' 50%,' +
                    pair[1] +
                    ' 50%)'
                  : pair[0]}
              ></i>
            </button>
          {/each}
        </div>
        {#if sample}<small>First swatch from your photo</small>{/if}
      {/if}
      {#if paper}
        {#if !media}
          <label class="animate">
            Animate background<input
              type="checkbox"
              checked={moving}
              on:change={(e) => edit({ animated: e.currentTarget.checked })}
            />
          </label>
        {/if}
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
        {#if mediaLayout(slide)}
          <ValueSlider
            name="Background margin"
            spec={{ label: 'Outer margin', min: 0, max: 200, unit: 'px' }}
            value={marginOf(slide)}
            onValue={(margin) => edit({ margin })}
          />
        {/if}
        <button
          class="more"
          aria-expanded={advanced}
          on:click={() => (advanced = !advanced)}
        >
          Adjust {media
            ? 'crop'
            : 'colors and ' + (moving ? 'motion' : 'angle')}
          <ChevronDown size={14} />
        </button>
        {#if advanced}
          {#if media}
            {#each [['zoom', 'Zoom', 100, 200, 100], ['x', 'Horizontal', 0, 100, 50], ['y', 'Vertical', 0, 100, 50]] as [key, label, min, max, defaultValue]}
              <ValueSlider
                name={'Background ' + label.toLowerCase()}
                spec={{ label, min, max, unit: '%' }}
                value={paper[key] ?? defaultValue}
                onValue={(n) => edit({ [key]: n })}
              />
            {/each}
          {:else}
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
            <ValueSlider
              name="Background angle"
              spec={{ label: 'Angle', min: 0, max: 360, unit: '°' }}
              value={paper.angle ?? (paper.style === 'foil' ? 78 : 55)}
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
    font: 12px var(--font);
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
    min-height: 37px;
    gap: 6px;
  }
  .toggle {
    flex: 1;
    min-width: 0;
    height: 35px;
    gap: 9px;
  }
  .toggle strong {
    margin-right: auto;
    font-weight: 400;
  }
  .toggle[aria-expanded='true'] strong {
    font-weight: 600;
  }
  .value {
    font-size: 11px;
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
    font-size: 11.5px;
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

  .caption {
    font-size: 11px;
    font-weight: 500;
    color: #545850;
    margin: 14px 0 6px;
  }
  .grid {
    margin-top: 14px;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .paper-tile:hover {
    background: none;
  }
  .paper-tile {
    flex-direction: column;
    gap: 5px;
    font: 11px var(--font);
  }
  .label {
    gap: 4px;
  }
  .preview {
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
    margin: 4px 0 7px;
  }
  .pair {
    flex: 1;
    height: 26px;
  }
  .pair i {
    width: 100%;
    height: 100%;
    border-radius: 3px;
  }
  small,
  p {
    font: 11px/1.4 var(--font);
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
    font-size: 11px;
    padding: 6px 0;
    flex: 1;
  }
  .effects button[aria-pressed='true'] {
    color: white;
    background: var(--ink);
  }
</style>
