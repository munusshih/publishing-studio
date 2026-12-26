// Local development only. Each take runs headlessly with an empty cookie jar.
import { lookup } from 'node:dns/promises';
import { get } from 'node:https';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import ipaddr from 'ipaddr.js';

export function websiteUrl(value) {
  const url = new URL(value);
  if (
    url.protocol !== 'https:' ||
    url.port ||
    url.username ||
    url.password ||
    !url.hostname.includes('.')
  )
    throw new Error('Choose a public HTTPS page.');
  return url;
}

// Pin each GET to a public address, including subresources and redirects.
// The page never receives Studio cookies, headers or credentials.
async function publicRequest(route, signal) {
  try {
    const request = route.request();
    if (request.method() !== 'GET') throw new Error();
    const url = websiteUrl(request.url());
    const { address } = await lookup(url.hostname, { family: 4 });
    if (ipaddr.parse(address).range() !== 'unicast') throw new Error();
    const response = await new Promise((resolve, reject) => {
      get(
        url,
        {
          signal,
          agent: false,
          family: 4,
          lookup: (_host, _options, done) => done(null, address, 4),
          headers: {
            accept: request.headers().accept || '*/*',
            'user-agent': request.headers()['user-agent'] || 'Mozilla/5.0',
          },
          timeout: 10000,
        },
        resolve,
      )
        .on('error', reject)
        .on('timeout', function () {
          this.destroy();
        });
    });
    const chunks = [];
    let size = 0;
    for await (const chunk of response) {
      size += chunk.length;
      if (size > 16000000) throw new Error();
      chunks.push(chunk);
    }
    const headers = {};
    for (const key of [
      'content-type',
      'content-encoding',
      'location',
      'access-control-allow-origin',
      'content-security-policy',
    ])
      if (typeof response.headers[key] === 'string')
        headers[key] = response.headers[key];
    await route.fulfill({
      status: response.statusCode,
      headers,
      body: Buffer.concat(chunks),
    });
  } catch {
    await route.abort().catch(() => {});
  }
}

// Keep the preview and the take on the same set of real links. Coordinates
// are only for drawing the picker. Resolve the label again on the fresh page.
async function pageLinks(page) {
  return page.locator('a[href]').evaluateAll((anchors) => {
    const found = new Map();
    for (const [index, a] of anchors.entries()) {
      const rect = a.getBoundingClientRect();
      if (
        !rect.width ||
        !rect.height ||
        getComputedStyle(a).visibility !== 'visible' ||
        a.target === '_blank' ||
        a.hasAttribute('download') ||
        a.origin !== location.origin
      )
        continue;
      const label = (
        a.getAttribute('aria-label') ||
        a.innerText ||
        a.querySelector('img')?.alt ||
        ''
      )
        .trim()
        .replace(/\s+/g, ' ');
      if (!label || label.length > 120) continue;
      const x = (rect.left + rect.width / 2) / innerWidth;
      const y = (rect.top + rect.height / 2) / innerHeight;
      const visible =
        x >= 0 &&
        x <= 1 &&
        y >= 0 &&
        y <= 1 &&
        a.contains(document.elementFromPoint(x * innerWidth, y * innerHeight));
      if (!found.has(label) || (!found.get(label).visible && visible)) {
        found.set(label, {
          index,
          label,
          x,
          y,
          w: rect.width / innerWidth,
          h: rect.height / innerHeight,
          visible,
        });
      }
    }
    return [...found.values()]
      .sort((a, b) => Number(b.visible) - Number(a.visible))
      .slice(0, 80);
  });
}
async function findLink(page, label) {
  const match = (await pageLinks(page)).find((item) => item.label === label);
  if (match) return page.locator('a[href]').nth(match.index);
  for (const link of await page
    .getByRole('link', { name: label, exact: true })
    .all()) {
    if (!(await link.isVisible())) continue;
    const target = await link.evaluate((a) => ({
      href: a.href,
      target: a.target,
    }));
    if (
      target.href &&
      new URL(target.href).origin === new URL(page.url()).origin &&
      target.target !== '_blank'
    )
      return link;
  }
  throw new Error(
    'No visible link named “' +
      label +
      '” on this site. Check the text or leave it blank.',
  );
}

