import { fontFamily } from './fonts.js';
import { pen } from './lettering.js';
import { resolveAppearance } from './appearance.js';
import { renderArtwork } from './artwork.js';
import { loadFrames } from './frames.js';
import { durationOf, isMoving, frameAt } from './layouts.js';
import { element } from './dom.js';
import { formats, axes, textTransform } from './size.js';
import { templates } from '../templates/index.js';
export async function mountPreview(
  host,
  props,
  palettes,
  { scaled = true } = {},
) {
  props = { ...props, settings: resolveAppearance(props.content, props.slide) };
  await (
    await import('./display-fonts.js')
  ).prepareFonts(props.content, props.slide);
  const size = props.content.canvas || formats[props.format],
    root = element('div', 'composition');
  const colors = palettes[props.settings.palette] || palettes.paper;
  const fonts = {
    sans: 'Arial, Helvetica, sans-serif',
    serif: 'Georgia, serif',
    mono: '"Courier New", monospace',
  };
  const family = (key) => fonts[key] || '"' + fontFamily(key) + '"';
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
  root.style.setProperty('--template-font', family(props.settings.font));
  host.replaceChildren(root);
  let observer;
  if (scaled) {
    observer = new ResizeObserver(() => {
      root.style.transform = `scale(${host.clientWidth / size.width})`;
    });
    observer.observe(host);
    root.style.transform = `scale(${host.clientWidth / size.width})`;
  }
  let template, paper, backgroundCanvas, raf;
  try {
    const definition = templates.find((t) => t.id === props.content.templateId);
    const { unit } = axes(size);
    const page = element('div');
    page.style.cssText = `width:${size.width / unit}px;height:${size.height / unit}px;transform-origin:top left;transform:scale(${unit})`;
    root.append(page);
    template = await (await definition.load()).mount(page, props);
    for (const node of root.querySelectorAll('[data-editable]')) {
      const key = node.dataset.editable;
      const positions = props.slide.textPositions;
      const xy = positions?.[key] || (key === 'brand' && positions?.credits);
      const style = props.slide.lettering?.[key];
      if (style) {
        const paint = pen({ ink: props.settings.textColor, ...style });
        if (style.typeface) node.style.fontFamily = family(style.typeface);
        node.style.color = paint.outline ? 'transparent' : paint.color;
        node.style.caretColor = paint.color;
        if (paint.weight) {
          node.style.webkitTextStroke = paint.weight + 'px ' + paint.stroke;
          node.style.paintOrder = 'stroke fill';
        }
      }
      if (xy) node.style.translate = textTransform(xy, size);
    }
    if (props.slide.backdrop && props.slide.backdrop.style !== 'solid') {
      // Keep the editable DOM above the same canvas used for media backgrounds.
      root.style.setProperty('--background', 'transparent');
      backgroundCanvas = element('canvas', 'paper-layer');
      backgroundCanvas.width = size.width;
      backgroundCanvas.height = size.height;
      backgroundCanvas.style.cssText =
        'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1';
      root.style.isolation = 'isolate';
      root.prepend(backgroundCanvas);
      paper = await loadFrames(
        backgroundCanvas,
        props.content,
        { ...props.slide, layout: 'project', materials: [] },
        props.resolveAsset,
      );
    }
    const layer = element('div', 'artwork-layer');
    for (const artwork of props.slide.artwork || [])
      layer.append(
        await renderArtwork(props.content, artwork, props.resolveAsset),
      );
    root.append(layer);
  } catch (error) {
    observer?.disconnect();
    paper?.destroy();
    template?.destroy();
    root.remove();
    throw error;
  }
  return {
    root,
    backgroundCanvas,
    playPaper() {
      if (
        !paper ||
        !isMoving(props.content, props.slide) ||
        matchMedia('(prefers-reduced-motion: reduce)').matches
      )
        return;
      const start = performance.now();
      let prev = -1;
      const draw = async (now) => {
        const t = (Math.max(0, now - start) / 1000) % durationOf(props.slide);
        if (props.slide.motion === 'steps') {
          const frame = frameAt(props.slide, t);
          if (prev !== frame) {
            prev = frame;
            try {
              await paper.seek(frame);
            } catch {
              return;
            }
            if (!paper) return;
          }
        } else paper.preview(t);
        raf = requestAnimationFrame(draw);
      };
      raf = requestAnimationFrame(draw);
    },
    async renderAt(time) {
      await paper?.seek(time);
      await template.renderAt(time);
      // CSS animation never runs on a wall clock, even in preview.
      for (const animation of root.getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = time * 1000;
      }
      await document.fonts.ready;
    },
    destroy() {
      cancelAnimationFrame(raf);
      paper?.destroy();
      paper = null;
      observer?.disconnect();
      template.destroy();
      root.remove();
    },
  };
}
