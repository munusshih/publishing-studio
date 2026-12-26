<script>
  import { motionFamilies } from '../../lib/choreography.js';
  import { onMount } from 'svelte';
  import {
    layouts,
    drawLayout,
    setLayout,
    framesOf,
    durationOf,
  } from '../../lib/layouts.js';
  import { resolveAppearance } from '../../lib/appearance.js';
  import { waitForEvent } from '../../lib/dom.js';
  export let slide, publication, resolveAsset, preview, onPreview, onApply;
  const groups = [
    ...motionFamilies.map(([name, ids]) => [name, Object.keys(ids)]),
    [
      'Carousels',
      ['carousel', 'vertical', 'gallery', 'arc', 'deck', 'reel', 'strip'],
    ],
    ['Kinetic', ['fan', 'helix', 'echo', 'shutters', 'shuffle']],
    ['Sequences', ['sequence', 'reverse', 'pan']],
    ['Layers', ['full', 'center', 'inset', 'overlay']],
    ['Grids', ['rows', 'columns', 'trio', 'grid']],
  ];
  const tiles = new Map();
  let filter = '';
  let ready = false,
    failed = false,
    frame,
    active = '',
    since = 0;
  const sources = [];
  const samples = new Map();
  const background = resolveAppearance(publication, slide).background;
  function candidate(id) {
    const copy = structuredClone(slide);
    setLayout(copy, id);
    return copy;
  }
  function render(id, phase = 0) {
    const tile = tiles.get(id);
    if (!tile || !ready) return;
    const ctx = tile.getContext('2d', { alpha: false });
    ctx.setTransform(tile.width / 1080, 0, 0, tile.height / 1350, 0, 0);
    const item = samples.get(id);
    const position =
      phase ||
      (item.layout === 'chapter'
        ? 0.5
        : [
              'carousel',
              'vertical',
              'slices',
              'iris',
              'domino',
              'pivot',
            ].includes(id)
          ? 0.84
          : 0) /
        Math.max(1, item.materials.filter(Boolean).length * (item.passes || 1));
    drawLayout(ctx, item, sources, background, position * durationOf(item));
  }
  function remember(node, id) {
    tiles.set(id, node);
    if (ready) render(id);
    return { destroy: () => tiles.delete(id) };
  }
  function stop() {
    cancelAnimationFrame(frame);
    if (active) render(active);
    active = '';
  }
  function hover(id) {
    stop();
    if (
      !ready ||
      !layouts[id].cycle ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    active = id;
    since = performance.now();
    function animate(now) {
      if (active !== id) return;
      render(id, ((now - since) / 4000) % 1);
      frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
  }
  // Decode each distinct asset once, then share small stills across every layout.
  onMount(() => {
    let closed = false;
    const items = slide.materials || [],
      jobs = new Map();
    const videos = new Set();
    const pending = [...new Set(items.map((m) => m?.assetId).filter(Boolean))];
    for (const [, ids] of groups)
      for (const id of ids) {
        const copy = candidate(id);
        copy.projectTitle = publication.title;
        copy.materials.forEach((m, i) => {
          const asset = publication.assets.find((a) => a.id === m?.assetId);
          if (m?.browserFrame && asset?.website) m.website = asset.website;
        });
        samples.set(id, copy);
      }
    async function worker() {
      while (!closed && pending.length) {
        const id = pending.shift(),
          asset = publication.assets.find((a) => a.id === id);
        let source;
        try {
          if (asset.type === 'video/mp4') {
            source = document.createElement('video');
            videos.add(source);
            source.muted = true;
            source.playsInline = true;
            const done = waitForEvent(source, 'loadeddata');
            source.src = resolveAsset(asset);
            await done;
          } else {
            source = new Image();
            source.src = resolveAsset(asset);
            await source.decode();
          }
          if (closed) return;
          const c = document.createElement('canvas'),
            w = source.videoWidth || source.naturalWidth,
            h = source.videoHeight || source.naturalHeight;
          const scale = Math.min(1, 420 / Math.max(w, h));
          c.width = Math.max(1, Math.round(w * scale));
          c.height = Math.max(1, Math.round(h * scale));
          c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
          jobs.set(id, c);
        } catch {
          if (!closed) failed = true;
        } finally {
          if (videos.delete(source)) {
            source.removeAttribute('src');
            source.load();
          }
        }
      }
    }
    Promise.all([worker(), worker(), worker()]).then(() => {
      if (closed) return;
      items.forEach((m, i) => (sources[i] = jobs.get(m?.assetId)));
      ready = true;
      for (const id of tiles.keys()) render(id);
    });
    return () => {
      closed = true;
      stop();
      for (const v of videos) {
        v.removeAttribute('src');
        v.load();
      }
      videos.clear();
    };
  });
  $: hidden = preview
    ? preview.materials.slice(framesOf(preview).length).filter(Boolean).length
    : 0;
</script>

<div class="bar">
  {#if preview}
    <div>
      <strong>{layouts[preview.layout].name}</strong><span>Preview</span>
    </div>
    <div>
      <button class="quiet" on:click={() => onPreview(null)}>
        Cancel
      </button><button on:click={() => onApply(preview.layout)}>
        Apply layout
      </button>
    </div>
    {#if hidden}<small>
        {hidden}
        {hidden === 1 ? 'item is' : 'items are'} hidden in this layout. All are kept.
      </small>{/if}
  {:else}<select aria-label="Layout category" bind:value={filter}>
      <option value="">All layouts</option>{#each groups as [label]}<option
          value={label}
        >
          {label}
        </option>{/each}
    </select>
    <span>
      {ready ? 'Select to preview on the canvas' : 'Preparing previews…'}
    </span>{/if}
  {#if failed}<small role="alert">Some materials could not load.</small>{/if}
</div>
{#each groups.filter((group) => !filter || filter === group[0]) as [name, ids] (name)}
  <h4>{name}</h4>
  <div class="grid">
    {#each ids as id}
      <button
        class="card"
        aria-pressed={(preview?.layout || slide.layout) === id}
        on:click={() => onPreview(id === slide.layout ? null : candidate(id))}
        on:pointerenter={() => hover(id)}
        on:pointerleave={stop}
        on:focus={() => hover(id)}
        on:blur={stop}
      >
        <canvas
          width="176"
          height="220"
          class:ready
          use:remember={id}
          aria-hidden="true"
        ></canvas>
        <span>{layouts[id].name}</span>
      </button>
    {/each}
  </div>
{/each}

<style>
  .bar select {
    width: 100%;
    font: inherit;
    border: 1px solid var(--edge);
    background: white;
    border-radius: 4px;
    padding: 7px 8px;
    margin: 0 0 6px;
  }
  .bar {
    position: sticky;
    top: 52px;
    background: #fff;
    padding: 10px 0;
    border-bottom: 1px solid var(--edge);
    z-index: 2;
  }
  .bar > div {
    display: flex;
    align-items: center;
    gap: 6px;
    justify-content: space-between;
  }
  .bar > div + div {
    margin-top: 8px;
  }
  .bar button {
    padding: 7px 10px;
    flex: 1;
    white-space: nowrap;
  }
  .bar button:last-child {
    flex: 1.4;
  }
  .bar span,
  small {
    color: #565e54;
    font-size: 11px;
  }
  small {
    display: block;
    margin-top: 6px;
  }
  h4 {
    font-size: 12px;
    margin: 15px 0 7px;
    font-weight: 550;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px 5px;
  }
  .card {
    border: 1px solid var(--edge);
    padding: 3px 3px 5px;
    line-height: 1.25;
    font-size: 11px;
    background: #fff;
    color: var(--ink);
    letter-spacing: -0.02em;
    border-radius: 5px;
    min-width: 0;
  }
  .card:hover {
    border-color: #555;
  }
  .card[aria-pressed='true'] {
    background: #20241f;
    color: white;
    border-color: #20241f;
  }
  canvas {
    display: block;
    margin-bottom: 6px;
    width: 100%;
    height: auto;
    border-radius: 2px;
  }
  canvas:not(.ready) {
    background: #eff0ec;
  }
</style>
