import { build } from 'esbuild';
import { compile } from 'svelte/compiler';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { newPublication, validate } from '../src/lib/publication.js';
const here = import.meta.dirname;
const dir = path.dirname(here);
const dest = path.resolve(process.argv[2] || '.');
const write = (file, data, mode = 0o600) => {
  const destFile = path.join(dest, file);
  fs.writeFileSync(destFile + '.building', data, { mode, flush: true });
  fs.renameSync(destFile + '.building', destFile);
};
const read = (file) => JSON.parse(fs.readFileSync(path.join(dest, file)));
if (!process.argv[2] || dest.includes('\n') || dest.startsWith(dir))
  throw Error('Choose a private data folder outside the app repository.');
if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true, mode: 0o700 });
if (fs.realpathSync(dest).startsWith(dir))
  throw Error('Do not build a private project inside the repository.');
if (!fs.readdirSync(dest).length) {
  const doc = newPublication();
  Object.assign(doc.slides[0], {
    settings: { background: '#fbfbf8' },
    artwork: [],
    layout: 'sequence',
    motion: 'smooth',
    duration: 10,
    materials: [],
  });
  fs.mkdirSync(path.join(dest, 'assets'));
  write(
    'project.json',
    JSON.stringify({
      revision: 1,
      savedAt: Date.now(),
      publication: doc,
      base: doc,
      record: { slides: {}, assets: [], history: [], cursor: 0 },
      versions: [],
    }),
  );
  write(
    'desk.json',
    JSON.stringify({ base: '/' + randomBytes(16).toString('hex') + '/' }),
  );
}
const config = read('desk.json');
const state = read('project.json');
const seed = state.base
  ? { doc: state.base, urls: {} }
  : read('base-data.json');
validate(seed.doc);
validate(state.publication);
if (
  seed.doc.id !== state.publication.id ||
  !/^\/[a-f0-9]{32}\/$/.test(config.base)
)
  throw Error('The project and recovery base must match.');
const { base, ...legacy } = config;
const options = {
  bundle: true,
  write: false,
  minify: true,
  alias: { studio: dir + '/src' },
  nodePaths: [dir + '/node_modules'],
};
const r = await build({
  ...options,
  stdin: {
    contents:
      "import {mount} from 'svelte';import Mac from './Mac.svelte';mount(Mac,{target:document.body});",
    resolveDir: here,
  },
  legalComments: 'none',
  define: { 'process.env.NODE_ENV': '"production"' },
  conditions: ['browser', 'svelte'],
  plugins: [
    {
      name: 'svelte',
      setup(b) {
        b.onResolve({ filter: /^desk-seed$/ }, () => ({
          path: 'seed',
          namespace: 'private',
        }));
        b.onLoad({ filter: /.*/, namespace: 'private' }, () => ({
          contents: JSON.stringify({ ...seed, ...legacy }),
          loader: 'json',
        }));
        b.onResolve({ filter: /^lucide-svelte$/ }, () => ({
          path: 'icons',
          namespace: 'custom',
        }));
        b.onLoad({ filter: /.*/, namespace: 'custom' }, () => ({
          contents: [
            'PanelLeft',
            'Search',
            'Star',
            'Globe',
            'Images',
            'X',
            'ArrowUpDown',
            'Plus',
            'Copy',
            'Trash',
            'Upload',
            'Play',
            'Pause',
            'RotateCcw',
            'Download',
            'ArrowLeft',
            'ArrowRight',
            'GripVertical',
            'ChevronDown',
            'ChevronRight',
            'Folder',
            'FolderOpen',
            'Check',
            'History',
            'Undo2',
            'Redo2',
            'ArrowUpRight',
            'RotateCw',
            'Settings2',
            'SlidersHorizontal',
            'Image',
            'Layers',
            'Film',
            'MoveVertical',
            'ArrowUp',
            'ArrowDown',
            'Save',
            'FileVideo',
            'ChevronLeft',
            'CircleCheck',
            'Loader',
            'CheckCheck',
            'FileImage',
            'Grip',
            'LayoutGrid',
            'Clock',
            'Timer',
            'Repeat',
            'List',
            'PanelRight',
            'Monitor',
            'Ellipsis',
            'UploadCloud',
          ]
            .map(
              (n) =>
                'export {default as ' +
                n +
                '} from "lucide-svelte/icons/' +
                n
                  .replace(/([A-Za-z])(\d)/g, '$1-$2')
                  .replace(/[a-z0-9][A-Z]/g, (m) => m[0] + '-' + m[1])
                  .toLowerCase() +
                '";',
            )
            .join('\n'),
          resolveDir: dir,
        }));
        b.onLoad({ filter: /\.svelte$/ }, (args) => ({
          contents: compile(fs.readFileSync(args.path, 'utf8'), {
            filename: args.path,
            generate: 'client',
            css: 'injected',
          }).js.code,
        }));
      },
    },
  ],
});
const css = ['tokens', 'global']
  .map((n) => fs.readFileSync(dir + '/src/styles/' + n + '.css', 'utf8'))
  .join('\n');
const render = await build({ ...options, entryPoints: [here + '/render.js'] });
const server = await build({
  entryPoints: [here + '/server.mjs'],
  write: false,
  format: 'esm',
  platform: 'node',
  bundle: true,
  legalComments: 'inline',
  define: {
    __DESK_PATH__: JSON.stringify(base),
    __STUDIO_ROOT__: JSON.stringify(dir),
  },
  plugins: [
    {
      name: 'runtime',
      setup(b) {
        b.onResolve({ filter: /^@playwright\/test$/ }, () => ({
          path: './runtime/playwright-core/index.mjs',
          external: true,
        }));
      },
    },
  ],
});
fs.cpSync(
  dir + '/node_modules/playwright-core',
  dest + '/runtime/playwright-core',
  { recursive: true },
);
write('server.mjs', server.outputFiles[0].contents);
write('render.js', render.outputFiles[0].contents);
write(
  'editor.html',
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>Social</title><style>' +
    css +
    '</style><body><script>' +
    r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script') +
    '</script></body></html>',
);
write(
  'Open Studio.command',
  fs.readFileSync(here + '/launcher.zsh', 'utf8').replaceAll('DESK_PATH', base),
  0o755,
);
console.log('Built the Mac workspace in', dest);
