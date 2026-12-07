import { element } from '../../lib/dom.js';
import { slideText } from '../../lib/publication.js';
import './style.css';
export async function mount(container, { content, slide, format }) {
  const text = slideText(content, slide),
    root = element('article', `template-type ${format}`);
  const words = element('div', 'words');
  const headline = element('h1', '', text.headline),
    body = element('p', '', text.body);
  headline.dataset.editable = 'headline';
  body.dataset.editable = 'body';
  words.append(headline, body);
  root.append(words, element('footer', '', content.credits));
  container.append(root);
  return {
    renderAt() {},
    destroy() {
      root.remove();
    },
  };
}
