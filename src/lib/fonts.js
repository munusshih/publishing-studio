// Stable keys go in publication data. Installed files and the font list never do.
export const faces = {
  news: ['Newsreader', 'Regular'],
  newsItalic: ['Newsreader', 'Italic'],
  cormorant: ['Cormorant Garamond', 'Medium'],
  prata: ['Prata', 'Regular'],
  dmSerif: ['DM Serif Display', 'Regular'],
  unbounded: ['Unbounded', 'Bold'],
  hanken: ['Hanken Grotesk', 'Medium'],
  league: ['League Gothic', 'Regular'],
  syne: ['Syne', 'ExtraBold'],
  chivo: ['Chivo Mono', 'Regular'],
  bricolage: ['Bricolage Grotesque', 'Bold'],
  work: ['Work Sans', 'Regular'],
  lora: ['Lora', 'Italic'],
  caslon: ['Libre Caslon Display', 'Regular'],
  manrope: ['Manrope', 'SemiBold'],
  oswald: ['Oswald', 'Medium'],
  schibsted: ['Schibsted Grotesk', 'Bold'],
  gabarito: ['Gabarito', 'SemiBold'],
  sans: ['Grotesk', 'Bold'],
  serif: ['Serif italic', 'Italic'],
  mono: ['Mono', 'Regular'],
  bodoni: ['Bodoni Moda', 'Regular'],
  bodoniBlack: ['Bodoni Moda', 'Black'],
  zilla: ['Zilla Slab', 'Light'],
  anton: ['Anton', 'Regular'],
  bacasime: ['Bacasime Antique', 'Regular'],
  italiana: ['Italiana', 'Regular'],
  hand: ['Nothing You Could Do', 'Regular'],
  archivo: ['Archivo Black', 'Regular'],
  barlow: ['Barlow Condensed', 'Bold'],
  dm: ['DM Sans', 'Regular'],
  dmBold: ['DM Sans', 'Bold'],
  dmItalic: ['DM Sans', 'Italic'],
  fraunces: ['Fraunces', 'Regular'],
  frauncesItalic: ['Fraunces', 'Italic'],
  plex: ['IBM Plex Mono', 'Regular'],
  instrument: ['Instrument Serif', 'Regular'],
  space: ['Space Grotesk', 'Regular'],
};
const classic = { sans: 'Arial', serif: 'Georgia', mono: 'Courier New' };
export const openFaces = Object.keys(faces).filter(
  (key) => !Object.hasOwn(classic, key),
);
// Only the validated PostScript identifier reaches a font source or CSS.
// Family and style are display metadata, even in an untrusted shared project.
const localKey =
  /^local:([\p{L}\p{N}_.+&-]{1,150})\|([^|\p{Cc}]{1,128})\|([^|\p{Cc}]{1,96})$/u;
export const validFace = (key) =>
  typeof key === 'string' && (Object.hasOwn(faces, key) || localKey.test(key));
export function localFace({ postscriptName, family, style }) {
  if (!postscriptName || !family || family.startsWith('.')) return;
  const key =
    'local:' + postscriptName + '|' + family + '|' + (style || 'Regular');
  return validFace(key) ? key : undefined;
}
export function describeFace(key, template = false) {
  const local = localKey.exec(key);
  if (local) return { key, ps: local[1], family: local[2], style: local[3] };
  const [family, style] = Object.hasOwn(faces, key) ? faces[key] : faces.sans;
  return {
    key,
    family: (template && classic[key]) || family,
    style: template && classic[key] ? 'Regular' : style,
  };
}
export const chineseFaces = [
  'local:PingFangTC-Regular|PingFang TC|Regular',
  'local:STSongti-TC-Regular|Songti TC|Regular',
];
export function fontName(key, template = false) {
  const { family, style } = describeFace(key, template);
  return family + (!classic[key] && style !== 'Regular' ? ' ' + style : '');
}
export function fontFamily(key, template = false) {
  if (classic[key])
    return template
      ? classic[key]
      : { sans: 'Arial', serif: 'Georgia', mono: 'monospace' }[key];
  const { ps } = describeFace(key);
  return ps
    ? 'SocialLocal-' + ps.replaceAll('&', '_and_')
    : 'SocialFont-' + key;
}
const simplify = (s) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');
function indexedFace(key, template) {
  const item = describeFace(key, template);
  item.styleIndex = simplify(item.style);
  item.nameIndex = simplify(item.family) + item.styleIndex;
  item.index = item.nameIndex + simplify(item.ps || '');
  if (chineseFaces.includes(key))
    item.index +=
      '繁體中文traditionalchinese' +
      (key === chineseFaces[0] ? '蘋方' : '宋體');
  return item;
}
const rank = ({ style }) =>
  style === 'Regular'
    ? 0
    : /(?:Roman|Normal|Book|Medium)$/i.test(style)
      ? 1
      : 2;
