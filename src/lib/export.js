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
    await preview.renderAt(0);
    const { toCanvas } = await import('html-to-image');
    const canvas = await toCanvas(preview.root, {
      width: preview.root.offsetWidth,
      height: preview.root.offsetHeight,
      pixelRatio: 1,
      skipFonts: true,
      filter: (node) => !node.dataset?.editor,
      style: { transform: 'none' },
    });
    if (type === 'mp4') {
      const { encode } = await import('./motion.js');
      return await encode(canvas, durationOf(slide), () => {}, progress);
    }
    return await new Promise((resolve, reject) =>
      canvas.toBlob(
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
