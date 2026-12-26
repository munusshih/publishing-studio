<script>
  import { onMount, onDestroy } from 'svelte';
  import { loadFrames } from '../../lib/frames.js';
  import {
    framesOf,
    isMoving,
    durationOf,
    frameAt,
    materialTime,
    cycleStart,
  } from '../../lib/layouts.js';
  import {
    Play,
    Pause,
    RotateCcw,
    ChevronLeft,
    ChevronRight,
  } from 'lucide-svelte';
  export let publication;
  export let slide;
  export let resolveAsset;
  export let thumbnail = false;
  export let time = 0;
  import { materialAt, cropDelta } from '../../lib/canvas-edit.js';
  import { withType } from '../../lib/choreography.js';
  export let onEdit = null,
    onSelect = null;
  let gesture = null;
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * 1080) / r.width,
      ((e.clientY - r.top) * 1350) / r.height,
    ];
  }
  function startEdit(e) {
    if (!onEdit || !frames || thumbnail || e.button !== 0 || !e.isPrimary)
      return;
    const [x, y] = point(e);
    stop();
    const hit = materialAt(slide, time, x, y);
    if (!hit) {
      if (withType(slide.layout)) onSelect?.(-1);
      return;
    }
    if (!frames.source(hit.i)) return;
    canvas.setPointerCapture(e.pointerId);
    gesture = { id: e.pointerId, hit, x, y, zoom: e.shiftKey, patch: null };
  }
  function moveEdit(e) {
    if (!gesture || e.pointerId !== gesture.id || !frames) return;
    const [x, y] = point(e),
      dx = x - gesture.x,
      dy = y - gesture.y;
    if (!gesture.patch && Math.hypot(dx, dy) < 4) return;
    const { hit, zoom } = gesture;
    const patch = cropDelta(slide, hit, frames.source(hit.i), dx, dy, zoom);
    gesture.patch = patch;
    frames.adjust(time, hit.i, patch);
  }
  function endEdit(e, cancel = false) {
    if (!gesture || e.pointerId !== gesture.id) return;
    const { hit, patch } = gesture;
    gesture = null;
    if (cancel) {
      if (patch) load();
      return;
    }
    if (
      patch &&
      Object.keys(patch).some(
        (k) =>
          patch[k] !==
          (slide.materials[hit.i]?.[k] ?? (k === 'zoom' ? 1 : 0.5)),
      )
    )
      onEdit(hit.i, patch);
    onSelect?.(hit.i);
  }
  export let onSlot = () => {};
  export let onEnd = null;
  export let onNavigate = null;
  export function togglePlayback() {
    if (frames && (onEnd || isMoving(publication, slide))) {
      running ? stop() : play();
    }
  }
  let canvas,
    frames,
    error = '',
    running = false,
    version = 0,
    raf,
    start;
  let focusAfterLoad = null;
  let ready = false,
    lastFrame = -1;
  $: duration = durationOf(slide);
  $: signature = JSON.stringify([
    slide.id,
    slide.layout,
    slide.motionText,
    slide.typeface,
    slide.ink,
    slide.headline,
    publication.title,
    slide.materials,
    slide.motion,
    slide.rate,
    slide.cuts,
    slide.passes,
    slide.speed,
    slide.transition,
    slide.fullHeight,
    slide.verticalGallery,
    slide.poster,
    slide.gap,
    slide.overlayWidth,
    slide.overlayY,
    slide.settings,
    slide.duration,
    publication.settings,
    publication.slides.findIndex((s) => s.id === slide.id),
  ]);
  $: if (ready && signature) load();
  onMount(() => {
    ready = true;
  });
  onDestroy(() => {
    version++;
    stop();
    frames?.destroy();
  });
  export function focusMaterial(index) {
    const t = materialTime(slide, index);
    if (t !== null && slide.motion !== 'freeze') {
      if (!frames) focusAfterLoad = index;
      else seek(t);
    }
  }
  async function load() {
    gesture = null;
    const v = ++version;
    const keepTime =
      frames &&
      !running &&
      !thumbnail &&
      frames.slideId === slide.id &&
      frames.motion === slide.motion &&
      frames.layout === slide.layout;
    const initial = keepTime ? Math.min(time, duration) : 0;
    stop();
    frames?.destroy();
    frames = null;
    error = '';
    time = initial;
    try {
      const item = structuredClone(slide);
      const result = await loadFrames(canvas, publication, item, resolveAsset);
      if (v !== version) {
        result.destroy();
        return;
      }
      frames = result;
      lastFrame = -1;
      await result.seek(initial);
      if (v !== version) return;
      if (thumbnail) {
        frames.destroy();
        frames = null;
      } else if (focusAfterLoad !== null) {
        const i = focusAfterLoad;
        focusAfterLoad = null;
        focusMaterial(i);
      } else if (!keepTime && (onEnd || isMoving(publication, item)))
        await play();
    } catch (e) {
      if (v === version) error = e.message;
    }
  }
  export function stop() {
    cancelAnimationFrame(raf);
    frames?.pause();
    running = false;
  }
  async function seek(t) {
    stop();
    time = t;
    const v = version;
    try {
      await frames?.seek(t);
    } catch (e) {
      if (v === version) error = e.message;
    }
  }
  async function play() {
    const v = version;
    if (!frames || running) return;
    lastFrame = -1;
    if (time >= duration) await seek(0);
    if (v !== version) return;
    running = true;
    start = performance.now() - time * 1000;
    raf = requestAnimationFrame(step);
  }
  async function step(now) {
    if (!running) return;
    time = Math.min(duration, Math.max(0, (now - start) / 1000));
    if (slide.motion === 'steps') {
      const key = frameAt(slide, time);
      if (lastFrame !== key) {
        lastFrame = key;
        const v = version;
        try {
          await frames.seek(key);
        } catch (e) {
          if (v === version) {
            stop();
            error = e.message;
          }
          return;
        }
        if (v !== version || !running) return;
      }
    } else if (slide.motion !== 'freeze') frames.preview(time);
    if (time >= duration) {
      stop();
      if (onEnd) onEnd();
      else if (isMoving(publication, slide)) play();
    } else raf = requestAnimationFrame(step);
  }
