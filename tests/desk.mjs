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
  await btn('Poster').click();
  await btn('Apply layout').click();
  await page.getByLabel('Motion title').fill('A day in the studio');
  await saved();
  assert.equal(state().publication.slides[0].motionText, 'A day in the studio');
  await btn('Toggle slides').click();
  await btn('Toggle controls').click();
  assert.equal(await page.locator('.rail').isVisible(), false);
  await page.locator('.central canvas').click({ position: { x: 90, y: 15 } });
  assert.equal(await page.locator('.controls').isVisible(), true);
  await page.reload();
  await saved();
  assert.equal(
    await page.getByLabel('Motion title').inputValue(),
    'A day in the studio',
  );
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
