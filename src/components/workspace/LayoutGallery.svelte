<script>
  import { prepareFonts } from '../../lib/display-fonts.js';
  import { studyTitles } from '../../lib/studies.js';
  import { textOnly } from '../../lib/kinetic.js';
  import { sizeOf } from '../../lib/size.js';
  import {
    familyOf,
    typeSection,
    menuSections,
    samplePosition,
    descriptions,
  } from '../../lib/layout-menu.js';
  import ChevronDown from 'lucide-svelte/icons/chevron-down';
  import LayoutGlyph from './LayoutGlyph.svelte';
  import { onMount, onDestroy } from 'svelte';
  import { drawLayout, setLayout, durationOf } from '../../lib/layouts.js';
  import { resolveAppearance } from '../../lib/appearance.js';
  import { waitForEvent } from '../../lib/dom.js';
  export let slide, publication, resolveAsset, preview, onPreview;
  export let onPick;
  export let stills = null;
  const tiles = new Map();
  export let show = true;
  export let lettering = false;
  export let all = false;
  let category = '';
  export let onAdjust = () => {};
  $: count = (slide.materials || []).filter(Boolean).length;
  $: suggestions = menuSections(preview || slide, publication.assets, all);
  // The legacy text template has no tab bar. Keep its route to Type.
  $: groups = lettering
    ? [typeSection]
    : !slide.layout || slide.layout === 'project'
      ? [...suggestions, typeSection]
      : suggestions;
  $: selected = familyOf(preview?.layout || slide.layout).root;
  function pick(id) {
    if (
      (!count && !textOnly({ layout: id })) ||
      slide.layout === 'project' ||
      !slide.layout
    )
      onPick(id);
    else if ((preview || slide).layout === id) onAdjust();
    else onPreview(id === slide.layout ? null : candidate(id));
  }
  let ready = false,
    failed = false,
    frame,
    active = '',
    cursor = 0;
  const sources = [];
  const samples = new Map();
  $: background = resolveAppearance(publication, slide).background;
  function candidate(id) {
    const copy = structuredClone(slide);
    setLayout(copy, id, publication.title);
    return copy;
  }
  // Only construct variants that have a visible tile. Reuse them during hover.
  function sample(id) {
    if (!samples.has(id)) {
      const copy = candidate(id);
      copy.projectTitle = publication.title;
      for (const m of copy.materials) {
        if (!m?.browserFrame) continue;
        const asset = publication.assets.find((a) => a.id === m.assetId);
        if (asset?.website) m.website = asset.website;
      }
      samples.set(id, copy);
    }
    return samples.get(id);
  }
  function render(id, phase) {
    const tile = tiles.get(id);
    if (!tile || !ready) return;
    const ctx = tile.getContext('2d', { alpha: false });
    const size = sizeOf(publication);
    const height = Math.round((tile.width * size.height) / size.width);
    if (tile.height !== height) tile.height = height;
    ctx.setTransform(
      tile.width / size.width,
      0,
      0,
      tile.height / size.height,
      0,
      0,
    );
    const item = sample(id);
    const position =
      phase ??
      (item.motion === 'freeze' && slide.layout === id
        ? (item.poster || 0) / durationOf(item)
        : samplePosition(item));
    drawLayout(
      ctx,
      item,
      sources,
      background,
      position * durationOf(item),
      stills?.get(slide.backdrop?.assetId),
      size,
      phase == null ? durationOf(item) / 2 : position * durationOf(item),
    );
  }
  // One clock for the gallery. Only draw cards in the viewport, with a
  // small budget per frame so browsing a large category stays responsive.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Map();
  function schedule() {
    if (!frame && ready && visible.size && !reduced.matches && !document.hidden)
      frame = requestAnimationFrame(animate);
  }
  function animate(now) {
    frame = 0;
    if (reduced.matches || document.hidden) return;
    const ids = [...visible.keys()];
    const draw = (id) => {
      const state = visible.get(id);
      const item = sample(id);
      if (
        item.motion === 'freeze' ||
        now - state.last < (active === id ? 30 : 75)
      )
        return;
      state.last = now;
      render(id, (samplePosition(item) + (now - state.start) / 6000) % 1);
    };
    if (visible.has(active)) draw(active);
    for (let i = 0, drawn = 0; i < ids.length && drawn < 2; i++) {
      const id = ids[cursor++ % ids.length];
      if (id === active) continue;
      const prev = visible.get(id).last;
      draw(id);
      if (visible.get(id).last !== prev) drawn++;
    }
    schedule();
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    active = '';
  }
  function visibility() {
    stop();
    if (reduced.matches) for (const id of visible.keys()) render(id);
    else schedule();
  }
  $: if (ready) schedule();
  function remember(node, id) {
    tiles.set(id, node);
    const observer = new IntersectionObserver((entries) => {
      if (tiles.get(id) !== node) return;
      if (entries.at(-1).isIntersecting) {
        visible.set(id, { start: performance.now(), last: -Infinity });
        render(id);
        schedule();
      } else visible.delete(id);
    });
    observer.observe(node);
    return {
      destroy: () => {
        observer.disconnect();
        visible.delete(id);
        if (active === id) active = '';
        if (tiles.get(id) === node) tiles.delete(id);
        samples.delete(id);
      },
    };
  }
  // Decode each distinct asset once, then share small stills across every layout.
  onMount(() => {
    let closed = false;
    reduced.addEventListener('change', visibility);
    document.addEventListener('visibilitychange', visibility);
    const fontReady = prepareFonts(publication, slide);
    if (lettering || !count || slide.layout === 'project' || !slide.layout) {
      fontReady.then(() => {
        if (!closed) {
          ready = true;
          for (const id of visible.keys()) render(id);
        }
      });
      return () => {
        closed = true;
        stop();
      };
    }
    const items = [...(slide.materials || []), slide.backdrop],
      jobs = new Map();
    const videos = new Set();
    const pending = [...new Set(items.map((m) => m?.assetId).filter(Boolean))];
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
    Promise.all([fontReady, worker(), worker(), worker()]).then(() => {
      if (closed) return;
      stills = jobs;
      items.pop();
      items.forEach((m, i) => (sources[i] = jobs.get(m?.assetId)));
      ready = true;
      for (const id of visible.keys()) render(id);
    });
    return () => {
      closed = true;
      if (stills === jobs) stills = null;
      stop();
      for (const v of videos) {
        v.removeAttribute('src');
        v.load();
      }
      videos.clear();
    };
  });
  $: currentStyle = JSON.stringify([
    slide,
    background,
    publication.title,
    publication.canvas,
  ]);
  let repaint;
  // A drag should update the canvas immediately and the gallery once it settles.
  $: if (ready && currentStyle) {
    clearTimeout(repaint);
    repaint = setTimeout(() => {
      samples.clear();
      for (const id of visible.keys()) render(id);
    }, 140);
  }
  onDestroy(() => {
    clearTimeout(repaint);
    reduced.removeEventListener('change', visibility);
    document.removeEventListener('visibilitychange', visibility);
    stop();
  });
