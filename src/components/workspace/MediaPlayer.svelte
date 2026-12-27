<script>
  import { samplePosition } from '../../lib/layout-menu.js';
  import { rotatePoint } from '../../lib/poster-motion.js';
  import { offsetAt, selectionRects } from '../../lib/canvas-text.js';
  import {
    getTextFit,
    automaticLabels,
    shapes,
    setLetters,
  } from '../../lib/lettering.js';
  import { detailNames } from '../../lib/marks.js';
  import { sizeOf, axes, fitShot } from '../../lib/size.js';
  $: dimensions = sizeOf(publication);
  import { onMount, onDestroy, tick } from 'svelte';
  import { movingPaper, marginOf } from '../../lib/backdrop.js';
  import { hasTitle } from '../../lib/choreography.js';
  import { loadFrames } from '../../lib/frames.js';
  import { queueThumbnail } from '../../lib/thumbnail-queue.js';
  import {
    framesOf,
    isMoving,
    durationOf,
    frameAt,
    materialTime,
    cycleStart,
    beatsOf,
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
  export let animateThumb = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  $: playThumb = thumbnail && animateThumb && ready && !reduced.matches;
  export let time = 0;
  import { materialAt, cropDelta, paperDelta } from '../../lib/canvas-edit.js';
  import { optionsOf, setOptions } from '../../lib/layout-options.js';
  import { resolveAppearance } from '../../lib/appearance.js';
  import { titleOf } from '../../lib/choreography.js';
  export let onType = null,
    onTypeSelect = null;
  let editor = null,
    input,
    hot = null;
  function boxFor(key) {
    const target = hot?.key === key ? hot : null;
    const x = target ? target.x + target.w / 2 : 540,
      y = target ? target.y + target.h / 2 : 675;
    const distance = (b) => Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y);
    return frames
      ?.textBoxes()
      .filter((b) => b.key === key)
      .sort((a, b) => distance(a) - distance(b))[0];
  }
  function typeAt(x, y) {
    const boxes = frames?.textBoxes();
    if (!boxes?.length) return null;
    const covered =
      ['chapter', 'broadside'].includes(slide.layout) &&
      materialAt(slide, time, x, y, frames.source, dimensions);
    return [...boxes].reverse().find((b) => {
      const [px, py] = rotatePoint(x, y, b.rotation, true);
      return (
        b.h > 0 &&
        (!covered || b.key.startsWith('layer')) &&
        px >= b.x - 6 &&
        px <= b.x + b.w + 6 &&
        py >= b.y - 8 &&
        py <= b.y + b.h + 8
      );
    });
  }
  function hoverType(e) {
    if (gesture || !onType || editor) return;
    hot = typeAt(...point(e));
  }
  export async function editType(
    key = 'title',
    index = 0,
    reveal = true,
    anchor = null,
  ) {
    if (!onType) return;
    stop();
    await tick();
    if (!frames) return;
    const shown = boxFor(key);
    const intertitle = ['chapter', 'broadside'].includes(slide.layout);
    // The type may already be painted behind an opaque photo.
    const covered =
      reveal &&
      shown &&
      intertitle &&
      [0.1, 0.9].some((u) =>
        materialAt(
          slide,
          time,
          shown.x + shown.w * u,
          shown.y + shown.h / 2,
          frames.source,
          dimensions,
        ),
      );
    if (
      reveal &&
      ((key === 'caption' && (shown?.i !== index || covered)) ||
        (key === 'title' && intertitle && (!shown || covered)))
    ) {
      const beat = beatsOf(slide).find((b) => b.i === index);
      if (beat && slide.motion !== 'freeze')
        await seek(
          (duration *
            (beat.start +
              (beat.end - beat.start) * (intertitle ? 0.5 : 0.04))) /
            (slide.speed || 1),
        );
    }
    if (
      reveal &&
      !shown &&
      key.startsWith('card') &&
      slide.motion !== 'freeze' &&
      slide.layout !== 'typeLoop'
    ) {
      const target =
        (duration * index) /
        (slide.textCards.length * (slide.speed || 1) * (slide.passes || 1));
      if (target < duration) await seek(target);
    }
    if (!frames) return;
    const box = boxFor(key);
    const orig = key.startsWith('layer')
      ? slide.textLayers[index].text
      : key.startsWith('card')
        ? slide.textCards[index]
        : key === 'caption'
          ? slide.materials[index]?.label
          : automaticLabels.includes(key)
            ? slide.lettering?.[key]?.text
            : slide.motionText;
    const value =
      orig ??
      (key === 'title'
        ? titleOf({ ...slide, projectTitle: publication.title })
        : box?.value || '');
    hot = box;
    const originalFit = getTextFit(slide, key, index);
    const fit =
      value.trim() && box?.fit && (key !== 'caption' || box.i === index)
        ? box.fit
        : originalFit;
    editor = {
      key,
      index,
      orig,
      value,
      initial: value,
      anchor,
      fit,
      originalFit,
    };
    frames.editType(editor, time);
    await tick();
    input?.focus({ preventScroll: true });
    input?.select();
    measureSelection();
  }
  // Native input handles shortcuts, clipboard and IME. The renderer remains
  // the only thing that draws the glyphs, including wraps and animated copies.
  let selection = [],
    lines = [];
  function updateSelection() {
    if (!input || !editor) return;
    selection = selectionRects(
      lines,
      input.selectionStart,
      input.selectionEnd,
      editor.anchor,
    );
  }
  function measureSelection() {
    if (!editor) return;
    const next = frames?.textLines() ?? [];
    // Hold the insertion point when the last glyph is erased.
    if (next.length || editor.value.trim()) lines = next;
    updateSelection();
  }
  function finishEdit() {
    if (editor) frames?.editType(null, time);
    editor = null;
    hot = null;
    lines = [];
    selection = [];
  }
  function placeCaret(e, dragging = false) {
    if (!input || !editor) return false;
    const [x, y] = rotatePoint(...point(e), hot?.rotation, true);
    const offset = offsetAt(lines, x, y, dragging);
    if (offset === null) return false;
    e.preventDefault();
    editor.anchor = { x, y };
    if (!dragging) {
      canvas.setPointerCapture(e.pointerId);
      gesture = {
        id: e.pointerId,
        caret: e.shiftKey ? input.selectionStart : offset,
      };
    }
    const from = gesture.caret;
    input.setSelectionRange(
      Math.min(from, offset),
      Math.max(from, offset),
      from > offset ? 'backward' : 'forward',
    );
    updateSelection();
    return true;
  }
  function typeKey(e) {
    e.stopPropagation();
    if (!editor || e.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (editor.value !== editor.initial)
        onType(editor.key, editor.index, editor.orig, editor.originalFit);
      finishEdit();
    } else if (
      (e.key === 'Enter' && !e.shiftKey) ||
      ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's')
    ) {
      e.preventDefault();
      finishEdit();
    }
  }
  function restyle(next) {
    frames?.restyle(
      time,
      next,
      resolveAppearance(publication, next).background,
      publication.title,
    );
    if (editor || hot) hot = boxFor(editor?.key || hot.key);
    if (editor) measureSelection();
  }
  function dragType(dx, dy) {
    const { box } = gesture;
    const layer = box.key.startsWith('layer');
    const card = box.key.startsWith('card') && !gesture.group;
    const prefix =
      box.key.startsWith('card') || box.key === 'band' ? 'title' : box.key;
    const o = layer
        ? slide.textLayers[box.i]
        : card
          ? slide.lettering?.[box.key] || {}
          : optionsOf(slide),
      x = layer || card ? 'x' : prefix + 'X',
      y = layer || card ? 'y' : prefix + 'Y';
    function move(delta, start, width, extent, old = 0) {
      const limit = extent;
      const shift = Math.max(
        26 - start - width,
        Math.min(extent - start - 26, delta),
      );
      return Math.round(Math.min(limit, Math.max(-limit, old + shift)));
    }
    gesture.patch = {
      [x]: move(dx, box.x, box.w, 1080, o[x]),
      [y]: move(dy, box.y, box.h, 1350, o[y]),
    };
    if (box.key === 'band') delete gesture.patch.titleX;
    const copy = { ...slide };
    if (layer)
      copy.textLayers = slide.textLayers.map((item, i) =>
        box.i === i ? { ...item, ...gesture.patch } : item,
      );
    else if (card) setLetters(copy, box.key, gesture.patch);
    else setOptions(copy, gesture.patch);
    restyle(copy);
  }
  export let onBackground = null;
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
    const resume = running;
    stop();
    if (editor) {
      if (placeCaret(e)) return;
      input?.blur();
      finishEdit();
    }
    const box = onType && typeAt(x, y);
    if (box) {
      hot = box;
      canvas.setPointerCapture(e.pointerId);
      gesture = { id: e.pointerId, x, y, box, group: e.shiftKey, patch: null };
      return;
    }
    hot = null;
    const hit = materialAt(slide, time, x, y, frames.source, dimensions);
    if (!hit || !frames.source(hit.i)) {
      if (frames.paperSource && onBackground) {
        canvas.setPointerCapture(e.pointerId);
        gesture = {
          id: e.pointerId,
          paper: true,
          x,
          y,
          zoom: e.shiftKey,
          resume,
          patch: null,
        };
      } else {
        onBackground?.();
        if (resume) play();
      }
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    gesture = { id: e.pointerId, hit, x, y, zoom: e.shiftKey, patch: null };
  }
  function moveEdit(e) {
    if (!gesture || e.pointerId !== gesture.id || !frames) return;
    if (gesture.caret != null) return placeCaret(e, true);
    const [x, y] = point(e),
      dx = x - gesture.x,
      dy = y - gesture.y;
    if (!gesture.patch && Math.hypot(dx, dy) < 4) return;
    if (gesture.box) return dragType(dx, dy);
    const { hit, zoom } = gesture;
    if (gesture.paper) {
      gesture.patch = paperDelta(
        slide.backdrop,
        frames.paperSource,
        dx,
        dy,
        zoom,
        dimensions,
      );
      restyle({ ...slide, backdrop: { ...slide.backdrop, ...gesture.patch } });
      return;
    }
    const patch = cropDelta(
      slide,
      hit,
      frames.source(hit.i),
      dx,
      dy,
      zoom,
      dimensions,
    );
    gesture.patch = patch;
    frames.adjust(time, hit.i, patch);
  }
  function endEdit(e, cancel = false) {
    if (!gesture || e.pointerId !== gesture.id) return;
    const { hit, patch, box, paper, resume, caret, x, y } = gesture;
    gesture = null;
    if (caret != null) return;
    if (paper) {
      if (cancel) restyle(slide);
      else onBackground?.(patch);
      if (resume) play();
      return;
    }
    if (box) {
      if (cancel) {
        restyle(slide);
        hot = null;
        return;
      }
      if (patch)
        onType(
          box.key.startsWith('layer')
            ? 'moveLayer'
            : 'x' in patch
              ? 'moveCard'
              : 'move',
          box.i,
          patch,
        );
      onTypeSelect?.(box.key, box.i);
      if (!patch && !shapes.includes(box.key))
        editType(box.key, box.i, false, { x, y });
      return;
    }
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

  $: placed = slide.materials?.some(Boolean);
  // Only changes to sources or timing require a new decoder. Cosmetic edits
  // below redraw the same frame, including when the playhead is paused.
  $: signature =
    ready &&
    JSON.stringify([
      playThumb,
      slide.id,
      slide.backdrop?.assetId,
      movingPaper(publication, slide.backdrop),
      slide.layout,
      slide.materials?.map(
        (m) => m && [m.assetId, m.hold, m.hero, m.browserFrame, m.website],
      ),
      optionsOf(slide).order,
      slide.motion,
      slide.typeMotion,
      slide.detailZoom,
      slide.cutPose,
      slide.rate,
      slide.cuts,
      slide.passes,
      slide.speed,
      slide.transition,
      slide.poster,
      slide.duration,
      publication.slides.findIndex((s) => s.id === slide.id),
    ]);
  $: appearance =
    ready &&
    JSON.stringify([
      publication.canvas,
      slide.motionText,
      slide.textLayers,
      slide.textCards,
      slide.layoutOptions,
      slide.typeface,
      slide.ink,
      slide.lettering,
      slide.headline,
      publication.title,
      slide.materials,
      slide.fullHeight,
      slide.verticalGallery,
      slide.gap,
      slide.overlayWidth,
      slide.overlayY,
      slide.settings,
      slide.backdrop,
      publication.settings,
    ]);
  $: if (ready && (signature || appearance)) refresh(signature, appearance);
  import { slideFaces } from '../../lib/font-use.js';
  import { prepareFonts } from '../../lib/display-fonts.js';
  let loadedType = '';
  let loadedMoving = false,
    loadedSignature = '',
    cancelThumbnail;
  function refresh(next) {
    if (loadedSignature === next && frames && !thumbnail) {
      // A text-only edit can start or stop playback. Keep media decoded
      // and never unload the canvas out from under an active input.
      const moving = isMoving(publication, slide);
      if (loadedMoving !== moving) {
        loadedMoving = moving;
        if (!onEnd && !moving) stop();
        else if (!editor && !gesture && moving) {
          time = 0;
          play();
        }
      }
      // Undo and version restores can introduce a face the picker never loaded.
      const type = JSON.stringify(slideFaces(publication, slide));
      if (type !== loadedType) {
        loadedType = type;
        const current = frames;
        prepareFonts(publication, slide).then(() => {
          if (frames === current && loadedType === type) restyle(slide);
        });
      }
      // Keep the current beat and decoded sources when the canvas changes.
      // Setting width/height clears the bitmap, so redraw after the DOM update.
      if (
        canvas.width !== dimensions.width ||
        canvas.height !== dimensions.height
      ) {
        const current = frames;
        tick().then(() => {
          if (current === frames) restyle(slide);
        });
      } else restyle(slide);
      return;
    }
    const defer =
      thumbnail &&
      !playThumb &&
      (publication.slides.length > 20 || loadedSignature !== '');
    loadedSignature = next;
    cancelThumbnail?.();
    cancelThumbnail = null;
    if (defer) {
      stop();
      version++;
      frames?.destroy();
      frames = null;
      cancelThumbnail = queueThumbnail(load);
    } else load();
  }
  onMount(() => {
    if (
      !thumbnail ||
      publication.slides.length <= 20 ||
      !window.IntersectionObserver
    ) {
      ready = true;
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        ready = entry.isIntersecting;
        if (!ready) {
          cancelThumbnail?.();
          version++;
          loadedSignature = '';
          stop();
          frames?.destroy();
          frames = null;
        }
      },
      { rootMargin: '280px' },
    );
    observer.observe(canvas);
    return () => observer.disconnect();
  });
  onDestroy(() => {
    cancelThumbnail?.();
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
    finishEdit();
    gesture = null;
    const v = ++version;
    const keepTime =
      loadedMoving === isMoving(publication, slide) &&
      frames &&
      !running &&
      !thumbnail &&
      frames.slideId === slide.id &&
      frames.motion === slide.motion &&
      frames.layout === slide.layout;
    loadedMoving = isMoving(publication, slide);
    const initial = keepTime ? Math.min(time, duration) : 0;
    stop();
    frames?.destroy();
    frames = null;
    error = '';
    time = initial;
    try {
      const item = structuredClone(slide);
      loadedType = JSON.stringify(slideFaces(publication, item));
      const result = await loadFrames(canvas, publication, item, resolveAsset);
      if (v !== version) {
        result.destroy();
        return;
      }
      frames = result;
      lastFrame = -1;
      const preview =
        thumbnail && publication.slides.length > 20 && item.motion !== 'freeze'
          ? samplePosition(item) * durationOf(item)
          : initial;
      await result.seek(preview, thumbnail && !playThumb);
      if (v !== version) return;
      if (thumbnail) {
        if (playThumb && loadedMoving) {
          time = preview;
          await play();
          return;
        }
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
  // A temporary menu should preserve both a paused frame and a playing loop.
  export function suspend() {
    const wasPlaying = running;
    const atVersion = version;
    stop();
    return () => {
      if (wasPlaying && version === atVersion && !running) play();
    };
  }
  export function stop() {
    cancelAnimationFrame(raf);
    frames?.pause();
    running = false;
  }
  async function seek(t) {
    finishEdit();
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
    finishEdit();
    running = true;
    start = performance.now() - time * 1000;
    raf = requestAnimationFrame(step);
  }
  async function step(now) {
    if (!running) return;
    if (thumbnail && !playThumb) {
      stop();
      return;
    }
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
    width={thumbnail && publication.slides.length > 20 ? 216 : dimensions.width}
    height={thumbnail && publication.slides.length > 20
      ? Math.round((216 * dimensions.height) / dimensions.width)
      : dimensions.height}
    bind:this={canvas}
    class:edit={!!onEdit}
    class:textHover={!!hot}
    class:typing={!!editor}
    class:dragging={!!gesture && gesture.caret == null}
    title={onEdit
      ? slide.layout === 'layers'
        ? 'Drag to move a layer, Shift-drag vertically to zoom'
        : 'Select a photo, drag to reframe or Shift-drag vertically to zoom'
      : undefined}
    on:pointerdown={startEdit}
    on:pointermove={(e) => {
      moveEdit(e);
      hoverType(e);
    }}
    on:pointerleave={() => {
      if (!gesture && !editor) hot = null;
    }}
    on:pointerup={(e) => endEdit(e)}
    on:pointercancel={(e) => endEdit(e, true)}
    aria-label={slide.alt || 'Slide preview'}
  ></canvas>
  {#if hot && onType && !running && !editor}
    <div
      class="type-bounds"
      style:transform={hot.rotation
        ? 'rotate(' + hot.rotation.deg + 'deg)'
        : null}
      style:left={hot.x / 10.8 + '%'}
      style:top={hot.y / 13.5 + '%'}
      style:width={hot.w / 10.8 + '%'}
      style:height={hot.h / 13.5 + '%'}
    ></div>
  {/if}
  {#if editor && onType}
    {#each selection as rect}
      {@const center = rotatePoint(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
        hot?.rotation,
      )}
      <div
        class="text-selection"
        style:transform={hot?.rotation
          ? 'rotate(' + hot.rotation.deg + 'deg)'
          : null}
        class:caret={!rect.width}
        aria-hidden="true"
        style:left={(center[0] - rect.width / 2) / 10.8 + '%'}
        style:top={(center[1] - rect.height / 2) / 13.5 + '%'}
        style:width={rect.width / 10.8 + '%'}
        style:height={rect.height / 13.5 + '%'}
      ></div>
    {/each}
    <textarea
      class="type-editor"
      class:offstage={!lines.length}
      bind:this={input}
      aria-label={editor.key.startsWith('layer')
        ? 'Text layer on canvas'
        : editor.key.startsWith('card')
          ? 'Text card on canvas'
          : editor.key === 'caption'
            ? 'Photo text on canvas'
            : automaticLabels.includes(editor.key)
              ? detailNames[editor.key] + ' on canvas'
              : 'Motion title'}
      maxlength="120"
      wrap="off"
      rows="1"
      style:left={lines.length
        ? Math.min(1070, Math.max(0, selection[0]?.left ?? 0)) / 10.8 + '%'
        : undefined}
      style:top={lines.length
        ? (selection[0]?.top ?? 0) / 13.5 + '%'
        : undefined}
      value={editor.value}
      on:selectionchange={updateSelection}
      on:select={updateSelection}
      on:keyup={updateSelection}
      on:input={(e) => {
        editor.value = e.currentTarget.value;
        const restored = editor.value === editor.initial;
        onType(
          editor.key,
          editor.index,
          restored ? editor.orig : editor.value,
          restored ? editor.originalFit : editor.fit,
        );
      }}
      on:keydown={typeKey}
      on:blur={finishEdit}></textarea>
  {/if}
  {#if error}<p class="problem" role="alert">{error}</p>
  {:else if !thumbnail}
    {@const inset = marginOf(slide)}
    {@const scale = 1 - inset / 540}
    {#each framesOf(slide) as frame, i}
      {@const [x, y, w, h] = fitShot(
        { frame, i },
        slide.layout,
        dimensions,
      ).frame}
      {@const { sx, sy } = axes(dimensions)}
      {#if (placed || (!slide.backdrop && !hasTitle(slide) && !slide.textLayers?.length)) && !slide.materials?.[i] && !(cycleStart(slide) === 1 && i > 0 && slide.materials
            ?.slice(1)
            .some(Boolean)) && (cycleStart(slide) !== 0 || (!slide.materials?.some(Boolean) && i === 0))}
        <button
          class="empty"
          style:left={(inset + (x * scale) / sx) / 10.8 + '%'}
          style:top={(inset * 1.25 + (y * scale) / sy) / 13.5 + '%'}
          style:width={(w * scale) / sx / 10.8 + '%'}
          style:height={(h * scale) / sy / 13.5 + '%'}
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
    aspect-ratio: var(--ratio, 0.8);
    container-type: inline-size;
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
  canvas.textHover {
    cursor: move;
  }
  .type-bounds {
    position: absolute;
    pointer-events: none;
    outline: 2px solid #3366ff;
    box-shadow: inset 0 0 0 1px white;
    z-index: 1;
  }
  canvas.typing {
    cursor: text;
  }
  .text-selection {
    position: absolute;
    pointer-events: none;
    background: rgb(55 131 255 / 26%);
    z-index: 2;
  }
  .caret {
    width: 2px !important;
    box-shadow: 0 0 0 1px white;
    background: #175bff;
  }
  .type-editor {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    padding: 0;
    border: 0;
    pointer-events: none;
    opacity: 0;
    font-size: 16px;
    resize: none;
  }
  /* Inspector edits can target an empty string or a card outside the frame. */
  .type-editor.offstage {
    pointer-events: auto;
    opacity: 1;
    bottom: 10px;
    left: 5%;
    width: 90%;
    height: 38px;
    padding: 7px;
    color: #161615;
    background: white;
    outline: 1px solid #175bff;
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
    background: #f1f2ee;
    border: 1px dashed #777;
    color: #444;
    border-radius: 0;
    font-size: 13px;
  }
  .empty:hover {
    background: #e6e8e4;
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
