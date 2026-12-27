// Only what the project picker actually draws. Never include slide contents,
// private file names, recording instructions or a member's email address.
export function projectCover(p) {
  if (!p.slides) return p.cover;
  const s = p.slides[0];
  const id =
    s?.materials?.find(Boolean)?.assetId ||
    s?.backdrop?.assetId ||
    s?.assetId ||
    s?.artwork?.[0]?.assetId;
  const asset = p.assets.find((a) => a.id === id) || p.assets[0];
  if (!asset) return;
  const { id: assetId, path, type, source } = asset;
  return { id: assetId, path, type, source };
}

export function summary(p, revision, updatedBy, updatedAt = p.updatedAt) {
  return {
    id: p.id,
    title: p.title,
    templateId: p.templateId,
    slideCount: p.slides.length,
    cover: projectCover(p),
    updatedAt,
    updatedBy: updatedBy?.includes('@') ? undefined : updatedBy,
    revision,
  };
}

// Different projects can reference identical uploaded bytes. Pick a stable
// authorized path from the team catalog so Chrome can reuse the same image.
export function coverOwners(rows) {
  const owners = new Map();
  for (const { id, cover, revision } of rows) {
    if (!revision || !cover?.path?.startsWith('assets/')) continue;
    const owner = owners.get(cover.path);
    if (!owner || id < owner) owners.set(cover.path, id);
  }
  return owners;
}
