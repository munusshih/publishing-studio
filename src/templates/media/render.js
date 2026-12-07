import { element } from '../../lib/dom.js';
import './style.css';

export async function mount(
  container,
  { content, slide, settings, resolveAsset },
) {
  const root = element('div', 'template-media');
  container.append(root);
  const asset = content.assets.find((item) => item.id === slide.assetId);
  if (asset) {
    const image = element('img');
    image.alt = slide.alt || content.alt;
    image.style.objectFit = settings.fit;
    image.style.objectPosition = `${slide.focal.x * 100}% ${slide.focal.y * 100}%`;
    image.src = resolveAsset(asset);
    root.append(image);
    await image.decode();
  } else if (!slide.artwork?.length) {
    root.append(element('p', '', 'Choose an image.'));
  }
  return {
    renderAt() {},
    destroy() {
      root.remove();
    },
  };
}
