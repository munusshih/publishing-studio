<script>
  import {
    cycleStart,
    framesOf,
    mediaLayout,
    layerSize,
    pinLayers,
    duplicateLayer,
    addFrontLayers,
    setLayout,
    putMaterial,
    moveMaterial,
  } from '../../lib/layouts.js';
  import { textOnly } from '../../lib/kinetic.js';
  import MotionControls from './MotionControls.svelte';
  import { setOptions } from '../../lib/layout-options.js';
  import BackgroundControls from './BackgroundControls.svelte';
  import { resolveAppearance } from '../../lib/appearance.js';
  import LayoutGrid from 'lucide-svelte/icons/layout-grid';
  import SlidersHorizontal from 'lucide-svelte/icons/sliders-horizontal';
  import Type from 'lucide-svelte/icons/type';
  import Motion from 'lucide-svelte/icons/clapperboard';
  import Palette from 'lucide-svelte/icons/palette';
  import { familyOf, layoutHint } from '../../lib/layout-menu.js';
  import LayoutGlyph from './LayoutGlyph.svelte';
  import PositionPicker from './PositionPicker.svelte';
  import Maximize from 'lucide-svelte/icons/maximize';
  import Crop from 'lucide-svelte/icons/crop';
  import Scan from 'lucide-svelte/icons/scan';
  import RefreshCw from 'lucide-svelte/icons/refresh-cw';
  import AppWindow from 'lucide-svelte/icons/app-window';
  import ChevronDown from 'lucide-svelte/icons/chevron-down';
  import LayoutGallery from './LayoutGallery.svelte';
  import MediaLibrary from './MediaLibrary.svelte';
  export let library;
  export let preview = null;
  let libraryDialog;
  import { tick } from 'svelte';
  import {
    ArrowUpDown,
    ArrowRight,
    Copy,
    Globe,
    Upload,
    Images,
    X,
    Plus,
  } from 'lucide-svelte';
  export let publication;
  export let slide;
  export let resolveAsset;
  export let onChange;
  export let onWebsite;
  import ReorderHandle from './ReorderHandle.svelte';
  import { reorder } from './reorder.js';
  export let onFiles;
  export let allowProject = true;
  export let index = 0;
  import ValueSlider from './ValueSlider.svelte';
  import LayoutControls from './LayoutControls.svelte';
  import MarkControls from './MarkControls.svelte';
  import TypePicker from './TypePicker.svelte';
  import TypeSequence from './TypeSequence.svelte';
  import TypeControls from './TypeControls.svelte';
  import PhotoFilters from './PhotoFilters.svelte';
  import { photoFilters, thumbnail } from '../../lib/photo-filters.js';
  import TypeSection from './TypeSection.svelte';
  export let onType = () => {};
  let picker,
    root,
    stills,
    allLayouts = false,
    adjusting = false,
    choosingType = false,
    sequence = false,
    frameLabels = false;
  $: typePreview = !!preview && textOnly(preview);
  $: design = preview || slide;
  function background(paper, solid, asset, enabled) {
    const target = preview || slide;
    if (asset && !publication.assets.some((a) => a.id === asset.id)) {
      if (preview) preview.trialAsset = asset;
      else publication.assets.push(structuredClone(asset));
    }
    if (preview && preview.trialAsset?.id !== paper?.assetId)
      delete preview.trialAsset;
    target.backdrop = paper;
    if (enabled) {
      if (target.motion === 'freeze') target.motion = 'smooth';
      target.output = undefined;
    }
    if (solid) target.settings = { ...target.settings, background: solid };
    changeOptions();
  }
  function top() {
    const pane = root?.closest('.controls');
    if (pane) pane.scrollTop = 0;
    const bar = root?.querySelector('.switcher');
    if (
      bar &&
      matchMedia('(max-width:800px)').matches &&
      root.getBoundingClientRect().top < bar.getBoundingClientRect().top
    )
      root.scrollIntoView({ block: 'start' });
  }
  let browsingAt = 0;
  async function startPreview(candidate) {
    const pane = root?.closest('.controls');
    const type = textOnly(candidate || preview || slide);
    panel = type ? 'Type' : 'Layout';
    choosingType = type;
    if (candidate && pane && !preview) browsingAt = pane.scrollTop;
    const returning = preview && !candidate;
    adjusting = !!candidate && !type;
    preview = candidate;
    await tick();
    if (pane) pane.scrollTop = returning ? browsingAt : 0;
    if (candidate && matchMedia('(max-width:800px)').matches)
      document.querySelector('.stage')?.scrollIntoView({ block: 'start' });
  }
  function tryVariant(id, direction) {
    // A direction change adjusts a carousel in place without starting another trial.
    if (direction !== undefined) {
      setLayout(design, id);
      setOptions(design, { direction });
      changeOptions();
      return;
    }
    const next = items.some(Boolean)
      ? structuredClone(preview || slide)
      : slide;
    setLayout(next, id);
    if (next === slide) update();
    else startPreview(next);
  }
  function changeOptions() {
    if (preview) preview = { ...preview };
    else update();
  }
  export async function focusSlot(i) {
    panel = 'Materials';
    if (i >= 0) index = i;
    await tick();
    top();
    revealRow(i);
  }
  export let panel = mediaLayout(slide) ? 'Materials' : 'Layout';
  let list,
    announcement = '';
  const tabs = [
    ['Materials', 'Media', Images, 'Add, reorder and crop'],
    ['Layout', 'Layout', LayoutGrid, 'Choose and adjust a layout'],
    ['Type', 'Type', Type, 'Text, captions and type motion'],

    ['Backdrop', 'Backdrop', Palette, 'Background color, image or video'],
  ];
  let selectedType = '';
  export async function focusType(key) {
    selectedType = key;
    if (key === 'rule') adjusting = false;
    choosingType = sequence = frameLabels = false;
    await tick();
    const pane = root?.closest('.controls');
    const focus = root?.querySelector('[data-focus="true"]');
    if (!pane || !focus) return;
    const bottom = pane.getBoundingClientRect().bottom;
    const top =
      root.querySelector('.switcher')?.getBoundingClientRect().bottom ??
      pane.getBoundingClientRect().top;
    const box = focus.getBoundingClientRect();
    if (box.bottom > bottom - 12 || box.top < top)
      pane.scrollTop += box.top - top - 12;
  }
  $: inLayout = panel === 'Layout' || panel === 'Motion';
  async function openTypePicker() {
    choosingType = true;
    sequence = false;
    await showTab('Type');
    root.querySelector('.type-picker')?.scrollIntoView({ block: 'nearest' });
  }
  async function focusFrame() {
    frameLabels = true;
    choosingType = false;
    await showTab('Type');
    root.querySelector('[data-frame="' + index + '"]')?.focus();
  }
  function adjustLayout() {
    adjusting = true;
    top();
  }
  async function showTab(tab) {
    if (tab === 'Type' && selectedType === 'rule') selectedType = '';
    if (tab === 'Layout' && textOnly(slide) && !preview) adjusting = false;
    panel = tab;
    top();
    await tick();
    if (tab === 'Materials') revealRow(index);
  }
  function revealRow(i, focus = false) {
    const row = list?.querySelector('[data-row="' + i + '"]');
    if (!row) return;
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
    if (focus) row.querySelector('.handle')?.focus({ preventScroll: true });
  }
  async function move(from, to, focus = false) {
    if (!moveMaterial(slide, from, to)) return;
    index = to;
    preview = null;
    update();
    announcement = 'Moved material ' + (from + 1) + ' to position ' + (to + 1);
    await tick();
    revealRow(to, focus);
    onFocusMaterial(to);
  }
  export let onFocusMaterial = () => {};
  export let time = 0;
  function select(i) {
    index = i;
    preview = null;
    tick().then(() => revealRow(i));
    if (items[i]) onFocusMaterial(i);
  }

  $: count = framesOf(slide).length;
  $: items = slide.materials || [];
  // A print can reuse one of the already-decoded foreground photos.
  $: extraSource = items.some((m) => m?.assetId === slide.backdrop?.assetId)
    ? undefined
    : slide.backdrop?.assetId;
  $: chosen = items[index];
  $: current = publication.assets.find((a) => a.id === chosen?.assetId);
  $: site = current?.website || chosen?.website;
  $: framed = items.slice(0, count).flatMap((item, i) => {
    if (!item?.browserFrame) return [];
    const asset = publication.assets.find((a) => a.id === item.assetId);
    const site = asset?.website || item.website;
    return site ? [{ i, item, host: new URL(site.url).hostname }] : [];
  });
  $: filled = items.slice(0, count).filter(Boolean).length;
  function update() {
    onChange();
  }
  function pickLayout(id) {
    if (!mediaLayout(slide) && id !== 'project')
      panel = items.some(Boolean) ? 'Layout' : 'Materials';
    if (preview?.layout === id) {
      // A preview may have explicitly reset overrides that existed on the original.
      for (const k of [
        'layoutOptions',
        'overlayWidth',
        'overlayY',
        'fullHeight',
        'verticalGallery',
        'cuts',
        'gap',
        'output',
        'transition',
      ])
        if (!(k in preview)) delete slide[k];
      const { trialAsset, ...choice } = preview;
      if (trialAsset && !publication.assets.some((a) => a.id === trialAsset.id))
        publication.assets.push(structuredClone(trialAsset));
      Object.assign(slide, choice);
    } else setLayout(slide, id, publication.title);
    selectedType = '';
    if (textOnly(slide)) panel = 'Type';
    choosingType = sequence = frameLabels = false;
    index = 0;
    adjusting = !textOnly(slide);
    top();
    preview = null;
    update();
  }
  function swap(i) {
    pinLayers(slide);
    const a = slide.materials;
    while (a.length <= Math.max(index, i)) a.push(null);
    [a[index], a[i]] = [a[i], a[index]];
    index = i;
    update();
  }
  function choose(asset) {
    const adding = asset && slide.layout === 'layers' && items.length === index;
    if (adding || !asset) pinLayers(slide);
    if (
      !asset &&
      (slide.layout === 'layers' ||
        (cycleStart(slide) >= 0 && index >= cycleStart(slide)))
    ) {
      slide.materials.splice(index, 1);
      index = Math.max(0, Math.min(index, slide.materials.length - 1));
    } else putMaterial(slide, index, asset);
    if (adding) select(addFrontLayers(slide, index));
    preview = null;
    update();
  }
  function sourceDetails(material, asset, layout, i, count) {
    if (i >= count && asset) return 'Hidden in this layout';
    const parts = [];
    if (layout === 'layers')
      parts.push(
        i === 0 ? 'Front' : i === count - 1 ? 'Back' : 'Layer ' + (i + 1),
      );
    if (layout === 'overlay') parts.push(i === 0 ? 'Foreground' : 'Background');
    if (!asset) return parts.join(' / ');
    if (material.hero) parts.push('Hero');
    if (asset.website) parts.push('Website');
    else if (asset.kind === 'gif') parts.push('GIF');
    else if (asset.type === 'video/mp4') parts.push('Video');
    if (material.x < 0.4) parts.push('Left crop');
    else if (material.x > 0.6) parts.push('Right crop');
    else if (material.y < 0.4) parts.push('Top crop');
    else if (material.y > 0.6) parts.push('Bottom crop');
    return parts.join(' / ');
  }
  $: photos = items
    .slice(0, count)
    .filter(
      (m) =>
        m &&
        publication.assets.some(
          (a) => a.id === m.assetId && a.type.startsWith('image/'),
        ),
    );
  function applyFilter(look, all) {
    for (const item of all ? photos : [chosen]) {
      if (look === 'original') delete item.filter;
      else item.filter = look;
    }
    update();
  }
  function edit(patch) {
    Object.assign(chosen, patch);
    update();
  }