</script>

<div class="media-player" class:thumbnail>
  <canvas
    width="1080"
    height="1350"
    bind:this={canvas}
    class:edit={!!onEdit}
    class:dragging={!!gesture}
    title={onEdit
      ? 'Select a photo, drag to reframe or Shift-drag vertically to zoom'
      : undefined}
    on:pointerdown={startEdit}
    on:pointermove={moveEdit}
    on:pointerup={(e) => endEdit(e)}
    on:pointercancel={(e) => endEdit(e, true)}
    aria-label={slide.alt || 'Slide preview'}
  ></canvas>
  {#if error}<p class="problem" role="alert">{error}</p>
  {:else if !thumbnail}
    {#each framesOf(slide) as [x, y, w, h], i}
      {#if !slide.materials?.[i] && !(cycleStart(slide) === 1 && i > 0 && slide.materials
            ?.slice(1)
            .some(Boolean)) && (cycleStart(slide) !== 0 || (!slide.materials?.some(Boolean) && i === 0))}
        <button
          class="empty"
          style:left={x / 10.8 + '%'}
          style:top={y / 13.5 + '%'}
          style:width={w / 10.8 + '%'}
          style:height={h / 13.5 + '%'}
          on:click={() => onSlot(i)}
        >
          + Add material {i + 1}
        </button>
      {/if}
    {/each}
  {/if}
</div>
{#if !thumbnail}
  <div class="transport">
    {#if !onNavigate || onEnd || isMoving(publication, slide)}
      <button
        class="icon-button"
        aria-label={running ? 'Pause preview' : 'Play preview'}
        disabled={!frames}
        on:click={() => (running ? stop() : play())}
      >
        {#if running}<Pause size={16} fill="currentColor" />{:else}<Play
            size={16}
            fill="currentColor"
          />{/if}
      </button>
      {#if !onNavigate}
        <button
          class="icon-button"
          aria-label="Restart preview"
          disabled={!frames}
          on:click={async () => {
            await seek(0);
            play();
          }}
        >
          <RotateCcw size={15} />
        </button>
      {/if}
      <input
        aria-label="Preview time"
        type="range"
        min="0"
        max={duration}
        step="0.01"
        value={time}
        on:input={(e) => seek(+e.currentTarget.value)}
      />
      <span>{time.toFixed(1)} / {duration}s</span>
    {:else}<div class="filler"></div>{/if}
    {#if onNavigate}
      <div class="step">
        <button
          class="icon-button"
          title="Previous slide (←)"
          aria-label="Previous slide"
          on:click={() => onNavigate(-1)}
        >
          <ChevronLeft size={17} />
        </button>
        <button
          class="icon-button"
          title="Next slide (→)"
          aria-label="Next slide"
          on:click={() => onNavigate(1)}
        >
          <ChevronRight size={17} />
        </button>
      </div>
    {/if}
  </div>
{/if}

<style>
  .media-player {
    position: relative;
    width: 100%;
    aspect-ratio: 4/5;
    overflow: hidden;
    background: var(--surface);
  }
  canvas {
    width: 100%;
    height: 100%;
    display: block;
  }
  canvas.edit {
    cursor: grab;
    touch-action: none;
  }
  canvas.dragging {
    cursor: grabbing;
  }
  .problem {
    position: absolute;
    inset: 25% 12%;
    background: white;
    color: #943d22;
    padding: 16px;
  }
  .empty {
    position: absolute;
    background: #ffffff33;
    border: 1px dashed #777;
    color: #444;
    border-radius: 0;
    font-size: 13px;
  }
  .empty:hover {
    background: #ffffffa6;
  }
  .transport {
    display: flex;
    align-items: center;
    gap: 6px;
    font: 12px var(--font);
    font-variant-numeric: tabular-nums;
    height: 46px;
    width: 100%;
    min-width: 0;
  }
  .transport input {
    min-width: 0;
    flex: 1;
    accent-color: #262723;
    height: 4px;
    margin: 0 5px;
    cursor: ew-resize;
  }
  .step {
    display: flex;
    gap: 2px;
    margin-left: 6px;
  }
  .filler {
    flex: 1;
  }
  .transport span {
    min-width: 68px;
    text-align: right;
    white-space: nowrap;
  }
</style>
