export const templates = [
  {
    id: 'together',
    name: 'Together',
    version: '2',
    load: () => import('./together/render.js'),
  },
  {
    id: 'announcement',
    name: 'Type',
    version: '2',
    load: () => import('./announcement/render.js'),
  },
  {
    id: 'media',
    name: 'Image',
    version: '2',
    load: () => import('./media/render.js'),
  },
];