let active = false;
export async function capture(
  {
    url,
    click = '',
    viewport = 'portrait',
    duration = 6,
    depth = 100,
    inspect = false,
  },
  signal,
) {
  const start = websiteUrl(url);
  if (
    !Number.isInteger(duration) ||
    duration < 3 ||
    duration > 12 ||
    !Number.isInteger(depth) ||
    depth < 0 ||
    depth > 100 ||
    typeof click !== 'string' ||
    click.length > 120 ||
    !['portrait', 'desktop', 'mobile'].includes(viewport)
  )
    throw new Error('Check the website recording settings.');
  if (active)
    throw new Error(
      'A recording is already running. Try again when it finishes.',
    );
  active = true;
  const screen = {
    portrait: [1080, 1350],
    desktop: [1280, 800],
    mobile: [432, 768],
  }[viewport];
  const fps = 30,
    frames = fps * duration,
    chunks = [];
  let browser, encoder;
  const controller = new AbortController();
  const stop = () => {
    controller.abort();
    browser?.close().catch(() => {});
    encoder?.kill('SIGKILL');
  };
  const timeout = setTimeout(stop, 65000);
  signal?.addEventListener('abort', stop, { once: true });
  try {
    const { chromium } = await import('@playwright/test');
    browser = await chromium.launch({
      channel: 'chrome',
      headless: true,
      chromiumSandbox: true,
      args: [
        '--mute-audio',
        '--disable-background-networking',
        '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
        '--host-resolver-rules=MAP * ~NOTFOUND',
      ],
    });
    const context = await browser.newContext({
      viewport: { width: screen[0], height: screen[1] },
      deviceScaleFactor: viewport === 'mobile' ? 2 : 1,
      acceptDownloads: false,
      serviceWorkers: 'block',
    });
    await context.route('**/*', (route) =>
      publicRequest(route, controller.signal),
    );
    await context.routeWebSocket('**/*', (ws) => ws.close());
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('popup', (p) => p.close().catch(() => {}));
    const response = await page
      .goto(start.href, { waitUntil: 'domcontentloaded', timeout: 16000 })
      .catch(() => null);
    if (!response?.ok())
      throw new Error(
        'Could not open this public HTTPS page. Check the address or try again.',
      );
    await settle(page);
    if (/\/(login|signin|sign-in)\/?$/.test(new URL(page.url()).pathname))
      throw new Error(
        'This page requires sign-in. Choose a public page or upload an approved clip.',
      );
    if (inspect === true) {
      const links = await pageLinks(page);
      const image = await page.screenshot({
        type: 'jpeg',
        quality: 80,
        scale: 'css',
        timeout: 6000,
      });
      return {
        image: 'data:image/jpeg;base64,' + image.toString('base64'),
        links,
      };
    }
    const link = click.trim() ? await findLink(page, click.trim()) : null;
    const clickAt = Math.floor(frames * 0.22);
    if (link) await link.scrollIntoViewIfNeeded();
    const box = link ? await link.boundingBox() : null;
    if (box)
      await page.evaluate(() => {
        const pointer = document.createElement('span');
        pointer.id = 'studio-capture-pointer';
        pointer.style.cssText =
          'position:fixed;z-index:2147483647;pointer-events:none;width:24px;height:24px;border:3px solid white;background:#151515;border-radius:50%;transform:translate(-50%,-50%)';
        document.body.append(pointer);
      });
    encoder = spawn('ffmpeg', [
      '-hide_banner',
      '-loglevel',
      'error',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
      '-vcodec',
      'mjpeg',
      '-i',
      'pipe:0',
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '16',
      '-maxrate',
      Math.floor(18500 / duration) + 'k',
      '-bufsize',
      '1400k',
      '-pix_fmt',
      'yuv420p',
      '-g',
      String(fps),
      '-movflags',
      'frag_keyframe+empty_moov+default_base_moof',
      '-bf',
      '0',
      '-f',
      'mp4',
      'pipe:1',
    ]);
    const finished = once(encoder, 'close');
    finished.catch(() => {});
    encoder.stdin.on('error', () => {});
    encoder.stdout.on('data', (data) => chunks.push(data));
    let log = '';
    encoder.stderr.on('data', (data) => (log += data));
    const cdp = await context.newCDPSession(page);
    let scroller, startY;
    for (let i = 0; i < frames; i++) {
      const timestamp = Date.now();
      if (encoder.exitCode !== null || encoder.stdin.destroyed)
        throw new Error(
          'Website capture needs FFmpeg with H.264 installed locally.',
        );
      if (box && i < clickAt) {
        Object.assign(box, await link.boundingBox());
        const k = Math.min(1, i / (clickAt * 0.8)),
          u = k * k * (3 - 2 * k);
        const x = screen[0] * 0.5 * (1 - u) + (box.x + box.width / 2) * u;
        const y = screen[1] * 0.6 * (1 - u) + (box.y + box.height / 2) * u;
        await page.mouse.move(x, y);
        await page.evaluate(
          ([x, y]) => {
            const el = document.getElementById('studio-capture-pointer');
            el.style.left = x + 'px';
            el.style.top = y + 'px';
          },
          [x, y],
        );
      } else if (link && i === clickAt) {
        await page.evaluate(() =>
          document.getElementById('studio-capture-pointer')?.remove(),
        );
        await link.click({ timeout: 10000, force: true });
        await settle(page);
      }
      const begin = link ? 0.34 : 0.12;
      const t = Math.max(0, Math.min(1, (i / frames - begin) / (0.89 - begin)));
      const fraction = ((depth / 100) * (1 - Math.cos(t * Math.PI))) / 2;
      if (t > 0 && depth > 0) {
        scroller ||= await page.evaluateHandle(() => {
          const root = document.scrollingElement;
          if (root.scrollHeight > innerHeight + 32) return root;
          // Some sites pin their masthead and scroll an inner article.
          return (
            [...document.querySelectorAll('main, article, section, div')]
              .filter(
                (e) =>
                  e.scrollHeight > e.clientHeight + 32 &&
                  e.clientWidth > innerWidth * 0.4 &&
                  e.clientHeight > innerHeight * 0.35 &&
                  ['auto', 'scroll'].includes(getComputedStyle(e).overflowY),
              )
              .sort(
                (a, b) =>
                  b.clientHeight * b.clientWidth -
                  a.clientHeight * a.clientWidth,
              )[0] || root
          );
        });
        startY ??= await scroller.evaluate((el) => el.scrollTop);
        await scroller.evaluate(
          (el, [f, from]) =>
            el.scrollTo({
              top: Math.round(
                from + (el.scrollHeight - el.clientHeight - from) * f,
              ),
              behavior: 'instant',
            }),
          [fraction, startY],
        );
      }
      const { data } = await cdp.send('Page.captureScreenshot', {
        format: 'jpeg',
        quality: 92,
        fromSurface: true,
      });
      if (!encoder.stdin.write(Buffer.from(data, 'base64')))
        await once(encoder.stdin, 'drain');
      await delay(Math.max(0, 1000 / fps - (Date.now() - timestamp)));
    }
    encoder.stdin.end();
    const [code] = await finished;
    if (code) throw new Error('Video encoding failed. ' + log.slice(0, 100));
    return Buffer.concat(chunks);
  } finally {
    active = false;
    clearTimeout(timeout);
    signal?.removeEventListener('abort', stop);
    controller.abort();
    encoder?.kill('SIGKILL');
    await browser?.close().catch(() => {});
  }
}
async function settle(page) {
  await page.waitForLoadState('load', { timeout: 4500 }).catch(() => {});
  await page.evaluate(() =>
    Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]),
  );
  await delay(700);
}
