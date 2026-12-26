// WOFF2 is bundled into the editor and the independent desk export page.
// Wait for glyph metrics before measuring the first frame.
import barlow from '../fonts/barlow-condensed.woff2?inline';
import instrument from '../fonts/instrument-serif.woff2?inline';
import space from '../fonts/space-grotesk.woff2?inline';
import { displayFaces } from './lettering.js';
export const fontReady = Promise.all(
  Object.entries({ barlow, instrument, space }).map(async ([id, url]) => {
    const font = new FontFace(displayFaces[id], 'url("' + url + '")');
    await font.load();
    document.fonts.add(font);
  }),
);
