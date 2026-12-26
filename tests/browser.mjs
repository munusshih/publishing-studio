// UI regression against mocked shared storage. Never creates real publications.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { example } from '../src/lib/example.js';
const browser = await chromium.launch({ channel: 'chrome', headless: true }),
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
// Exercise the download fallback on browsers without a native picker.
await page.addInitScript(() => {
  window.showSaveFilePicker = undefined;
});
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
  assert.equal(await page.locator('.tile').count(), 0);
  user = {
    id: 'mock-member',
    name: 'Test member',
    email: 'fixture@example.invalid',
  };
  await page.reload();
  await page.locator('.preview-viewport .template-together').waitFor();
  assert.equal(await page.locator('.tile').count(), 5);
  await page.locator('.tile .template-together').nth(4).waitFor();
  assert.equal(await page.locator('.tile .template-together').count(), 5);
  const saves = page.locator('summary[aria-label="Save and history"]');
  await saves.getByText('Saved to Shared').waitFor();
  const originalRevision = revision;
  const picker = page.getByRole('dialog', { name: 'Projects', exact: true });
  await page.getByRole('button', { name: 'Projects', exact: true }).click();
  await picker.locator('[aria-current="page"]').waitFor();
  await picker.getByText('Shared', { exact: true }).waitFor();
  await picker.getByLabel('Search projects').fill('no match');
  await picker.getByText('No matching projects').waitFor();
  await page.keyboard.press('Escape');
  await picker.waitFor({ state: 'hidden' });
  assert.equal(await page.locator('.tile .template-together').count(), 5);
  await page.getByRole('button', { name: /Slide 2:/ }).click();
  const text = page.getByRole('textbox', {
    name: 'Edit headline on slide',
    exact: true,
  });
  await text.fill('Made together.');
  await text.blur();
  const handle = page.getByRole('button', { name: 'Move headline' });
  await text.hover();
  const position = await handle.boundingBox();
  await page.mouse.move(
    position.x + position.width / 2,
    position.y + position.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    position.x + position.width / 2 + 6,
    position.y + position.height / 2 + 20,
    { steps: 10 },
  );
  await page.mouse.up();
  await page.waitForFunction(
    () =>
      document.querySelector('.preview-viewport [data-editable=headline]')
        ?.style.translate,
  );
  await page.waitForTimeout(120);
  assert.match(await text.getAttribute('style'), /translate/);
  // Simulate an aborted member draft transaction without writing to Shared.
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'drafts')
        throw new DOMException('Full', 'QuotaExceededError');
      return put.apply(this, args);
    };
    window.restoreWrite = () => {
      IDBObjectStore.prototype.put = put;
    };
  });
  await page.getByLabel('Background', { exact: true }).fill('#ffeedd');
  await page.getByLabel('Background', { exact: true }).dispatchEvent('input');
  await page.waitForTimeout(200);
  assert.match(
    await page.locator('.preview-viewport .composition').getAttribute('style'),
    /#ffeedd/,
  );
  const warned = () =>
    page.evaluate(
      () =>
        !window.dispatchEvent(new Event('beforeunload', { cancelable: true })),
    );
  await saves.getByText('Save failed').waitFor();
  assert.equal(await warned(), true);
  await page.evaluate(() => window.restoreWrite());
  await page.getByRole('button', { name: 'Retry save' }).click();
  await saves.getByText('Draft in browser').waitFor();
  assert.equal(await warned(), false);
  assert.equal(revision, originalRevision);
  await saves.click();
  await page.getByRole('button', { name: 'Save to Shared' }).click();
  await saves.getByText('Saved to Shared').waitFor();
  assert.notEqual(revision, originalRevision);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Slide 1:/ }).click();
  await page.waitForFunction(() =>
    document
      .querySelector('.preview-viewport h1')
      ?.textContent.includes('Good work.'),
  );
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
  await page.getByLabel('Slide options', { exact: true }).first().click();
  await page
    .getByRole('button', { name: 'Duplicate slide', exact: true })
    .click();
  assert.equal(await page.locator('.tile').count(), 6);
  await page.locator('summary[aria-label="Slide options"]').click();
  await page.getByRole('button', { name: 'Remove slide…' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Remove' })
    .click();
  assert.equal(await page.locator('.tile').count(), 5);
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
  // Swap between project and media layouts in the same draft.
  await page.getByRole('button', { name: 'Slides', exact: true }).click();
  await page.getByRole('button', { name: 'Carousel', exact: true }).click();
  const panel = (name) =>
    page
      .locator('.right-panel .switcher')
      .getByRole('button', { name, exact: true })
      .click();
  await panel('Materials');
  const mediaFiles = page.locator('.right-panel input[type=file]');
  await mediaFiles.setInputFiles([
    'public/library/coassembly/mor.png',
    'public/library/coassembly/tzu.png',
  ]);
  await page.locator('.material img').nth(1).waitFor();
  await page.getByRole('button', { name: 'Swap materials 1 and 2' }).click();
  await panel('Layout');
  await page.getByRole('button', { name: 'All layouts', exact: true }).click();
  await page.getByRole('button', { name: 'Frame', exact: true }).click();
  await page.getByRole('button', { name: 'Apply layout' }).click();
  await panel('Materials');
  await page.getByText('Hidden in this layout').waitFor();
  await panel('Layout');
  await page.getByRole('button', { name: 'Slideshow', exact: true }).click();
  await page.getByRole('button', { name: 'Apply layout' }).click();
  await panel('Motion');
  const animation = page.getByLabel('Animation', { exact: true });
  assert.deepEqual(
    await animation
      .locator('option')
      .allTextContents()
      .then((labels) => labels.map((s) => s.trim())),
    ['Hard cuts', 'Stepped', 'Still frame'],
  );
  await animation.selectOption('steps');
  await page.getByLabel('Frame rate', { exact: true }).waitFor();
  await page.getByText('More timing options', { exact: true }).click();
  await page.getByLabel('Sequence repeats').selectOption('2');
  await panel('Materials');
  await page.getByText('Shot timing', { exact: false }).first().click();
  await page.getByLabel('Hero shot').check();
  await page.getByLabel('Hold time').selectOption('2');
  await page.getByText('Hero / 4×', { exact: true }).waitFor();
  await panel('Motion');
  await page.getByLabel('Frame rate', { exact: true }).waitFor();
  await page.getByLabel('Slide duration').selectOption('3');
  await panel('Layout');
  const clickButton = (name) =>
    page.getByRole('button', { name, exact: true }).click();
  await clickButton('Background options');
  await clickButton('Paper palette');
  assert.ok(
    Number(await page.getByLabel('Background margin value').inputValue()) > 0,
  );
  await clickButton('Print background');
  await clickButton('Ultramarine palette');
  const sizeMenu = page.locator('summary[aria-label="Canvas size"]');
  await sizeMenu.click();
  await clickButton('Widescreen 16:9');
  const videoSize = (data) =>
    page.evaluate(async (src) => {
      const video = document.createElement('video');
      video.src = 'data:video/mp4;base64,' + src;
      await new Promise((resolve, reject) => {
        video.onloadedmetadata = resolve;
        video.onerror = () => reject(Error('Could not decode MP4'));
      });
      return [video.videoWidth, video.videoHeight];
    }, data.toString('base64'));
  await clickButton('Export');
  const downloadSlide = async (format) => {
    const promise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Selected slide/ }).click();
    const result = await promise;
    assert.ok(result.suggestedFilename().endsWith('.' + format));
    return readFile(await result.path());
  };
  const clip = await downloadSlide('mp4');
  assert.equal(clip.toString('ascii', 4, 8), 'ftyp');
  assert.deepEqual(await videoSize(clip), [1920, 1080]);
  await page.getByRole('dialog').locator('select').selectOption('png');
  const png = await downloadSlide('png');
  assert.equal(png.readUInt32BE(16), 1920);
  assert.equal(png.readUInt32BE(20), 1080);
  const printCorner = await page.evaluate(async (data) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + data;
    await img.decode();
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.drawImage(img, 0, 0);
    return [...ctx.getImageData(12, 12, 1, 1).data];
  }, png.toString('base64'));
  assert.ok(printCorner[2] > printCorner[0] + 50 && printCorner[3] === 255);
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await clickButton('Solid');
  await panel('Layout');
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.locator('.preview-viewport .template-together').waitFor();
  await clickButton('Background options');
  await clickButton('Gradient background');
  await clickButton('Adjust colors and angle');
  await page.getByLabel('Background style').selectOption('rings');
  await sizeMenu.click();
  await clickButton('Story 9:16');
  const paper = page.locator('.preview-viewport .paper-layer');
  await paper.waitFor();
  await clickButton('Export');
  const textClip = await downloadSlide('mp4');
  assert.equal(textClip.toString('ascii', 4, 8), 'ftyp');
  assert.deepEqual(await videoSize(textClip), [1080, 1920]);
  await clickButton('Close dialog');
  await clickButton('Solid');
  await paper.waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Carousel', exact: true }).click();
  await panel('Materials');
  await page.locator('.material img').nth(1).waitFor();
  assert.equal(
    await page.locator('.material strong').first().innerText(),
    'tzu.png',
  );
  const rows = page.locator('.material');
  await rows.first().locator('.handle').dragTo(rows.nth(1), { steps: 12 });
  assert.equal(await rows.first().locator('strong').innerText(), 'mor.png');
  const slides = page.locator('.tile');
  await slides.nth(1).dragTo(slides.nth(3), { steps: 15 });
  assert.equal(await slides.nth(3).getAttribute('aria-pressed'), 'true');
  assert.equal(
    await slides.nth(3).getAttribute('aria-label'),
    'Slide 4: Made together.',
  );
  assert.deepEqual(errors, []);
  console.log(
    'Mocked UI regression: auth gate, actual thumbnails, direct text, scoped appearance, carousel operations, artwork insertion/removal, five-slide export, material swaps, stepped MP4 and PNG.',
  );
} finally {
  await browser.close();
}
