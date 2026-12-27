// UI regression against mocked shared storage. Never creates real publications.
import { summary } from '../src/lib/catalog.js';
const baseUrl = process.env.STUDIO_TEST_URL || 'http://localhost:4321';
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { socialProject } from '../src/lib/publication.js';
import { example, composeIntroduction } from '../src/lib/example.js';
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
  } else if (action === 'catalog')
    result = [summary(source, revision, user.name)];
  else if (action === 'missing') result = { paths: body.paths };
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
  await page.goto(baseUrl);
  await page.getByRole('button', { name: 'Sign in with Google' }).waitFor();
  assert.equal(await page.locator('.tile').count(), 0);
  user = {
    id: 'mock-member',
    name: 'Test member',
    email: 'fixture@example.invalid',
  };
  // A valid account can arrive before its project. Don't mount controls
  // that need a slide while the library is missing or still retrying.
  await page.route(
    '**/api/studio?action=catalog',
    (route) =>
      route.fulfill({
        status: 503,
        json: { error: 'Library temporarily unavailable.' },
      }),
    { times: 1 },
  );
  await page.reload();
  await page
    .getByText('Library temporarily unavailable.', { exact: true })
    .waitFor();
  assert.equal(
    await page.getByRole('button', { name: 'Export', exact: true }).count(),
    0,
  );
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await page.locator('.preview-viewport .template-together').waitFor();
  assert.equal(await page.locator('.tile').count(), 5);
  await page.locator('.tile .template-together').nth(4).waitFor();
  assert.equal(await page.locator('.tile .template-together').count(), 5);
  const saves = page.locator('summary[aria-label="Share, save and history"]');
  await saves.getByText('Saved to Shared').waitFor();
  const originalRevision = revision;
  const templateFont = page.getByRole('button', {
    name: 'Typeface',
    exact: true,
  });
  const queryFont = page.getByLabel('Search fonts', { exact: true });
  const headlineFont = () =>
    getComputedStyle(
      document.querySelector('.preview-viewport [data-editable=headline]'),
    ).fontFamily;
  const originalFamily = await page.evaluate(headlineFont);
  await templateFont.click();
  await queryFont.fill('fraunces');
  await queryFont.press('ArrowDown');
  await page.waitForFunction(() =>
    getComputedStyle(
      document.querySelector('.preview-viewport [data-editable=headline]'),
    ).fontFamily.includes('SocialFont-fraunces'),
  );
  await queryFont.press('Escape');
  await page.waitForFunction(
    (previous) =>
      getComputedStyle(
        document.querySelector('.preview-viewport [data-editable=headline]'),
      ).fontFamily === previous,
    originalFamily,
  );
  assert.equal(revision, originalRevision);
  const picker = page.getByRole('dialog', { name: 'Projects', exact: true });
  await page.getByRole('button', { name: 'Projects', exact: true }).click();
  await picker.locator('[aria-current="page"]').waitFor();
  await picker.getByRole('button', { name: 'Team', exact: true }).waitFor();
  await picker.getByRole('button', { name: 'Refresh projects' }).waitFor();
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
  const header = page.getByRole('textbox', {
    name: 'Edit runningTitle on slide',
  });
  await header.fill('A different practice');
  await header.blur();
  await page.getByText('Text details', { exact: true }).click();
  await page.getByLabel('Template element').selectOption('runningTitle');
  await page
    .getByRole('button', { name: 'Element outline', exact: true })
    .click();
  await page.waitForFunction(
    () =>
      document.querySelector('.preview-viewport [data-editable=runningTitle]')
        ?.style.webkitTextStroke,
  );
  assert.equal(await header.innerText(), 'A different practice');
  await page.getByText('Text details', { exact: true }).click();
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
  const privateRevision = revision;
  const localDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Entire carousel/ }).click();
  const filesOnly = unzipSync(
    await readFile(await (await localDownload).path()),
  );
  assert.equal('manifest.json' in filesOnly, false);
  assert.equal(revision, privateRevision);
  await page.getByLabel('Save project and carousel files to Shared').check();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: /Entire carousel/ }).click();
  const files = unzipSync(await readFile(await (await downloading).path()));
  assert.equal(Object.keys(files).filter((p) => p.endsWith('.jpg')).length, 5);
  assert.equal('caption.txt' in files, false);
  assert.ok('manifest.json' in files);
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await mkdir('test-results', { recursive: true });
  await page.screenshot({
    path: 'test-results/workspace-regression.png',
    fullPage: true,
  });
  // Swap between project and media layouts in the same draft.
  await page.getByRole('button', { name: 'Slides', exact: true }).click();
  await page.getByRole('button', { name: 'Carousel', exact: true }).click();
  const panel = async (name) => {
    if (name === 'Motion') await panel('Layout');
    await page
      .locator(
        name === 'Motion'
          ? '.right-panel .current-layout'
          : '.right-panel .switcher',
      )
      .getByRole('button', { name, exact: true })
      .click();
  };
  await panel('Media');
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
  await panel('Media');
  await page.getByText('Hidden in this layout').waitFor();
  await panel('Layout');
  await page.getByRole('button', { name: 'Photo edit', exact: true }).click();
  await page
    .getByLabel('Layout style', { exact: true })
    .selectOption('sequence');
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
  await panel('Backdrop');
  const paperColor = () =>
    page.getByLabel('Background', { exact: true }).inputValue();
  const startColor = await paperColor();
  await clickButton('Shuffle background');
  assert.notEqual(await paperColor(), startColor);
  await clickButton('Restore original background');
  assert.equal(await paperColor(), startColor);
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
  await page.getByLabel(/Selected slide format/).selectOption('png');
  // Batch preferences persist with this slide and do not change a single download.
  const batch = page
    .getByRole('dialog')
    .locator('summary')
    .filter({ hasText: /in batch/ });
  await batch.click();
  await page.getByLabel('Slide output').selectOption('mp4');
  assert.equal(
    await page.getByLabel(/Selected slide format/).inputValue(),
    'png',
  );
  await page.getByLabel('Slide output').selectOption('png');
  await page.getByRole('button', { name: /Use current frame/ }).click();
  await page.getByLabel('Slide output').selectOption('auto');
  await batch.click();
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
  await panel('Type');
  await page.getByText('Text-only layouts', { exact: true }).click();
  await page
    .getByRole('button', { name: 'Text template', exact: true })
    .click();
  await page.locator('.preview-viewport .template-together').waitFor();
  await clickButton('Background options');
  const legacyBase = await paperColor();
  await clickButton('Shuffle background');
  assert.notEqual(await paperColor(), legacyBase);
  await clickButton('Restore original background');
  assert.equal(await paperColor(), legacyBase);
  await clickButton('Gradient background');
  await clickButton('Rings background');
  assert.equal(await page.getByLabel('Animate background').isChecked(), true);
  await clickButton('Shuffle background');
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
  await panel('Media');
  await page.locator('.material img').nth(1).waitFor();
  assert.equal(
    await page.locator('.material strong').first().innerText(),
    'tzu.png',
  );
  const rows = page.locator('.material');
  await rows.first().locator('.handle').dragTo(rows.nth(1), { steps: 12 });
  assert.equal(await rows.first().locator('strong').innerText(), 'mor.png');
  // Kinetic layouts have no image frames. Export the actual moving text.
  await panel('Layout');
  assert.equal(
    await page.getByRole('button', { name: 'Split type', exact: true }).count(),
    0,
  );
  await panel('Type');
  await page.getByText('Text-only layouts', { exact: true }).click();
  await clickButton('Split type');
  await clickButton('Apply layout');
  await clickButton('Edit card 1');
  const card = page.getByLabel('Text card on canvas');
  await card.fill('一起');
  await card.press('Enter');
  await clickButton('All cards');
  await clickButton('Text both');
  await page.getByLabel('Text stroke color', { exact: true }).fill('#00ff00');
  await page.getByLabel('Text stroke width value').fill('16');
  await page.getByLabel('Text stroke width value').press('Enter');
  assert.equal(
    await page.getByLabel('Text stroke color hex').inputValue(),
    '#00FF00',
  );
  await clickButton('Sequence');
  await animation.selectOption('linear');
  await page.getByLabel('Slide duration').selectOption('3');
  await clickButton('Export');
  const kinetic = await downloadSlide('mp4');
  assert.deepEqual(await videoSize(kinetic), [1080, 1920]);
  await page.evaluate(async (src) => {
    const video = document.createElement('video');
    video.src = 'data:video/mp4;base64,' + src;
    await new Promise((ok, fail) => {
      video.onloadeddata = ok;
      video.onerror = fail;
    });
    if (Math.abs(video.duration - 3) > 0.1) throw Error('Wrong type duration');
    const c = document.createElement('canvas');
    c.width = video.videoWidth;
    c.height = video.videoHeight;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    const sample = () => {
      ctx.drawImage(video, 0, 0);
      return ctx.getImageData(0, 300, c.width, c.height - 600).data;
    };
    // Chrome may have the dimensions before it has a frame ready to draw.
    video.currentTime = 0.04;
    await new Promise((ok) => (video.onseeked = ok));
    const first = sample();
    if (
      !first.some(
        (v, i) =>
          i % 4 === 1 && v > 160 && first[i - 1] < 100 && first[i + 1] < 100,
      )
    )
      throw Error('Custom stroke missing in exported video');
    video.currentTime = 0.68;
    await new Promise((ok) => {
      video.onseeked = ok;
    });
    const second = sample();
    if (!first.some((v, i) => Math.abs(v - second[i]) > 80))
      throw Error('Type did not move');
  }, kinetic.toString('base64'));
  await clickButton('Close dialog');
  await panel('Layout');
  await clickButton('Carousel');
  await clickButton('Apply layout');
  await panel('Media');
  assert.equal(await rows.first().locator('strong').innerText(), 'mor.png');
  const slides = page.locator('.tile');
  await slides.nth(1).dragTo(slides.nth(3), { steps: 15 });
  assert.equal(await slides.nth(3).getAttribute('aria-pressed'), 'true');
  assert.equal(
    await slides.nth(3).getAttribute('aria-label'),
    'Slide 4: Made together.',
  );
  // Replacing the old example should preserve its unsynced browser draft.
  const beforeRecovery = source.id;
  source = composeIntroduction(example());
  source.slides.push(socialProject('Blank', 1).slides[0]);
  assert.equal(source.id, beforeRecovery);
  revision = 'f'.repeat(40);
  await saves.getByText('Draft in browser').waitFor();
  await page.reload();
  await page.locator('.central canvas').first().waitFor();
  await saves.getByText('Saved to Shared').waitFor();
  await clickButton('Projects');
  await picker
    .getByText(/\(recovered\)/)
    .first()
    .waitFor();
  await page.keyboard.press('Escape');
  await slides.nth(1).click();
  await panel('Layout');
  await clickButton('Edit text cards');
  await clickButton('Edit card 1');
  assert.equal(await card.inputValue(), 'Brand\nidentity');
  await card.fill('Fresh type');
  await card.press('Enter');
  await clickButton('Text outline');
  await page.getByText('Labels', { exact: true }).click();
  await clickButton('Counter');
  await clickButton('Edit counter');
  await page.getByLabel('Counter on canvas').fill('Fig. 1');
  await page.getByLabel('Counter on canvas').press('Enter');
  await clickButton('Show total');
  await clickButton('Hide total');
  await reproduceWordRoll(page, slides, clickButton);
  await saves.getByText('Draft in browser').waitFor();
  await saves.click();
  await clickButton('Save to Shared');
  await saves.getByText('Saved to Shared').waitFor();
  assert.equal(source.slides[1].textCards[0], 'Fresh type');
  assert.equal(source.slides[1].lettering.card0.mode, 'outline');
  assert.equal(source.slides[1].lettering.counter.text, 'Fig. 1');
  assert.equal(source.slides[1].layoutOptions.splitType.total, 1);
  await page.reload();
  await page.locator('.central canvas').first().waitFor();
  assert.equal(await page.locator('.template-together').count(), 0);
  await clickButton('Projects');
  await picker
    .getByText(/\(recovered\)/)
    .first()
    .waitFor();
  assert.equal(await picker.getByText(/\(recovered\)/).count(), 1);
  await picker
    .getByText(/\(recovered\)/)
    .first()
    .click();
  await picker.waitFor({ state: 'hidden' });
  assert.equal(
    await slides.nth(3).getAttribute('aria-label'),
    'Slide 4: Made together.',
  );
  await saves.getByText('Draft in browser').waitFor();
  const recoveredLink = page.url();
  assert.ok(new URL(recoveredLink).searchParams.has('draft'));
  // A link to an unrelated collection must leave the previous browser draft
  // available. Reload the final slide, then check the draft in Projects.
  const studies = socialProject('Large collection', 91);
  studies.slides[90].alt = 'A moving sequence';
  source = studies;
  await page.goto(baseUrl + '/?project=' + studies.id.slice(0, 8) + '#91');
  await saves.getByText('Saved to Shared').waitFor();
  await page
    .getByRole('button', { name: 'Slide 91: A moving sequence', exact: true })
    .waitFor();
  assert.equal(await slides.count(), 91);
  assert.equal(await slides.last().getAttribute('aria-pressed'), 'true');
  await slides.nth(50).click();
  await page.reload();
  await saves.getByText('Saved to Shared').waitFor();
  assert.equal(await slides.nth(50).getAttribute('aria-pressed'), 'true');
  await clickButton('Projects');
  await picker
    .getByText(/\(recovered\)/)
    .first()
    .waitFor();
  await page.keyboard.press('Escape');
  await page.goto(recoveredLink);
  await saves.getByText('Draft in browser').waitFor();
  assert.equal(await slides.count(), 5);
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

