import { mountPreview } from "./preview.js";
export async function exportImage(content, format, resolveAsset, palettes) {
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-20000px;top:0;pointer-events:none";
  document.body.append(host);
  let preview;
  try {
    preview = await mountPreview(
      host,
      {
        content,
        slide: content.slides[0],
        format,
        settings: content.settings,
        resolveAsset,
      },
      palettes,
      { scaled: false },
    );
    await preview.renderAt(0);
    const { toCanvas } = await import("html-to-image");
    const canvas = await toCanvas(preview.root, {
      width: preview.root.offsetWidth,
      height: preview.root.offsetHeight,
      pixelRatio: 1,
      skipFonts: true,
      style: { transform: "none" },
    });
    return await new Promise((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Image export failed."))),
        "image/jpeg",
        0.92,
      ),
    );
  } finally {
    preview?.destroy();
    host.remove();
  }
}