</script>

{#if show}
  {#if !lettering}<div class="bar">
      <strong>
        {all ? 'Layouts' : count ? 'Suggested layouts' : 'Choose a layout'}
      </strong>
      <button aria-expanded={all} on:click={() => (all = !all)}>
        {all ? 'Show fewer' : 'All layouts'}
        <ChevronDown size={15} />
      </button>
    </div>
  {/if}
  {#if all && !lettering}
    <select class="category" aria-label="Layout category" bind:value={category}>
      <option value="">All categories</option>
      {#each groups as [name]}<option value={name}>{name}</option>{/each}
    </select>
  {/if}
  {#if failed}<small role="alert">Some materials could not load.</small>{/if}
  {#each groups.filter(([name]) => lettering || !all || !category || category === name) as [name, ids] (name)}
    {#if name && !lettering && (!all || !category)}<h4>{name}</h4>{/if}
    <div
      class="grid"
      class:single={count === 1}
      class:words={name === typeSection[0]}
    >
      {#each ids as id (id)}
        {@const family = familyOf(id)}
        {@const thumbnail =
          textOnly({ layout: id }) ||
          (slide.layout &&
            slide.layout !== 'project' &&
            (count > 1 ||
              (count && studyTitles.has(id)) ||
              (count &&
                [
                  'full',
                  'sequence',
                  'poster',
                  'chapter',
                  'ticker',
                  'layers',
                  'folio',
                  'catalogue',
                  'proof',
                  'specimen',
                  'broadside',
                  'byline',
                ].includes(family.root))))}
        <button
          class="card"
          title={descriptions[id]}
          aria-pressed={selected === family.root}
          on:click={() => pick(id)}
          on:pointerenter={() => (active = id)}
          on:pointerleave={() => (active = '')}
          on:focus={() => (active = id)}
          on:blur={() => (active = '')}
        >
          {#if thumbnail}
            <canvas
              width="176"
              height="220"
              class:ready
              use:remember={id}
              aria-hidden="true"
            ></canvas>
          {:else}
            <span class="icon">
              <LayoutGlyph family={family.root} size={22} />
            </span>
          {/if}
          <span class="label">
            {#if thumbnail}<LayoutGlyph
                family={family.root}
                size={14}
              />{/if}{family.name}
          </span>
        </button>
      {/each}
    </div>
  {/each}
{/if}

<style>
  select.category {
    --field-width: 100%;
    width: 100%;
    max-width: none;
    min-height: 34px;
    font: var(--control);
    margin: 0 0 16px;
  }
  .bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin: 10px 0;
  }
  .bar strong {
    font: var(--heading);
  }
  .bar button {
    display: flex;
    align-items: center;
    gap: 6px;
    color: #545750;
    background: white;
    border: 0;
    padding: 8px 2px;
    font: var(--control);
  }
  .bar button[aria-expanded='true'] :global(svg) {
    transform: rotate(180deg);
  }
  .card :is(canvas, .icon) {
    outline: 1px solid var(--preview-edge);
    outline-offset: -1px;
  }
  .bar button:hover {
    color: var(--ink);
    text-decoration: underline;
  }
  .icon {
    height: 55px;
    display: grid;
    place-items: center;
    background: var(--surface);
    margin-bottom: 6px;
  }
  .single .icon {
    height: auto;
    aspect-ratio: var(--ratio, 0.8);
  }
  small {
    display: block;
    margin-top: 6px;
  }
  h4 {
    font: var(--control);
    margin: 20px 0 10px;
    font-weight: 500;
    color: #61645d;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(var(--layout-columns, 3), minmax(0, 1fr));
    gap: 16px 12px;
  }
  .grid.words {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }
  .words .label {
    font-size: 12px;
    gap: 4px;
    white-space: nowrap;
  }
  .card {
    border: none;
    align-self: start;
    padding: 0;
    font: var(--caption);
    background: #fff;
    color: var(--ink);
    border-radius: 0;
    min-width: 0;
  }
  .label {
    display: flex;
    justify-content: center;
    gap: 5px;
    align-items: center;
    line-height: 16px;
    text-wrap: balance;
  }
  .label :global(svg) {
    flex: none;
  }
  .card:hover :is(canvas, .icon) {
    outline: 1px solid #555;
    outline-offset: 1px;
  }
  .card[aria-pressed='true'] :is(canvas, .icon) {
    outline: 2px solid var(--ink);
    outline-offset: 1px;
  }
  .card[aria-pressed='true'] span {
    font-weight: 600;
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
