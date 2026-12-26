<script>
  import {
    layouts,
    cycleStart,
    motions,
    framesOf,
    mediaLayout,
    durationOf,
    isCarousel,
    fitOf,
    setLayout,
    putMaterial,
    moveMaterial,
  } from '../../lib/layouts.js';
  import { outputType } from '../../lib/frames.js';
  import { resolveAppearance } from '../../lib/appearance.js';
  import LayoutGallery from './LayoutGallery.svelte';
  import MediaLibrary from './MediaLibrary.svelte';
  export let library;
  export let preview = null;
  let libraryDialog;
  const presets = [
    { name: 'Easy', motion: 'smooth', duration: 10, passes: 1 },
    { name: 'Continuous', motion: 'linear', duration: 12, passes: 1 },
    { name: 'Quick cuts', motion: 'steps', duration: 6, passes: 2, rate: 6 },
    { name: 'Slow glide', motion: 'glide', duration: 15, passes: 1 },
  ];
  function usePreset(p) {
    slide.motion = p.motion;
    slide.duration = p.duration;
    slide.passes = p.passes;
    slide.speed = 1;
    slide.transition = undefined;
    if (p.rate) slide.rate = p.rate;
    update();
  }
  import { tick } from 'svelte';
  import {
    PanelRight,
    ArrowUpDown,
    GripVertical,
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
  export let onFiles;
  export let allowProject = true;
  export let index = 0;
  import ValueSlider from './ValueSlider.svelte';
  import LayoutControls from './LayoutControls.svelte';
  import TypeControls from './TypeControls.svelte';
  export let onType = () => {},
    collapse;
  let picker, root, layoutTools;
  export async function focusBackground() {
    panel = 'Layout';
    await tick();
    await layoutTools?.editBackground();
  }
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
  }
  let browsingAt = 0;
  async function startPreview(candidate) {
    const pane = root?.closest('.controls');
    if (candidate && pane) browsingAt = pane.scrollTop;
    preview = candidate;
    await tick();
    if (pane) pane.scrollTop = candidate ? 0 : browsingAt;
    if (candidate && matchMedia('(max-width:800px)').matches)
      document.querySelector('.stage')?.scrollIntoView({ block: 'start' });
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
    dragged = -1,
    dropAt = -1,
    announcement = '',
    touchId = null;
  const tabs = ['Layout', 'Materials', 'Type', 'Motion'];
  async function showTab(tab) {
    preview = null;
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
  function endDrag() {
    dragged = dropAt = -1;
    touchId = null;
  }
  async function move(from, to, focus = false) {
    endDrag();
    if (!moveMaterial(slide, from, to)) return;
    index = to;
    preview = null;
    update();
    announcement = 'Moved material ' + (from + 1) + ' to position ' + (to + 1);
    await tick();
    revealRow(to, focus);
    onFocusMaterial(to);
  }
  function startDrag(event, i) {
    if (!items[i]) return;
    dragged = i;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(i + 1));
  }
  function hover(event, i) {
    if (dragged === -1 && !event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    dropAt = i;
    const box = list.getBoundingClientRect();
    if (event.clientY < box.top + 22) list.scrollTop -= 10;
    if (event.clientY > box.bottom - 22) list.scrollTop += 10;
  }
  function drop(event, i) {
    if (dragged >= 0) move(dragged, i);
    else if (event.dataTransfer.files.length) {
      endDrag();
      onFiles([...event.dataTransfer.files], i);
    }
  }
  function touchStart(e, i) {
    if (e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragged = i;
    touchId = e.pointerId;
  }
  function touchMove(e) {
    if (e.pointerId !== touchId) return;
    const row = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest('[data-row]');
    if (row) hover(e, Number(row.dataset.row));
    else dropAt = -1;
  }
  function keyMove(e, i) {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    e.stopPropagation();
    move(i, i + (e.key === 'ArrowUp' ? -1 : 1), true);
  }
  const icons = {
    fan: 'M28 450L240 372V961L181 989Z M318 218H762V1110H318Z M840 372L1052 450L899 989L840 961Z',
    helix:
      'M80 288L532 72L656 302L184 476Z M243 515H837V855H243Z M424 1050L896 877L1000 1063L548 1278Z',
    echo: 'M63 434H552V1196H63Z M162 337H660V1100H597V389H162Z M276 241H768V992H707V294H276Z M393 140H880V892H817V196H393Z M512 46H996V778H935V98H512Z',
    shutters:
      'M102 180H268V968H102Z M340 397H506V1190H340Z M574 180H740V968H574Z M812 397H978V1190H812Z',
    reel: 'M211 60H869L935 320H145Z M105 414H975V929H105Z M145 1024H935L869 1290H211Z',
    arc: 'M32 530L181 460L282 1030L115 1090Z M323 284H757V970H323Z M899 460L1048 530L965 1090L798 1030Z',
    deck: 'M74 353H716V1194H74Z M215 225L858 252V1080H789V305H215Z M369 109L1014 174L961 952L921 949V205L369 160Z',
    gallery:
      'M46 430L198 330V1020L46 920Z M263 250H817V1100H263Z M882 330L1034 430V920L882 1020Z',
    overlay: 'M90 95H990V1255H90Z M155 555H925V155H155Z M220 220H860V490H220Z',
    reverse:
      'M105 475L405 210V394H935V552H405V740Z M975 881L675 610V800H145V958H675V1148Z',
    carousel: 'M110 180H340V1150H110Z M460 180H965V1150H460Z',
    vertical: 'M120 120H960V890H120Z M120 990H960V1220H120Z',
    pan: 'M85 690L395 365V595H685V365L995 690L685 1015V785H395V1015Z',
    shuffle:
      'M100 110H490V610H100Z M595 110H980V610H595Z M100 740H490V1240H100Z M705 810L995 990L705 1170Z',
  };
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
  $: chosen = items[index];
  $: current = publication.assets.find((a) => a.id === chosen?.assetId);
  $: format = outputType(publication, { ...slide, output: undefined });
  $: filled = items.slice(0, count).filter(Boolean).length;
  function update() {
    onChange();
  }
  function pickLayout(id) {
    if (preview?.layout === id) {
      // A preview may have explicitly reset overrides that existed on the original.
      for (const k of [
        'layoutOptions',
        'overlayWidth',
        'overlayY',
        'fullHeight',
        'verticalGallery',
        'cuts',
      ])
        if (!(k in preview)) delete slide[k];
      const { trialAsset, ...choice } = preview;
      if (trialAsset && !publication.assets.some((a) => a.id === trialAsset.id))
        publication.assets.push(structuredClone(trialAsset));
      Object.assign(slide, choice);
    } else setLayout(slide, id);
    index = 0;
    top();
    preview = null;
    update();
  }
  function swap(i) {
    const a = slide.materials;
    while (a.length <= Math.max(index, i)) a.push(null);
    [a[index], a[i]] = [a[i], a[index]];
    index = i;
    update();
  }
  function choose(asset) {
    if (!asset && cycleStart(slide) >= 0 && index >= cycleStart(slide)) {
      slide.materials.splice(index, 1);
      index = Math.max(0, Math.min(index, slide.materials.length - 1));
    } else putMaterial(slide, index, asset);
    preview = null;
    update();
  }
  function sourceDetails(material, asset, layout, i, count) {
    if (i >= count && asset) return 'Hidden in this layout';
    const parts = [];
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
  function edit(patch) {
    Object.assign(chosen, patch);
    update();
  }
</script>

<section bind:this={root} class="inspector" aria-label="Slide controls">
  {#if mediaLayout(slide)}
    <div class="switcher" role="group" aria-label="Inspector">
      {#each tabs as tab}<button
          aria-pressed={panel === tab}
          on:click={() => showTab(tab)}
        >
          {tab}
        </button>{/each}
      <button
        class="dock"
        aria-label="Toggle controls"
        aria-expanded="true"
        title="Hide controls"
        on:click={collapse}
      >
        <PanelRight size={16} />
      </button>
    </div>
  {/if}
  <div class="section" hidden={mediaLayout(slide) && panel !== 'Layout'}>
    {#if mediaLayout(slide) && panel === 'Layout'}
      {#if preview}
        <div class="candidate">
          <button class="quiet" on:click={() => startPreview(null)}>
            Cancel
          </button><button on:click={() => pickLayout(preview.layout)}>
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
      <LayoutControls
        bind:this={layoutTools}
        {library}
        {resolveAsset}
        onApply={background}
        slide={preview || slide}
        {publication}
        onChange={changeOptions}
      />
    {/if}
    {#if allowProject}
      <h3>
        Composition<button
          class="text-layout"
          aria-pressed={(slide.layout || 'project') === 'project'}
          on:click={() => pickLayout('project')}
        >
          Text
        </button>
      </h3>
    {/if}
    {#if mediaLayout(slide) && items.some(Boolean)}
      {#if panel === 'Layout'}
        {#key slide.backdrop?.assetId}
          <LayoutGallery
            {slide}
            {publication}
            {resolveAsset}
            {preview}
            onPreview={startPreview}
          />
        {/key}
      {/if}
    {:else}
      <div class="layouts">
        {#each Object.entries(layouts) as [id, layout]}
          {#if id !== 'project'}
            {#if ['sequence', 'carousel', 'fan', 'rows'].includes(id)}
              <span class="category">
                {id === 'sequence'
                  ? 'Sequences'
                  : id === 'rows'
                    ? 'Grids'
                    : id === 'fan'
                      ? 'Kinetic'
                      : 'Carousels'}
              </span>
            {/if}
            <button
              aria-pressed={(slide.layout || 'project') === id}
              on:click={() => pickLayout(id)}
            >
              <svg
                width="24"
                height="28"
                viewBox="-60 -60 1200 1470"
                aria-hidden="true"
              >
                <rect
                  width="1080"
                  height="1350"
                  rx="58"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="60"
                />
                {#if icons[id]}
                  <path d={icons[id]} fill="currentColor" />
                {:else if id === 'sequence'}
                  <path
                    d="M235 250H685V410H395V875H235Z M480 505L865 750L480 1000Z"
                    fill="currentColor"
                  />
                {:else}
                  {#each layout.frames as [x, y, w, h], n}
                    <rect
                      x={x + 65}
                      y={y + 65}
                      width={w - 130}
                      height={h - 130}
                      rx="24"
                      fill="currentColor"
                      fill-rule="evenodd"
                      stroke={id === 'inset' && n === 1 ? 'white' : 'none'}
                      stroke-width="50"
                    />
                  {/each}
                {/if}
              </svg>
              {layout.name}
            </button>
          {/if}
        {/each}
      </div>
    {/if}
  </div>
  {#if mediaLayout(slide)}
    <div class="section timing" hidden={panel !== 'Motion'}>
      <h3>Playback</h3>
      <div class="timing-fields">
        <label>
          Animation
          <select
            aria-label="Animation"
            value={slide.motion || 'none'}
            on:change={(e) => {
              slide.motion = e.currentTarget.value;
              if (slide.motion === 'freeze') slide.poster = time;
              update();
            }}
          >
            {#each Object.entries(motions) as [key, label]}<option value={key}>
                {label}
              </option>{/each}
          </select>
        </label>
        <label>
          Duration<select
            aria-label="Slide duration"
            value={durationOf(slide)}
            on:change={(e) => {
              slide.duration = Number(e.currentTarget.value);
              update();
            }}
          >
            {#each Array.from({ length: 28 }, (_, i) => i + 3) as n}<option
                value={n}
              >
                {n} s
              </option>{/each}
          </select>
        </label>
        {#if slide.motion !== 'freeze'}
          <label>
            Speed
            <select
              aria-label="Animation speed"
              value={slide.speed ?? 1}
              on:change={(e) => {
                slide.speed = +e.currentTarget.value;
                update();
              }}
            >
              {#each [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4] as speed}
                <option value={speed}>{speed}×</option>
              {/each}
            </select>
          </label>
          {#if (slide.speed || 1) !== 1}<p class="hint">
              {slide.speed < 1
                ? 'Slower playback shows part of the sequence.'
                : 'Playback loops within the selected duration.'}
            </p>{/if}
          {#if isCarousel(slide) && !['strip', 'chapter'].includes(slide.layout) && !['glide', 'linear'].includes(slide.motion)}
            <label>
              Transition
              <select
                aria-label="Transition time"
                value={slide.transition ?? 0}
                on:change={(e) => {
                  slide.transition = +e.currentTarget.value || undefined;
                  update();
                }}
              >
                <option value={0}>Auto</option>
                {#each [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3] as length}<option
                    value={length}
                  >
                    {length} s
                  </option>{/each}
              </select>
            </label>
          {/if}
        {/if}
        {#if cycleStart(slide) >= 0 && items.filter(Boolean).length > cycleStart(slide) + 1 && slide.motion !== 'freeze'}
          <label>
            Sequence
            <select
              aria-label="Sequence repeats"
              value={slide.passes || 1}
              on:change={(e) => {
                slide.passes = Number(e.currentTarget.value);
                update();
              }}
            >
              {#each [1, 2, 3] as n}<option value={n}>
                  {n === 1 ? '1 pass' : n + ' passes'}
                </option>{/each}
            </select>
          </label>
        {/if}

        {#if slide.motion === 'steps'}
          <label>
            Frame rate
            <select
              aria-label="Frame rate"
              value={slide.rate || 4}
              on:change={(e) => {
                slide.rate = +e.currentTarget.value;
                update();
              }}
            >
              {#each [2, 3, 4, 6, 8, 12] as value}<option {value}>
                  {value} fps
                </option>{/each}
            </select>
          </label>
        {/if}
      </div>
      <details class="advanced">
        <summary>Timing presets</summary>
        <div class="presets">
          {#each presets as p}
            <button class="quiet" on:click={() => usePreset(p)}>
              {p.name}<small>{motions[p.motion]} / {p.duration}s</small>
            </button>
          {/each}
        </div>
      </details>
    </div>
    {#if panel === 'Type'}
      <TypeControls
        {slide}
        {publication}
        bind:index
        {onType}
        onChange={update}
      />
    {/if}
    <div class="section material-section" hidden={panel !== 'Materials'}>
      <h3>
        <span>{layouts[slide.layout].name}</span>
        <small>
          {filled} / {count}
        </small>
        {#if cycleStart(slide) >= 0 && items.length < 20 && index < items.length}
          <button
            class="append"
            aria-label="Add material"
            on:click={() => select(items.length)}
          >
            <Plus size={14} /> Add
          </button>
        {/if}
      </h3>
      <div
        class="materials"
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
              class:dragging={dragged === i}
              class:before={dropAt === i && (dragged > i || dragged === -1)}
              class:after={dropAt === i && dragged >= 0 && dragged < i}
              on:dragstart={(e) => startDrag(e, i)}
              on:dragend={endDrag}
              on:dragover={(e) => hover(e, i)}
              on:dragleave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) dropAt = -1;
              }}
              on:drop|preventDefault={(e) => drop(e, i)}
              class:active={i === index}
              class:unused={i >= count && !!asset}
            >
              <button
                class="handle"
                disabled={!asset}
                aria-label={'Reorder material ' + (i + 1)}
                title="Drag to move or use the up and down keys"
                on:keydown={(e) => keyMove(e, i)}
                on:pointerdown={(e) => touchStart(e, i)}
                on:pointermove={touchMove}
                on:pointercancel={(e) => {
                  if (touchId === e.pointerId) endDrag();
                }}
                on:pointerup={(e) => {
                  if (e.pointerId === touchId) move(dragged, dropAt);
                }}
              >
                <GripVertical size={15} />
              </button>
              <button
                class="source"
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
                  {:else}<img
                      src={resolveAsset(asset)}
                      alt=""
                      draggable="false"
                    />{/if}
                {:else}<span class="placeholder"><Plus size={14} /></span>{/if}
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
        {current ? 'Replace material' : 'Choose a source'}
      </h3>
      <div class="actions">
        <button class="quiet" on:click={() => picker.click()}>
          <Upload size={14} />Upload
        </button>
        <button
          class="quiet"
          on:click={() => onWebsite(index, current?.website || chosen?.website)}
        >
          <Globe size={14} />Website
        </button>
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
            Browser frame<input
              type="checkbox"
              checked={!!chosen.browserFrame}
              on:change={(e) => edit({ browserFrame: e.currentTarget.checked })}
            />
          </label>
        {/if}
        {#if cycleStart(slide) >= 0 && index >= cycleStart(slide) && items.length > 1 && !(isCarousel(slide) && slide.motion === 'linear')}
          <label
            class="option"
            title={slide.layout === 'gallery'
              ? 'Enlarge this image and hold it twice as long'
              : 'Hold this shot twice as long'}
          >
            Hero shot<input
              type="checkbox"
              checked={!!chosen.hero}
              on:change={(e) => edit({ hero: e.currentTarget.checked })}
            />
          </label>
        {/if}
      {/if}
      {#if chosen?.website && !current?.website}<p class="hint">
          {new URL(chosen.website.url).hostname} requires sign-in. Showing the saved
          image.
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
      {#if !current}
        <small>Choose an image, GIF, video or website.</small>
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
                on:change={(e) => edit({ dockBottom: e.currentTarget.checked })}
              />
            </label>{/if}
        {/if}
        {#if cycleStart(slide) >= 0 && index >= cycleStart(slide) && items.length > 1 && !(isCarousel(slide) && slide.motion === 'linear')}
          <label>
            Hold time
            <select
              value={chosen.hold || 1}
              on:change={(e) => edit({ hold: Number(e.currentTarget.value) })}
            >
              {#each [1, 2, 3, 4, 5, 6, 7, 8] as value}<option {value}>
                  {value}×
                </option>{/each}
            </select>
          </label>
        {/if}

        <div class="fit segments">
          {#each [['contain', 'Fit'], ['cover', 'Fill']] as [fit, label]}
            <button
              aria-pressed={fitOf(slide, index) === fit}
              on:click={() => edit({ fit })}
            >
              {label}
            </button>
          {/each}
        </div>

        <div class="position">
          {#if fitOf(slide, index) === 'contain'}<label>
              Extend edges<input
                type="checkbox"
                checked={chosen.extend || false}
                on:change={(e) => edit({ extend: e.currentTarget.checked })}
              />
            </label>{/if}
          <ValueSlider
            spec={{ label: 'Zoom', min: 100, max: 200, unit: '%' }}
            value={Math.round((chosen.zoom ?? 1) * 100)}
            onValue={(v) => edit({ zoom: v / 100 })}
          />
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
          {#if (chosen.x ?? 0.5) !== 0.5 || (chosen.y ?? 0.5) !== 0.5 || (chosen.zoom ?? 1) !== 1}
            <button
              class="quiet"
              on:click={() => edit({ x: 0.5, y: 0.5, zoom: 1 })}
            >
              Reset crop
            </button>
          {/if}
        </div>
      {/if}
    </div>
    <div class="section" hidden={panel !== 'Motion'}>
      <label>
        Output
        <select
          aria-label="Slide output"
          value={slide.output || 'auto'}
          on:change={(e) => {
            if (e.currentTarget.value === 'auto') delete slide.output;
            else slide.output = e.currentTarget.value;
            update();
          }}
        >
          <option value="auto">Auto ({format.toUpperCase()})</option><option
            value="png"
          >
            PNG
          </option><option value="mp4">MP4</option>
        </select>
      </label>
      {#if slide.output === 'png' && slide.motion !== 'freeze'}
        <button
          class="quiet"
          on:click={() => {
            slide.poster = time;
            update();
          }}
        >
          Set frame for batch export
        </button>
        <p class="hint">
          Batch PNG at {(slide.poster || 0).toFixed(1)} s
        </p>
      {/if}
    </div>
  {/if}
</section>

<style>
  .candidate {
    display: flex;
    gap: 8px;
    position: sticky;
    top: 52px;
    background: white;
    padding: 10px 0;
    border-bottom: 1px solid var(--line);
    margin: -15px 0 12px;
    z-index: 3;
  }
  .candidate button {
    font: 500 12px var(--font);
    padding: 9px;
    flex: 1;
    border-radius: 4px;
  }
  .candidate button:last-child {
    flex: 1.5;
  }
  .presets {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
    margin-bottom: 18px;
  }
  .presets button {
    text-align: left;
    font-weight: 550;
    padding: 10px 9px;
  }

  .presets small {
    display: block;
    margin-top: 4px;
    font-size: 10px;
  }
  .advanced summary {
    font-size: 12px;
    font-weight: 550;
    padding: 13px 0;
    color: var(--ink);
  }
  .inspector {
    font-size: 12px;
    --selected: var(--ink);
    --tint: var(--surface);
  }
  .section {
    padding: 0 0 10px;
  }
  h3 {
    margin: 0 0 11px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: -0.015em;
  }
  small {
    color: #6c7069;
    font-size: 11px;
    font-weight: 400;
  }
  .category {
    grid-column: 1/-1;
    color: #575b56;
    font-size: 11px;
    font-weight: 500;
    margin: 6px 0 1px;
  }
  .layouts {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 5px;
  }
  .text-layout {
    border: 0;
    background: none;
    color: #535550;
    font-size: 11px;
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
  .layouts button {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 4px;
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    padding: 6px 0 5px;
    color: #545750;
    background: white;
    font-size: 11px;
  }
  .layouts button:hover,
  .source:hover {
    background: var(--tint);
  }
  .layouts button[aria-pressed='true'] {
    color: white;
    background: var(--selected);
    border-color: var(--selected);
  }
  select {
    min-width: 0;
    padding: 5px 7px;
    border-radius: var(--radius);
    width: 55%;
    background: white;
    border: 1px solid var(--edge);
    font-size: 12px;
    height: 30px;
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
    font-size: 11px;
    color: #60635d;
  }
  .layouts svg {
    width: 20px;
    height: 23px;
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
    font-size: 12px;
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
  .actions {
    display: flex;
    gap: 6px;
    margin: 9px 0;
  }
  .actions button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 8px;
    flex: 1;
    border-color: var(--edge);
    border-radius: var(--radius);
  }
  .actions button:last-child {
    flex: 1;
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
    display: flex;
    justify-content: space-between;
    gap: 4px;
    margin-bottom: 14px;
    border-bottom: 1px solid var(--line);
    background: white;
  }
  .switcher button {
    height: 52px;
    padding: 0 1px;
    border: none;
    border-radius: 0;
    background: white;
    border-bottom: 2px solid transparent;
    color: #5a5e56;
    font-size: 13px;
    font-weight: 500;
  }
  .switcher .dock {
    display: grid;
    place-items: center;
    padding-left: 4px;
    min-width: 22px;
    color: var(--ink);
  }
  @media (max-width: 800px) {
    .switcher .dock {
      display: none;
    }
  }
  .switcher button:hover {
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
    margin-top: 14px;
    padding-top: 15px;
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
  .material .handle {
    border: none;
    color: #858981;
    cursor: grab;
    display: grid;
    place-items: center;
    background: none;
    padding: 0 3px;
    min-width: 22px;
    height: 100%;
    touch-action: none;
  }
  .material .handle:hover {
    background: #e6eae3;
    color: #121412;
  }
  .material .source {
    padding-left: 1px;
    cursor: grab;
    height: 100%;
  }
  .material .source:active,
  .material .handle:active {
    cursor: grabbing;
  }
  .material img,
  .material video {
    pointer-events: none;
  }
  .material.dragging {
    background: #e5ece3;
    border-style: dashed;
  }
  .material.before {
    box-shadow: inset 0 3px #39794f;
  }
  .material.after {
    box-shadow: inset 0 -3px #39794f;
  }
  .material > button:last-child {
    color: #696e64;
  }
  .material-section h3 {
    justify-content: flex-start;
    gap: 9px;
    margin-bottom: 8px;
    height: 29px;
  }
  .append {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 5px 0 5px 7px;
    color: var(--ink);
    background: none;
    font-size: 12px;
    border: 0;
  }
  .append:hover {
    text-decoration: underline;
  }
  .actions {
    margin: 0 0 14px;
  }
  .actions button {
    font-size: 12px;
    padding: 8px 3px;
    gap: 5px;
  }
  .fit {
    margin: 13px 0;
  }
  .position button {
    padding: 6px 12px;
    border-radius: var(--radius);
  }

  input[type='checkbox'] {
    width: 16px;
    height: 16px;
    accent-color: var(--selected);
    cursor: pointer;
    margin: 0;
  }
  .category {
    font-size: 12px;
    margin: 12px 0 4px;
    color: #545850;
  }
  .layouts button {
    min-height: 60px;
    font-size: 11px;
    line-height: 1.14;
    overflow-wrap: normal;
  }
  .layouts button:nth-child(6),
  .layouts button:nth-child(7),
  .layouts button:nth-child(8) {
    grid-column: span 1;
  }
  .layouts .category {
    grid-column: 1/-1;
  }
  .layouts button {
    letter-spacing: -0.02em;
  }
  @media (max-width: 1100px) {
    .layouts button {
      font-size: 10px;
    }
  }
  .timing label {
    margin: 0;
    min-height: 37px;
  }
  .advanced {
    margin: 12px 0 0;
    border-block: 1px solid var(--line);
  }
  .timing h3,
  .material-section h3:first-child {
    font-size: 15px;
    letter-spacing: -0.025em;
    height: 28px;
    margin-bottom: 7px;
  }
  .layouts svg {
    height: 25px;
    width: 22px;
  }
  .hint {
    margin: 4px 0 12px;
  }
  @media (max-width: 1100px) {
    .actions button {
      font-size: 11px;
      gap: 3px;
    }
  }
</style>
