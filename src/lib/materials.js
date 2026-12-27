import { sizeOf } from './size.js';
import { digest, optimizeImage } from './media.js';
import {
  framesOf,
  putMaterial,
  durationOf,
  pinLayers,
  addFrontLayers,
} from './layouts.js';
import { loadFrames, outputType } from './frames.js';

export async function videoAsset(
  blob,
  originalName,
  duration,
  website,
  kind = 'video',
) {
  const id = await digest(blob);
  return {
    blob,
    asset: {
      id,
      path: 'assets/' + id + '.mp4',
      type: 'video/mp4',
      kind,
      originalName,
      duration,
      bytes: blob.size,
      website,
    },
  };
}
export async function prepareFile(file) {
  if (file.type === 'image/gif' || file.type.startsWith('video/')) {
    if (file.size > 200000000) throw new Error('Use a clip under 200 MB.');
    const { convertVideo, convertGif } = await import('./motion.js');
    const gif = file.type === 'image/gif';
    const { blob, duration } = await (gif
      ? convertGif(file)
      : convertVideo(file));
    return videoAsset(
      blob,
      file.name,
      duration,
      undefined,
      gif ? 'gif' : 'video',
    );
  }
  return optimizeImage(file);
}
export async function addMaterials(content, slide, index, entries, store) {
  if (index + entries.length > 20)
    throw new Error('Use up to 20 materials on a slide.');
  const start = index;
  const inserting =
    slide.layout === 'layers' && (slide.materials?.length || 0) === index;
  if (inserting) pinLayers(slide);
  for (const { asset, blob } of entries) {
    await store(asset, blob);
    if (!content.assets.some((a) => a.id === asset.id))
      content.assets.push(asset);
    const prior = slide.materials?.[index];
    const retake =
      asset.website &&
      prior &&
      (prior.website ||
        content.assets.find((a) => a.id === prior.assetId)?.website);
    putMaterial(slide, index, asset);
    if (retake) {
      // A new take replaces the source, keeping the slot's crop, timing and frame.
      const { website, assetId, ...settings } = prior;
      Object.assign(slide.materials[index], settings);
    }
    index++;
  }
  if (entries.length > 1 && index > framesOf(slide).length)
    slide.layout = 'cadence';
  return inserting ? addFrontLayers(slide, start) : start;
}
export async function exportMaterial(
  content,
  slide,
  resolveAsset,
  format = outputType(content, slide),
  time = slide.poster || 0,
  progress,
  bitrate,
) {
  const canvas = document.createElement('canvas');
  const size = sizeOf(content);
  canvas.width = size.width;
  canvas.height = size.height;
  await (await import('./display-fonts.js')).checkFonts(content, [slide]);
  const frames = await loadFrames(canvas, content, slide, resolveAsset);
  try {
    if (format === 'mp4') {
      const { encode } = await import('./motion.js');
      return await encode(
        canvas,
        durationOf(slide),
        frames.seek,
        progress,
        slide.motion === 'steps' ? 24 : 30,
        slide.layout === 'inset' &&
          content.assets.some(
            (a) =>
              a.id === slide.materials?.[0]?.assetId && a.type === 'image/jpeg',
          ),
        bitrate,
      );
    }
    await frames.seek(time, true);
    return await new Promise((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Image export failed.'))),
        format === 'jpg' ? 'image/jpeg' : 'image/png',
        0.94,
      ),
    );
  } finally {
    frames.destroy();
  }
}
