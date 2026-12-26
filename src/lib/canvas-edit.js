import { axes, fitShot, formats, galleryFrame } from './size.js';
import {
  placements,
  durationOf,
  frameAt,
  fitOf,
  playbackTime,
} from './layouts.js';
import { paperCrop, marginOf } from './backdrop.js';
import { photoPlane } from './gallery.js';
const clamp = (x) => Math.max(0, Math.min(1, x));
function inside([l, t, w, h], x, y) {
  return x >= l && x <= l + w && y >= t && y <= t + h;
}
function onQuad(q, x, y) {
  const points = [q[0], q[1], q[3], q[2]];
  const signs = points.map(([a, b], i) => {
    const [c, d] = points[(i + 1) % 4];
    return (x - a) * (d - b) - (y - b) * (c - a);
  });
  return signs.every((v) => v >= 0) || signs.every((v) => v <= 0);
}
// Pick in reverse paint order, accounting for the animated crop and rotation.
export function materialAt(slide, time, x, y, sourceAt, size = formats.feed) {
  const inset = marginOf(slide),
    scale = 1 - inset / 540;
  x = (x - inset) / scale;
  y = (y - inset * 1.25) / scale;
  if (!inside([0, 0, 1080, 1350], x, y)) return;
  const t = playbackTime(slide, frameAt(slide, time)) / durationOf(slide);
  const { sx, sy } = axes(size),
    px = x * sx,
    py = y * sy;
  for (const original of placements(slide, t).reverse()) {
    const shot = fitShot(original, slide.layout, size);
    const { i, mask, angle = 0, circle } = shot;
    if (
      !slide.materials[i] ||
      (mask && !inside(mask, px, py)) ||
      (circle && Math.hypot(px - circle[0], py - circle[1]) > circle[2])
    )
      continue;
    let q = shot.quad;
    if (shot.offset !== undefined)
      q = photoPlane(shot.offset, shot.scale, shot.landscape, shot.opt).flatMap(
        ({ x, h }) =>
          [-1, 1].map((s) =>
            shot.vertical
              ? [540 + 0.4 * h * s, x * 1.25]
              : [x, 675 + h * s * 0.5],
          ),
      );
    if (q) {
      if (!onQuad(q, x, y)) continue;
      const w =
        Math.max(...q.map((v) => v[0])) - Math.min(...q.map((v) => v[0]));
      return {
        ...shot,
        frame: galleryFrame(shot, size),
        scale: scale * Math.max(0.05, w / 1080),
      };
    }
    const [l, top, w, h] = shot.frame,
      cx = l + w / 2,
      cy = top + h / 2;
    const rx = (px - cx) * Math.cos(angle) + (py - cy) * Math.sin(angle);
    const ry = (py - cy) * Math.cos(angle) - (px - cx) * Math.sin(angle);
    const fw = w - (slide.gap || 0),
      fh = h - (slide.gap || 0);
    if (Math.abs(rx) > fw / 2 || Math.abs(ry) > fh / 2) continue;
    const item = slide.materials[i],
      source = sourceAt?.(i);
    if (
      source &&
      fitOf(slide, i) === 'contain' &&
      !item.matte &&
      !item.extend &&
      !item.browserFrame
    ) {
      const sw = source.videoWidth || source.naturalWidth;
      const sh =
        (source.videoHeight || source.naturalHeight) * (1 - (item.trim || 0));
      const ratio = Math.min(fw / sw, fh / sh) * (item.zoom || 1);
      if (
        !inside(
          [
            (fw - sw * ratio) * (item.x ?? 0.5),
            (fh - sh * ratio) * (item.y ?? 0.5),
            sw * ratio,
            sh * ratio,
          ],
          rx + fw / 2,
          ry + fh / 2,
        )
      )
        continue;
    }
    return inset ? { ...shot, scale } : shot;
  }
}
export function paperDelta(paper, source, dx, dy, zoom, size = formats.feed) {
  const shift = (value, delta, range) =>
    Math.round(
      Math.abs(range) < 1
        ? (value ?? 50)
        : 100 * clamp((value ?? 50) / 100 + delta / range),
    );
  if (zoom)
    return {
      zoom: Math.round(
        100 + 100 * clamp(((paper.zoom ?? 100) - 100) / 100 - dy / 510),
      ),
    };
  const { travelX, travelY } = paperCrop(paper, source, size);
  const { sx, sy } = axes(size);
  dx *= sx;
  dy *= sy;
  return { x: shift(paper.x, dx, travelX), y: shift(paper.y, dy, travelY) };
}
export function cropDelta(
  slide,
  shot,
  source,
  dx,
  dy,
  zoom,
  size = formats.feed,
) {
  const item = slide.materials[shot.i];
  if (zoom)
    return {
      zoom:
        Math.round(100 * (1 + clamp((item.zoom || 1) - 1 - dy / 510))) / 100,
    };
  const { sx, sy } = axes(size);
  dx *= sx;
  dy *= sy;
  const [, , fw, fh] = shot.frame,
    angle = shot.angle || 0;
  const w = fw - (slide.gap || 0),
    h = fh - (slide.gap || 0);
  const sw = source.videoWidth || source.naturalWidth,
    sh = (source.videoHeight || source.naturalHeight) * (1 - (item.trim || 0));
  const scale =
    (fitOf(slide, shot.i) === 'contain' ? Math.min : Math.max)(w / sw, h / sh) *
    (item.zoom || 1);
  const shift = (start, m, d) =>
    Math.abs(d) < 1
      ? (start ?? 0.5)
      : clamp((start ?? 0.5) + m / (d * (shot.scale || 1)));
  return {
    x: shift(
      item.x,
      dx * Math.cos(angle) + dy * Math.sin(angle),
      w - sw * scale,
    ),
    y: shift(
      item.y,
      dy * Math.cos(angle) - dx * Math.sin(angle),
      h - sh * scale,
    ),
  };
}
