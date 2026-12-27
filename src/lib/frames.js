import { textMap } from './canvas-text.js';
import { backdropAsset } from './backdrop.js';
import { waitForEvent } from './dom.js';
import {
  drawLayout,
  mediaLayout,
  isMoving,
  framesOf,
  frameAt,
  videoTime,
  playbackTime,
  beatsOf,
  durationOf,
} from './layouts.js';
import { resolveAppearance } from './appearance.js';

export function outputType(content, slide) {
  return (
    slide.output ||
    (isMoving(content, slide) ? 'mp4' : mediaLayout(slide) ? 'png' : 'jpg')
  );
}

export async function loadFrames(canvas, content, slide, resolveAsset) {
  await (await import('./display-fonts.js')).prepareFonts(content, slide);
  const ctx = canvas.getContext('2d', { alpha: false });
  let background = resolveAppearance(content, slide).background;
  // Enrich the render copy without editing the saved source.
  slide = {
    ...slide,
    projectTitle: content.title,
    materials: (slide.materials || []).map((item) => item && { ...item }),
  };
  let paperSource;
  const sources = [],
    videos = [];
  const destroy = () =>
    videos.forEach(({ v }) => {
      v.pause();
      v.removeAttribute('src');
      v.load();
    });
  try {
    await Promise.all(
      [
        backdropAsset(content, slide),
        ...framesOf(slide).map((_, i) =>
          content.assets.find((a) => a.id === slide.materials?.[i]?.assetId),
        ),
      ].map(async (asset, slot) => {
        if (!asset) return;
        // The background runs for the whole slide and never takes up a sequence slot.
        const i = slot - 1;
        if (i >= 0 && asset.website && slide.materials[i].browserFrame)
          slide.materials[i].website = asset.website;
        if (asset.type === 'video/mp4') {
          const v = document.createElement('video');
          if (i < 0) paperSource = v;
          else sources[i] = v;
          videos.push({ v, i });
          v.muted = true;
          v.loop = false;
          v.playsInline = true;
          v.preload = 'auto';
          const ready = waitForEvent(v, 'loadeddata');
          v.src = resolveAsset(asset);
          await ready;
        } else {
          const img = new Image();
          if (i < 0) paperSource = img;
          else sources[i] = img;
          img.src = resolveAsset(asset);
          await img.decode();
        }
      }),
    );
  } catch (e) {
    destroy();
    throw new Error('Unable to load a material. Replace the file or retry.');
  }
  const beats = slide.layout === 'shuffle' ? [] : beatsOf(slide);
  const seconds = durationOf(slide);
  const scaled = ['smooth', 'linear', 'glide'].includes(slide.motion);
  // Let the browser decode consecutive video frames normally during playback.
  // Seeking is reserved for scrubbing, edits, export and drift correction.
  function preview(time) {
    const elapsed = time;
    time = playbackTime(slide, time);
    for (const { v, i } of videos) {
      const beat = beats.find(
        (b) => b.i === i && time >= seconds * b.start && time < seconds * b.end,
      );
      const active = beat || !beats.some((b) => b.i === i);
      const rate = beat
        ? v.duration /
          ((beat.end - beat.start) *
            seconds *
            (slide.passes > 1 &&
            beats.filter((b) => b.i === i).length === slide.passes
              ? slide.passes
              : 1))
        : scaled
          ? v.duration / seconds
          : 1;
      const target = Math.min(
        v.duration - 0.001,
        videoTime(slide, i, time, v.duration),
      );
      if (!active) {
        if (!v.paused) v.pause();
        if (!v.seeking && Math.abs(v.currentTime - target) > 0.04)
          v.currentTime = target;
        continue;
      }
      if (v.loop !== (!beat && !scaled)) v.loop = !beat && !scaled;
      const speed = Math.max(0.1, Math.min(12, rate * (slide.speed || 1)));
      if (Math.abs(v.playbackRate - speed) > 0.0001) v.playbackRate = speed;
      if (!v.seeking && Math.abs(v.currentTime - target) > 0.16 * speed)
        v.currentTime = target;
      if (v.paused && (!v.ended || target < v.duration - 0.04))
        v.play().catch(() => {});
    }
    draw(time, elapsed);
  }
  let textBoxes = [],
    editing = null,
    lines = [];
  const draw = (t, elapsed = t) => {
    const edit = editing && textMap(editing.key, editing.value);
    lines = edit?.lines ?? [];
    textBoxes = drawLayout(
      ctx,
      edit ? { ...slide, edit } : slide,
      sources,
      background,
      t,
      paperSource,
      canvas,
      elapsed,
    );
  };
  return {
    destroy,
    draw,
    source: (i) => sources[i],
    paperSource,
    textBoxes: () => textBoxes,
    textLines: () => lines,
    editType(target, time) {
      editing = target;
      if (target) draw(playbackTime(slide, frameAt(slide, time)), time);
      else lines = [];
    },
    // Reuse decoded media for geometry and type edits, even during playback.
    restyle(time, next, paper, title) {
      // Keep recording metadata added by the loader but replace the complete
      // per-photo style so Reset also clears deleted crop and border fields.
      const materials = (next.materials || []).map((item, i) => {
        if (!item) return item;
        const website = slide.materials[i]?.website;
        return website ? { ...item, website } : { ...item };
      });
      slide = { ...next, projectTitle: title, materials };
      background = paper;
      draw(playbackTime(slide, frameAt(slide, time)), time);
    },
    adjust(time, i, patch) {
      Object.assign(slide.materials[i], patch);
      draw(playbackTime(slide, frameAt(slide, time)), time);
    },
    layout: slide.layout,
    slideId: slide.id,
    motion: slide.motion,
    preview,
    pause: () => videos.forEach(({ v }) => v.pause()),
    async seek(time, still = false) {
      // A slide thumbnail or still should show the finished lettering,
      // even when the chosen picture is the opening frame.
      const elapsed = still === true ? null : frameAt(slide, time);
      time = playbackTime(slide, frameAt(slide, time));
      await Promise.all(
        videos.map(async ({ v, i }) => {
          const target = Math.min(
            Math.max(0, v.duration - 0.001),
            videoTime(slide, i, time, v.duration),
          );
          if (Math.abs(target - v.currentTime) < 0.0001 && !v.seeking) return;
          const ready = waitForEvent(v, 'seeked');
          v.currentTime = target;
          await ready;
        }),
      );
      draw(time, elapsed);
    },
  };
}
