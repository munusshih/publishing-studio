import { templateValue } from '../../lib/lettering.js';
import { element } from '../../lib/dom.js';
import { slideText } from '../../lib/publication.js';

import './style.css';
export async function mount(container, { content, slide, resolveAsset }) {
  const index = content.slides.findIndex((s) => s.id === slide.id),
    text = slideText(content, slide);
  const root = element('article', `template-together tone-${index % 3}`),
    header = element('header');
  function label(field) {
    const node = element('span', '', templateValue(content, slide, field));
    node.dataset.editable = field;
    return node;
  }
  header.append(label('brand'), label('runningTitle'));
  const words = element('div', 'words'),
    headline = element('h1', '', text.headline),
    body = element('p', '', text.body);
  headline.dataset.editable = 'headline';
  body.dataset.editable = 'body';
  words.append(headline, body);
  const portraits = element('div', 'portraits');
  const footer = element('footer');
  footer.append(label('tagline'), label('folio'));
  if (slide.templateSettings?.hideRules) {
    header.style.borderBottom = 'none';
    footer.style.borderTop = 'none';
  }
  root.append(header, words, portraits, footer);
  container.append(root);
  return {
    renderAt() {},
    destroy() {
      root.remove();
    },
  };
}
