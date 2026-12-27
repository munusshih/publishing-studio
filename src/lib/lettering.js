// Stroke effects are opt-in, including on repeated cards.
import { validTypeMotion, tickerMotions } from './poster-motion.js';
import { validFace } from './fonts.js';
export { validFace };
// Tight display faces need less negative tracking than the system fonts.
// Keep the same spacing for measurement, drawing and on-canvas editing.
export function tracking(face, fallback) {
  switch (face) {
    case 'bacasime':
    case 'bodoni':
    case 'bodoniBlack':
    case 'zilla':
      return -0.05;
    case 'hanken':
    case 'work':
    case 'manrope':
    case 'bricolage':
    case 'schibsted':
    case 'news':
    case 'newsItalic':
    case 'caslon':
    case 'italiana':
      return -0.036;
    case 'anton':
      return -0.016;
    case 'barlow':
      return -0.009;
    case 'dmSerif':
    case 'cormorant':
    case 'prata':
    case 'lora':
    case 'gabarito':
    case 'unbounded':
    case 'syne':
    case 'instrument':
      return -0.018;
    case 'space':
      return -0.046;
    default:
      return ['sans', 'serif', 'mono'].includes(face) ? fallback : 0;
  }
}

export const cardKey = (key) => /^card(?:[0-9]|1[0-9])$/.test(key);
export const templateFields = {
  headline: 'Headline',
  body: 'Body',
  brand: 'Credits',
  runningTitle: 'Header',
  tagline: 'Footer',
  folio: 'Page number',
};
export function templateValue(content, slide, key) {
  if (slide[key] != null) return slide[key];
  const together = content.templateId === 'together';
  const number = (n) => String(n).padStart(2, '0');
  if (key === 'brand') return content.credits || (together ? 'CoAssembly' : '');
  if (key === 'runningTitle') return 'A shared practice';
  if (key === 'tagline') return 'Design, collectively.';
  if (key === 'folio')
    return (
      number(content.slides.findIndex((s) => s.id === slide.id) + 1) +
      ' / ' +
      number(content.slides.length)
    );
  return '';
}
export const automaticLabels = ['counter', 'total', 'arrow'];
export const shapes = ['rule', 'band'];
export const alternating = (layout) =>
  ['wordRoll', 'typeLoop'].includes(layout);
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

export function letters(slide, key, background) {
  const card = cardKey(key);
  const defaults = slide.lettering || {};
  const mix = (card || key === 'cards') && alternating(slide.layout);
  const style = {
    typeface: slide.typeface || 'sans',
    ink: slide.ink || typeColor(background),
    mode: 'fill',
    ...(card ? defaults.cards : null),
    ...defaults[key],
  };
  if (!mix && style.mode === 'alternate') style.mode = 'fill';
  return style;
}

export function setLetters(slide, key, patch) {
  const all = { ...slide.lettering };
  // A change to All cards replaces just the changed property on each override.
  if (key === 'cards')
    for (const [id, prev] of Object.entries(all)) {
      if (!cardKey(id)) continue;
      const override = Object.fromEntries(
        Object.entries(prev).filter(([field]) => !Object.hasOwn(patch, field)),
      );
      if (Object.keys(override).length) all[id] = override;
      else delete all[id];
    }
  const style = { ...all[key], ...patch };
  for (const field of Object.keys(style))
    if (style[field] === undefined) delete style[field];
  if (Object.keys(style).length) all[key] = style;
  else delete all[key];
  slide.lettering = all;
}

// Preserve fitted sizes in design units, before applying the user's size
// sliders. Only record numbers, never a copy of the previous wording.
export function getTextFit(slide, key, i) {
  if (key.startsWith('layer')) return slide.textLayers?.[i]?.fit;
  if (key === 'caption') return slide.materials?.[i]?.labelFit;
  return slide.lettering?.[key]?.fit;
}
export function setTextFit(slide, key, i, fit) {
  if (getTextFit(slide, key, i) === fit) return;
  if (key.startsWith('layer') || key === 'caption') {
    const caption = key === 'caption';
    const item = caption ? slide.materials[i] : slide.textLayers[i];
    const field = caption ? 'labelFit' : 'fit';
    if (fit) item[field] = fit;
    else delete item[field];
  } else setLetters(slide, key, { fit });
}
export function validTextFit(fit) {
  return (
    fit === undefined ||
    (fit &&
      typeof fit.layout === 'string' &&
      /^[a-zA-Z0-9]{1,40}$/.test(fit.layout) &&
      Array.isArray(fit.sizes) &&
      fit.sizes.length > 0 &&
      fit.sizes.length <= 121 &&
      fit.sizes.every((n) => Number.isFinite(n) && n > 0 && n <= 5000))
  );
}
// A layer has its own geometry independent of the layout.
export function fitLimit(fit, layout, row = 0) {
  return fit?.layout === layout ? (fit.sizes[row] ?? Infinity) : Infinity;
}

