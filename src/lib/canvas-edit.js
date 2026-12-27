import { posterFrame } from './poster-motion.js';
import { axes, fitShot, formats, galleryFrame } from './size.js';
import {
  placements,
  durationOf,
  frameAt,
  renderFit,
  photoScale,
  printBounds,
  browserBounds,
  playbackTime,
} from './layouts.js';
import { paperCrop, marginOf } from './backdrop.js';
import { projectedPhoto, samplePhoto } from './gallery.js';
const clamp = (x) => Math.max(0, Math.min(1, x));
function inside([l, t, w, h], x, y) {
  return x >= l && x <= l + w && y >= t && y <= t + h;
}
function inPolygon(points, x, y) {
  let hit = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [a, b] = points[i],
      [c, d] = points[j];
    if (b > y !== d > y && x < a + ((y - b) * (c - a)) / (d - b)) hit = !hit;
  }
  return hit;
}
function roundedHit([l, t, w, h, r], x, y) {
  if (!inside([l, t, w, h], x, y)) return false;
  if (!r) return true;
  const dx = Math.max(l + r - x, 0, x - l - w + r);
  const dy = Math.max(t + r - y, 0, y - t - h + r);
  return dx * dx + dy * dy <= r * r;
}

// Test the printed part of a slot. Fitted margins, gaps and cut corners
// expose the next card even when the projected rectangles overlap.
function visibleAt(slide, i, sourceAt, w, h, x, y) {
  const item = slide.materials[i],
    source = sourceAt?.(i);
  if (!item || w <= 0 || h <= 0 || !inside([0, 0, w, h], x, y)) return false;
  const sw = source?.videoWidth || source?.naturalWidth || source?.width;
  const sh =
    (source?.videoHeight || source?.naturalHeight || source?.height) *
    (1 - (item.trim || 0));
  if (!sw || !sh)
    return roundedHit(
      [0, 0, w, h, (Math.min(w, h) * (item.radius || 0)) / 100],
      x,
      y,
    );
  if (item.browserFrame && item.website?.url) {
    const b = browserBounds([0, 0, w, h], sw / sh);
    return roundedHit(
      [b.left, b.top, b.width, b.height + b.bar, b.bar * 0.24],
      x,
      y,
    );
  }
  const fit = renderFit(slide, i, w, h, sw, sh);
  const scale = photoScale(slide, i, w, h, sw, sh, fit);
  const dw = sw * scale,
    dh = sh * scale;
  const dx = (w - dw) * (item.x ?? 0.5),
    dy = (h - dh) * (item.y ?? 0.5);
  return roundedHit(printBounds(item, fit, 0, 0, w, h, dx, dy, dw, dh), x, y);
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
  if (slide.detailZoom) slide = posterFrame(slide, t);
  const candidates = placements(slide, t, size).reverse();
  if (candidates[0]?.quad || candidates[0]?.offset !== undefined) {
    let depth = -Infinity,
      front;
    const gap = slide.gap || 0;
    for (const s of candidates) {
      const sample = samplePhoto(s, x, y, size);
      if (!sample || sample.z <= depth) continue;
      const [, , w, h] = galleryFrame(s, size);
      if (
        !visibleAt(
          slide,
          s.i,
          sourceAt,
          w - gap,
          h - gap,
          sample.u * w - gap / 2,
          sample.v * h - gap / 2,
        )
      )
        continue;
      depth = sample.z;
      front = s;
    }
    if (!front) return;
    const xs = projectedPhoto(front, size).map((p) => p[0]);
    return {
      ...front,
      frame: galleryFrame(front, size),
      scale: scale * Math.max(0.05, (Math.max(...xs) - Math.min(...xs)) / 1080),
    };
  }
  for (const original of candidates) {
    const shot = fitShot(original, slide.layout, size);
    const { i, mask, angle = 0, circle } = shot;
    if (
      !slide.materials[i] ||
      (mask && !inside(mask, px, py)) ||
      (shot.polygon && !inPolygon(shot.polygon, px, py)) ||
      (circle && Math.hypot(px - circle[0], py - circle[1]) > circle[2])
    )
      continue;
    const [l, top, w, h] = shot.frame,
      cx = l + w / 2,
      cy = top + h / 2;
    const rx = (px - cx) * Math.cos(angle) + (py - cy) * Math.sin(angle);
    const ry = (py - cy) * Math.cos(angle) - (px - cx) * Math.sin(angle);
    const fw = w - (slide.gap || 0),
      fh = h - (slide.gap || 0);
    if (!visibleAt(slide, i, sourceAt, fw, fh, rx + fw / 2, ry + fh / 2))
      continue;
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
  if (slide.layout === 'layers' && !zoom) {
    const move = (v, delta) =>
      Math.round(
        Math.max(-100, Math.min(100, (v || 0) + delta / (shot.scale || 1))),
      );
    return {
      layerX: move(item.layerX, dx / 10.8),
      layerY: move(item.layerY, dy / 13.5),
    };
  }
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
  const scale = photoScale(slide, shot.i, w, h, sw, sh);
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
