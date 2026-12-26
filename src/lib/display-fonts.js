import { fontFamily, describeFace, validFace } from './fonts.js';
import { slideFaces, missingMessage } from './font-use.js';
// Split font files on the web. The offline Mac build inlines these same imports.
const bundled = {
  barlow: () => import('../fonts/barlow-condensed.woff2?inline'),
  instrument: () => import('../fonts/instrument-serif.woff2?inline'),
  space: () => import('../fonts/space-grotesk.woff2?inline'),
  archivo: () => import('../fonts/archivo-black-latin-400-normal.woff2?inline'),
  dm: () => import('../fonts/dm-sans-latin-400-normal.woff2?inline'),
  dmBold: () => import('../fonts/dm-sans-latin-700-normal.woff2?inline'),
  dmItalic: () => import('../fonts/dm-sans-latin-400-italic.woff2?inline'),
  fraunces: () => import('../fonts/fraunces-latin-400-normal.woff2?inline'),
  frauncesItalic: () =>
    import('../fonts/fraunces-latin-400-italic.woff2?inline'),
  plex: () => import('../fonts/ibm-plex-mono-latin-400-normal.woff2?inline'),
};
const sources = new Map(),
  loading = new Map();
export function loadFace(key) {
  if (!validFace(key)) return Promise.resolve(false);
  if (!loading.has(key)) {
    const { ps } = describeFace(key);
    if (!ps && !bundled[key]) return Promise.resolve(true);
    const promise = (async () => {
      const src = ps
        ? 'local("' + ps + '")'
        : 'url("' + (await bundled[key]()).default + '")';
      const font = new FontFace(fontFamily(key), src);
      await font.load();
      document.fonts.add(font);
      sources.set(key, src);
      return true;
    })().catch(() => {
      loading.delete(key);
      return false;
    });
    loading.set(key, promise);
  }
  return loading.get(key);
}
export async function prepareFonts(doc, slide) {
  const keys = slideFaces(doc, slide);
  const available = await Promise.all(keys.map(loadFace));
  return keys.filter((_, i) => !available[i]);
}
export async function unavailable(doc, slides) {
  const rows = await Promise.all(
    slides.map(async (slide) => ({
      slide,
      keys: await prepareFonts(doc, slide),
    })),
  );
  return rows.filter((row) => row.keys.length);
}
export async function checkFonts(doc, slides) {
  const misses = await unavailable(doc, slides);
  if (misses.length) throw Error(missingMessage(doc, misses));
}
// html-to-image renders template slides in a separate SVG font context.
export function embedFonts(doc, slide) {
  return slideFaces(doc, slide)
    .filter((key) => sources.has(key))
    .map(
      (key) =>
        '@font-face{font-family:"' +
        fontFamily(key) +
        '";src:' +
        sources.get(key) +
        '}',
    )
    .join('\n');
}
