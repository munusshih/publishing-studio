import { validFace, indexFonts } from './fonts.js';

export const library = { installed: [], filter: 'All fonts' };
export const filters = [
  'All fonts',
  'In this project',
  'Favorites',
  'Recent',
  'Open source',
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
// A second picker may open while the system permission sheet is still up.
let reading;
export function requestFonts(local) {
  return (reading ||= readFonts(local).finally(() => {
    reading = undefined;
  }));
}
async function readFonts(local) {
  let list;
  if (local) {
    const response = await fetch('./fonts', { method: 'POST' });
    if (!response.ok) throw Error('Unable to read the Mac font list.');
    list = await response.json();
  } else {
    list = await window.queryLocalFonts();
  }
  const groups = await indexFonts(list);
  if (!groups.length) throw Error('No installed fonts found.');
  library.installed = groups;
  return groups;
}
