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
  const saves = page.locator('summary[aria-label="Save and history"]');
  const saved = () => saves.getByText(/^Autosaved( on Mac)?$/).waitFor();
  const state = () => JSON.parse(fs.readFileSync(join(dir, 'project.json')));
  assert.deepEqual(await (await fetch(url + 'ready')).json(), { ready: true });
  assert.equal((await fetch(url + 'fonts', { method: 'POST' })).status, 403);
  assert.equal(
    (await fetch(url + 'reveal-project', { method: 'POST' })).status,
    403,
  );
  assert.equal(
    (
      await fetch(url + 'reveal-project?project=bad', {
        method: 'POST',
        headers: { Origin: new URL(url).origin },
      })
    ).status,
    404,
  );
  await page.goto(url);
  await saved();
  // Inspect Finder requests without opening a native window during the suite.
  const reveals = [];
  await page.route('**/reveal-project*', async (route) => {
    const request = route.request();
    reveals.push([request.method(), new URL(request.url()).search]);
    await route.fulfill({ json: { ok: true } });
  });
  const reveal = async () => {
    await saves.click();
    await btn('Show in Finder').click();
    await btn('Show in Finder').waitFor({ state: 'hidden' });
    assert.deepEqual(reveals.at(-1), [
      'POST',
      await page.evaluate(() =>
        document.querySelector('meta[name=social-project]')?.content
          ? '?project=' +
            document.querySelector('meta[name=social-project]').content
          : '',
      ),
    ]);
  };
  await reveal();
  await page.locator('.controls input[type=file]').setInputFiles(files);
  await page.locator('.material img').nth(1).waitFor();
  await saved();
  const before = state();
  assert.equal(before.publication.assets.length, 2);
  // Compare roles across tools so a panel-specific rule cannot silently
  // replace the shared selected state, action scale or disclosure affordance.
  const appearance = (locator, ...keys) =>
    locator.evaluate(
      (el, props) => {
        const css = getComputedStyle(el);
        return props.map((key) => css[key]);
      },
      [
        'fontSize',
        'fontWeight',
        'color',
        'backgroundColor',
        'boxShadow',
        ...keys,
      ],
    );
  const disclosure = async (name) => {
    const row = page
      .locator('.controls summary')
      .filter({ hasText: name })
      .first();
    assert.ok(await row.locator('svg').isVisible());
    return appearance(row, 'height');
  };
  const addStyle = await appearance(btn('Add material'), 'height');
  const selectedStyle = await appearance(page.locator('.material.active'));
  const cropStyle = await appearance(
    page.locator('.fit [aria-pressed=true]'),
    'height',
    'borderColor',
  );
  const extraStyle = await disclosure('Fine-tune position');
  await btn('Layout').click();
  const selectLayout = (name, value) =>
    page.getByLabel(name, { exact: true }).selectOption(value);
  assert.equal(await page.locator('.card').count(), 6);
  for (const selector of [
    '.card canvas',
    '.tile .thumbnail',
    '.central .media-player',
  ]) {
    assert.equal(
      await page
        .locator(selector)
        .first()
        .evaluate((node) => getComputedStyle(node).outlineStyle),
      'solid',
      selector,
    );
  }
  await btn('Carousel').click();
  await saves.getByText('Preview only').waitFor();
  assert.equal(await page.getByLabel('Direction', { exact: true }).count(), 0);
  if (!(await btn('Motion').isVisible())) await btn('Layout').click();
  await btn('Motion').click();
  await selectLayout('Direction', '3');
  assert.equal(
    await page.getByLabel('Direction', { exact: true }).inputValue(),
    '3',
  );
  await btn('Layout').click();
  await selectLayout('Layout style', 'strip');
  await btn('Cancel').click();
  await btn('All layouts').click();
  assert.equal(await page.locator('.card').count(), 63);
  const tile = btn('Carousel').locator('canvas.ready');
  await tile.scrollIntoViewIfNeeded();
  const poster = await tile.evaluate((node) => node.toDataURL());
  await page.waitForFunction(
    ([canvas, before]) => canvas.toDataURL() !== before,
    [await tile.elementHandle(), poster],
    { timeout: 7000 },
  );
  await btn('3D gallery').click();
  if (!(await btn('Motion').isVisible())) await btn('Layout').click();
  await btn('Motion').click();
  await selectLayout('Direction', '2');
  await btn('Layout').click();
  await selectLayout('Layout style', 'reel');
  await selectLayout('Layout style', 'gallery');
  if (!(await btn('Motion').isVisible())) await btn('Layout').click();
  await btn('Motion').click();
  assert.equal(
    await page.getByLabel('Direction', { exact: true }).inputValue(),
    '2',
  );
  await btn('Layout').click();
  for (const name of Object.values(motionNames)) {
    if (name === 'Split shift') {
      await btn('Panels').click();
      await selectLayout('Layout style', 'slices');
    } else if (name === 'Window') {
      await btn('Reveal').click();
      await selectLayout('Layout style', 'iris');
    } else await btn(name).click();
    await btn('Apply layout').waitFor();
  }
  await btn('Cancel').click();
  assert.deepEqual(state(), before);
  const field = (name) => page.getByLabel(name, { exact: true });
  const expand = async (label) => {
    const section = page
      .locator('.controls details')
      .filter({ has: page.getByText(label, { exact: true }) })
      .last();
    if (!(await section.evaluate((el) => el.open)))
      await section.locator('summary').first().click();
  };
  const canvas = page.locator('.central canvas').first();
  const pixels = () => canvas.evaluate((c) => c.toDataURL());
  async function pauseAtStart() {
    await field('Preview time').waitFor();
    await field('Preview time').fill('0');
    await btn('Play preview').waitFor();
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
  }
  const setValue = async (name, value) => {
    const input = field(name + ' value');
    await input.fill(String(value));
    await input.press('Enter');
  };
  await btn('Orbit 3D').click();
  await btn('Backdrop').click();
  const shuffle = () => btn('Shuffle background').click();
  const restorePaper = () => btn('Restore original background').click();
  const solid = field('Background');
  const firstColor = await solid.inputValue();
  const tried = new Set([firstColor]);
  for (let i = 0; i < 4; i++) {
    await shuffle();
    tried.add(await solid.inputValue());
  }
  assert.equal(tried.size, 5);
  await restorePaper();
  assert.equal(await solid.inputValue(), firstColor);
  await btn('Print background').click();
  await page
    .locator('.controls summary')
    .filter({ hasText: 'Adjust inks and crop' })
    .click();
  await setValue('Background zoom', 156);
  const inks = () =>
    Promise.all([1, 2].map((i) => field('Background color ' + i).inputValue()));
  const originalInks = await inks();
  await shuffle();
  assert.notDeepEqual(await inks(), originalInks);
  assert.equal(await field('Background zoom value').inputValue(), '156');
  await restorePaper();
  assert.deepEqual(await inks(), originalInks);
  await btn('Swap colors').click();
  await page
    .locator('.controls summary')
    .filter({ hasText: 'Adjust inks and crop' })
    .click();
  await setValue('Background margin', 64);
  await btn('Layout').click();
  await setValue('Angle', 43);
  if (!(await btn('Motion').isVisible())) await btn('Layout').click();
  await btn('Motion').click();
  await field('Slide duration').selectOption('6');
  await page.getByText('Shot timing', { exact: false }).first().click();
  await field('Shot').selectOption('1');
  await field('Hero shot').check();
  await btn('Cancel').click();
  assert.deepEqual(state(), before);
  await btn('Orbit 3D').click();
  await setValue('Angle', 57);
  if (!(await btn('Motion').isVisible())) await btn('Layout').click();
  await btn('Motion').click();
  await field('Rotation').selectOption('1');
  await btn('Layout').click();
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
  await btn('Type').click();
  assert.equal(await btn('Word roll').isVisible(), false);
  assert.equal(await page.locator('.controls .card canvas').count(), 0);
  await btn('Title at top').click();
  await field('Motion title').fill('Opening');
  await field('Motion title').press('Enter');
  await saved();
  assert.deepEqual(await appearance(btn('Add text'), 'height'), addStyle);
  assert.deepEqual(
    await appearance(page.locator('.controls .row.active')),
    selectedStyle,
  );
  assert.deepEqual(
    await appearance(btn('Text fill'), 'height', 'borderColor'),
    cropStyle,
  );
  assert.deepEqual(await disclosure('Position'), extraStyle);
  assert.equal(state().publication.slides[0].layoutOptions.orbit.titleY, -460);
  await btn('Title at bottom').click();
  await saved();
  assert.equal(state().publication.slides[0].layoutOptions.orbit.titleY, 460);
  const typeMotion = field('Type motion');
  assert.deepEqual(
    await typeMotion
      .locator('option')
      .evaluateAll((list) => list.map((o) => o.value)),
    ['none', 'in', 'out', 'reveal'],
  );
  await typeMotion.selectOption('reveal');
  await saved();
  assert.equal(
    state().publication.slides[0].lettering.title.typeMotion,
    'reveal',
  );
  assert.equal(state().publication.slides[0].typeMotion, undefined);
  await typeMotion.selectOption('none');
  await saved();
  if (!(await btn('Motion').isVisible())) await btn('Layout').click();
  await btn('Motion').click();
  assert.equal(await typeMotion.count(), 0);
  assert.equal(await field('Rotation').inputValue(), '1');
  await btn('Reset movement').click();
  await saved();
  assert.equal(state().publication.slides[0].layoutOptions.orbit.titleY, 460);
  assert.equal(state().publication.slides[0].layoutOptions.orbit.angle, 57);
  await btn('Layout').click();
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
  assert.equal(await field('Photo for caption').count(), 0);
  await btn('Edit photo text').click();
  await field('Photo for caption').waitFor();
  assert.equal(
    await btn('Edit photo text').getAttribute('aria-pressed'),
    'true',
  );
  const caption = field('Photo text on canvas');
  await caption.fill('一起看展');
  await caption.press('Enter');
  await typeMotion.selectOption('out');
  await saved();
  assert.equal(state().publication.slides[0].materials[0].labelMotion, 'out');
  assert.equal(
    state().publication.slides[0].materials[1].labelMotion,
    undefined,
  );
  assert.equal(
    state().publication.slides[0].lettering.title.typeMotion,
    'none',
  );
  await saved();
  assert.equal(state().publication.slides[0].materials[0].label, '一起看展');
  const handles = () =>
    page.locator('.panels button').evaluateAll((nodes) =>
      nodes.map((node) => {
        const { x, y } = node.getBoundingClientRect();
        return [x, y];
      }),
    );
  const openHandles = await handles();
  await btn('Toggle slides').click();
  assert.deepEqual(await handles(), openHandles);
  await btn('Toggle controls').click();
  assert.deepEqual(await handles(), openHandles);
  assert.equal(await page.locator('.panels span:visible').count(), 2);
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
  // Try the lettering without overwriting the previous title, photos or crop.
  await btn('Media').click();
  // A rapid crop gesture on a paused preview should paint in place, keep
  // its playhead and undo as a single edit with an independent snapshot.
  await field('Preview time').fill('1.2');
  await btn('Play preview').waitFor();
  const heldTime = await field('Preview time').inputValue();
  const initialZoom = await field('Zoom').inputValue();
  await field('Zoom').evaluate((range) => {
    for (let n = 110; n <= 140; n++) {
      range.value = String(n);
      range.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  await saved();
  assert.ok(await btn('Play preview').isVisible());
  assert.equal(await field('Preview time').inputValue(), heldTime);
  assert.equal(state().publication.slides[0].materials[0].zoom, 1.4);
  await btn('Undo').click();
  await saved();
  assert.equal(await field('Zoom').inputValue(), initialZoom);
  await btn('Redo').click();
  await saved();
  assert.equal(await field('Zoom').inputValue(), '140');
  await field('Crop position').selectOption('Top right');
  await saved();
  const cropped = state().publication.slides[0].materials;
  assert.equal(cropped[0].x, 1);
  assert.equal(cropped[0].y, 0);
  await btn('Layout').click();
  assert.equal(await page.locator('.controls .looks').count(), 0);
  assert.equal(await btn('Word roll').count(), 0);
  await btn('Text-only layouts').click();
  assert.equal(await page.locator('.type-picker .card').count(), 3);
  await btn('Word roll').click();
  await btn('Cancel').click();
  assert.equal(await btn('Type').getAttribute('aria-pressed'), 'true');
  for (const name of ['Word roll', 'Split type', 'Type loop']) {
    if (!(await btn(name).isVisible())) await btn('Text-only layouts').click();
    await btn(name).click();
    assert.equal(await btn('Type').getAttribute('aria-pressed'), 'true');
    await btn('Apply layout').click();
    await pauseAtStart();
    const beforeEdit = await pixels();
    await btn('Edit card 1').click();
    const card = field('Text card on canvas');
    await card.waitFor();
    assert.ok(
      beforeEdit === (await pixels()),
      name + ' changed the rendered frame on focus',
    );
    await card.fill('一起');
    await page.locator('.text-selection.caret').first().waitFor();
    const edited = await pixels();
    await card.press('Enter');
    assert.ok(edited === (await pixels()), name + ' changed on commit');
    if (name === 'Word roll') {
      await btn('Text outline').click();
      await field('Text stroke width value').fill('9');
      await field('Text stroke width value').press('Enter');
      assert.equal(await field('Card X').count(), 0);
      await expand('Position');
      await field('Card X').fill('-32');
      await field('Card X').press('Enter');
    }
    if (name === 'Split type') {
      assert.equal(await btn('Total').count(), 0);
      await expand('Labels');
      await btn('Total').click();
      await btn('Edit total').click();
      await field('Total on canvas').fill('End');
      await field('Total on canvas').press('Enter');
      assert.equal(await btn('Show counter').count(), 1);
      await btn('Layout').click();
      assert.equal(await btn('Motion').count(), 0);
      await expand('Line');
      await field('Show line').check();
      await field('Show line').uncheck();
    }
    await btn('Type').click();
    await btn('Sequence').click();
    assert.ok(await field('Card direction').isVisible());
    assert.ok(await field('Slide duration').isVisible());
    const arrangement = {
      'Word roll': 'Row height value',
      'Split type': 'Slices value',
      'Type loop': 'Rows value',
    };
    assert.ok(await field(arrangement[name]).isVisible());
    await btn('Sequence').click();
  }
  await btn('Add card').click();
  await field('Text card on canvas').fill('Studio');
  await field('Text card on canvas').press('Enter');
  await typeMotion.selectOption('out');
  await btn('All cards').click();
  assert.equal(await typeMotion.inputValue(), 'mixed');
  await btn('Sequence').click();
  await field('Card direction').selectOption('1');
  await btn('Sequence').click();
  await btn('Reorder card 1').press('ArrowDown');
  assert(
    await btn('Reorder card 2').evaluate((el) => el === document.activeElement),
  );
  await btn('Remove card 1').click();
  const layer = field('Text layer on canvas');
  for (const label of ['Open studio', '18:30']) {
    await btn('Add text').click();
    await layer.fill(label);
    await layer.press('Enter');
  }
  await typeMotion.selectOption('out');
  await btn('Reorder layer 1').dragTo(btn('Reorder layer 2'));
  await saved();
  assert.deepEqual(
    state().publication.slides[0].textLayers.map((t) => t.text),
    ['18:30', 'Open studio'],
  );
  assert.equal(state().publication.slides[0].textLayers[0].typeMotion, 'out');
  assert.equal(await typeMotion.inputValue(), 'none');
  await btn('Reorder layer 1').press('ArrowDown');
  await saved();
  assert.deepEqual(
    state().publication.slides[0].textLayers.map((t) => t.text),
    ['Open studio', '18:30'],
  );
  assert.equal(await typeMotion.inputValue(), 'out');
  assert.equal(await field('Typeface').count(), 0);
  const fontSearch = field('Search fonts');
  const initialFont = await btn('Layer typeface').innerText();
  await btn('Layer typeface').click();
  await field('Font collection').selectOption('Open source');
  await fontSearch.fill('Newsreader Italic');
  await btn('Newsreader Italic').waitFor();
  await fontSearch.fill('Fraunces Italic');
  await fontSearch.press('ArrowDown');
  await btn('Favorite Fraunces Italic').click();
  await fontSearch.press('Escape');
  assert.equal(await btn('Layer typeface').innerText(), initialFont);
  await btn('Layer typeface').click();
  await field('Font collection').selectOption('Favorites');
  assert.equal(await btn('Fraunces Italic').count(), 1);
  // Browsing installed names must never register every face it passes.
  await field('Font collection').selectOption('All fonts');
  await page.route('**/fonts', (route) =>
    route.fulfill({
      json: [
        ...Array.from({ length: 5000 }, (_, i) => ({
          family: 'Catalog ' + String(i).padStart(4, '0'),
          postscriptName: 'Missing' + i,
          style: 'Regular',
        })),
        { family: 'Zulu', postscriptName: 'HelveticaNeue-Bold', style: 'Bold' },
      ],
    }),
  );
  const registered = () =>
    [...document.fonts].filter((f) => f.family.startsWith('SocialLocal-'))
      .length;
  const count = await page.evaluate(registered);
  await btn('Find fonts on this Mac').click();
  await btn('Refresh installed fonts').waitFor();
  assert.equal(await field('Font collection').inputValue(), 'Installed');
  await page
    .locator('div.picker .list')
    .evaluate((el) => (el.scrollTop = el.scrollHeight));
  await btn('Zulu Bold').waitFor();
  assert.ok((await page.locator('div.picker .item').count()) <= 20);
  // The list itself shows real samples without having to hover or commit.
  await page.waitForFunction(() =>
    [...document.querySelectorAll('div.picker .sample')].some(
      (n) =>
        n.textContent === 'Aa' &&
        n.style.fontFamily.includes('HelveticaNeue-Bold'),
    ),
  );
  assert.equal(await page.evaluate(registered), count + 1);
  await fontSearch.fill('catalog 4');
  await page.waitForFunction(
    (n) =>
      [...document.fonts].filter((f) => f.family.startsWith('SocialLocal-'))
        .length === n,
    count,
  );
  await fontSearch.fill('zulu bold');
  await fontSearch.press('ArrowDown');
  await page.waitForFunction(
    (n) =>
      [...document.fonts].filter((f) => f.family.startsWith('SocialLocal-'))
        .length ===
      n + 1,
    count,
  );
  await fontSearch.press('Escape');
  assert.equal(await page.evaluate(registered), count);
  assert.equal(await btn('Layer typeface').innerText(), initialFont);
  await btn('Layer typeface').click();
  await fontSearch.fill('catalog 4999');
  await fontSearch.press('Enter');
  await page.locator('div.picker [role=alert]').waitFor();
  assert.equal(await btn('Layer typeface').innerText(), initialFont);
  await field('Font collection').selectOption('All fonts');
  await fontSearch.fill('serif italic');
  await fontSearch.press('Enter');
  await btn('Layer both').click();
  await field('Layer stroke color hex').fill('#1030FF');
  await field('Layer stroke color hex').press('Enter');
  await saved();
  const typed = state().publication.slides[0];
  assert.deepEqual(typed.materials, cropped);
  assert.equal(typed.textCards[0], '一起');
  assert.deepEqual(typed.lettering.card0, {
    mode: 'outline',
    weight: 9,
    x: -32,
  });
  assert.equal(typed.lettering.total.text, 'End');
  assert.equal(typed.layoutOptions.splitType.rule, 1);
  assert.equal(typed.textLayers[1].typeMotion, 'out');
  assert.equal(typed.textLayers[1].mode, 'both');
  assert.equal(typed.textLayers[1].stroke, '#1030ff');
  assert.equal(typed.textCards.at(-1), 'Studio');
  assert.equal(
    typed.lettering['card' + (typed.textCards.length - 1)].typeMotion,
    'out',
  );
  assert.equal(typed.layoutOptions.typeLoop.direction, 1);
  assert.deepEqual(
    typed.textLayers.map((l) => l.text),
    ['Open studio', '18:30'],
  );
  assert.equal(typed.textLayers[1].typeface, 'serif');
  await page.reload();
  await saved();
  await btn('Type').click();
  await btn('Edit card 1').click();
  await field('Text card on canvas').press('Enter');
  assert.equal(await field('Text stroke width value').inputValue(), '9');
  assert.equal(await btn('Text outline').getAttribute('aria-pressed'), 'true');
  await pauseAtStart();
  const firstLayer = await pixels();
  await btn('Edit text layer 1').click();
  assert.equal(await layer.inputValue(), 'Open studio');
  assert.equal(await typeMotion.inputValue(), 'none');
  assert.ok(firstLayer === (await pixels()), 'layer changed on focus');
  await layer.fill('New text');
  await layer.press('Escape');
  await saved();
  assert.ok(
    firstLayer === (await pixels()),
    'Escape failed to restore the original layer',
  );
  assert.equal(state().publication.slides[0].textLayers[0].text, 'Open studio');
  const startY = 0.5 + typed.textLayers[0].y / 1350;
  await point(0.5, startY);
  await page.mouse.down();
  await point(0.6, startY + 0.1);
  await page.mouse.up();
  await saved();
  assert.ok(state().publication.slides[0].textLayers[0].x > 60);
  await btn('Layout').click();
  if (!(await btn('Poster').isVisible())) await btn('All layouts').click();
  await btn('Poster').click();
  await btn('Apply layout').click();
  await saved();
  assert.deepEqual(state().publication.slides[0].materials, cropped);
  assert.equal(state().publication.slides[0].motionText, 'A day in the studio');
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
  await btn('Media').click();
  for (const trigger of ['Website', 'Reuse a material', 'Export']) {
    await btn(trigger).click();
    assert.ok(await fits(), trigger);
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
  const shared = page.getByRole('link', { name: 'Open Shared in a new tab' });
  assert.equal(
    await shared.getAttribute('href'),
    'https://social.coassembly.work/',
  );
  assert.equal(await shared.getAttribute('rel'), 'noopener noreferrer');
  await btn('New project').click();
  await page.getByLabel('Project name').fill('Second project');
  await btn('Create').click();
  await page.waitForURL(/\/desk\/[a-f0-9]{8}#/);
  await page.reload();
  await saved();
  await reveal();
  await btn('Reuse a material').click();
  await page.getByLabel('Search materials').fill('mor');
  await page.locator('.results button').first().click();
  await page.locator('.material img').first().waitFor();
  await saved();
  const next = await page.evaluate(
    async () =>
      await (
        await fetch(
          './draft?project=' +
            document.querySelector('meta[name=social-project]').content,
        )
      ).json(),
  );
  assert.equal(next.publication.assets.length, 1);
  assert.equal(fs.readdirSync(join(dir, 'assets')).length, 2);
  assert.equal(state().publication.slides[0].layout, 'poster');
  const secondUrl = page.url();
  await projects.click();
  await btn('Close projects').click();
  await btn('Layout').click();
  await btn('Backdrop').click();
  await btn('Print background').click();
  await btn('Paper palette').click();
  const screens = page.getByRole('group', { name: 'Print screen' });
  assert.equal(await screens.getByRole('button').count(), 13);
  await screens.getByRole('button', { name: 'Engrave' }).click();
  await setValue('Screen size', 19);
  await setValue('Ink coverage', 89);
  await page.getByLabel('Animate background').check();
  await page
    .getByRole('group', { name: 'Print motion' })
    .getByText('Step', { exact: true })
    .click();
  await page
    .locator('.controls summary')
    .filter({ hasText: 'Adjust inks and crop' })
    .click();
  await setValue('Background zoom', 162);
  await saved();
  await page.reload();
  await saved();
  await btn('Backdrop').click();
  assert.equal(
    await btn('Print background').getAttribute('aria-pressed'),
    'true',
  );
  await page
    .locator('.controls summary')
    .filter({ hasText: 'Adjust inks and crop' })
    .click();
  assert.equal(await field('Background zoom value').inputValue(), '162');
  assert.equal(await field('Screen size value').inputValue(), '19');
  assert.equal(await field('Ink coverage value').inputValue(), '89');
  assert.equal(
    await screens
      .getByRole('button', { name: 'Engrave' })
      .getAttribute('aria-pressed'),
    'true',
  );
  assert.equal(
    await page
      .getByRole('group', { name: 'Print motion' })
      .getByText('Step', { exact: true })
      .getAttribute('aria-pressed'),
    'true',
  );
  await btn('Use unprinted photo').click();
  await btn('Mono').click();
  await shuffle();
  assert.equal(await btn('Soft').getAttribute('aria-pressed'), 'true');
  await restorePaper();
  assert.equal(await btn('Mono').getAttribute('aria-pressed'), 'true');
  await btn('Gradient background').click();
  await page.getByLabel('Animate background').check();
  await page
    .locator('.controls summary')
    .filter({ hasText: 'Adjust colors and motion' })
    .click();
  await setValue('Background cycles', 2);
  const gradient = await inks();
  await shuffle();
  const shuffled = await inks();
  assert.notDeepEqual(shuffled, gradient);
  await saved();
  const readPaper = async () =>
    (
      await page.evaluate(
        async () =>
          (
            await (
              await fetch(
                './draft?project=' +
                  document.querySelector('meta[name=social-project]').content,
              )
            ).json()
          ).publication.slides[0],
      )
    ).backdrop;
  assert.deepEqual((await readPaper()).colors, shuffled);
  assert.equal((await readPaper()).cycles, 2);
  assert.equal((await readPaper()).animated, true);
  await page.reload();
  await saved();
  await btn('Pause preview').waitFor();
  await btn('Backdrop').click();
  assert.equal(
    await btn('Gradient background').getAttribute('aria-pressed'),
    'true',
  );
  assert.ok(await page.getByLabel('Animate background').isChecked());
  await page
    .locator('.controls summary')
    .filter({ hasText: 'Adjust colors and motion' })
    .click();
  assert.deepEqual(await inks(), shuffled);
  await btn('Halo background').click();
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
  await page.waitForURL((url) => url.pathname === '/desk/home');
  await saved();
  assert.deepEqual(state(), savedDraft);
  const sizeMenu = page.locator('summary[aria-label="Canvas size"]');
  const expectSize = async (width, height) => {
    await saved();
    await page.waitForFunction(
      ([w, h]) => {
        const main = document.querySelector('.central canvas');
        const tiles = document.querySelectorAll('.tile canvas');
        return (
          main?.width === w &&
          main.height === h &&
          tiles.length > 0 &&
          [...tiles].every(
            (node) =>
              node.width === 216 && node.height === Math.round((216 * h) / w),
          )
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
  await saves.click();
  const beforeVersion = fs.readFileSync(join(dir, 'project.json'));
  await field('Version name').fill('Story copy');
  await btn('Save version').click();
  await page.getByText('Version saved', { exact: true }).waitFor();
  assert.ok(
    fs.readFileSync(join(dir, 'previous.json')).equals(beforeVersion),
    'A new checkpoint must leave the previous revision and its versions intact',
  );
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
  await saves.click();
  await page.getByText('Story copy', { exact: true }).click();
  assert.deepEqual(state().publication.canvas, { width: 1200, height: 628 });
  await btn('Cancel').click();
  await page.getByText('Story copy', { exact: true }).click();
  await btn('Restore version').click();
  await expectSize(1080, 1920);
  await sizeMenu.click();
  await btn('Post 4:5').click();
  await expectSize(1080, 1350);
  assert.deepEqual(state().publication, savedDraft.publication);

  // The current status and save actions must stay accessible on a narrow screen.
  for (const width of [320, 390, 740, 768, 820, 960, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await saved();
    await saves.click();
    await field('Version name').waitFor();
    const menu = page.getByRole('group', { name: 'Save and history' });
    await menu.getByText(/Last saved/).waitFor();
    const rect = await menu.boundingBox();
    assert.ok(rect.x >= 0 && rect.x + rect.width <= width);
    const header = await page.locator('header').first().boundingBox();
    const status = await saves.boundingBox(),
      output = await btn('Export').boundingBox();
    assert.ok(
      status.y < output.y + output.height &&
        output.y < status.y + status.height,
    );
    assert.ok(
      output.x + output.width <= width &&
        output.y + output.height <= header.height,
    );
    await page.keyboard.press('Escape');
  }

  // Interruption while writing, a failed disk save, then an explicit retry.
  const warned = () =>
    page.evaluate(
      () =>
        !window.dispatchEvent(new Event('beforeunload', { cancelable: true })),
    );
  assert.equal(await warned(), false);
  let fail;
  const held = new Promise((resolve) => (fail = resolve));
  const endpoint = '**/draft*';
  await page.route(endpoint, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await held;
    await route.abort();
  });
  await sizeMenu.click();
  await btn('Square 1:1').click();
  await saves.getByText('Saving…').waitFor();
  assert.equal(await warned(), true);
  fail();
  await btn('Retry save').waitFor();
  assert.equal(await warned(), true);
  assert.equal(state().publication.canvas, undefined);
  await btn('Projects').click();
  await btn('Duplicate').click();
  await btn('Duplicate').click();
  const duplicate = page.getByRole('dialog', { name: 'Duplicate project' });
  await duplicate.getByText(/unsaved changes/).waitFor();
  await page.keyboard.press('Escape');
  await duplicate.waitFor({ state: 'hidden' });
  await page.unroute(endpoint);
  await btn('Retry save').click();
  await expectSize(1080, 1080);
  assert.equal(await warned(), false);
  await page.reload();
  await expectSize(1080, 1080);

  // Simulate a reply lost after the disk write. Do not create a false conflict.
  await page.route(endpoint, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.fetch();
    await route.abort();
  });
  await sizeMenu.click();
  await btn('Story 9:16').click();
  await btn('Retry save').waitFor();
  const written = state().revision;
  await page.unroute(endpoint);
  await btn('Retry save').click();
  await expectSize(1080, 1920);
  assert.equal(state().revision, written);
  await page.reload();
  await expectSize(1080, 1920);

  // The Mac remains writable when the temporary browser cache is full.
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.includes(':saved'))
        throw new DOMException('Full', 'QuotaExceededError');
      return set.call(this, key, value);
    };
  });
  await sizeMenu.click();
  await btn('Square 1:1').click();
  await expectSize(1080, 1080);
  await page.reload();
  await expectSize(1080, 1080);
  const latest = state().revision;
  // A real conflict keeps both versions and offers a separate copy.
  await page.route(endpoint, (route) =>
    route.fulfill({ status: 409, json: {} }),
  );
  await sizeMenu.click();
  await btn('Post 4:5').click();
  await btn('Save as separate project').waitFor();
  assert.equal(await warned(), true);
  await page.unroute(endpoint);
  await btn('Save as separate project').click();
  await page.waitForURL((url) => /^\/desk\/[a-f0-9]{8}$/.test(url.pathname));
  await saved();
  assert.equal(state().revision, latest);
  assert.equal(await warned(), false);
  // Clean routes point back to the same private project and never authorize a fresh client.
  const clean = page.url();
  assert.equal((await fetch(clean)).status, 404);
  await page.reload();
  await saved();
  await btn('Layout').click();
  await btn('All layouts').click();
  await field('Layout category').selectOption({ label: 'Posters' });
  assert.equal(await page.locator('.card').count(), 3);
  await field('Layout category').selectOption({ label: 'Compose' });
  await btn('Layers').click();
  await btn('Apply layout').click();
  await btn('Media').click();
  await setValue('Corners', 17);
  await setValue('Border', 12);
  await field('Border color hex').fill('#063DFF');
  await field('Border color hex').press('Enter');
  await btn('Apply edges to all photos').click();
  await setValue('Rotation', -12);
  await btn('Add layer').click();
  await page.locator('.controls input[type=file]').setInputFiles(files[0]);
  await page.locator('.material img').nth(2).waitFor();
  await saved();
  await page.reload();
  await saved();
  const readSlide = () =>
    page.evaluate(
      async () =>
        (
          await (
            await fetch(
              './draft?project=' +
                document.querySelector('meta[name=social-project]').content,
            )
          ).json()
        ).publication.slides[0],
    );
  const layered = await readSlide();
  assert.equal(layered.layout, 'layers');
  assert.equal(layered.materials[1].rotation, -12);
  assert.equal(layered.materials[1].border, 12);
  assert.equal(layered.materials[1].stroke, '#063dff');
  assert.equal(layered.materials[1].radius, 17);
  assert.equal(layered.materials.length, 3);
  assert.ok(layered.materials[0].layerSize < layered.materials[1].layerSize);
  await btn('Media').click();
  // Moving past a middle row inserts the item and carries all crop and edge settings.
  await btn('Reorder material 1').dragTo(btn('Reorder material 3'));
  await saved();
  assert.deepEqual((await readSlide()).materials, [
    layered.materials[1],
    layered.materials[2],
    layered.materials[0],
  ]);
  await btn('Reorder material 3').dragTo(btn('Reorder material 1'));
  await saved();
  assert.deepEqual((await readSlide()).materials, layered.materials);
  const filters = page.getByRole('group', { name: 'Photo filter' });
  for (const [name, key] of [
    ['Blueprint', 'cyan'],
    ['Risograph', 'press'],
  ]) {
    await filters.getByRole('button', { name, exact: true }).click();
    await saved();
    assert.equal(
      (await readSlide()).materials.filter((m) => m.filter === key).length,
      1,
    );
  }
  await filters.getByRole('button', { name: 'B&W' }).click();
  await saved();
  const onePhoto = (await readSlide()).materials;
  assert.equal(onePhoto.filter((m) => m.filter === 'mono').length, 1);
  await btn('Apply filter to all photos on this slide').click();
  await saved();
  assert.ok((await readSlide()).materials.every((m) => m.filter === 'mono'));
  await filters.getByRole('button', { name: 'Original' }).click();
  await saved();
  assert.equal(
    (await readSlide()).materials.filter((m) => m.filter === 'mono').length,
    2,
  );
  await page
    .getByRole('group', { name: 'Edge presets' })
    .getByRole('button', { name: 'Soft' })
    .click();
  await btn('Duplicate layer').click();
  await saved();
  const stack = (await readSlide()).materials;
  assert.equal(stack.length, 4);
  assert.equal(stack[0].radius, 8);
  assert.equal(stack[0].layerX, 0);
  assert.equal(stack[0].layerY, 0);
  assert.ok(stack[0].layerSize < stack[1].layerSize);
  await projects.click();
  await btn('New project').click();
  await page.getByLabel('Project name').fill('Long review');
  await page.getByRole('spinbutton', { name: 'Slides' }).fill('81');
  await btn('Create').click();
  await page.locator('.tile').nth(80).waitFor();
  await saved();
  await btn('Jump to slide').click();
  const findSlide = page.getByRole('searchbox', { name: 'Search slides' });
  await findSlide.fill('81');
  await findSlide.press('Enter');
  await page.waitForURL(/#81$/);
  await page.reload();
  await saved();
  const last = await page.evaluate(
    async () =>
      (
        await (
          await fetch(
            './draft?project=' +
              document.querySelector('meta[name=social-project]').content,
          )
        ).json()
      ).publication.slides[80].id,
  );
  await page.keyboard.press('Alt+ArrowUp');
  await page.waitForURL(/#80$/);
  await saved();
  await page.reload();
  await saved();
  assert.equal((await btn('Jump to slide').innerText()).trim(), '80');
  await btn('Jump to slide').click();
  await findSlide.fill('zzzzzzz');
  await page.getByText('No matching slides').waitFor();
  await findSlide.press('Escape');
  await findSlide.waitFor({ state: 'hidden' });
  await page.waitForFunction(
    () =>
      document
        .querySelector('.tile[aria-pressed=true]')
        ?.getBoundingClientRect().bottom <=
      innerHeight + 1,
  );
  const moved = await page.evaluate(
    async () =>
      (
        await (
          await fetch(
            './draft?project=' +
              document.querySelector('meta[name=social-project]').content,
          )
        ).json()
      ).publication.slides[79].id,
  );
  assert.equal(moved, last);
  await page.goto(clean);
  await saved();
  assert.equal(page.url(), clean);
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
