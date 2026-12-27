import { validFace } from './fonts.js';
import { findLibraryAsset, artworkDefaults } from './asset-library.js';
import { textOnly, initialCards } from './kinetic.js';
import { mediaLayout, validateLayout } from './layouts.js';
import { sizeError } from './size.js';
export { formats } from './size.js';
export function newPublication() {
  return {
    schemaVersion: 3,
    id: crypto.randomUUID(),
    title: 'Untitled',
    headline: '',
    body: '',
    credits: '',
    caption: '',
    alt: '',
    assets: [],
    slides: [
      {
        id: crypto.randomUUID(),
        headline: '',
        body: '',
        assetId: '',
        alt: '',
        focal: { x: 0.5, y: 0.5 },
      },
    ],
    templateId: 'together',
    settings: {
      palette: 'paper',
      font: 'serif',
      theme: 'coassembly',
      typeScale: 1,
      fit: 'cover',
    },
    templateSettings: {},
  };
}
// Both entry points start with the same editable sequence and timing.
export function socialProject(title = 'Untitled', count = 1) {
  const p = newPublication();
  p.title = title;
  p.templateId = 'media';
  const original = p.slides[0];
  p.slides = Array.from({ length: count }, () => ({
    ...original,
    id: crypto.randomUUID(),
    focal: { ...original.focal },
    settings: { background: '#fbfbf8' },
    artwork: [],
    layout: 'cadence',
    motion: 'smooth',
    duration: 10,
    materials: [],
  }));
  return p;
}
export function slideText(content, slide) {
  return {
    headline:
      content.schemaVersion >= 3
        ? slide.headline
        : slide.headline || content.headline,
    body: content.schemaVersion >= 3 ? slide.body : slide.body || content.body,
  };
}
export function addSlide(p, index) {
  const current = p.slides[index];
  const slide = {
    id: crypto.randomUUID(),
    headline: '',
    body: '',
    assetId: '',
    alt: '',
    focal: { x: 0.5, y: 0.5 },
    ...(current.duration ? { duration: current.duration } : {}),
    ...(mediaLayout(current) ? { layout: current.layout, materials: [] } : {}),
    templateId: current.templateId || p.templateId,
    settings: { ...p.settings, ...current.settings },
    templateSettings: {},
    artwork: [],
  };
  if (textOnly(slide)) {
    slide.textCards = initialCards(slide, p.title);
    slide.motion = 'smooth';
  }
  p.slides.splice(index + 1, 0, slide);
  return index + 1;
}
export function duplicateSlide(p, index) {
  p.slides.splice(index + 1, 0, {
    ...structuredClone(p.slides[index]),
    id: crypto.randomUUID(),
  });
  return index + 1;
}
export function removeSlide(p, index) {
  if (p.slides.length > 1) p.slides.splice(index, 1);
  return Math.min(index, p.slides.length - 1);
}
export function moveSlide(p, index, offset) {
  const target = index + offset;
  if (target < 0 || target >= p.slides.length) return index;
  const [slide] = p.slides.splice(index, 1);
  p.slides.splice(target, 0, slide);
  return target;
}
export function normalizePublication(input) {
  const p = structuredClone(input);
  const previous = p.schemaVersion;
  p.schemaVersion = 3;
  const oldSettings = { ...p.settings };
  if (previous < 3 && p.templateId === 'together' && p.settings.font === 'sans')
    p.settings.font = 'serif';
  p.settings.theme ||= 'coassembly';
  for (const slide of p.slides) {
    if (textOnly(slide)) slide.textCards ??= initialCards(slide, p.title);
    if (slide.layout === 'cube') slide.layout = 'gallery';
    if (previous < 3) {
      slide.headline ||= p.headline || '';
      slide.body ||= p.body || '';
    }
    // Early preview files used continuous effects that have since been retired.
    if (['zoom', 'pan', 'out', 'scroll', 'rise'].includes(slide.motion))
      slide.motion = 'none';
    slide.templateId ||= p.templateId || 'together';
    slide.settings ||= {};
    if (previous < 3)
      for (const key of Object.keys(slide.settings))
        if (slide.settings[key] === oldSettings[key])
          delete slide.settings[key];
    slide.templateSettings ||= {};
    slide.artwork ||=
      slide.templateId === 'together'
        ? ['coa-mor', 'coa-tzu', 'coa-munus'].map((id, i) => ({
            ...artworkDefaults(id),
            x: 130 + i * 300,
            y: 900,
            rotation: [-10, 8, -5][i],
          }))
        : [];
  }
  return p;
}
export const deskLimit = 100;
export const validateDesk = (p) => validate(p, deskLimit);
export function validate(p, maxSlides = 20) {
  if (
    !p ||
    ![1, 2, 3].includes(p.schemaVersion) ||
    !/^[a-f0-9-]{36}$/.test(p.id)
  )
    throw new Error('Invalid publication.');
  if (p.canvas !== undefined && sizeError(p.canvas))
    throw new Error(sizeError(p.canvas));
  if (
    !['together', 'announcement', 'media'].includes(p.templateId) ||
    !Array.isArray(p.slides) ||
    p.slides.length < 1 ||
    p.slides.length > maxSlides
  )
    throw new Error('Use between 1 and ' + maxSlides + ' slides.');
  // Keep the per-slide allowance for larger, photo-heavy Mac projects.
  const maxChars = maxSlides === deskLimit ? 1_000_000 : 200_000;
  if (!Array.isArray(p.assets) || JSON.stringify(p).length > maxChars)
    throw new Error('Publication is too large.');
  for (const a of p.assets) {
    if (a.website) {
      let url;
      try {
        url = new URL(a.website.url);
      } catch {
        throw new Error('Invalid website address.');
      }
      if (
        a.type !== 'video/mp4' ||
        url.protocol !== 'https:' ||
        url.password ||
        url.username ||
        !['portrait', 'desktop', 'mobile'].includes(a.website.viewport) ||
        typeof a.website.click !== 'string' ||
        !Number.isInteger(a.website.depth) ||
        a.website.depth < 0 ||
        a.website.depth > 100
      )
        throw new Error('Invalid website recording.');
    }
    if (
      a.source === 'library'
        ? findLibraryAsset(a.id)?.path !== a.path
        : !/^assets\/[a-f0-9]{64}\.(jpg|png|svg|mp4)$/.test(a.path) ||
          a.id !== a.path.slice(7, -4) ||
          a.type !==
            {
              jpg: 'image/jpeg',
              png: 'image/png',
              svg: 'image/svg+xml',
              mp4: 'video/mp4',
            }[a.path.slice(-3)]
    )
      throw new Error('Invalid asset.');
  }
  if (new Set(p.slides.map((s) => s.id)).size !== p.slides.length)
    throw new Error('Slide IDs must be unique.');
  for (const s of p.slides) {
    validateLayout(s, p.assets);
    if (s.output !== undefined && !['mp4', 'png', 'jpg'].includes(s.output))
      throw new Error('Invalid slide output.');
    if (
      s.poster !== undefined &&
      (!Number.isFinite(s.poster) || s.poster < 0 || s.poster > 30)
    )
      throw new Error('Invalid still frame.');
    if (
      s.templateId &&
      !['together', 'announcement', 'media'].includes(s.templateId)
    )
      throw new Error('Unknown slide design.');
    if ((s.artwork?.length || 0) > 20)
      throw new Error('Too many artwork items.');
    validateAppearance(s.settings || {});
    for (const a of s.artwork || []) {
      if (!/^[a-f0-9-]{36}$/.test(a.id)) throw new Error('Invalid artwork ID.');
      if (
        !findLibraryAsset(a.assetId) &&
        !p.assets.some((asset) => asset.id === a.assetId)
      )
        throw new Error('Unknown artwork.');
      if (
        ![a.x ?? 0, a.y ?? 0].every(
          (n) => Number.isFinite(n) && Math.abs(n) <= 4000,
        )
      )
        throw new Error('Invalid artwork position.');
      if (
        !Number.isFinite(a.scale) ||
        a.scale < 0.25 ||
        a.scale > 2 ||
        !Number.isFinite(a.rotation) ||
        a.rotation < -180 ||
        a.rotation > 180 ||
        !Number.isFinite(a.opacity) ||
        a.opacity < 0 ||
        a.opacity > 1 ||
        (a.color && !/^#[0-9a-f]{6}$/i.test(a.color))
      )
        throw new Error('Invalid artwork settings.');
    }
    if (
      !/^[a-f0-9-]{36}$/.test(s.id) ||
      typeof s.headline !== 'string' ||
      typeof s.body !== 'string' ||
      typeof s.alt !== 'string' ||
      s.headline.length > 1000 ||
      s.body.length > 10000 ||
      ![s.focal?.x, s.focal?.y].every(
        (n) => Number.isFinite(n) && n >= 0 && n <= 1,
      )
    )
      throw new Error('Invalid slide content.');
    if (s.assetId && !p.assets.some((a) => a.id === s.assetId))
      throw new Error('Missing slide asset.');
  }
  validateAppearance(p.settings);
  for (const key of ['title', 'headline', 'body', 'credits', 'caption', 'alt'])
    if (typeof p[key] !== 'string' || p[key].length > 20000)
      throw new Error('Invalid content field.');
  if (
    !p.settings ||
    !['paper', 'ink'].includes(p.settings.palette) ||
    !validFace(p.settings.font) ||
    !['cover', 'contain'].includes(p.settings.fit)
  )
    throw new Error('Invalid settings.');
  return p;
}

function validateAppearance(settings) {
  for (const key of ['background', 'textColor'])
    if (settings[key] && !/^#[0-9a-f]{6}$/i.test(settings[key]))
      throw new Error('Invalid appearance color.');
  if (
    settings.theme &&
    !['coassembly', 'ink', 'berry'].includes(settings.theme)
  )
    throw new Error('Unknown theme.');
  if (
    settings.typeScale !== undefined &&
    (!Number.isFinite(settings.typeScale) ||
      settings.typeScale < 0.8 ||
      settings.typeScale > 1.2)
  )
    throw new Error('Invalid text size.');
  if (settings.font && !validFace(settings.font))
    throw new Error('Invalid typeface.');
  if (
    settings.fontWeight !== undefined &&
    ![400, 700].includes(settings.fontWeight)
  )
    throw new Error('Invalid type weight.');
  if (
    settings.textAlign &&
    !['left', 'center', 'right'].includes(settings.textAlign)
  )
    throw new Error('Invalid text alignment.');
}
