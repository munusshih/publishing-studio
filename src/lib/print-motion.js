// Opaque prints on the feed canvas. The positions are pure functions of
// the beat so seeking, stepping and offline rendering follow the same path.
const clamp = (x) => Math.min(1, Math.max(0, x));
const print = (i, x, y, w, h, angle = 0) => ({
  i,
  frame: [x - w / 2, y - h / 2, w, h],
  angle,
});
const full = (i) => ({ i, frame: [0, 0, 1080, 1350] });

export function printMotion(layout, at, p) {
  if (layout === 'fan') {
    // A single hinge just below the page. The two ends are off the canvas.
    // Paint from right to left: the incoming edge always slips underneath.
    const out = [];
    for (let d = 5; d >= -4; d--) {
      const t = d - p,
        angle = t * 0.615;
      const scale = 1 - 0.32 * Math.min(1, t * t * (2 - Math.min(1, t * t)));
      const r = 930 + 60 * scale;
      const x = 540 + r * Math.sin(angle);
      const y = 1638 - r * Math.cos(angle);
      if (y < 2030 && x > -680 && x < 1760)
        out.push(print(at(d), x, y, 800 * scale, 1040 * scale, angle));
    }
    return out;
  }
  if (layout === 'helix') {
    // Follow a vertical S. The projected width turns with the tangent.
    // Each neighbouring sheet narrows near the bend instead of fading.
    const out = [];
    for (let d = -2; d <= 3; d++) {
      const t = d - p,
        y = 675 + t * 660;
      if (y < -425 || y > 1775) continue;
      const wave = Math.sin((Math.PI * t) / 2);
      const z = Math.exp(-2.8 * t * t);
      const width = (645 + 305 * z) * (1 - 0.25 * wave * wave);
      const h = 430 + 275 * z;
      out.push({
        ...print(at(d), 540 + 254 * wave, y, width, h, -0.44 * wave),
        depth: z,
      });
    }
    return out.sort((a, b) => a.depth - b.depth);
  }
  if (layout === 'echo') {
    if (p <= 0 || p >= 1)
      return [print(at(p >= 1 ? 1 : 0), 540, 675, 808, 1010)];
    // A row of successive impressions sweeps in a quarter turn. The oldest
    // impression lands first. The others catch up until just one is visible.
    const out = [];
    for (let j = 0; j < 8; j++) {
      const t = clamp((p - 0.033 * j) / 0.769);
      const a = -1.14 * t;
      const x = 540 - 1330 * Math.sin(-a);
      const y = 675 + 975 * (1 - Math.cos(a));
      if (x > -660) out.push(print(at(0), x, y, 808, 1010, a));
    }
    for (let j = 0; j < 8; j++) {
      const t = clamp((1 - p - 0.033 * (7 - j)) / 0.769);
      const a = 1.14 * t;
      const x = 540 + 1330 * Math.sin(a);
      const y = 675 - 975 * (1 - Math.cos(a));
      if (x < 1740) out.push(print(at(1), x, y, 808, 1010, a));
    }
    return out;
  }
  if (layout === 'shutters') {
    if (p <= 0 || p >= 1) return [full(at(p >= 1 ? 1 : 0))];
    const out = [];
    for (let j = 0; j < 8; j++) {
      const cut = clamp((p - 0.046 * j) / (1 - 0.046 * 7));
      const sign = j % 2 === 0 ? -1 : 1;
      const mask = [j * 135, 0, 135, 1350];
      const y = Math.round(1350 * sign * cut);
      if (cut < 1) out.push({ i: at(0), frame: [0, y, 1080, 1350], mask });
      if (cut > 0)
        out.push({ i: at(1), frame: [0, y - 1350 * sign, 1080, 1350], mask });
    }
    return out;
  }
}
