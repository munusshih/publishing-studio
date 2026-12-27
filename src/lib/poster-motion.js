// Keep support for older projects, but never carry a type-led effect onto a photo layout.
export const kineticNames = {
  wordRoll: 'Word roll',
  splitType: 'Split type',
  typeLoop: 'Type loop',
};
export const textOnly = (slide) => Object.hasOwn(kineticNames, slide.layout);
export function typeDriven(slide) {
  return (
    textOnly(slide) ||
    (slide.layout === 'layers' &&
      !slide.materials?.some(Boolean) &&
      !slide.backdrop?.assetId)
  );
}
export function typeMotionOf(slide) {
  if (!slide.typeMotion || typeDriven(slide)) return slide.typeMotion;
  return 'reveal';
}
export const typeMotions = {
  reveal: 'Reveal in and out',
  glide: 'Slide across',
  rise: 'Rise and settle',
  tighten: 'Tighten',
  lift: 'Line by line',
  step: 'Stepped lines',
  belt: 'Alternating rows',
  pivot: 'Tilt',
};
export const hasPosterText = (s) =>
  s.textLayers?.some((l) => l.text.trim()) ||
  s.motionText?.trim() ||
  s.materials?.some((m) => m?.label?.trim());

export function validatePoster(s) {
  if (
    (s.typeMotion !== undefined &&
      (typeof s.typeMotion !== 'string' ||
        !Object.hasOwn(typeMotions, s.typeMotion))) ||
    (s.cutPose !== undefined &&
      !(Number.isInteger(s.cutPose) && s.cutPose >= 0 && s.cutPose <= 99)) ||
    (s.detailZoom !== undefined &&
      !(
        Number.isInteger(s.detailZoom) &&
        s.detailZoom >= 0 &&
        s.detailZoom <= 80
      ))
  )
    throw Error('Invalid poster motion.');
}
const ease = (t) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * x * (10 + x * (6 * x - 15));
};

// Keep at least half of each image's hold completely clear for reading.
// Slow beats get a fixed travel time. Fast beats scale down with the picture.
export function captionProgress(t, beat, seconds) {
  const travel = Math.min((beat.end - beat.start) * 0.5, 0.82 / seconds);
  if (!(travel > 0)) return 0;
  const u = Math.min(1, Math.max(0, 1 - (beat.end - t) / travel));
  return u * u * (3 - 2 * u);
}

// Two short moves separated by long, completely legible poses.
function turn(t, order = 0) {
  const x = (t * 2) % 1;
  return ease((x - 0.22 - 0.042 * (order % 8)) / 0.32);
}
export function lineTravel(style, t, row) {
  if (!['lift', 'step', 'pivot'].includes(style)) return 0;
  const u = turn(t, row);
  return style === 'step' ? Math.round(u * 5) / 5 : u;
}
// Move an intact line toward the open side of the page. Long lines have
// less travel. On return each line settles on its original anchor.
export function lineOffset(style, t, row, left, right, y) {
  if (!['glide', 'rise', 'tighten'].includes(style)) return [0, 0, 1];
  const delay = (row % 6) * 0.033;
  const v = ease((t - 0.07 - delay) / 0.23) - ease((t - 0.55 - delay) / 0.22);
  if (style === 'rise') return [0, -Math.min(34, Math.max(0, y - 50)) * v, 1];
  if (style === 'tighten') return [0, 0, 1 - v * 0.095];
  const dir = left > 1080 - right ? -1 : 1;
  const room = Math.max(0, (dir > 0 ? 1080 - right : left) - 30);
  return [dir * Math.min(126, room * 0.74) * v, 0, 1];
}
// The type clock runs once, even if the pictures make several passes.
export function posterFrame(slide, t, elapsed = t) {
  const kind = typeMotionOf(slide),
    layers = slide.textLayers;
  const copy = kind || slide.detailZoom ? { ...slide } : slide;
  if (slide.detailZoom) {
    const gain =
      1 +
      (slide.detailZoom / 100) *
        (ease((t - 0.09) / 0.35) - ease((t - 0.55) / 0.38));
    copy.materials = (slide.materials || []).map(
      (m) => m && { ...m, zoom: (m.zoom || 1) * gain },
    );
  }
  if (kind) {
    copy.typeMotion = kind;
    copy.typeTime = t;
    if (
      kind === 'reveal' &&
      slide.motion !== 'freeze' &&
      !slide.edit &&
      (!slide.output || slide.output === 'mp4')
    ) {
      const duration = slide.duration ?? 6;
      const distance = Math.min(elapsed, 1 - elapsed);
      copy.typeReveal = ease(distance / Math.min(0.16, 0.46 / duration));
    }
    if (layers && (kind === 'pivot' || kind === 'belt'))
      copy.textLayers = layers.map((l, j) => {
        if (kind === 'pivot' && l.rotation) {
          const u = ease((t - 0.12) / 0.27) - ease((t - 0.58) / 0.3);
          return { ...l, rotation: l.rotation * (1 - u) };
        }
        if (kind === 'belt') {
          const u = turn(t, j);
          return { ...l, x: l.x + 1080 * (j % 2 ? -1 : 1) * u };
        }
        return l;
      });
  }
  return copy;
}

// Rotate in output pixels. The editor stores positions in 1080 × 1350 units.
export function rotatePoint(x, y, r, undo = false) {
  if (!r) return [x, y];
  const a = ((undo ? -1 : 1) * r.deg * Math.PI) / 180,
    dx = x - r.cx,
    dy = y - r.cy;
  return [
    r.cx + dx * Math.cos(a) - dy * Math.sin(a) * r.ratio,
    r.cy + dy * Math.cos(a) + (dx * Math.sin(a)) / r.ratio,
  ];
}
