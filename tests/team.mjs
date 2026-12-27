// Two isolated browsers exercise the deployed UI without posting test work.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { example } from '../src/lib/example.js';
import { summary } from '../src/lib/catalog.js';

const base = process.env.STUDIO_TEST_URL || 'http://localhost:4321';
const browser = await chromium.launch({ channel: 'chrome' });
const errors = [];
let source = example(),
  revision = crypto.randomUUID(),
  author = 'Studio';
const other = Array.from({ length: 100 }, (_, i) =>
  summary(
    { ...source, id: crypto.randomUUID(), title: 'Team archive ' + i },
    crypto.randomUUID(),
  ),
);
const button = (page, name) => page.getByRole('button', { name, exact: true });
const status = (page) =>
  page.locator('summary[aria-label="Share, save and history"]');
async function member(name) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 840 },
  });
  page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (request) => {
    const host = new URL(request.url()).hostname;
    if (/firebase|googleapis|securetoken/.test(host)) errors.push(host);
  });
  // Never touch the user's clipboard during regression checks.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value) => {
          window.copiedLink = value;
        },
      },
    });
  });
  const calls = (page.calls = []);
  await page.route('**/api/studio?**', async (route) => {
    const request = route.request();
    const params = new URL(request.url()).searchParams;
    const action = params.get('action');
    calls.push(action);
    if (action === 'session')
      return route.fulfill({ json: { user: { name, id: name }, config: {} } });
    if (action === 'catalog')
      return route.fulfill({
        json: [summary(source, revision, author), ...other],
      });
    if (action === 'load' && params.get('id') === source.id)
      return route.fulfill({ json: { value: source, revision } });
    if (action === 'save') {
      const body = request.postDataJSON();
      if (body.revision !== revision)
        return route.fulfill({
          status: 409,
          json: { error: 'Newer revision.' },
        });
      source = body.publication;
      revision = crypto.randomUUID();
      author = name;
      return route.fulfill({
        json: { revision, project: summary(source, revision, author) },
      });
    }
    errors.push(action);
    return route.abort();
  });
  await page.goto(base + '/?source=test&project=' + source.id + '#02');
  await status(page).getByText('Saved to Shared').waitFor();
  assert.deepEqual(calls, ['session', 'catalog', 'load']);
  return page;
}
const text = (page) =>
  page.getByRole('textbox', { name: 'Edit headline on slide', exact: true });
async function edit(page, copy) {
  await text(page).fill(copy);
  await text(page).blur();
  await status(page).getByText('Draft in browser').waitFor();
}
async function share(page) {
  await status(page).click();
  await button(page, 'Save to Shared').click();
  await page.keyboard.press('Escape');
}
try {
  await mkdir('test-results', { recursive: true });
  const a = await member('Alice'),
    b = await member('Bo');
  await a.reload();
  await status(a).getByText('Saved to Shared').waitFor();
  assert.equal(a.calls.filter((c) => c === 'load').length, 1);
  await edit(b, 'My working copy');
  await edit(a, 'Workshop at six');
  assert.deepEqual(b.calls, ['session', 'catalog', 'load']);
  await status(a).click();
  await button(a, 'Save to Shared').click();
  await status(a).getByText('Saved to Shared').waitFor();
  await button(a, 'Copy link').click();
  const link = new URL(await a.evaluate(() => window.copiedLink));
  assert.deepEqual([...link.searchParams.keys()], ['project']);
  assert.equal(link.searchParams.get('project'), source.id.slice(0, 8));
  assert.equal(link.hash, '#02');
  await a.keyboard.press('Escape');
  assert.equal(source.slides[1].headline, 'Workshop at six');
  await share(b);
  const recover = button(b, 'Keep a copy & open latest');
  await recover.waitFor();
  await b.getByText('Alice saved a newer version.', { exact: true }).waitFor();
  await b.screenshot({ path: 'test-results/updates.png' });
  await recover.click();
  await status(b).getByText('Saved to Shared').waitFor();
  assert.equal(await text(b).innerText(), 'Workshop at six');
  await edit(a, 'Doors at five');
  await share(a);
  await status(a).getByText('Saved to Shared').waitFor();
  await status(b).click();
  await button(b, 'Check for updates').click();
  await button(b, 'Open latest').waitFor();
  await b.keyboard.press('Escape');
  await button(b, 'Open latest').click();
  await status(b).getByText('Saved to Shared').waitFor();
  assert.equal(await text(b).innerText(), 'Doors at five');
  await button(b, 'Projects').click();
  const picker = b.getByRole('dialog', { name: 'Projects' });
  await picker.getByText(/\(recovered\)/).waitFor();
  await b.screenshot({ path: 'test-results/team-projects.png' });
  const beforeFilter = b.calls.length;
  await button(picker, 'Team').click();
  assert.equal(await picker.getByText(/\(recovered\)/).count(), 0);
  await picker.getByText(source.title, { exact: true }).waitFor();
  await button(picker, 'My drafts').click();
  assert.equal(
    await picker.getByText(source.title, { exact: true }).count(),
    0,
  );
  assert.equal(b.calls.length, beforeFilter);
  await picker.getByText(/\(recovered\)/).click();
  await status(b).getByText('Draft in browser').waitFor();
  const before = b.calls.length;
  await b.reload();
  await status(b).getByText('Draft in browser').waitFor();
  assert.deepEqual(b.calls.slice(before), ['session']);
  await b.getByRole('button', { name: /Slide 2:/ }).click();
  await b
    .locator('.preview-viewport')
    .getByText('My working copy', { exact: true })
    .waitFor();
  assert.equal(await text(b).innerText(), 'My working copy');
  assert.equal(source.slides[1].headline, 'Doors at five');
  await edit(a, 'Another draft');
  await button(a, 'Projects').click();
  const projects = a.getByRole('dialog', { name: 'Projects' });
  for (const scope of ['Team', 'My drafts']) {
    await button(projects, scope).click();
    await projects.getByText(/Unshared edits/).waitFor();
    assert.equal(
      await projects.getByText(source.title, { exact: true }).count(),
      1,
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    '101 project index, cached reload, two editors, stale save, recovery, clean refresh and private reload passed.',
    { a: a.calls, b: b.calls },
  );
} finally {
  await browser.close();
}
