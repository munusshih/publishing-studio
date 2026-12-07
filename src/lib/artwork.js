import DOMPurify from 'dompurify';
import { element } from './dom.js';
import { findLibraryAsset } from './asset-library.js';
const textCache = new Map();
export async function renderArtwork(content, artwork, resolveAsset) {
  const asset =
    findLibraryAsset(artwork.assetId) ||
    content.assets.find((a) => a.id === artwork.assetId);
  if (!asset) return element('div');
  const url = asset.source === 'library' ? asset.path : resolveAsset(asset);
  const wrapper = element('div', 'artwork');
  wrapper.dataset.artworkId = artwork.id;
  wrapper.style.transform = `translate(${artwork.x || 0}px,${artwork.y || 0}px) rotate(${artwork.rotation}deg) scale(${artwork.scale})`;
  wrapper.style.opacity = artwork.opacity;
  if (asset.type === 'image/svg+xml') {
    if (!textCache.has(url))
      textCache.set(
        url,
        fetch(url).then((r) => {
          if (!r.ok) throw new Error('Artwork could not be loaded.');
          return r.text();
        }),
      );
    const sanitized = DOMPurify.sanitize(await textCache.get(url), {
      USE_PROFILES: { svg: true },
      FORBID_TAGS: [
        'foreignObject',
        'style',
        'image',
        'a',
        'use',
        'animate',
        'animateTransform',
        'set',
      ],
      FORBID_ATTR: ['style', 'href', 'xlink:href'],
    });
    const doc = new DOMParser().parseFromString(sanitized, 'image/svg+xml');
    const svg = doc.documentElement;
    if (svg.tagName.toLowerCase() !== 'svg')
      throw new Error('Invalid SVG artwork.');
    if (artwork.color)
      for (const node of svg.querySelectorAll('[fill],[stroke]'))
        for (const attr of ['fill', 'stroke'])
          if (node.hasAttribute(attr) && node.getAttribute(attr) !== 'none')
            node.setAttribute(attr, artwork.color);
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');
    svg.setAttribute('aria-label', asset.name || 'Artwork');
    wrapper.append(document.importNode(svg, true));
  } else {
    const img = element('img');
    img.src = url;
    img.alt = asset.name || asset.originalName || '';
    img.style.objectFit = artwork.fit || 'contain';
    img.style.objectPosition = `${(artwork.focal?.x ?? 0.5) * 100}% ${(artwork.focal?.y ?? 0.5) * 100}%`;
    wrapper.append(img);
    await img.decode();
  }
  return wrapper;
}
