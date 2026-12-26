export async function digest(blob) {
  return [
    ...new Uint8Array(
      await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()),
    ),
  ]
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('');
}
export async function optimizeImage(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new Error('Choose a JPEG, PNG, or WebP image.');
  if (file.size > 30_000_000)
    throw new Error('Choose an image smaller than 30 MB.');
  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
  });
  const scale = Math.min(1, 2160 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');

  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // Preserve the cutout edges of placed logos. Opaque photographs stay JPEG.
  const cutout =
    file.type !== 'image/jpeg' &&
    context
      .getImageData(0, 0, canvas.width, canvas.height)
      .data.some((v, i) => i % 4 === 3 && v !== 255);
  const type = cutout ? 'image/png' : 'image/jpeg';
  const blob = await new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Image conversion failed.'))),
      type,
      0.9,
    ),
  );
  if (blob.size > 9000000)
    throw new Error('This cutout is larger than 9 MB. Try a smaller PNG.');
  const id = await digest(blob);
  return {
    blob,
    asset: {
      id,
      path: `assets/${id}.${cutout ? 'png' : 'jpg'}`,
      type,
      width: canvas.width,
      height: canvas.height,
      bytes: blob.size,
      originalName: file.name,
    },
  };
}
export async function importSvg(file) {
  if (file.size > 500000) throw new Error('Choose an SVG smaller than 500 KB.');
  const { default: DOMPurify } = await import('dompurify');
  const svg = DOMPurify.sanitize(await file.text(), {
    USE_PROFILES: { svg: true },
    FORBID_TAGS: [
      'foreignObject',
      'script',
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
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  if (doc.documentElement.tagName.toLowerCase() !== 'svg')
    throw new Error('Invalid SVG.');
  const blob = new Blob(
      [new XMLSerializer().serializeToString(doc.documentElement)],
      { type: 'image/svg+xml' },
    ),
    id = await digest(blob);
  return {
    blob,
    asset: {
      id,
      name: file.name,
      originalName: file.name,
      path: `assets/${id}.svg`,
      type: 'image/svg+xml',
      bytes: blob.size,
    },
  };
}
