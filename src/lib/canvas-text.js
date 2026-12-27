import { rotatePoint } from './poster-motion.js';
// Only the active editor asks for caret geometry. Measure at the point
// the renderer paints each line, including its font, tracking and transform.
// Source offsets are UTF-16 offsets, just like textarea.selectionStart.
const graphemes =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;
export function textMap(key, source) {
  const lines = [];
  const flat = source.replaceAll('\n', ' ');
  let offset = 0;
  const advances = new Map();
  function record(ctx, text, x, y, clip, index, rotation) {
    let { a, b, c, d, e, f } = ctx.getTransform();
    const sx = 1080 / ctx.canvas.width,
      sy = 1350 / ctx.canvas.height;
    if (rotation) {
      const [u, v] = rotatePoint(e * sx, f * sy, rotation, true);
      e = u / sx;
      f = v / sy;
      a = Math.hypot(a, b);
      d = Math.hypot(c, d);
    }
    const m = ctx.measureText(text);
    const width = m.width * a * sx;
    const left =
      (e + a * x) * sx -
      width *
        (ctx.textAlign === 'center' ? 0.5 : ctx.textAlign === 'right' ? 1 : 0);
    const mid = (f + d * y) * sy;
    const em =
      Number(ctx.font.match(/([\d.]+)px/)?.[1]) ||
      m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
    const h = em * 0.94 * d * sy;
    const top = Math.max(0, mid - h / 2, (clip?.[0] ?? 0) * sy);
    const end = Math.min(
      1350,
      mid + h / 2,
      (clip?.[1] ?? ctx.canvas.height) * sy,
    );
    if (end <= top || left + width < 0 || left > 1080) return;
    // Automatic wraps, split headlines and repeated cards all refer back
    // to the same editable source. Flattened line breaks still count.
    let start = index ?? flat.indexOf(text, offset);
    if (start < 0) start = Math.max(0, flat.indexOf(text));
    offset = start + text.length;
    // Join stationary slices of a split card into one line for the caret.
    const prev = lines.at(-1);
    if (
      clip &&
      prev?.start === start &&
      prev.left === left &&
      prev.end === offset &&
      Math.abs(prev.top + prev.height - top) < 0.001
    ) {
      prev.height = end - prev.top;
      return;
    }
    const id = JSON.stringify([ctx.font, ctx.letterSpacing, text]);
    if (!advances.has(id)) {
      const stops = [{ i: 0, x: 0 }];
      let i = 0;
      for (const part of graphemes?.segment(text) ?? text) {
        i += (part.segment ?? part).length;
        stops.push({ i, x: ctx.measureText(text.slice(0, i)).width });
      }
      advances.set(id, stops);
    }
    lines.push({
      left,
      top,
      width,
      height: end - top,
      start,
      end: offset,
      stops: advances
        .get(id)
        .map((stop) => ({ i: start + stop.i, x: left + stop.x * a * sx })),
    });
  }
  return { key, record, lines };
}
function distance(line, x, y) {
  return Math.hypot(
    Math.max(0, line.left - x, x - line.left - line.width),
    Math.max(0, line.top - y, y - line.top - line.height),
  );
}
export function offsetAt(lines, x, y, dragging = false) {
  let closest,
    dist = Infinity;
  for (const l of lines) {
    const dx = distance(l, x, y);
    if (dx < dist) {
      closest = l;
      dist = dx;
    }
  }
  if (!closest || (!dragging && dist > 10)) return null;
  return closest.stops.reduce((a, b) =>
    Math.abs(x - a.x) <= Math.abs(x - b.x) ? a : b,
  ).i;
}
export function selectionRects(lines, start, end, anchor) {
  if (!lines.length) return [];
  const { x = 540, y = 675 } = anchor ?? {};
  const byDistance = (a, b) => distance(a, x, y) - distance(b, x, y);
  const at = (l, i) => (l.stops.find((s) => s.i >= i) ?? l.stops.at(-1)).x;
  if (start === end) {
    const candidates = lines.filter((l) => l.start <= start && l.end >= start);
    const line =
      candidates.sort(byDistance)[0] ??
      (start < lines[0].start ? lines[0] : lines.at(-1));
    return [
      {
        left: Math.min(1077, Math.max(0, at(line, start))),
        top: line.top,
        width: 0,
        height: line.height,
      },
    ];
  }
  return lines
    .filter((l) => end > l.start && start < l.end)
    .map((l) => {
      const left = at(l, start);
      return {
        left,
        top: l.top,
        width: Math.max(0, at(l, end) - left),
        height: l.height,
      };
    });
}
