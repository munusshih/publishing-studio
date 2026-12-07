import { protocolAssets } from './protocol-assets.js';
// Curated artwork is ordinary, versioned source material, never executable plugins.
export const libraryAssets = [
  {
    id: 'coa-mor',
    name: 'Mōr',
    path: '/library/coassembly/mor.png',
    type: 'image/png',
  },
  {
    id: 'coa-tzu',
    name: 'Tzu-Yun',
    path: '/library/coassembly/tzu.png',
    type: 'image/png',
  },
  {
    id: 'coa-munus',
    name: 'Munus',
    path: '/library/coassembly/munus.png',
    type: 'image/png',
  },
  {
    id: 'coa-digital',
    name: 'Creative technology',
    path: '/library/coassembly/digital.svg',
    type: 'image/svg+xml',
  },
  {
    id: 'coa-editorial',
    name: 'Experimental publishing',
    path: '/library/coassembly/editorial.svg',
    type: 'image/svg+xml',
  },
]
  .map((asset) => ({
    ...asset,
    source: 'library',
    attribution: 'CoAssembly website / existing illustration',
    collection: 'CoAssembly',
    category: 'People',
  }))
  .concat(protocolAssets);
export function findLibraryAsset(id) {
  return libraryAssets.find((asset) => asset.id === id);
}
export function artworkDefaults(assetId) {
  return {
    id: crypto.randomUUID(),
    assetId,
    scale: 1,
    rotation: 0,
    opacity: 1,
    x: 390,
    y: 720,
    color: '',
    fit: 'contain',
    focal: { x: 0.5, y: 0.5 },
  };
}