</script>

<section bind:this={root} class="inspector" aria-label="Slide controls">
  {#if mediaLayout(slide)}
    <div class="switcher" role="group" aria-label="Inspector">
      {#each tabs as [tab, label, icon, hint]}
        {@const locked =
          !!preview &&
          (tab === 'Materials' || tab === (typePreview ? 'Layout' : 'Type'))}
        <button
          aria-label={label}
          aria-pressed={panel === tab || (tab === 'Layout' && inLayout)}
          title={locked
            ? 'Apply or cancel the preview to edit ' + label.toLowerCase()
            : label + ' / ' + hint}
          disabled={locked}
          on:click={() => showTab(tab)}
        >
          <svelte:component
            this={icon}
            size={18}
            strokeWidth={panel === tab ? 2 : 1.6}
          />
          {label}
        </button>
      {/each}
    </div>
    {#if preview}
      <div class="candidate">
        <button class="quiet" on:click={() => startPreview(null)}>
          Cancel
        </button>
        <button on:click={() => pickLayout(preview.layout)}>
          Apply layout
        </button>
      </div>
      {@const hiddenCount = preview.materials
        .slice(framesOf(preview).length)
        .filter(Boolean).length}
      {#if hiddenCount}<p class="hint">
          {hiddenCount}
          {hiddenCount === 1 ? 'item is' : 'items are'} hidden. All are kept.
        </p>{/if}
    {/if}
  {/if}
  <div class="section" hidden={mediaLayout(slide) && !inLayout}>
    {#if mediaLayout(slide) && inLayout}
      {#if textOnly(design)}
        <button
          class="route"
          aria-label="Edit text cards"
          on:click={() => showTab('Type')}
        >
          <Type size={16} />{familyOf(design.layout).name}<span>
            Edit text cards
          </span><ArrowRight size={15} />
        </button>
      {:else}
        <div class="current-layout">
          <h3 title={layoutHint(design)}>
            <span class="family">
              <LayoutGlyph
                family={familyOf(design.layout).root}
                size={18}
              />{familyOf(design.layout).name}
            </span>
            <span class="layout-actions">
              <button
                class="adjust"
                aria-expanded={adjusting && panel === 'Layout'}
                aria-label="Adjust layout"
                on:click={() => {
                  adjusting = panel === 'Motion' || !adjusting;
                  panel = 'Layout';
                  top();
                }}
              >
                <SlidersHorizontal size={15} />
                Adjust
              </button>
              <button
                class="adjust"
                aria-expanded={panel === 'Motion'}
                on:click={() =>
                  showTab(panel === 'Motion' ? 'Layout' : 'Motion')}
              >
                <Motion size={15} />Motion
              </button>
            </span>
          </h3>
          {#if adjusting && panel === 'Layout'}
            <LayoutControls
              slide={design}
              onVariant={tryVariant}
              onChange={changeOptions}
            />
          {/if}
        </div>
      {/if}
      {#if !preview && panel === 'Layout'}
        <MarkControls
          line
          {slide}
          bind:selectedType
          onChange={update}
          {onType}
          base={resolveAppearance(publication, slide).background}
          {index}
          title={publication.title}
        />
      {/if}
    {/if}
    {#if allowProject && !mediaLayout(slide)}
      <h3>
        Slide format<button
          class="text-layout"
          aria-pressed={(slide.layout || 'project') === 'project'}
          on:click={() => pickLayout('project')}
        >
          Text template
        </button>
      </h3>
    {/if}
    {#if !mediaLayout(slide) || panel === 'Layout' || panel === 'Backdrop'}
      {#key JSON.stringify( [mediaLayout(slide), extraSource, items.map((m) => m?.assetId)] )}
        <LayoutGallery
          show={!mediaLayout(slide) || panel === 'Layout'}
          bind:all={allLayouts}
          onAdjust={adjustLayout}
          bind:stills
          {slide}
          {publication}
          {resolveAsset}
          {preview}
          onPick={pickLayout}
          onPreview={startPreview}
        />
      {/key}
      {#if mediaLayout(slide) && panel === 'Layout' && !preview && !textOnly(slide)}
        <button
          class="route"
          aria-label="Text-only layouts"
          on:click={openTypePicker}
        >
          <Type size={16} />Text-only layouts<span>Type</span><ArrowRight
            size={15}
          />
        </button>
      {/if}
    {/if}
  </div>
  {#if mediaLayout(slide)}
    {#if panel === 'Backdrop'}
      <BackgroundControls
        standalone
        {stills}
        {library}
        {resolveAsset}
        {publication}
        slide={design}
        base={resolveAppearance(publication, design).background}
        temporaryAsset={design.trialAsset}
        onApply={background}
        onRestored={changeOptions}
      />
    {/if}
    {#if panel === 'Motion'}
      <MotionControls
        slide={design}
        {publication}
        {time}
        onChange={changeOptions}
        bind:index
        {onFocusMaterial}
        onVariant={tryVariant}
      />
    {/if}
    {#if panel === 'Type'}
      {#if typePreview}
        <h3>
          <span class="family">
            <LayoutGlyph family={design.layout} size={17} />{familyOf(
              design.layout,
            ).name}
          </span>
        </h3>
      {:else if textOnly(design)}
        <h3>
          <button
            class="adjust"
            aria-label="Text-only layouts"
            aria-expanded={choosingType}
            on:click={() => {
              choosingType = !choosingType;
              sequence = false;
            }}
          >
            <LayoutGlyph family={design.layout} size={17} />{familyOf(
              design.layout,
            ).name}<ChevronDown size={14} />
          </button>
          <button
            class="adjust"
            aria-expanded={sequence}
            on:click={() => {
              sequence = !sequence;
              choosingType = false;
            }}
          >
            <Motion size={15} />Sequence
          </button>
        </h3>
      {/if}
      {#if textOnly(design) && (choosingType || typePreview)}
        <TypePicker
          {slide}
          {publication}
          {resolveAsset}
          {preview}
          {allowProject}
          onPick={pickLayout}
          onPreview={startPreview}
          onAdjust={() => {
            if (!preview) choosingType = false;
          }}
        />
      {/if}
      {#if !preview}
        {#if sequence && textOnly(slide)}
          <section class="card-sequence" aria-label="Card sequence">
            <TypeSequence {slide} onChange={update} resettable />
            <MotionControls
              {slide}
              {publication}
              {time}
              onChange={update}
              bind:index
              {onFocusMaterial}
              onVariant={tryVariant}
            />
          </section>
        {/if}
        {#if framed.length && !textOnly(slide)}
          <TypeSection
            label={framed.length === 1 ? 'Frame label' : 'Frame labels'}
            bind:open={frameLabels}
          >
            {#each framed as { i, item, host } (i)}
              <div class="frame-label">
                <label>
                  {#if framed.length > 1}Frame {i + 1}{/if}
                  <input
                    type="text"
                    maxlength="120"
                    aria-label={framed.length === 1
                      ? 'Frame label'
                      : 'Frame ' + (i + 1)}
                    data-frame={i}
                    value={item.frameLabel ?? host}
                    placeholder="Blank"
                    on:focus={() => {
                      index = i;
                      onFocusMaterial(i);
                    }}
                    on:input={(e) => {
                      item.frameLabel = e.currentTarget.value;
                      update();
                    }}
                  />
                </label>
                {#if item.frameLabel != null}<button
                    class="plain"
                    on:click={() => {
                      delete item.frameLabel;
                      update();
                    }}
                  >
                    Reset
                  </button>{/if}
              </div>
            {/each}
          </TypeSection>
        {/if}
        <TypeControls
          {slide}
          {publication}
          bind:index
          {onType}
          bind:selectedType
          onChange={update}
        />
        {#if !textOnly(slide)}
          <TypeSection label="Text-only layouts" bind:open={choosingType}>
            <TypePicker
              {slide}
              {publication}
              {resolveAsset}
              {allowProject}
              onPick={pickLayout}
              onPreview={startPreview}
            />
          </TypeSection>
        {/if}
      {/if}
    {/if}
    {#if textOnly(slide) && panel === 'Materials'}
      <h3>Text only</h3>
      <button class="words" on:click={() => showTab('Type')}>
        <Type size={16} />Edit text cards
      </button>
      <p class="hint">
        Choose a photo layout to show media. Your existing media stays on this
        slide.
      </p>
      <button class="quiet words" on:click={() => showTab('Layout')}>
        <LayoutGrid size={16} />Change layout
      </button>
    {:else}
      <div class="section material-section" hidden={panel !== 'Materials'}>
        <h3>
          <span>{slide.layout === 'layers' ? 'Layers' : 'Media'}</span>
          <small>
            {filled} / {count}
          </small>
          {#if (slide.layout === 'layers' || cycleStart(slide) >= 0) && items.length < 20 && index < items.length}
            <button
              class="append"
              aria-label={slide.layout === 'layers'
                ? 'Add layer'
                : 'Add material'}
              on:click={() => select(items.length)}
            >
              <Plus size={14} />
              {slide.layout === 'layers' ? 'Add layer' : 'Add'}
            </button>
          {/if}
        </h3>
        {#if slide.layout === 'layers'}<p class="hint">
            Drag on the canvas to move. New layers start centered in front.
          </p>{/if}
        <div
          class="materials"
          use:reorder={{ move, files: onFiles }}
          bind:this={list}
          role="list"
          aria-label="Ordered materials"
        >
          {#each Array(Math.max(count, items.length, index + 1)) as _, i}
            {@const asset = publication.assets.find(
              (a) => a.id === items[i]?.assetId,
            )}
            {@const detail = sourceDetails(
              items[i],
              asset,
              slide.layout,
              i,
              count,
            )}
            {#if i < count || asset || i === index}
              <div
                class="material"
                data-row={i}
                role="listitem"
                draggable={!!asset}
                data-reorder="material"
                class:active={i === index}
                class:unused={i >= count && !!asset}
              >
                <ReorderHandle
                  label={'material ' + (i + 1)}
                  disabled={!asset}
                />
                <button
                  class="source"
                  title={asset?.originalName || asset?.name}
                  aria-label={'Select material ' + (i + 1)}
                  aria-pressed={i === index}
                  on:click={() => select(i)}
                >
                  {#if asset}
                    {#if asset.type === 'video/mp4'}<video
                        muted
                        playsinline
                        preload="metadata"
                        src={resolveAsset(asset)}
                      ></video>
                    {:else if photoFilters[items[i]?.filter || 'original'][1]}<img
                        alt=""
                        draggable="false"
                        src={resolveAsset(asset)}
                        style:filter={photoFilters[
                          items[i]?.filter || 'original'
                        ][1]}
                      />{:else}<canvas
                        width="132"
                        height="114"
                        aria-hidden="true"
                        use:thumbnail={{
                          src: resolveAsset(asset),
                          look: items[i]?.filter,
                        }}
                      ></canvas>{/if}
                  {:else}<span class="placeholder">
                      <Plus size={14} />
                    </span>{/if}
                  <span class="source-name">
                    <strong>
                      {asset?.website
                        ? asset.originalName?.replace(/\.mp4$/i, '') ||
                          new URL(asset.website.url).hostname
                        : asset?.originalName || asset?.name || 'Add material'}
                    </strong>
                    {#if detail}<small>{detail}</small>{/if}
                  </span>
                </button>
                {#if i !== index && (asset || chosen)}
                  <button
                    title={'Swap with material ' + (index + 1)}
                    aria-label={'Swap materials ' +
                      (index + 1) +
                      ' and ' +
                      (i + 1)}
                    class="icon-button swap"
                    on:click={() => swap(i)}
                  >
                    <ArrowUpDown size={15} />
                  </button>
                {:else if asset}
                  <button
                    class="icon-button"
                    aria-label="Remove material"
                    title="Remove material"
                    on:click={() => choose(null)}
                  >
                    <X size={14} />
                  </button>
                {/if}
              </div>
            {/if}
          {/each}
        </div>
        <span class="sr-only" aria-live="polite">{announcement}</span>

        <h3 class="material-title">
          {site
            ? 'Website recording'
            : current
              ? 'Replace selected'
              : 'Add media'}
        </h3>
        {#if site}
          <div class="site-source">
            <Globe size={15} />
            <span title={site.url}>{new URL(site.url).hostname}</span>
            {#if onWebsite}
              <button
                class="record"
                aria-label="Re-record website"
                on:click={() => onWebsite(index, site)}
              >
                <RefreshCw size={14} /> Re-record
              </button>
            {/if}
          </div>
        {/if}
        <div class="actions">
          <button class="quiet" on:click={() => picker.click()}>
            <Upload size={14} />Upload
          </button>
          {#if onWebsite && !site}
            <button
              class="quiet"
              title="Record a website"
              on:click={() => onWebsite(index)}
            >
              <Globe size={14} />Website
            </button>
          {/if}
          <button
            class="quiet"
            title="Reuse a material"
            aria-label="Reuse a material"
            on:click={() => libraryDialog.open()}
          >
            <Images size={15} />Reuse
          </button>
        </div>
        <input
          bind:this={picker}
          type="file"
          multiple
          hidden
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
          on:change={(e) => {
            onFiles([...e.currentTarget.files], index);
            e.currentTarget.value = '';
          }}
        />
        {#if current && index < count}
          {#if current.website || chosen.website}
            <label class="option">
              <span class="family">
                <AppWindow size={15} />Browser frame
              </span><input
                type="checkbox"
                checked={!!chosen.browserFrame}
                on:change={(e) =>
                  edit({ browserFrame: e.currentTarget.checked })}
              />
            </label>
            {#if chosen.browserFrame}
              <button
                class="route"
                aria-label="Edit frame label"
                on:click={focusFrame}
              >
                <Type size={16} />Edit frame label<span>Type</span><ArrowRight
                  size={15}
                />
              </button>
            {/if}
          {/if}
        {/if}
        {#if chosen?.website && !current?.website}<p class="hint">
            Saved screenshot. Re-record the page to replace it with video.
          </p>{/if}
        {#if panel === 'Materials'}
          <MediaLibrary
            bind:this={libraryDialog}
            {library}
            {publication}
            {resolveAsset}
            onPick={choose}
          />
        {/if}

        {#if current && index < count}
          {#if slide.layout === 'overlay' && index > 0}
            <label class="option">
              Show this shot alone
              <input
                type="checkbox"
                checked={!!chosen.solo}
                on:change={(e) => edit({ solo: e.currentTarget.checked })}
              />
            </label>
            {#if !chosen.solo && !slide.fullHeight}<label>
                Move foreground to bottom <input
                  type="checkbox"
                  checked={!!chosen.dockBottom}
                  on:change={(e) =>
                    edit({ dockBottom: e.currentTarget.checked })}
                />
              </label>{/if}
          {/if}
          {#if slide.layout === 'layers'}
            <h3 class="material-title">
              Layer {index + 1}
              {#if items.length < 20}
                <button
                  class="append"
                  aria-label="Duplicate layer"
                  on:click={() => {
                    duplicateLayer(slide, index);
                    update();
                    select(index);
                  }}
                >
                  <Copy size={14} />Duplicate
                </button>
              {/if}
              <button
                class="append"
                on:click={() => edit({ layerX: 0, layerY: 0 })}
              >
                Center
              </button>
            </h3>
            <div class="position">
              <ValueSlider
                spec={{ label: 'Layer size', min: 5, max: 160, unit: '%' }}
                value={chosen.layerSize ?? layerSize(index, items.length)}
                onValue={(layerSize) => edit({ layerSize })}
              />
              <ValueSlider
                spec={{ label: 'Rotation', min: -180, max: 180, unit: '°' }}
                value={chosen.rotation ?? 0}
                onValue={(rotation) => edit({ rotation })}
              />
              <details class="fine">
                <summary>Layer position</summary>
                {#each ['layerX', 'layerY'] as key}
                  <ValueSlider
                    spec={{
                      label: key === 'layerX' ? 'Horizontal' : 'Vertical',
                      min: -100,
                      max: 100,
                      unit: '%',
                    }}
                    value={chosen[key] ?? 0}
                    onValue={(v) => edit({ [key]: v })}
                  />
                {/each}
              </details>
            </div>
          {/if}
          <h3 class="material-title">
            <span class="family"><Crop size={15} />Crop</span>
            {#if (chosen.x ?? 0.5) !== 0.5 || (chosen.y ?? 0.5) !== 0.5 || (chosen.zoom ?? 1) !== 1}
              <button
                class="append"
                on:click={() => edit({ x: 0.5, y: 0.5, zoom: 1 })}
              >
                Reset crop
              </button>
            {/if}
          </h3>
          <div class="fit segments">
            {#each [[undefined, 'Auto'], ['contain', 'Fit'], ['cover', 'Fill']] as [fit, label]}
              <button
                aria-pressed={chosen.fit === fit}
                on:click={() => edit({ fit })}
              >
                {#if !fit}<Crop size={15} />{:else if fit === 'contain'}<Scan
                    size={15}
                  />{:else}<Maximize size={15} />{/if}
                {label}
              </button>
            {/each}
          </div>

          <div class="position">
            {#if chosen.fit === 'contain'}<label>
                Extend edges<input
                  type="checkbox"
                  checked={chosen.extend || false}
                  on:change={(e) => edit({ extend: e.currentTarget.checked })}
                />
              </label>{/if}
            <PositionPicker
              x={(chosen.x ?? 0.5) * 100}
              y={(chosen.y ?? 0.5) * 100}
              onChange={(x, y) => edit({ x: x / 100, y: y / 100 })}
            />
            <ValueSlider
              spec={{ label: 'Zoom', min: 100, max: 200, unit: '%' }}
              value={Math.round((chosen.zoom ?? 1) * 100)}
              onValue={(v) => edit({ zoom: v / 100 })}
            />
            <details class="fine">
              <summary>Fine-tune position<ChevronDown size={15} /></summary>
              {#each ['x', 'y'] as key}
                <ValueSlider
                  spec={{
                    label: key === 'x' ? 'Horizontal' : 'Vertical',
                    min: 0,
                    max: 100,
                    unit: '%',
                  }}
                  value={Math.round((chosen[key] ?? 0.5) * 100)}
                  onValue={(v) => edit({ [key]: v / 100 })}
                />
              {/each}
            </details>
          </div>
          {#if photos.includes(chosen)}
            <PhotoFilters
              src={resolveAsset(current)}
              look={chosen.filter}
              multiple={photos.length > 1}
              change={applyFilter}
            />
          {/if}
          <h3 class="material-title">
            <span class="family">
              <span
                class="edge-sample"
                style:border-radius={Math.min(chosen.radius || 0, 50) + '%'}
                style:border-color={chosen.stroke || '#222'}
              ></span>Corners & border
            </span>
            {#if chosen.radius || chosen.border}
              <button
                class="append"
                on:click={() =>
                  edit({ radius: 0, border: 0, stroke: undefined })}
              >
                Reset edges
              </button>
            {/if}
          </h3>
          <div class="edges" role="group" aria-label="Edge presets">
            {#each [[0, 0, 'Square'], [8, 0, 'Soft'], [24, 0, 'Round'], [6, 10, 'Outline']] as [radius, border, name]}
              <button
                class="quiet"
                aria-pressed={(chosen.radius || 0) === radius &&
                  (chosen.border || 0) === border}
                on:click={() =>
                  edit({ radius, border, stroke: chosen.stroke || '#171913' })}
              >
                <span
                  class="edge-icon"
                  class:outlined={border > 0}
                  style:border-radius={radius + '%'}
                ></span>{name}
              </button>
            {/each}
          </div>
          <div class="position">
            <ValueSlider
              spec={{ label: 'Corners', min: 0, max: 50, unit: '%' }}
              value={chosen.radius || 0}
              onValue={(radius) => edit({ radius })}
            />
            <ValueSlider
              spec={{ label: 'Border', min: 0, max: 50, unit: 'px' }}
              value={chosen.border || 0}
              onValue={(border) =>
                edit({ border, stroke: chosen.stroke || '#171913' })}
            />
            {#if chosen.border}
              <label>
                Border color<input
                  type="color"
                  aria-label="Border color"
                  value={chosen.stroke || '#ffffff'}
                  on:input={(e) => edit({ stroke: e.currentTarget.value })}
                />
              </label>
            {/if}
            {#if filled > 1}<button
                class="quiet"
                on:click={() => {
                  for (const m of items)
                    if (m)
                      Object.assign(m, {
                        radius: chosen.radius || 0,
                        border: chosen.border || 0,
                        stroke: chosen.stroke || '#ffffff',
                      });
                  update();
                }}
              >
                Apply edges to all photos
              </button>{/if}
          </div>
        {/if}
      </div>
    {/if}
  {/if}
</section>

<style>
  .current-layout {
    padding-bottom: 12px;
    margin-bottom: 12px;
    border-bottom: 1px solid var(--line);
  }
  .current-layout h3 {
    margin: 0;
    min-height: 32px;
  }
  .layout-actions {
    display: flex;
    gap: 3px;
    flex-shrink: 0;
  }
  .family {
    min-width: 0;
  }
  .route {
    display: flex;
    width: 100%;
    align-items: center;
    background: white;
    color: var(--ink);
    min-height: 42px;
    gap: 7px;
    font: var(--control);
    border: 0;
    padding: 0 2px;
    margin: 6px 0;
    border-top: 1px solid var(--line);
    border-radius: 0;
  }
  .route span {
    margin-left: auto;
    font: var(--caption);
    color: var(--muted);
  }
  .route:hover {
    background: var(--surface);
  }
  .card-sequence {
    margin: 12px 0 18px;
  }
  .frame-label button.plain {
    font: var(--control);
    border: 0;
    background: none;
    color: var(--ink);
    padding: 6px;
  }
  .frame-label button.plain:hover {
    text-decoration: underline;
  }
  .frame-label + .frame-label {
    margin-top: 8px;
  }

  .words {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    width: 100%;
    height: 34px;
    margin-top: 10px;
    font: var(--control);
  }
  .adjust[aria-expanded='true'] {
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .adjust {
    border-radius: 4px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: none;
    border: 0;
    color: var(--ink);
    font: var(--control);
    padding: 7px 4px;
  }
  .adjust:hover {
    background: var(--surface);
  }
  .current-layout :global(section) {
    margin-top: 10px;
  }
  .candidate {
    display: flex;
    gap: 8px;
    position: sticky;
    top: 60px;
    background: white;
    padding: 10px 0;
    border-bottom: 1px solid var(--line);
    margin: -15px 0 12px;
    z-index: 3;
  }
  .candidate button {
    font: var(--control);
    padding: 9px;
    flex: 1;
    border-radius: 4px;
  }
  .candidate button:last-child {
    flex: 1.5;
  }
  .inspector {
    scroll-margin-top: calc(var(--bar) + var(--alert-height));
    --control: 400 13px/18px var(--font);
    --heading: 600 14px/22px var(--font);
    --caption: 400 12px/17px var(--font);
    --field-width: 60%;
    --field-height: 34px;
    --control-height: 46px;
    --selected: var(--ink);
    --tint: var(--surface);
    font: var(--control);
  }
  .section {
    padding: 0 0 10px;
  }
  h3 {
    margin: 0 0 11px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font: var(--heading);
  }
  small {
    color: #6c7069;
    font: var(--caption);
    font-weight: 400;
  }
  .text-layout {
    border: 0;
    background: none;
    color: #535550;
    font: var(--caption);
    padding: 4px 0;
    font-weight: 500;
  }
  .text-layout {
    border-radius: 4px;
    padding: 4px 10px;
    background: var(--tint);
  }
  .text-layout[aria-pressed='true'] {
    background: var(--selected);
    color: white;
  }
  .source:hover {
    background: var(--tint);
  }
  .inspector :global(select:not(:where(dialog *))) {
    appearance: none;
    width: var(--field-width);
    height: var(--field-height);
    flex: none;
    border: 1px solid var(--line);
    background: var(--paper)
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16'%3E%3Cpath fill='none' stroke='%23575b54' stroke-width='1.5' d='m4 6 4 4 4-4'/%3E%3C/svg%3E")
      no-repeat right 9px center;
    font: var(--control);
    color: var(--ink);
    border-radius: var(--radius);
    padding: 0 28px 0 10px;
    min-width: 0;
    text-overflow: ellipsis;
  }
  .inspector :global(select:not(:where(dialog *)):hover) {
    border-color: #adb1a9;
  }
  .inspector :global(.segments button) {
    font: var(--control);
    height: var(--field-height);
  }
  .frame-label,
  .frame-label label {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .frame-label label {
    flex: 1;
  }
  .frame-label input {
    width: 0;
    flex: 1;
    min-width: 0;
  }
  .inspector label.option {
    margin: 0 0 9px;
    min-height: 24px;
    cursor: pointer;
  }
  .materials {
    display: grid;
    gap: 6px;
    max-height: 328px;
    position: relative;
    overscroll-behavior: contain;
    padding: 2px 0;
    margin: 0;
    grid-auto-rows: 49px;
    overflow: auto;
    grid-template-columns: minmax(0, 1fr);
  }
  .hint {
    font: var(--caption);
    margin: 4px 0 12px;
    color: var(--muted);
  }

  .material {
    display: flex;
    align-items: center;
    border-radius: var(--radius);
    border: 1px solid var(--edge);
    overflow: hidden;
    padding-right: 4px;
    min-width: 0;
  }
  .material.unused:not(.active) {
    color: #757873;
  }
  .source {
    display: flex;
    align-items: center;
    gap: 10px;
    font: var(--control);
    text-align: left;
    color: inherit;
    background: none;
    border: none;
    padding: 6px;
    min-width: 0;
    flex: 1;
  }
  .source-name {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  strong {
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  img,
  canvas,
  video,
  .placeholder {
    width: 44px;
    height: 38px;
    border-radius: 3px;
    object-fit: cover;
    background: #e1e2de;
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }
  .family,
  .site-source,
  .record,
  .fit button,
  .fine summary {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
  }
  .site-source {
    margin-bottom: 10px;
  }
  .record {
    font: var(--control);
    padding: 7px 10px;
    flex: none;
  }
  .site-source span {
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .fine summary {
    font: var(--control);
    color: var(--muted);
    min-height: 38px;
    justify-content: space-between;
    cursor: pointer;
  }
  .fine summary::before {
    display: none;
  }
  .fine[open] summary :global(svg) {
    transform: rotate(180deg);
  }
  .actions {
    display: flex;
    gap: 6px;
    margin: 0 0 14px;
  }
  .actions button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    font: var(--control);
    min-height: 36px;
    padding: 6px 2px;
    flex: 1;
    border-color: var(--edge);
    border-radius: var(--radius);
  }

  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin: 9px 0;
    min-height: 26px;
  }
  @media (max-height: 900px) {
    .materials {
      max-height: 273px;
    }
  }
  @media (max-height: 770px) {
    .materials {
      max-height: 218px;
    }
  }
  @media (max-height: 660px) {
    .materials {
      max-height: 163px;
    }
  }
  .switcher {
    position: sticky;
    top: 0;
    z-index: 4;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 2px;
    margin-bottom: 16px;
    border-bottom: 1px solid var(--line);
    background: white;
  }
  .switcher button {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    height: 60px;
    padding: 0 1px;
    border: none;
    border-radius: 0;
    background: white;
    border-bottom: 2px solid transparent;
    color: #5a5e56;
    font: var(--caption);
  }
  .switcher button:disabled {
    opacity: 1;
    color: #8c9089;
    cursor: default;
  }
  @media (min-width: 801px) {
    .switcher {
      padding-right: 26px;
      box-shadow: -6px 0 white;
    }
  }
  @media (max-width: 800px) {
    .switcher {
      top: calc(var(--bar) + var(--alert-height));
    }
    .candidate {
      top: calc(var(--bar) + var(--alert-height) + 60px);
    }
  }
  .switcher button:enabled:not([aria-pressed='true']):hover {
    color: var(--ink);
    border-color: var(--line);
  }
  .switcher button[aria-pressed='true'] {
    color: var(--ink);
    font-weight: 600;
    border-color: var(--ink);
  }
  @media (hover: hover) and (pointer: fine) {
    .material:not(:hover):not(:focus-within) .swap {
      opacity: 0;
    }
  }
  .material-section {
    border: 0;
    padding: 0;
    margin-bottom: 5px;
  }
  .material-title {
    border-top: 1px solid var(--line);
    margin-top: 18px;
    padding-top: 16px;
  }
  .material {
    user-select: none;
    cursor: grab;
    position: relative;
    border-color: transparent;
  }
  .material:hover {
    background: var(--surface);
  }
  .material.active {
    background: var(--surface);
    border-color: transparent;
    border-radius: 3px;
  }
  .material:focus-within {
    outline: 1px solid #6d8370;
    outline-offset: 0;
  }
  .material .source {
    padding-left: 1px;
    cursor: grab;
    height: 100%;
  }
  .material .source:active {
    cursor: grabbing;
  }
  .material img,
  .material canvas,
  .material video {
    pointer-events: none;
  }
  .material > button:last-child {
    color: #696e64;
  }
  .material-section h3 {
    justify-content: flex-start;
    gap: 9px;
    margin-bottom: 8px;
    min-height: 28px;
  }
  .append {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 5px 0 5px 7px;
    color: var(--ink);
    background: none;
    font: var(--control);
    border: 0;
  }
  .append:hover {
    text-decoration: underline;
  }
  .edges {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 4px;
    margin: 0 0 10px;
  }
  .edges button {
    display: grid;
    gap: 6px;
    justify-items: center;
    padding: 8px 0;
    font: var(--caption);
    min-width: 0;
    border: 1px solid var(--line);
    color: var(--ink);
  }
  .edges button[aria-pressed='true'] {
    border-color: var(--ink);
    background: var(--surface);
  }
  .edge-icon {
    width: 23px;
    height: 18px;
    background: currentColor;
  }
  .edge-icon.outlined {
    background: none;
    border: 2px solid currentColor;
  }
  .edge-sample {
    width: 17px;
    height: 15px;
    border: 2px solid;
    outline: 1px solid var(--line);
  }
  .fit {
    grid-template-columns: repeat(3, 1fr);
    margin: 0 0 10px;
  }

  input[type='checkbox'] {
    width: 16px;
    height: 16px;
    accent-color: var(--selected);
    cursor: pointer;
    margin: 0;
  }
</style>
