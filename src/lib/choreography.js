// All positions are evaluated in feed pixels. A beat always ends at the next
// print's starting pose, even for short sets or weighted hero shots.
export const motionFamilies = [
  ['In space', { orbit: 'Orbit 3D', drum: 'Drum', domino: 'Domino' }],
  ['In rotation', { spiral: 'Spiral', bloom: 'Rosette', pivot: 'Pivot' }],
  ['Graphic', { weave: 'Weave', iris: 'Iris', slices: 'Split shift' }],
  ['With type', { ticker: 'Ticker', chapter: 'Intertitle', poster: 'Poster' }],
];
export const motionNames = Object.assign(
  {},
  ...motionFamilies.map(([, group]) => group),
);
export const withType = (id) => Object.hasOwn(motionFamilies[3][1], id);
const tau = 2 * Math.PI;
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const whole = [0, 0, 1080, 1350];
const card = (i, x, y, w, h, angle = 0) => ({
  i,
  frame: [x - w / 2, y - h / 2, w, h],
  angle,
});
const range = (n, fn) => Array.from({ length: n }, (_, j) => fn(j));

// Four projected corners, column first. Retain camera distance at each corner
// so the GPU can interpolate texture coordinates in perspective.
function plane(i, x, y, w, yaw, pitch, z) {
  const corners = [];
  for (const u of [-0.5, 0.5])
    for (const v of [-0.5, 0.5]) {
      const side = w * u,
        height = 1.25 * w * v;
      const rx = side * Math.cos(yaw),
        rz = -side * Math.sin(yaw);
      const ry = height * Math.cos(pitch) - rz * Math.sin(pitch);
      const depth =
        1 - (height * Math.sin(pitch) + rz * Math.cos(pitch)) / 1800;
      corners.push([x + rx / depth, y + ry / depth, depth]);
    }
  return { i, frame: whole, quad: corners, z };
}
export function arrange(id, at, n, p) {
  switch (id) {
    case 'orbit': {
      // Neighbours travel behind the front print, turning to face the viewer.
      const count = n < 4 ? 6 : Math.min(n, 10);
      return range(count, (j) => {
        const d = j - Math.floor((count - 1) / 2),
          a = ((d - p) * tau) / count;
        const depth = Math.cos(a),
          x = 540 + 459 * Math.sin(a);
        const y = 636 + 277 * depth - 102 * Math.sin(a);
        const w = 351 + 218 * depth;
        const shrink =
          n <= 10 ? 1 : 1 - ease((Math.abs(d - p) - count / 2 + 0.9) / 0.85);
        return plane(at(d), x, y, w * shrink, Math.sin(a) * 1.02, -0.08, depth);
      })
        .filter((s) => s.quad[2][0] - s.quad[0][0] > 1)
        .sort((a, b) => a.z - b.z);
    }
    case 'drum':
      return range(5, (j) => {
        const d = j - 2,
          a = (d - p) * 0.93,
          depth = Math.cos(a);
        return plane(
          at(d),
          540,
          675 + 827 * Math.sin(a),
          612 + 114 * depth,
          0,
          -Math.min(1.54, Math.max(-1.54, a)),
          depth,
        );
      })
        .filter((s) => s.z > 0)
        .sort((a, b) => a.z - b.z);
    case 'domino':
      return range(6, (j) => {
        const col = j % 3,
          row = Math.floor(j / 3);
        const phase = ease((p - (col + row) * 0.12) / 0.64);
        const turn = phase < 0.5 ? phase : phase - 1;
        return plane(
          at(j + (phase >= 0.5 ? 1 : 0)),
          195 + 345 * col,
          461 + 428 * row,
          330,
          turn * Math.PI,
          0,
          0,
        );
      });
    case 'spiral': {
      const cards = [];
      for (let d = 6; d >= 0; d--) {
        const u = d - p,
          a = 1.32 * u - 1.15;
        const r =
          357 * Math.sin((Math.min(1, Math.max(0, u / 2)) * Math.PI) / 2);
        const w =
          810 * Math.exp(-0.32 * Math.max(0, u)) * ease(6 - u) * ease(1 + u);
        if (w > 1)
          cards.push(
            card(
              at(d),
              540 + Math.cos(a) * r - 770 * Math.max(0, -u) ** 2,
              675 + Math.sin(a) * r + 291 * Math.min(0, u),
              w,
              w * 1.22,
              u * 0.4,
            ),
          );
      }
      return cards;
    }
    case 'bloom': {
      const cards = [];
      const count = n < 6 ? n * Math.ceil(6 / n) : Math.min(n, 12);
      for (let d = 0; d < count; d++) {
        const u = d - p,
          a = (u * tau) / count;
        const w = Math.min(345, 2650 / count);
        if (w > 1)
          cards.push(
            card(
              at(d),
              540 + 368 * Math.sin(a),
              675 + 368 * Math.cos(a),
              w,
              w * 1.25,
              -a,
            ),
          );
      }
      return cards.sort((a, b) => a.frame[1] - b.frame[1]);
    }
    case 'pivot':
      return [
        card(
          at(1),
          540 + 550 * (1 - p),
          675 - 632 * (1 - p),
          880,
          1100,
          -Math.PI * 0.5 * (1 - p),
        ),
        card(
          at(0),
          540 - 638 * p,
          675 + 990 * p,
          880,
          1100,
          Math.PI * 0.55 * p,
        ),
      ]
        .map((a, j) => {
          const scale = j === 0 ? ease(p / 0.55) : ease((1 - p) / 0.55);
          const [x, y, w, h] = a.frame;
          return {
            ...a,
            frame: [
              x + (w * (1 - scale)) / 2,
              y + (h * (1 - scale)) / 2,
              w * scale,
              h * scale,
            ],
          };
        })
        .filter((a) => a.frame[2] > 1);
    case 'weave': {
      const cards = [];
      for (let c = 0; c < 3; c++)
        for (let d = -2; d <= 2; d++) {
          const u = d - p,
            dir = c === 1 ? -1 : 1;
          cards.push(
            card(
              at(d + c),
              540 + (c - 1) * 380 + u * dir * 111,
              675 - (c - 1) * 90 + u * dir * 468,
              350,
              462,
              -0.233,
            ),
          );
        }
      return cards;
    }
    case 'iris':
      return [
        { i: at(0), frame: whole },
        { i: at(1), frame: whole, circle: [540, 675, p * 874] },
      ];
    case 'slices': {
      const cards = [];
      for (let j = 0; j < 5; j++) {
        const t = ease((p - j * 0.072) / 0.712);
        const shift = j % 2 ? -1350 : 1350;
        for (const d of [0, 1])
          cards.push({
            i: at(d),
            frame: [0, Math.round(shift * (d - t)), 1080, 1350],
            mask: [j * 216, 0, 216, 1350],
          });
      }
      return cards;
    }
    case 'ticker':
      return [-1, 0, 1, 2].flatMap((d) => [
        card(at(d), 540 + (d - p) * 794, 281, 776, 536),
        card(at(d + 1), 540 - (d - p) * 635, 1069, 617, 536),
      ]);
    case 'chapter':
      return [
        {
          i: at(0),
          frame: [0, -Math.round(1350 * ease(p / 0.38)), 1080, 1350],
        },
        {
          i: at(1),
          frame: [
            0,
            1350 - Math.round(1350 * ease((p - 0.62) / 0.38)),
            1080,
            1350,
          ],
        },
      ];
    case 'poster':
      return [0, 1].map((d) => ({
        i: at(d),
        frame: [44 + Math.round((d - p) * 1006), 326, 992, 876],
        mask: [44, 326, 992, 876],
      }));
  }
}

