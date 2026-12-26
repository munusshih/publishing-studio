// A real, disposable Mac project, never a developer's working folder.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { motionNames } from '../src/lib/choreography.js';
const tmp = fs.mkdtempSync(join(tmpdir(), 'studio-test-')),
  dir = join(tmp, 'desk');
const files = ['mor', 'tzu'].map(
  (s) => 'public/library/coassembly/' + s + '.png',
);
let child, b;
try {
  execFileSync(process.execPath, ['desktop/build.mjs', dir]);
  const port = String(32000 + Math.floor(Math.random() * 12000));
  child = spawn(process.execPath, ['server.mjs', port], {
    cwd: dir,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const [buf] = await once(child.stdout, 'data');
  const url = buf.toString().trim();
  assert.equal(
    (await fetch(url + 'draft', { method: 'POST', body: '{}' })).status,
    403,
  );
  b = await chromium.launch({ channel: 'chrome' });
  const page = await b.newPage({ viewport: { width: 1280, height: 860 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const saved = () => page.getByText('Saved on Mac', { exact: true }).waitFor();
  const state = () => JSON.parse(fs.readFileSync(join(dir, 'project.json')));
  await page.goto(url);
  await saved();
  await page.locator('.controls input[type=file]').setInputFiles(files);
  await page.locator('.material img').nth(1).waitFor();
  await saved();
  const before = state();
  assert.equal(before.publication.assets.length, 2);
  await btn('Layout').click();
  const selectLayout = (name, value) =>
    page.getByLabel(name, { exact: true }).selectOption(value);
  assert.equal(await page.locator('.card').count(), 6);
  await btn('Carousel').click();
  await selectLayout('Direction', '3');
  assert.equal(
    await page.getByLabel('Direction', { exact: true }).inputValue(),
    '3',
  );
  await selectLayout('Layout style', 'strip');
  await btn('Cancel').click();
  await btn('All layouts').click();
  assert.equal(await page.locator('.card').count(), 24);
  await btn('3D gallery').click();
  await selectLayout('Direction', '2');
  await selectLayout('Layout style', 'reel');
  await selectLayout('Layout style', 'gallery');
  assert.equal(
    await page.getByLabel('Direction', { exact: true }).inputValue(),
    '2',
  );
  for (const name of Object.values(motionNames)) {
    if (name === 'Split shift') {
      await btn('Shutters').click();
      await selectLayout('Layout style', 'slices');
    } else await btn(name).click();
    await btn('Apply layout').waitFor();
  }
  await btn('Cancel').click();
  assert.deepEqual(state(), before);
  const field = (name) => page.getByLabel(name, { exact: true });
  const setValue = async (name, value) => {
    const input = field(name + ' value');
    await input.fill(String(value));
    await input.press('Enter');
  };
  await btn('Orbit 3D').click();
  await btn('Background options').click();
  await btn('Print background').click();
  await btn('Adjust inks and crop').click();
  await setValue('Background zoom', 156);
  await btn('Swap colors').click();
  await btn('Adjust inks and crop').click();
  await setValue('Background margin', 64);
  await setValue('Angle', 43);
  await btn('Cancel').click();
  assert.deepEqual(state(), before);
  await btn('Orbit 3D').click();
  await setValue('Angle', 57);
  await field('Rotation').selectOption('1');
  await btn('Apply layout').click();
  await setValue('Spacing', 108);
  await btn('More controls').click();
  await setValue('Image size', 84);
  await saved();
  assert.deepEqual(state().publication.slides[0].layoutOptions.orbit, {
    angle: 57,
    direction: 1,
    spread: 108,
    size: 84,
  });
  await btn('Poster').click();
  await btn('Apply layout').click();
  await btn('Type').click();
  await btn('Edit title').click();
  const title = field('Motion title');
  await title.fill('A day in the studio');
  await title.press('Enter');
  const rect = await page.locator('.central canvas').boundingBox();
  const point = (x, y) =>
    page.mouse.move(rect.x + x * rect.width, rect.y + y * rect.height, {
      steps: 6,
    });
  await point(0.35, 0.125);
  await page.mouse.down();
  await point(0.35, 0.26);
  await page.mouse.up();
  await saved();
  assert.equal(state().publication.slides[0].motionText, 'A day in the studio');
  assert.ok(state().publication.slides[0].layoutOptions.poster.titleY > 160);
  await btn('Edit photo text').click();
  const caption = field('Photo text on canvas');
  await caption.fill('一起看展');
  await caption.press('Enter');
  await saved();
  assert.equal(state().publication.slides[0].materials[0].label, '一起看展');
  await btn('Toggle slides').click();
  await btn('Toggle controls').click();
  assert.equal(await page.locator('.rail').isVisible(), false);
  await page
    .locator('.central canvas')
    .click({ position: { x: 90, y: rect.height * 0.26 } });
  await title.waitFor();
  assert.equal(await page.locator('.controls').isVisible(), true);
  await title.press('Escape');
  await page.reload();
  await saved();
  await btn('Type').click();
  await btn('Edit title').click();
  assert.equal(await title.inputValue(), 'A day in the studio');
  await title.press('Enter');
  await btn('Layout').click();
  await btn('Orbit 3D').click();
  assert.equal(await field('Angle value').inputValue(), '57');
  await btn('Cancel').click();
  // Opening a picker is reversible, even with a stalled storage provider.
  const picker = page.getByRole('dialog', { name: 'Projects', exact: true });
  const projects = btn('Projects');
  const current = picker.locator('[aria-current="page"]');
  const originalTitle = state().publication.title;
  const savedDraft = state();
  const search = page.getByLabel('Search projects');
  const hide = async () => {
    await picker.waitFor({ state: 'hidden', timeout: 1200 });
    assert.ok(await projects.evaluate((el) => el === document.activeElement));
    assert.deepEqual(state(), savedDraft);
  };
  let release;
  const stalled = new Promise((resolve) => (release = resolve));
  await page.route('**/catalog', async (route) => {
    await stalled;
    await route.abort().catch(() => {});
  });
  for (const close of ['escape', 'backdrop', 'button', 'current']) {
    await projects.click();
    await current.waitFor({ timeout: 1200 });
    assert.ok(await btn('Close projects').isEnabled());
    assert.ok(await btn('New project').isEnabled());
    assert.ok(
      await picker.evaluate((node) => {
        const color = getComputedStyle(node, '::backdrop').backgroundColor;
        const a = Number(color.split(',')[3]?.replace(')', ''));
        return a > 0 && a < 0.6;
      }),
    );
    if (close === 'escape') {
      await search.fill('not a project');
      await page.keyboard.press('Escape');
    } else if (close === 'backdrop') await page.mouse.click(4, 194);
    else if (close === 'current') await current.click();
    else await btn('Close projects').click();
    await hide();
  }
  release();
  await page.unroute('**/catalog');
  await page.route(
    '**/catalog',
    (route) => route.fulfill({ status: 503, body: '{}' }),
    { times: 1 },
  );
  await projects.click();
  await btn('Retry').click();
  await picker.locator('.list[aria-busy=false]').waitFor();
  assert.equal(await btn('Retry').count(), 0);
  await btn('Favorite ' + originalTitle).click();
  await btn('Show favorites').click();
  await current.waitFor();
  await btn('Favorite ' + originalTitle).click();
  await picker.getByText('No matching favorites').waitFor();
  await btn('Show favorites').click();
  await btn('Rename').click();
  await page.getByLabel('Project name').fill('Dismiss this name');
  await btn('Cancel').click();
  await page.keyboard.press('Escape');
  await hide();

  await page.setViewportSize({ width: 360, height: 715 });
  await projects.click();
  const fits = () =>
    page.getByRole('dialog').evaluate((d) => {
      const r = d.getBoundingClientRect();
      return (
        r.left >= 0 &&
        r.right <= innerWidth &&
        r.top >= 0 &&
        r.bottom <= innerHeight &&
        d.scrollWidth <= d.clientWidth
      );
    });
  assert.ok(await fits());
  await btn('Duplicate').click();
  assert.ok(await fits());
  await page.keyboard.press('Escape');
  await hide();
  await page.setViewportSize({ width: 1280, height: 860 });
  await btn('Materials').click();
  for (const trigger of ['Website', 'Reuse a material', 'Export']) {
    await btn(trigger).click();
    assert.ok(await fits());
    await page.mouse.click(5, 125);
    await page.locator('dialog[open]').waitFor({ state: 'hidden' });
    assert.deepEqual(state(), savedDraft);
  }

  // Accidental dismissal cannot hide progress. Explicit cancellation is available.
  let finishExport;
  const waiting = new Promise((resolve) => (finishExport = resolve));
  await page.route('**/export', async (route) => {
    await waiting;
    await route.abort().catch(() => {});
  });
  await btn('Export').click();
  await btn('Export MP4').click();
  const progress = page.getByRole('progressbar', { name: 'Export progress' });
  await progress.waitFor();
  await page.mouse.click(6, 8);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  assert.ok(await progress.isVisible());
  await btn('Cancel export').click();
  finishExport();
  await page.getByText('Export cancelled.', { exact: false }).waitFor();
  await btn('Close export').click();
  await page.unroute('**/export');
  await projects.click();
  await btn('New project').click();
  await page.getByLabel('Project name').fill('Second project');
  await btn('Create').click();
  await page.waitForURL(/project=/);
  await saved();
  await btn('Reuse a material').click();
  await page.getByLabel('Search materials').fill('mor');
  await page.locator('.results button').first().click();
  await page.locator('.material img').first().waitFor();
  await saved();
  const next = await page.evaluate(
    async () => await (await fetch('./draft' + location.search)).json(),
  );
  assert.equal(next.publication.assets.length, 1);
  assert.equal(fs.readdirSync(join(dir, 'assets')).length, 2);
  assert.equal(state().publication.slides[0].layout, 'poster');
  const secondUrl = page.url();
  await projects.click();
  await btn('Close projects').click();
  await btn('Layout').click();
  await btn('Background options').click();
  await btn('Print background').click();
  await btn('Paper palette').click();
  await btn('Adjust inks and crop').click();
  await setValue('Background zoom', 162);
  await saved();
  await page.reload();
  await saved();
  await btn('Background options').click();
  assert.equal(
    await btn('Print background').getAttribute('aria-pressed'),
    'true',
  );
  await btn('Adjust inks and crop').click();
  assert.equal(await field('Background zoom value').inputValue(), '162');
  await btn('Use unprinted photo').click();
  await btn('Mono').click();
  await btn('Gradient background').click();
  await page.getByLabel('Animate background').check();
  await btn('Adjust colors and motion').click();
  await setValue('Background cycles', 2);
  await saved();
  const readPaper = async () =>
    (
      await page.evaluate(
        async () =>
          (await (await fetch('./draft' + location.search)).json()).publication
            .slides[0],
      )
    ).backdrop;
  assert.equal((await readPaper()).cycles, 2);
  assert.equal((await readPaper()).animated, true);
  await page.reload();
  await saved();
  await btn('Pause preview').waitFor();
  await btn('Background options').click();
  assert.equal(
    await btn('Gradient background').getAttribute('aria-pressed'),
    'true',
  );
  assert.ok(await page.getByLabel('Animate background').isChecked());
  await btn('Adjust colors and motion').click();
  await selectLayout('Background style', 'halo');
  await saved();
  assert.equal((await readPaper()).style, 'halo');
  await btn('Photo or video').click();
  await page.getByLabel('Search materials').fill('tzu');
  await page.locator('dialog[open] .results button').first().click();
  await btn('Mono').click();
  await saved();
  assert.equal((await readPaper()).effect, 'mono');
  assert.equal(fs.readdirSync(join(dir, 'assets')).length, 2);
  await projects.click();
  await btn('Rename').click();
  await page.getByLabel('Project name').fill('Another project');
  await btn('Rename').click();
  await picker.waitFor({ state: 'hidden' });
  await projects.getByText('Another project').waitFor();
  await saved();
  await projects.click();
  await btn('Duplicate').click();
  await btn('Duplicate').click();
  await page.waitForURL((url) => url.href !== secondUrl);
  await saved();
  await projects.getByText('Another project copy').waitFor();
  await projects.click();
  await search.fill('Another project');
  await picker.locator('.entry').nth(1).waitFor();
  assert.equal(await picker.locator('.entry').count(), 2);
  await picker.locator('.entry').nth(1).click();
  await page.waitForURL(secondUrl);
  await saved();
  await projects.click();
  await picker.getByText(originalTitle, { exact: true }).click();
  await page.waitForURL((url) => !url.searchParams.has('project'));
  await saved();
  assert.deepEqual(state(), savedDraft);
  const sizeMenu = page.locator('summary[aria-label="Canvas size"]');
  const expectSize = async (width, height) => {
    await saved();
    await page.waitForFunction(
      ([w, h]) => {
        const nodes = document.querySelectorAll('.central canvas,.tile canvas');
        return (
          nodes.length >= 2 &&
          [...nodes].every((node) => node.width === w && node.height === h)
        );
      },
      [width, height],
    );
    assert.deepEqual(state().publication.slides, savedDraft.publication.slides);
  };
  await sizeMenu.click();
  await page.keyboard.press('Escape');
  await sizeMenu.click();
  await btn('Story 9:16').click();
  await expectSize(1080, 1920);
  await page.reload();
  await expectSize(1080, 1920);
  await page.locator('summary[aria-label="Save version"]').click();
  await field('Version name').fill('Story copy');
  await btn('Save').click();
  await page.getByText('Version saved', { exact: true }).waitFor();
  await sizeMenu.click();
  await btn('Square 1:1').click();
  await expectSize(1080, 1080);
  await btn('Undo').click();
  await expectSize(1080, 1920);
  await btn('Redo').click();
  await expectSize(1080, 1080);
  await sizeMenu.click();
  await field('Width in pixels').fill('1201');
  assert.equal(await btn('Apply').isDisabled(), true);
  await field('Width in pixels').fill('1200');
  await field('Height in pixels').fill('628');
  await btn('Apply').click();
  await expectSize(1200, 628);
  await btn('Export').click();
  await page
    .getByRole('dialog')
    .getByText(/1200 × 628/)
    .waitFor();
  await btn('Close export').click();
  await page.locator('summary[aria-label="History"]').click();
  await page.getByText('Story copy', { exact: true }).click();
  await expectSize(1080, 1920);
  await sizeMenu.click();
  await btn('Post 4:5').click();
  await expectSize(1080, 1350);
  assert.deepEqual(state().publication, savedDraft.publication);
  assert.deepEqual(errors, []);
  console.log(
    'Verified isolated desk, real material gallery, preview cancellation, typing, canvas controls, reload, cross-project reuse, slow picker dismissal, offline retry, search, favorites, rename, duplication and return.',
  );
} finally {
  await b?.close();
  if (child?.exitCode === null) {
    child.kill('SIGTERM');
    await once(child, 'exit');
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}