// Resolve the stroke once for both previews and exports.
export function pen(style, alternate = false, autoWidth = 3) {
  const outline =
    style.mode === 'outline' || (style.mode === 'alternate' && alternate);
  const both = style.mode === 'both';
  return {
    color: style.ink,
    typeface: style.typeface,
    outline,
    stroke: both
      ? style.stroke || typeColor(style.ink)
      : style.mode === 'alternate'
        ? style.edge || style.ink
        : style.ink,
    weight:
      outline || both
        ? (style.weight ?? (style.mode === 'alternate' ? autoWidth : 3))
        : 0,
  };
}

export function drawLetters(ctx, text, x, y, paint, unit = 1) {
  if (paint.weight) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = paint.weight * unit;
    ctx.strokeStyle = paint.stroke;
    ctx.strokeText(text, x, y);
  }
  if (!paint.outline) {
    ctx.fillStyle = paint.color;
    ctx.fillText(text, x, y);
  }
}

// Keep overrides with the card when it moves, including repeated words.
export function reorderCardStyles(slide, order) {
  const source = slide.lettering;
  if (!source) return;
  const all = Object.fromEntries(
    Object.entries(source).filter(([key]) => !cardKey(key)),
  );
  order.forEach((from, to) => {
    if (source['card' + from]) all['card' + to] = source['card' + from];
  });
  slide.lettering = all;
}

export function validPen(obj) {
  return (
    (obj.mode === undefined ||
      ['alternate', 'fill', 'outline', 'both'].includes(obj.mode)) &&
    (obj.weight === undefined ||
      (Number.isInteger(obj.weight) && obj.weight >= 1 && obj.weight <= 24)) &&
    (obj.stroke === undefined ||
      (typeof obj.stroke === 'string' && /^#[a-f0-9]{6}$/i.test(obj.stroke)))
  );
}

export function validateLetters(slide) {
  if (slide.lettering === undefined) return;
  const bad = () => {
    throw Error('Invalid lettering.');
  };
  if (
    !slide.lettering ||
    typeof slide.lettering !== 'object' ||
    Array.isArray(slide.lettering)
  )
    bad();
  for (const [key, s] of Object.entries(slide.lettering)) {
    if (
      !Object.hasOwn(templateFields, key) &&
      !['cards', 'title', 'caption', ...automaticLabels, ...shapes].includes(
        key,
      ) &&
      !(cardKey(key) && Number(key.slice(4)) < slide.textCards?.length)
    )
      bad();
    if (
      !s ||
      typeof s !== 'object' ||
      Array.isArray(s) ||
      !validPen(s) ||
      (!validTypeMotion(s.typeMotion, key === 'title') &&
        !(
          key === 'title' &&
          typeof s.typeMotion === 'string' &&
          Object.hasOwn(tickerMotions, s.typeMotion)
        )) ||
      (s.typeMotion !== undefined &&
        !cardKey(key) &&
        !['cards', 'title', ...automaticLabels].includes(key)) ||
      !validTextFit(s.fit) ||
      Object.keys(s).some(
        (k) =>
          ![
            'typeMotion',
            'fit',
            'ink',
            'typeface',
            'mode',
            'weight',
            'stroke',
            'text',
            'scale',
            'edge',
            'x',
            'y',
          ].includes(k),
      ) ||
      (s.edge !== undefined &&
        (typeof s.edge !== 'string' || !/^#[a-f0-9]{6}$/i.test(s.edge))) ||
      [
        ['x', 1080],
        ['y', 1350],
      ].some(
        ([axis, max]) =>
          s[axis] !== undefined &&
          (!cardKey(key) ||
            !Number.isInteger(s[axis]) ||
            Math.abs(s[axis]) > max),
      ) ||
      (s.ink !== undefined &&
        (typeof s.ink !== 'string' || !/^#[a-f0-9]{6}$/i.test(s.ink))) ||
      (s.typeface !== undefined && !validFace(s.typeface)) ||
      (s.text !== undefined &&
        (!automaticLabels.includes(key) ||
          typeof s.text !== 'string' ||
          s.text.length > 120)) ||
      (s.scale !== undefined &&
        (!Number.isInteger(s.scale) || s.scale < 20 || s.scale > 220))
    )
      bad();
  }
}
