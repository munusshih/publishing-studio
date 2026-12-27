// Count requests and local work on a large library without touching member data.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { socialProject } from '../src/lib/publication.js';
import { summary } from '../src/lib/catalog.js';

const base = process.env.STUDIO_TEST_URL || 'http://localhost:4321';
let source = socialProject('Working post', 91);
const revision = crypto.randomUUID();
const rows = Array.from({ length: 100 }, (_, i) => {
  const id = i.toString(16).padStart(64, '0');
  const video = i % 2 === 0;
  return {
    ...summary(
      { ...source, title: 'Archive ' + i, id: crypto.randomUUID() },
      revision,
    ),
    cover: {
      id,
      path: 'assets/' + id + (video ? '.mp4' : '.png'),
      type: video ? 'video/mp4' : 'image/png',
    },
  };
});
const calls = [];
const covers = [];
let sharedCoverRequests = 0;
let unblock;
const delayedRefresh = new Promise((resolve) => {
  unblock = resolve;
});
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 840 } });
const button = (name) => page.getByRole('button', { name, exact: true });
const picker = page.getByRole('dialog', { name: 'Projects' });
const ready = () =>
  page.getByRole('button', { name: 'Projects', exact: true }).waitFor();
page.setDefaultTimeout(12000);
await page.addInitScript(() => {
  window.work = { gets: 0, puts: 0 };
  for (const [method, key] of [
    ['get', 'gets'],
    ['put', 'puts'],
  ]) {
    const original = IDBObjectStore.prototype[method];
    IDBObjectStore.prototype[method] = function (...args) {
      if (
        this.name === 'drafts' &&
        String(args[method === 'get' ? 0 : 1]).includes(':publication:')
      )
        window.work[key]++;
      return original.apply(this, args);
    };
  }
});
await page.route('**/api/studio?**', async (route) => {
  const params = new URL(route.request().url()).searchParams,
    action = params.get('action');
  calls.push(action);
  if (action === 'session')
    return route.fulfill({
      json: { user: { id: 'qa', name: 'Qa' }, config: {} },
    });
  if (action === 'catalog') {
    if (calls.filter((k) => k === 'catalog').length === 3) await delayedRefresh;
    return route.fulfill({ json: [summary(source, revision), ...rows] });
  }
  if (action === 'load' && params.get('id') === source.id)
    return route.fulfill({ json: { value: source, revision } });
  if (action === 'file') {
    covers.push(params.get('id'));
    if (
      rows[0].cover === rows[1].cover &&
      params.get('path') === rows[1].cover.path
    ) {
      sharedCoverRequests++;
      return route.fulfill({
        path: 'public/library/coassembly/mor.png',
        contentType: 'image/png',
      });
    }
    return route.fulfill({ status: 204 });
  }
  return route.abort();
});
const count = (key) => calls.filter((c) => c === key).length;
try {
  await page.goto(base + '/?project=' + source.id);
  await ready();
  await page.waitForFunction(() => window.work.puts > 0);
  await page.reload();
  await ready();
  for (let i = 0; i < 4; i++) {
    const before = count('file');
    await button('Projects').click();
    await picker
      .getByText('Archive 99', { exact: true })
      .waitFor({ state: 'attached' });
    await picker.locator('.list[aria-busy=false]').waitFor();
    await page.waitForTimeout(250);
    console.log(
      'open',
      i + 1,
      'catalog',
      count('catalog'),
      'covers',
      count('file'),
    );
    // This viewport has six visible archive rows. Allow a small margin.
    assert.ok(count('file') > before && count('file') - before <= 10);
    assert.equal(count('catalog'), 2);
    assert.ok(!covers.includes(rows.at(-1).id));
    await button('Close projects').click();
  }
  console.log(
    'Large project reload',
    await page.evaluate(() => window.work),
    'loads',
    count('load'),
  );
  assert.equal(count('load'), 1);
  assert.deepEqual(await page.evaluate(() => window.work), {
    gets: 1,
    puts: 0,
  });
  await button('Projects').click();
  await picker
    .getByText('Archive 99', { exact: true })
    .scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  assert.ok(covers.includes(rows.at(-1).id));
  // Explicit refresh bypasses freshness. Closing a dialog should not cause
  // another request if it is reopened while this check is still running.
  rows[0].title = 'New title from teammate';
  rows[0].cover = rows[1].cover;
  const refresh = page.waitForRequest((r) =>
    r.url().includes('action=catalog'),
  );
  await button('Refresh projects').click();
  await refresh;
  await button('Close projects').click();
  await button('Projects').click();
  await picker.locator('.list[aria-busy=true]').waitFor();
  unblock();
  await picker.getByText(rows[0].title, { exact: true }).waitFor();
  assert.equal(count('catalog'), 3);
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('dialog[open] .cover img')].filter(
        (img) => img.naturalWidth > 0,
      ).length === 2,
  );
  assert.equal(sharedCoverRequests, 1);
  console.log('Two projects with one image use one download.');
  console.log(
    'Scrolled covers, immediate refresh and overlapping readers passed.',
  );
  source = socialProject('Ten slides', 10);
  await page.goto(base + '/?project=' + source.id);
  await ready();
  await page.waitForFunction(
    () => document.querySelectorAll('.tile canvas').length === 10,
  );
  const area = await page
    .locator('.tile canvas')
    .evaluateAll((tiles) => tiles.reduce((n, c) => n + c.width * c.height, 0));
  const full = await page
    .locator('.central canvas')
    .first()
    .evaluate((c) => [c.width, c.height]);
  console.log('Ten 4:5 thumbnails', area, 'pixels, main canvas', full);
  assert.deepEqual(full, [1080, 1350]);
  assert.equal(area, 10 * 216 * 270);
} finally {
  unblock();
  await browser.close();
}
