import { element } from '../../lib/dom.js';
import { slideText } from '../../lib/publication.js';

import './style.css';
export async function mount(container, { content, slide, resolveAsset }) {
  const index = content.slides.findIndex((s) => s.id === slide.id),
    text = slideText(content, slide);
  const root = element('article', `template-together tone-${index % 3}`),
    header = element('header');
  const brand = element('span', '', content.credits || 'CoAssembly');
  brand.dataset.editable = 'credits';
  header.append(brand, element('span', '', 'A shared practice'));
  const words = element('div', 'words'),
    headline = element('h1', '', text.headline),
    body = element('p', '', text.body);
  headline.dataset.editable = 'headline';
  body.dataset.editable = 'body';
  words.append(headline, body);
  const portraits = element('div', 'portraits');
  const footer = element('footer');
  footer.append(
    element('span', '', 'Design, collectively.'),
    element(
      'span',
      '',
      `${String(index + 1).padStart(2, '0')} / ${String(content.slides.length).padStart(2, '0')}`,
    ),
  );
  root.append(header, words, portraits, footer);
  container.append(root);
  return {
    renderAt() {},
    destroy() {
      root.remove();
    },
  };
}
