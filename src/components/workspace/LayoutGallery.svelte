<script>
  import { motionFamilies } from '../../lib/choreography.js';
  import { onMount, onDestroy } from 'svelte';
  import {
    layouts,
    drawLayout,
    setLayout,
    framesOf,
    durationOf,
  } from '../../lib/layouts.js';
  import { resolveAppearance } from '../../lib/appearance.js';
  import { waitForEvent } from '../../lib/dom.js';
  export let slide, publication, resolveAsset, preview, onPreview;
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
  let paperSource;
  $: background = resolveAppearance(publication, slide).background;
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
    drawLayout(
      ctx,
      item,
      sources,
      background,
      position * durationOf(item),
      paperSource,
    );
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
    const items = [...(slide.materials || []), slide.backdrop],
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
      paperSource = jobs.get(items.pop()?.assetId);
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
  $: currentStyle = JSON.stringify([
    slide.layout,
    slide.layoutOptions,
    slide.gap,
    slide.backdrop,
    background,
    slide.settings,
    slide.fullHeight,
    slide.overlayWidth,
    slide.overlayY,
    slide.verticalGallery,
    slide.cuts,
  ]);
  let repaint;
  // Keep slider drags and typing responsive. Refresh the examples after the gesture.
  $: if (ready && currentStyle) {
    clearTimeout(repaint);
    repaint = setTimeout(refreshSamples, 140);
  }
  onDestroy(() => clearTimeout(repaint));
  function refreshSamples() {
    for (const [id, item] of samples) {
      Object.assign(item, {
        layoutOptions: slide.layoutOptions,
        gap: slide.gap,
        backdrop: slide.backdrop,
        fullHeight: slide.fullHeight,
        overlayWidth: slide.overlayWidth,
        overlayY: slide.overlayY,
        verticalGallery: slide.verticalGallery,
        cuts: slide.cuts,
      });
      if (tiles.has(id)) render(id);
    }
  }
</script>

<div class="bar">
  <b>Browse</b>
  <select aria-label="Layout category" bind:value={filter}>
    <option value="">All layouts</option>
    {#each groups as [label]}<option value={label}>{label}</option>{/each}
  </select>
</div>
{#if failed}<small role="alert">Some materials could not load.</small>{/if}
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
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 0 0;
    gap: 10px;
    border-top: 1px solid var(--line);
  }
  .bar b {
    font-size: 13px;
    font-weight: 600;
  }
  .bar select {
    font: inherit;
    color: var(--ink);
    width: 55%;
    padding: 5px 7px;
    background: white;
    border: 1px solid var(--edge);
    height: 30px;
    border-radius: 4px;
  }
  small {
    display: block;
    margin-top: 6px;
  }
  h4 {
    font-size: 12px;
    margin: 15px 0 7px;
    font-weight: 500;
    color: #61645d;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px 8px;
  }
  .card {
    border: none;
    padding: 0;
    line-height: 1.25;
    font-size: 11px;
    background: #fff;
    color: var(--ink);
    letter-spacing: -0.02em;
    border-radius: 0;
    min-width: 0;
  }
  .card:hover canvas {
    outline: 1px solid #555;
    outline-offset: 1px;
  }
  .card[aria-pressed='true'] canvas {
    outline: 2px solid var(--ink);
    outline-offset: 1px;
  }
  .card[aria-pressed='true'] span {
    font-weight: 650;
  }
  canvas {
    display: block;
    margin-bottom: 6px;
    width: 100%;
    height: auto;
    border-radius: 0;
  }
  canvas:not(.ready) {
    background: #eff0ec;
  }
</style>