// Build the example again from a fresh slide using only visible controls.
async function reproduceWordRoll(page, slides, click) {
  const field = (name) => page.getByLabel(name, { exact: true });
  const set = async (name, value) => {
    await field(name).fill(value);
    await field(name).press('Enter');
  };
  const canvas = page.locator('.central canvas').first();
  async function sample() {
    const frames = [];
    const pause = page.getByRole('button', { name: 'Pause preview' });
    if (await pause.isVisible()) await pause.click();
    for (const t of [0, 1.8, 5.8]) {
      await field('Preview time').fill(String(t));
      // The player seeks on the next animation frame.
      frames.push(
        await canvas.evaluate(async (c) => {
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
          return c.toDataURL();
        }),
      );
    }
    return frames;
  }
  await slides.nth(4).click();
  await field('Preview time').waitFor();
  const original = await sample();
  await slides.nth(5).click();
  await click('Type');
  await page.getByText('Text-only layouts', { exact: true }).click();
  await click('Word roll');
  await click('Apply layout');

  await click('Remove card 5');
  await click('Remove card 4');
  const words = ['A project?', 'A question?', 'A small spark?'];
  for (const [i, text] of words.entries()) {
    await click('Edit card ' + (i + 1));
    await set('Text card on canvas', text);
  }
  await click('All cards');
  // Release the widths inherited from the original project title.
  await click('Auto-fit all cards');
  await click('Text fill');
  await set('Text color hex', '#191912');
  await set('Text size value', '93');
  const position = page
    .locator('.controls summary')
    .filter({ hasText: /^Position$/ });
  await position.click();
  await set('Cards Y', '-31');
  for (const [text, x, y, size, face] of [
    ['CoAssembly', -390, -604, 25],
    ['hi@coassembly.work', 0, 520, 64, 'serif'],
  ]) {
    await click('Add text');
    await set('Text layer on canvas', text);
    await set('Layer size value', String(size));
    if (!(await field('Layer X').isVisible())) await position.click();
    await set('Layer X', String(x));
    await set('Layer Y', String(y));
    if (face) {
      await click('Layer typeface');
      await field('Search fonts').fill('serif italic');
      await field('Search fonts').press('Enter');
    }
  }
  await click('Sequence');
  await field('Visible rows').selectOption('2');
  await set('Row height value', '20');
  await click('Backdrop');
  await field('Background').fill('#ff6035');
  const remake = await sample();
  // Canvas antialiasing can round the edge of a letter differently.
  const difference = await page.evaluate(
    async ([a, b]) => {
      const read = async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, img.width, img.height).data;
      };
      return Promise.all(
        a.map(async (src, i) => {
          const x = await read(src),
            y = await read(b[i]);
          return x.reduce((n, v, j) => n + Number(Math.abs(v - y[j]) > 2), 0);
        }),
      );
    },
    [original, remake],
  );
  assert.deepEqual(difference, [0, 0, 0]);
}
