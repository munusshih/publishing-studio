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
  for (const name of Object.values(motionNames)) {
    await btn(name).click();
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
  await setValue('Angle', 43);
  await btn('Cancel').click();
  assert.deepEqual(state(), before);
  await btn('Orbit 3D').click();
  await setValue('Angle', 57);
  await field('Rotation').selectOption('1');
  await btn('Apply layout').click();
  await setValue('Spacing', 108);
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
  await btn('Projects').click();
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
  assert.deepEqual(errors, []);
  console.log(
    'Verified isolated desk, real material gallery, preview cancellation, typing, canvas controls, reload and cross-project reuse.',
  );
} finally {
  await b?.close();
  if (child?.exitCode === null) {
    child.kill('SIGTERM');
    await once(child, 'exit');
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}
