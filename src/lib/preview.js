import { resolveAppearance } from './appearance.js';
import { renderArtwork } from './artwork.js';
import { element } from './dom.js';
import { formats } from './publication.js';
import { templates } from '../templates/index.js';
export async function mountPreview(
  host,
  props,
  palettes,
  { scaled = true } = {},
) {
  props = { ...props, settings: resolveAppearance(props.content, props.slide) };
  const size = formats[props.format],
    root = element('div', 'composition');
  const colors = palettes[props.settings.palette] || palettes.paper;
  const fonts = {
    sans: 'Arial, Helvetica, sans-serif',
    serif: 'Georgia, serif',
    mono: '"Courier New", monospace',
  };
  root.style.width = `${size.width}px`;
  root.style.height = `${size.height}px`;
  root.style.setProperty(
    '--background',
    props.settings.background || colors[0],
  );
  root.style.setProperty('--foreground', props.settings.textColor || colors[1]);
  root.style.setProperty('--accent', colors[2]);
  root.style.setProperty('--type-scale', props.settings.typeScale);
  root.style.setProperty('--font-weight', props.settings.fontWeight);
  root.style.setProperty('--text-align', props.settings.textAlign);
  root.style.setProperty('--template-font', fonts[props.settings.font]);
  host.replaceChildren(root);
  let observer;
  if (scaled) {
    observer = new ResizeObserver(() => {
      root.style.transform = `scale(${host.clientWidth / size.width})`;
    });
    observer.observe(host);
    root.style.transform = `scale(${host.clientWidth / size.width})`;
  }
  let template;
  try {
    const definition = templates.find((t) => t.id === props.content.templateId);
    template = await (await definition.load()).mount(root, props);
    for (const node of root.querySelectorAll('[data-editable]')) {
      const xy = props.slide.textPositions?.[node.dataset.editable];
      if (xy) node.style.translate = xy[0] + 'px ' + xy[1] + 'px';
    }
    const layer = element('div', 'artwork-layer');
    for (const artwork of props.slide.artwork || [])
      layer.append(
        await renderArtwork(props.content, artwork, props.resolveAsset),
      );
    root.append(layer);
  } catch (error) {
    observer?.disconnect();
    root.remove();
    throw error;
  }
  return {
    root,
    async renderAt(time) {
      await template.renderAt(time);
      // CSS animation never runs on a wall clock, even in preview.
      for (const animation of root.getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = time * 1000;
      }
      await document.fonts.ready;
    },
    destroy() {
      observer?.disconnect();
      template.destroy();
      root.remove();
    },
  };
}
