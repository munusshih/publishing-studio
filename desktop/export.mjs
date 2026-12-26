import { filePrefix } from '../src/lib/size.js';
import { validateDesk as validate } from '../src/lib/publication.js';
import { outputType } from '../src/lib/frames.js';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
const exec = promisify(execFile);
const folders = new Map(),
  results = new Map();
function remember(map, value) {
  if (map.size > 48) map.delete(map.keys().next().value);
  const token = randomUUID();
  map.set(token, value);
  return token;
}
let picking = false,
  active = false;
export async function choose() {
  if (picking) throw Error('A folder picker is already open.');
  picking = true;
  try {
    const { stdout } = await exec(
      '/usr/bin/osascript',
      [
        '-e',
        'activate',
        '-e',
        'POSIX path of (choose folder with prompt "Save Studio exports in" )',
      ],
      { timeout: 180000 },
    );
    const folder = path.resolve(stdout.replace(/\n$/, ''));
    return { folder, token: remember(folders, folder) };
  } catch (e) {
    if (e.stderr?.includes('-128')) return { cancelled: true };
    throw Error(
      'The Mac folder picker could not open. Choose the project Exports folder or try again.',
    );
  } finally {
    picking = false;
  }
}
export async function reveal(token) {
  const dest = results.get(token);
  if (!dest) throw Error('Open the saved location in Finder.');
  return showInFinder(dest);
}
export async function showInFinder(file) {
  await exec('/usr/bin/open', ['-R', path.resolve(file)]);
  return { ok: true };
}
// Existing files are never replaced. One new directory per complete carousel.
async function unique(folder, name, data) {
  const { ext, name: stem } = path.parse(name);
  for (let n = 1; n <= 1000; n++) {
    const target = path.join(
      folder,
      stem + (n > 1 ? ' (' + n + ')' : '') + ext,
    );
    try {
      if (data) await fs.writeFile(target, data, { flag: 'wx', flush: true });
      else await fs.mkdir(target);
      return target;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
    }
  }
  throw Error('Choose another folder.');
}
export async function render(input, res, url) {
  const { doc, index, format, time, preset, token } = input;
  if (active)
    throw Error('An export is already running. Try again when it finishes.');
  const folder =
    token === 'project' ? path.resolve('Exports') : folders.get(token);
  if (!folder) throw Error('Choose a folder again.');
  const bitrate = { compact: 1050000, social: 1850000, high: 4000000 }[preset];
  if (
    !Number.isInteger(bitrate) ||
    !['png', 'mp4'].includes(format) ||
    !Number.isFinite(time)
  )
    throw Error('Check your export settings.');
  validate(doc);
  if (
    doc.assets.some(
      (a) => !/^assets\/[a-f0-9]{64}\.(jpg|mp4|png)$/.test(a.path),
    ) ||
    (index !== null &&
      (!Number.isInteger(index) || index < 0 || index >= doc.slides.length))
  )
    throw Error('Check the slide and media.');
  const order = index === null ? doc.slides.map((_, i) => i) : [index];
  active = true;
  let browser,
    dir = folder,
    bytes = 0,
    done = 0,
    slide = order[0] + 1,
    timeout,
    stalled = false;
  res.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
  const event = (data) => {
    if (!res.destroyed)
      res.write(JSON.stringify({ slide, done, bytes, ...data }) + '\n');
  };
  const close = () => browser?.close().catch(() => {});
  const reset = () => {
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      stalled = true;
      close();
    }, 120000);
  };
  res.once('close', close);
  try {
    event({ phase: 'Preparing media', percent: 0 });
    if (token === 'project') await fs.mkdir(folder, { recursive: true });
    await fs.access(folder, fs.constants.W_OK);
    const { chromium } = await import('@playwright/test');
    browser = await chromium.launch({
      channel: 'chrome',
      args: ['--no-proxy-server'],
    });
    if (res.destroyed) return;
    const page = await browser.newPage();
    page.setDefaultTimeout(60000);
    await page.exposeFunction('report', (n) => {
      reset();
      event({
        phase: 'Rendering',
        percent: Math.floor((100 * (done + n / 100)) / order.length),
      });
    });
    await page.goto(url + 'render', { waitUntil: 'domcontentloaded' });
    let target = '';
    for (const i of order) {
      if (res.destroyed) return;
      reset();
      slide = i + 1;
      const item = doc.slides[i],
        ext = index === null ? outputType(doc, item) : format;
      const name = filePrefix(doc) + String(slide).padStart(2, '0') + '.' + ext;
      event({
        phase: 'Loading ' + name,
        percent: Math.floor((100 * done) / order.length),
      });
      const encoded = await page.evaluate(
        (params) => globalThis.renderSlide(params),
        {
          doc,
          i,
          format: ext,
          time: index === null ? item.poster || 0 : time,
          bitrate,
        },
      );
      const data = Buffer.from(encoded, 'base64');
      if (res.destroyed) return;
      if (
        ext === 'mp4'
          ? data.toString('ascii', 4, 8) !== 'ftyp'
          : data.toString('ascii', 1, 4) !== 'PNG'
      )
        throw Error('The renderer returned an empty or invalid file.');
      if (index === null && done === 0)
        dir = await unique(
          folder,
          doc.title
            .replace(/[/\\:\x00-\x1f]/g, '-')
            .replace(/^\.+/, '')
            .trim()
            .slice(0, 64) || 'Studio export',
        );
      event({
        phase: 'Saving ' + name,
        percent: Math.floor((100 * (done + 0.99)) / order.length),
      });
      target = await unique(dir, name, data);
      bytes += data.length;
      done++;
      event({
        phase: 'Saved ' + name,
        percent: Math.min(99, Math.floor((100 * done) / order.length)),
      });
    }
    const dest = index === null ? dir : target;
    event({
      phase: 'Saved',
      percent: 100,
      dest,
      reveal: remember(results, dest),
    });
  } catch (e) {
    const message = stalled
      ? 'The renderer stopped responding. Try the slide again.'
      : e.code === 'ENOSPC'
        ? 'This disk is full. Choose another folder.'
        : ['EPERM', 'EACCES', 'EROFS'].includes(e.code)
          ? 'This folder is not writable. Choose another folder.'
          : e.message.split('\n')[0].replace(/^page.evaluate: (Error: )?/, '');
    event({
      error:
        'Slide ' +
        slide +
        ' — ' +
        message +
        (done ? ' ' + done + ' file(s) saved in ' + dir : ''),
    });
  } finally {
    clearTimeout(timeout);
    await close();
    active = false;
    res.end();
  }
}
