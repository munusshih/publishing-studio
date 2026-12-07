// UI regression against mocked shared storage. Never creates real publications.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { example } from '../src/lib/example.js';
const browser = await chromium.launch({ channel: 'chrome', headless: true }),
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
let user = null,
  source = example(),
  revision = 'a'.repeat(40),
  counter = 0;
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.route('**/api/studio?**', async (route) => {
  const request = route.request(),
    url = new URL(request.url()),
    action = url.searchParams.get('action'),
    body = request.method() === 'POST' ? request.postDataJSON() : null;
  let result,
    status = 200;
  if (action === 'session') result = { user, config: {} };
  else if (!user) {
    status = 401;
    result = { error: 'Sign in required.' };
  } else if (action === 'list') result = [{ ...source, revision }];
  else if (action === 'load') result = { value: source, revision };
  else if (action === 'save') {
    if (body.revision !== revision) {
      status = 409;
      result = { error: 'Newer revision exists.' };
    } else {
      source = structuredClone(body.publication);
      revision = (++counter).toString(16).padStart(40, '0');
      result = { revision };
    }
  } else if (action === 'export')
    result = {
      id: crypto.randomUUID(),
      publicationId: source.id,
      sourceRevision: revision,
      source: structuredClone(source),
      files: body.files.map((_, i) => ({ path: `feed-${i + 1}.jpg` })),
    };
  else if (action === 'history') result = [];
  else result = { ok: true };
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(result),
  });
});
try {
  await page.goto('http://localhost:4321');
  await page.getByRole('button', { name: 'Sign in with Google' }).waitFor();
  assert.equal(await page.locator('.workspace-three').count(), 0);
  user = {
    id: 'mock-member',
    name: 'Test member',
    email: 'fixture@example.invalid',
  };
  await page.reload();
  await page.locator('.preview-viewport .template-together').waitFor();
  assert.equal(await page.locator('.sidebar-slide').count(), 5);
  assert.equal(
    await page.locator('.sidebar-slide .template-together').count(),
    5,
  );
  await page.getByRole('button', { name: /Slide 2:/ }).click();
  const text = page.getByRole('textbox', {
    name: 'Edit headline on slide',
    exact: true,
  });
  await text.fill('Made together.');
  await text.blur();
  await page.getByLabel('Background', { exact: true }).fill('#ffeedd');
  await page.getByLabel('Background', { exact: true }).dispatchEvent('input');
  await page.waitForTimeout(200);
  assert.match(
    await page.locator('.preview-viewport .composition').getAttribute('style'),
    /#ffeedd/,
  );
  await page.getByRole('button', { name: /Slide 1:/ }).click();
  assert.doesNotMatch(
    await page.locator('.preview-viewport .composition').getAttribute('style'),
    /#ffeedd/,
  );
  await page.getByRole('button', { name: 'Whole series', exact: true }).click();
  await page.getByLabel('Theme', { exact: true }).selectOption('berry');
  await page.getByRole('button', { name: /Slide 2:/ }).click();
  await page.waitForTimeout(200);
  assert.equal(
    await page.getByLabel('Theme', { exact: true }).inputValue(),
    'berry',
  );
  await page
    .getByRole('button', { name: 'Duplicate slide', exact: true })
    .click();
  assert.equal(await page.locator('.sidebar-slide').count(), 6);
  await page.getByRole('button', { name: 'Delete slide', exact: true }).click();
  assert.equal(await page.locator('.sidebar-slide').count(), 5);
  await page.getByRole('button', { name: 'Artwork', exact: true }).click();
  await page
    .getByRole('searchbox', { name: 'Search artwork' })
    .fill('walking person');
  const before = await page.locator('.preview-viewport .artwork').count();
  await page
    .getByRole('button', { name: 'Walking person', exact: true })
    .dragTo(page.locator('.preview-viewport'), {
      targetPosition: { x: 180, y: 320 },
    });
  await page.waitForFunction(
    (n) => document.querySelectorAll('.preview-viewport .artwork').length === n,
    before + 1,
  );
  await page
    .getByRole('button', { name: 'Delete selected artwork', exact: true })
    .click();
  await page.waitForFunction(
    (n) => document.querySelectorAll('.preview-viewport .artwork').length === n,
    before,
  );
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: /Entire carousel/ }).click();
  const files = unzipSync(await readFile(await (await downloading).path()));
  assert.equal(Object.keys(files).filter((p) => p.endsWith('.jpg')).length, 5);
  assert.equal('caption.txt' in files, false);
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await mkdir('test-results', { recursive: true });
  await page.screenshot({
    path: 'test-results/workspace-regression.png',
    fullPage: true,
  });
  assert.deepEqual(errors, []);
  console.log(
    'Mocked UI regression: auth gate, actual thumbnails, direct text, scoped appearance, carousel operations, artwork insertion/removal and five-slide export.',
  );
} finally {
  await browser.close();
}
