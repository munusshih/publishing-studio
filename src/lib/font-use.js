import { mediaLayout } from './layouts.js';
import { hasTitle, supportsCaption, titleOf } from './choreography.js';
import { textOnly, initialCards } from './kinetic.js';
import { details, visibleMark } from './marks.js';
import { optionsOf } from './layout-options.js';
import { letters, setLetters, templateFields } from './lettering.js';
import { validFace, fontName } from './fonts.js';

// Old layouts can leave inactive lettering behind when the user switches design.
export function slideFaces(doc, slide) {
  const used = new Set();
  const add = (k) => {
    if (validFace(k)) used.add(k);
  };
  if (!mediaLayout(slide)) {
    add(slide.settings?.font || doc.settings?.font);
    for (const k of Object.keys(templateFields))
      add(slide.lettering?.[k]?.typeface);
  } else {
    for (const l of slide.textLayers || []) if (l.text?.trim()) add(l.typeface);
    if (textOnly(slide)) {
      const cards = slide.textCards || initialCards(slide, doc.title);
      cards.forEach((text, i) => {
        if (text.trim()) add(letters(slide, 'card' + i, '#ffffff').typeface);
      });
    } else {
      if (hasTitle(slide) && titleOf({ ...slide, projectTitle: doc.title }))
        add(letters(slide, 'title', '#ffffff').typeface);
      if (
        slide.materials?.some((m) => m?.label?.trim()) &&
        supportsCaption(slide.layout)
      )
        add(slide.lettering?.caption?.typeface);
    }
    for (const key of details[slide.layout] || []) {
      if (
        ['arrow', 'counter', 'total'].includes(key) &&
        visibleMark(optionsOf(slide), key, slide)
      )
        add(slide.lettering?.[key]?.typeface);
    }
  }
  return [...used];
}
export function trialFont(slide, key, typeface) {
  const trial = { ...slide };
  if (key === 'font') trial.settings = { ...slide.settings, font: typeface };
  else if (key.startsWith('layer'))
    trial.textLayers = slide.textLayers.map((layer, i) =>
      key === 'layer' + i ? { ...layer, typeface } : layer,
    );
  else setLetters(trial, key, { typeface });
  return trial;
}
export function missingMessage(doc, misses) {
  return (
    misses
      .map(
        ({ slide, keys }) =>
          'Slide ' +
          (doc.slides.indexOf(slide) + 1) +
          ' needs ' +
          keys.map((k) => fontName(k)).join(', '),
      )
      .join('. ') +
    '. Install the missing style or select a replacement before exporting.'
  );
}