const byStyle = (a, b) => rank(a) - rank(b) || a.style.localeCompare(b.style);

// Build a reusable index once on opt-in. Yield regularly while reading native
// FontData properties so opening a large catalog leaves the editor interactive.
export async function indexFonts(list) {
  const groups = new Map(),
    seen = new Set();
  for (let i = 0; i < list.length; i++) {
    if (i && i % 500 === 0) {
      if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();
      else await new Promise((resolve) => setTimeout(resolve, 0));
    }
    const font = list[i];
    if (!font?.family || seen.has(font.postscriptName)) continue;
    const key = localFace(font);
    if (!key) continue;
    seen.add(font.postscriptName);
    const item = indexedFace(key, false);
    const group = groups.get(item.family) || [];
    group.push(item);
    groups.set(item.family, group);
  }
  const families = [...groups.values()];
  for (const group of families) if (group.length > 1) group.sort(byStyle);
  return families.sort((a, b) => a[0].family.localeCompare(b[0].family));
}

export function groupFonts(keys, template = false, installed = []) {
  const groups = new Map(),
    seen = new Set();
  for (const key of new Set(keys.filter(validFace))) {
    const item = indexedFace(key, template);
    if (item.ps && seen.has(item.ps)) continue;
    if (item.ps) seen.add(item.ps);
    const group = groups.get(item.family) || [];
    group.push(item);
    groups.set(item.family, group);
  }
  // Put the small curated and project lists first, sharing the rest by reference.
  const rest = [];
  for (const family of installed) {
    const group = groups.get(family[0].family);
    if (!group) {
      rest.push(family);
      continue;
    }
    for (const item of family) if (!seen.has(item.ps)) group.push(item);
  }
  return [...groups.values()].map((group) => group.sort(byStyle)).concat(rest);
}
export function searchFonts(groups, query) {
  const words = query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .map(simplify)
    .filter(Boolean);
  if (!words.length) return groups;
  const phrase = words.join('');
  const exact = [],
    top = [],
    rest = [];
  for (const items of groups) {
    let matches, best;
    for (const item of items) {
      if (!words.every((w) => item.index.includes(w))) continue;
      (matches ||= []).push(item);
      if (
        item.nameIndex === phrase ||
        (!best && words.includes(item.styleIndex))
      )
        best = item;
    }
    if (!matches) continue;
    if (best && best !== matches[0]) {
      matches.splice(matches.indexOf(best), 1);
      matches.unshift(best);
    }
    if (matches[0].nameIndex === phrase) exact.push(matches);
    else (matches[0].index.startsWith(words[0]) ? top : rest).push(matches);
  }
  return exact.concat(top, rest);
}

// Address rows by their scroll position without flattening a whole catalog.
// This also bounds the number of rendered styles within one large family.
export function fontRows(groups, expanded, selected) {
  const first = (group) =>
    (selected && group.find((f) => f.key === selected)) || group[0];
  const at = expanded
    ? groups.findIndex((group) => group[0].family === expanded)
    : -1;
  const group = groups[at];
  const extra = group ? group.length - 1 : 0;
  const skip = group ? group.indexOf(first(group)) : -1;
  return {
    length: groups.length + extra,
    row(index) {
      if (index > at && index <= at + extra) {
        const i = index - at - 1;
        return { index, face: group[i >= skip ? i + 1 : i], child: true };
      }
      const family = groups[index > at ? index - extra : index];
      return family && { index, face: first(family), group: family };
    },
  };
}
