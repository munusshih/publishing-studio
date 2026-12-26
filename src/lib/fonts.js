// Stable keys go in publication data. Installed files and the font list never do.
export const faces = {
  sans: ['Grotesk', 'Bold'],
  serif: ['Serif italic', 'Italic'],
  mono: ['Mono', 'Regular'],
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
export function groupFonts(keys, template = false) {
  const groups = new Map(),
    seen = new Set();
  for (const key of new Set(keys.filter(validFace))) {
    const item = describeFace(key, template);
    if (item.ps && seen.has(item.ps)) continue;
    if (item.ps) seen.add(item.ps);
    const group = groups.get(item.family) || [];
    item.index = simplify(
      [
        item.family,
        item.style,
        item.ps || '',
        chineseFaces.includes(key)
          ? '繁體中文 Traditional Chinese ' +
            (key === chineseFaces[0] ? '蘋方' : '宋體')
          : '',
      ].join(' '),
    );
    group.push(item);
    groups.set(item.family, group);
  }
  const rank = ({ style }) =>
    style === 'Regular'
      ? 0
      : /(?:Roman|Normal|Book|Medium)$/i.test(style)
        ? 1
        : 2;
  return [...groups.values()].map((items) =>
    items.sort((a, b) => rank(a) - rank(b)),
  );
}
export function searchFonts(groups, query) {
  const words = query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .map(simplify)
    .filter(Boolean);
  if (!words.length) return groups;
  const top = [],
    rest = [];
  for (const items of groups) {
    const matches = items.filter((item) =>
      words.every((w) => item.index.includes(w)),
    );
    if (!matches.length) continue;
    // “Bold” should choose Bold over Bold Italic or ExtraBold.
    const exact = (item) =>
      words.includes(simplify(item.style)) ||
      simplify(item.family + item.style) === words.join('');
    if (matches.length > 1)
      matches.sort((a, b) => Number(exact(b)) - Number(exact(a)));
    (matches[0].index.startsWith(words[0]) ? top : rest).push(matches);
  }
  return [...top, ...rest];
}
