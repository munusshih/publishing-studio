import { validate, normalizePublication } from './publication.js';
import { digest } from './media.js';

// A Studio archive opens as a new local draft. Never restore repository IDs or revisions.
export async function readCarousel(file) {
  const { unzipSync, strFromU8 } = await import('fflate');
  const limit = 150_000_000;
  if (file.size > limit) throw new Error('Choose a Studio ZIP under 150 MB.');
  let total = 0;
  const zip = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (entry) => {
      if (
        !/^(source\.json|assets\/[a-f0-9]{64}\.(jpg|png|mp4))$/.test(entry.name)
      )
        return false;
      total += entry.originalSize;
      if (total > limit || entry.originalSize > 9_000_000)
        throw new Error('Project is too large.');
      return true;
    },
  });
  if (!zip['source.json'])
    throw new Error(
      'Select a Studio project ZIP containing source.json and its materials.',
    );
  const publication = normalizePublication(
    JSON.parse(strFromU8(zip['source.json'])),
  );
  publication.id = crypto.randomUUID();
  validate(publication);
  const entries = [];
  for (const asset of publication.assets) {
    if (asset.source === 'library') continue;
    if (!zip[asset.path])
      throw new Error(
        'This project is missing media. Choose the ZIP from Save project.',
      );
    const blob = new Blob([zip[asset.path]], { type: asset.type });
    if ((await digest(blob)) !== asset.id)
      throw new Error('A project file has changed or is damaged.');
    entries.push({ asset, blob });
  }
  return { publication, entries };
}
