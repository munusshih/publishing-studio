import { validFace, localFace } from './fonts.js';

export const library = { installed: [], filter: 'All fonts' };
export const filters = [
  'All fonts',
  'In this project',
  'Favorites',
  'Recent',
  'Curated',
  'Installed',
];
export function preferences(key, values) {
  const name = 'social:fonts:' + key;
  try {
    if (values) {
      localStorage.setItem(name, JSON.stringify(values));
      return;
    }
    const list = JSON.parse(localStorage.getItem(name));
    if (Array.isArray(list)) return list.filter(validFace);
  } catch {}
  return [];
}
export async function requestFonts(local) {
  let list;
  if (local) {
    const response = await fetch('./fonts', { method: 'POST' });
    if (!response.ok) throw Error('Unable to read the Mac font list.');
    list = await response.json();
  } else {
    list = await window.queryLocalFonts();
  }
  const keys = list
    .filter((item) => item.family)
    .sort(
      (a, b) =>
        a.family.localeCompare(b.family) || a.style?.localeCompare(b.style),
    )
    .map(localFace)
    .filter(Boolean);
  if (!keys.length) throw Error('No installed fonts found.');
  library.installed = keys;
  return keys;
}
