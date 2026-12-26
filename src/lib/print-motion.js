import { stripTransition } from './layout-options.js';
// Opaque prints on the feed canvas. The positions are pure functions of
// the beat so seeking, stepping and offline rendering follow the same path.
const clamp = (x) => Math.min(1, Math.max(0, x));
const print = (i, x, y, w, h, angle = 0) => ({
  i,
  frame: [x - w / 2, y - h / 2, w, h],
  angle,
});
const full = (i) => ({ i, frame: [0, 0, 1080, 1350] });

export function printMotion(layout, at, p, o = {}) {
  const size = (o.size ?? 100) / 100,
    angleOf = (f) => (o.angle == null ? f : (o.angle * Math.PI) / 180);
  if (layout === 'fan') {
    // A single hinge just below the page. The two ends are off the canvas.
    // Paint from right to left: the incoming edge always slips underneath.
    const out = [];
    for (let d = 5; d >= -4; d--) {
      const t = d - p,
        angle = t * angleOf(0.615);
      const scale = 1 - 0.32 * Math.min(1, t * t * (2 - Math.min(1, t * t)));
      const r = ((930 + 60 * scale) * (o.radius ?? 100)) / 100;
      if (Math.abs(angle) > 1.9) continue;
      const x =
        540 + r * Math.sin(angle) + t * Math.max(0, 0.5 - angleOf(0.615)) * 750;
      const y = 648 + (990 * (o.radius ?? 100)) / 100 - r * Math.cos(angle);
      if (y < 2030 && x > -680 && x < 1760)
        out.push(
          print(at(d), x, y, 800 * scale * size, 1040 * scale * size, angle),
        );
    }
    return out;
  }
  if (layout === 'helix') {
    // Follow a vertical S. The projected width turns with the tangent.
    // Each neighbouring sheet narrows near the bend instead of fading.
    const out = [];
    for (let d = -3; d <= 4; d++) {
      const t = d - p,
        y = 675 + (t * 660 * (o.spread ?? 100)) / 100;
      if (y < -425 || y > 1775) continue;
      const wave = Math.sin((Math.PI * t) / 2);
      const z = Math.exp(-2.8 * t * t);
      const width = (645 + 305 * z) * (1 - 0.25 * wave * wave);
      const h = 430 + 275 * z;
      out.push({
        ...print(
          at(d),
          540 + (254 * wave * (o.swing ?? 100)) / 100,
          y,
          width * size,
          h * size,
          -angleOf(0.44) * wave,
        ),
        depth: z,
      });
    }
    return out.sort((a, b) => a.depth - b.depth);
  }
  if (layout === 'echo') {
    const count = o.copies ?? 8,
      lag = o.delay == null ? 0.231 : o.delay / 100;
    if (p <= 0 || p >= 1)
      return [print(at(p >= 1 ? 1 : 0), 540, 675, 808 * size, 1010 * size)];
    // A row of successive impressions sweeps in a quarter turn. The oldest
    // impression lands first. The others catch up until just one is visible.
    const out = [];
    for (let j = 0; j < count; j++) {
      const t = clamp((p - (lag * j) / (count - 1)) / (1 - lag));
      const a = -1.14 * t;
      const x = 540 - 1330 * Math.sin(-a);
      const y = 675 + 975 * (1 - Math.cos(a));
      if (x > -660) out.push(print(at(0), x, y, 808 * size, 1010 * size, a));
    }
    for (let j = 0; j < count; j++) {
      const t = clamp(
        (1 - p - (lag * (count - 1 - j)) / (count - 1)) / (1 - lag),
      );
      const a = 1.14 * t;
      const x = 540 + 1330 * Math.sin(a);
      const y = 675 - 975 * (1 - Math.cos(a));
      if (x < 1740) out.push(print(at(1), x, y, 808 * size, 1010 * size, a));
    }
    return out;
  }
  if (layout === 'shutters') {
    if (p <= 0 || p >= 1) return [full(at(p >= 1 ? 1 : 0))];
    return stripTransition(at, p, o, true);
  }
}
