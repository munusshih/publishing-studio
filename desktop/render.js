import { framesOf } from 'studio/lib/layouts.js';
import { exportMaterial } from 'studio/lib/materials.js';
// Download only the requested slide's media before starting video decoders.
globalThis.renderSlide = async ({ doc, i, format, time, bitrate }) => {
  const slide = doc.slides[i],
    urls = new Map();
  const count = framesOf(slide).length;
  const assets = doc.assets.filter(
    (a) =>
      a.id === slide.backdrop?.assetId ||
      slide.materials?.some((m, j) => j < count && m?.assetId === a.id),
  );
  try {
    await Promise.all(
      assets.map(async (asset) => {
        const r = await fetch('./' + asset.path);
        if (!r.ok)
          throw Error(
            'Could not read ' +
              asset.originalName +
              '. Try again when it is available on this Mac.',
          );
        urls.set(asset.id, URL.createObjectURL(await r.blob()));
      }),
    );
    const blob = await exportMaterial(
      doc,
      slide,
      (a) => urls.get(a.id),
      format,
      time,
      (n) => globalThis.report(n),
      bitrate,
    );
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let j = 0; j < bytes.length; j += 32768)
      s += String.fromCharCode(...bytes.subarray(j, j + 32768));
    return btoa(s);
  } finally {
    for (const u of urls.values()) URL.revokeObjectURL(u);
  }
};
