import { fontFamily, describeFace, validFace } from './fonts.js';
import { slideFaces, missingMessage } from './font-use.js';
// Split font files on the web. The offline Mac build inlines these same imports.
const bundled = {
  news: () => import('../fonts/newsreader-latin-400-normal.woff2?inline'),
  newsItalic: () => import('../fonts/newsreader-latin-400-italic.woff2?inline'),
  cormorant: () =>
    import('../fonts/cormorant-garamond-latin-500-normal.woff2?inline'),
  prata: () => import('../fonts/prata-latin-400-normal.woff2?inline'),
  dmSerif: () =>
    import('../fonts/dm-serif-display-latin-400-normal.woff2?inline'),
  unbounded: () => import('../fonts/unbounded-latin-700-normal.woff2?inline'),
  hanken: () => import('../fonts/hanken-grotesk-latin-500-normal.woff2?inline'),
  league: () => import('../fonts/league-gothic-latin-400-normal.woff2?inline'),
  syne: () => import('../fonts/syne-latin-800-normal.woff2?inline'),
  chivo: () => import('../fonts/chivo-mono-latin-400-normal.woff2?inline'),
  bricolage: () =>
    import('../fonts/bricolage-grotesque-latin-700-normal.woff2?inline'),
  work: () => import('../fonts/work-sans-latin-400-normal.woff2?inline'),
  lora: () => import('../fonts/lora-latin-400-italic.woff2?inline'),
  caslon: () =>
    import('../fonts/libre-caslon-display-latin-400-normal.woff2?inline'),
  manrope: () => import('../fonts/manrope-latin-600-normal.woff2?inline'),
  oswald: () => import('../fonts/oswald-latin-500-normal.woff2?inline'),
  schibsted: () =>
    import('../fonts/schibsted-grotesk-latin-700-normal.woff2?inline'),
  gabarito: () => import('../fonts/gabarito-latin-600-normal.woff2?inline'),
  barlow: () => import('../fonts/barlow-condensed.woff2?inline'),
  instrument: () => import('../fonts/instrument-serif.woff2?inline'),
  space: () => import('../fonts/space-grotesk.woff2?inline'),
  bodoni: () => import('../fonts/bodoni-moda-latin-400-normal.woff2?inline'),
  bodoniBlack: () =>
    import('../fonts/bodoni-moda-latin-900-normal.woff2?inline'),
  zilla: () => import('../fonts/zilla-slab-latin-300-normal.woff2?inline'),
  anton: () => import('../fonts/anton-latin-400-normal.woff2?inline'),
  bacasime: () =>
    import('../fonts/bacasime-antique-latin-400-normal.woff2?inline'),
  italiana: () => import('../fonts/italiana-latin-400-normal.woff2?inline'),
  hand: () =>
    import('../fonts/nothing-you-could-do-latin-400-normal.woff2?inline'),
  archivo: () => import('../fonts/archivo-black-latin-400-normal.woff2?inline'),
  dm: () => import('../fonts/dm-sans-latin-400-normal.woff2?inline'),
  dmBold: () => import('../fonts/dm-sans-latin-700-normal.woff2?inline'),
  dmItalic: () => import('../fonts/dm-sans-latin-400-italic.woff2?inline'),
  fraunces: () => import('../fonts/fraunces-latin-400-normal.woff2?inline'),
  frauncesItalic: () =>
    import('../fonts/fraunces-latin-400-italic.woff2?inline'),
  plex: () => import('../fonts/ibm-plex-mono-latin-400-normal.woff2?inline'),
};
// Each entry owns a single registration, shared by preview, slides and export.
// Keep the amount of simultaneous decoding bounded even for an entire deck.
const cache = new Map();
const queue = [];
let running = 0;
function pump() {
  while (running < 3 && queue.length) {
    const job = queue.shift();
    if (cache.get(job.key) !== job) {
      job.done(false);
      continue;
    }
    running++;
    decode(job).then((ok) => {
      running--;
      job.done(ok);
      pump();
    });
  }
}
async function decode(job) {
  const { key, ps } = job;
  let timer;
  try {
    const src = ps
      ? 'local("' + ps + '")'
      : 'url("' + (await bundled[key]()).default + '")';
    const font = new FontFace(fontFamily(key), src);
    // Do not let a broken system font hold a queue slot or block save/export indefinitely.
    await Promise.race([
      font.load(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('Font unavailable')), 12000);
      }),
    ]);
    // A discarded preview may finish after the menu closes or another load starts.
    if (cache.get(key) !== job) return false;
    document.fonts.add(font);
    job.font = font;
    job.source = src;
    return true;
  } catch {
    if (cache.get(key) === job) cache.delete(key);
    return false;
  } finally {
    clearTimeout(timer);
  }
}
export function loadFace(key) {
  if (!validFace(key)) return Promise.resolve(false);
  if (cache.has(key)) return cache.get(key).ready;
  const { ps } = describeFace(key);
  if (!ps && !bundled[key]) return Promise.resolve(true);
  const job = { key, ps };
  job.ready = new Promise((resolve) => {
    job.done = resolve;
  });
  cache.set(key, job);
  queue.push(job);
  pump();
  return job.ready;
}

// Keep project styles and visible samples usable. A committed choice
// survives the save tick even when the picker closes.
export function releaseUnusedFonts(project, keep) {
  for (const [key, job] of cache) {
    if (!job.ps || key === keep || project.has(key)) continue;
    cache.delete(key);
    if (job.font) document.fonts.delete(job.font);
    else {
      const waiting = queue.indexOf(job);
      if (waiting >= 0) queue.splice(waiting, 1);
      job.done(false);
    }
  }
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
    .filter((key) => cache.get(key)?.source)
    .map(
      (key) =>
        '@font-face{font-family:"' +
        fontFamily(key) +
        '";src:' +
        cache.get(key).source +
        '}',
    )
    .join('\n');
}