export function typeColor(background) {
  const hex = background.replace('#', '');
  return [0, 2, 4].reduce(
    (s, k, i) =>
      s + parseInt(hex.slice(k, k + 2), 16) * [0.299, 0.587, 0.114][i],
    0,
  ) > 151
    ? '#171913'
    : '#ffffff';
}
function fit(ctx, words, width, size, font) {
  ctx.font = font(size);
  ctx.font = font(
    Math.min(size, (size * width) / Math.max(1, ctx.measureText(words).width)),
  );
}
export function drawType(ctx, slide, background, { i, p, k, n }) {
  const title =
    slide.motionText?.trim() ||
    slide.headline?.trim() ||
    slide.projectTitle ||
    '';
  const label = slide.materials[i]?.label?.trim() || title;
  const color = slide.ink || typeColor(background);
  const pad = (x) => String(x).padStart(2, '0');
  const font = (size) =>
    slide.typeface === 'serif'
      ? 'italic ' + size + 'px Georgia,serif'
      : 'bold ' + size + 'px "Helvetica Neue",Arial,sans-serif';
  ctx.save();
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  if (slide.layout === 'ticker') {
    ctx.fillStyle = background;
    ctx.fillRect(0, 550, 1080, 250);
    ctx.fillStyle = color;
    ctx.font = font(183);
    ctx.letterSpacing = '-7px';
    const text = title + '   ✳   ',
      w = ctx.measureText(text).width;
    for (let x = -w * p; x < 1080; x += w) ctx.fillText(text, x, 676);
  } else if (slide.layout === 'poster') {
    ctx.letterSpacing = '-6px';
    fit(ctx, title, 985, 251, font);
    ctx.fillText(title, 40, 169);
    ctx.letterSpacing = '0px';
    if (slide.materials[i]?.label?.trim()) {
      fit(ctx, label, 780, 52, font);
      ctx.fillText(label, 44, 1274);
    } else {
      ctx.fillRect(44, 1273, 776, 3);
      ctx.fillRect(44 + (776 * k) / n, 1266, 776 / n, 16);
    }
    ctx.textAlign = 'right';
    ctx.font = '38px monospace';
    ctx.fillText(pad(k + 1) + ' / ' + pad(n), 1036, 1274);
  } else {
    ctx.textAlign = 'center';
    ctx.font = '50px monospace';
    ctx.fillText('(' + pad(k + 1) + ' / ' + pad(n) + ')', 540, 159);
    ctx.letterSpacing = '-5px';
    const words = label.split(/ +/);
    const lines = label.includes('\n')
      ? label.split('\n').slice(0, 3)
      : words.length > 1 && words.length <= 3
        ? words
        : [label];
    const max = lines.length === 3 ? 222 : 276;
    lines.forEach((line, j) => {
      fit(ctx, line, 976, max, font);
      ctx.fillText(line, 540, 675 + (j - (lines.length - 1) / 2) * max);
    });
    ctx.font = font(105);
    ctx.fillText('↓', 540, 1175);
  }
  ctx.restore();
}
