import { mountPreview } from './preview.js';
import { exportMaterial } from './materials.js';
import { mediaLayout, durationOf } from './layouts.js';
import { outputType } from './frames.js';
export async function exportImage(
  content,
  format,
  resolveAsset,
  palettes,
  slide = content.slides[0],
  type = outputType(content, slide),
  time = slide.poster || 0,
  progress,
) {
  if (mediaLayout(slide))
    return exportMaterial(content, slide, resolveAsset, type, time, progress);
  const { checkFonts, embedFonts } = await import('./display-fonts.js');
  await checkFonts(content, [slide]);
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-20000px;top:0;pointer-events:none';
  document.body.append(host);
  let preview;
  try {
    preview = await mountPreview(
      host,
      {
        content,
        slide,
        format,
        settings: { ...content.settings, ...slide.settings },
        resolveAsset,
      },
      palettes,
      { scaled: false },
    );
    await preview.renderAt(time);
    const { toCanvas } = await import('html-to-image');
    const canvas = await toCanvas(preview.root, {
      width: preview.root.offsetWidth,
      height: preview.root.offsetHeight,
      pixelRatio: 1,
      fontEmbedCSS: embedFonts(content, slide) || ' ',
      filter: (node) =>
        !node.dataset?.editor && node !== preview.backgroundCanvas,
      style: { transform: 'none' },
    });
    // Rasterize the editable text and artwork once, then composite each
    // background frame behind it. Never include the editor or its controls.
    const output = preview.backgroundCanvas
      ? document.createElement('canvas')
      : canvas;
    if (output !== canvas) {
      output.width = canvas.width;
      output.height = canvas.height;
    }
    const composite = async (at) => {
      if (!preview.backgroundCanvas) return;
      await preview.renderAt(at);
      const ctx = output.getContext('2d');
      ctx.drawImage(
        preview.backgroundCanvas,
        0,
        0,
        output.width,
        output.height,
      );
      ctx.drawImage(canvas, 0, 0);
    };
    if (type === 'mp4') {
      const { encode } = await import('./motion.js');
      return await encode(output, durationOf(slide), composite, progress);
    }
    await composite(time);
    return await new Promise((resolve, reject) =>
      output.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Image export failed.'))),
        type === 'png' ? 'image/png' : 'image/jpeg',
        0.92,
      ),
    );
  } finally {
    preview?.destroy();
    host.remove();
  }
}
