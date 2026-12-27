import { validate, normalizePublication } from './publication.js';
import { digest } from './media.js';
import { maxFileBytes } from './upload-limits.js';

// Stream the archive so large photo collections don't need simultaneous
// copies of the entire ZIP, inflated buffers and browser media blobs.
export async function readCarousel(file, progress = () => {}) {
  const { Unzip, UnzipInflate } = await import('fflate');
  const limit = 250_000_000;
  if (file.size > limit) throw new Error('Choose a Studio ZIP under 250 MB.');
  const files = new Map();
  let total = 0,
    consumed = 0;
  const zip = new Unzip((entry) => {
    const { name } = entry;
    if (!/^(source\.json|assets\/[a-f0-9]{64}\.(jpg|png|mp4))$/.test(name))
      return;
    if (files.has(name)) throw new Error('Project contains duplicate files.');
    if (entry.originalSize > maxFileBytes)
      throw new Error('Project file is too large.');
    let bytes = 0;
    const chunks = [];
    entry.ondata = (error, chunk, done) => {
      if (error) throw error;
      bytes += chunk.length;
      total += chunk.length;
      if (total > limit || bytes > maxFileBytes)
        throw new Error('Project is too large.');
      chunks.push(chunk);
      if (done) files.set(name, new Blob(chunks));
    };
    entry.start();
  });
  zip.register(UnzipInflate);
  const stream = file.stream().getReader();
  try {
    while (true) {
      const { value, done } = await stream.read();
      if (done) break;
      zip.push(value);
      consumed += value.length;
      progress(Math.floor((100 * consumed) / file.size));
    }
    zip.push(new Uint8Array(), true);
  } finally {
    stream.releaseLock();
  }
  if (!files.has('source.json'))
    throw new Error(
      'Select a Studio project ZIP containing source.json and its materials.',
    );
  const publication = normalizePublication(
    JSON.parse(await files.get('source.json').text()),
  );
  // Import as an independent local draft, never as a revision of the original.
  publication.id = crypto.randomUUID();
  validate(publication);
  const entries = [];
  for (const asset of publication.assets) {
    if (asset.source === 'library') continue;
    const data = files.get(asset.path);
    if (!data)
      throw new Error(
        'This project is missing media. Choose a complete Studio project.',
      );
    const blob = data.slice(0, data.size, asset.type);
    if ((await digest(blob)) !== asset.id)
      throw new Error('A project file has changed or is damaged.');
    entries.push({ asset, blob });
  }
  return { publication, entries };
}
