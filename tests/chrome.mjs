import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { eventually, launchChrome } from './browser-helper.mjs';

const extension = fileURLToPath(new URL('../extension', import.meta.url));
const article = 'https://www.ilpost.it/rsvp-test/article/';
const listing = 'https://www.ilpost.it/rsvp-test/listing/';
const otherSite = 'https://example.test/rsvp-test/';
const liveArticle = process.env.RSVP_LIVE_URL;
const headline = 'A quiet afternoon';
const routes = new Map([
  [article, `<!doctype html><meta charset="utf-8"><title>${headline}</title>
    <nav>Site navigation</nav>
    <main><article>
      <h1>${headline}</h1>
      <p>Article introduction outside the article body.</p>
      <div id="singleBody">
        <p>Maple <em>leaves</em> drift, then settle.</p>
        <div class="adv_gam"><p>Advertisement in the body.</p></div>
        <p hidden>Hidden text in the body.</p>
        <figure><figcaption><p>Caption in the body.</p></figcaption></figure>
        <p>Lantern light fills the room.</p>
        <p>Leggi anche: Another story.</p>
        <p>Harbor bells ring at dusk.</p>
      </div>
    </article></main>
    <footer>Site footer</footer>`],
  [listing, '<!doctype html><main><article><h1>A story card</h1><p>Click to read</p></article></main>'],
  [otherSite, '<!doctype html><main><article><h1>Another site</h1><div id="singleBody"><p>Other text.</p></div></article></main>']
]);

function reader(page, operation, ...args) {
  return page.evaluate(`(() => {
    const root = document.querySelector('#rsvp-reader')?.shadowRoot;
    return (${operation})(root, ${JSON.stringify(args)});
  })()`);
}

const text = (page, id) => reader(page, (root, [id]) => root?.getElementById(id)?.textContent.trim(), id);
const value = (page, id) => reader(page, (root, [id]) => root?.getElementById(id)?.value, id);
const visible = (page, id) => reader(page, (root, [id]) => root?.getElementById(id)?.checkVisibility(), id);
const label = page => reader(page, root => root?.getElementById('play').getAttribute('aria-label'));
const red = page => reader(page, root => root?.getElementById('red').getAttribute('aria-checked'));

async function click(page, id) {
  const point = await reader(page, (root, [id]) => {
    const control = root?.getElementById(id);
    if (!control?.checkVisibility() || control.disabled) return null;
    control.scrollIntoView({ block: 'nearest' });
    const { x, y, width, height } = control.getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2 };
  }, id);
  assert.ok(point, `Expected enabled, visible #${id}`);
  for (const type of ['mousePressed', 'mouseReleased']) {
    await page.command('Input.dispatchMouseEvent', { ...point, type, button: 'left', clickCount: 1 });
  }
}

async function press(page, code) {
  const keys = { Space: 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, Escape: 27 };
  const key = code === 'Space' ? ' ' : code;
  for (const type of ['rawKeyDown', 'keyUp']) {
    await page.command('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: keys[code] });
  }
}

async function select(page, id, option) {
  assert.equal(await visible(page, id), true);
  assert.equal(await reader(page, (root, [id, option]) => {
    const menu = root.getElementById(id);
    menu.value = option;
    menu.dispatchEvent(new Event('change', { bubbles: true }));
    return menu.value;
  }, id, option), option);
}

async function screenshot(page, name) {
  if (!process.env.RSVP_SCREENSHOTS) return;
  await mkdir(process.env.RSVP_SCREENSHOTS, { recursive: true });
  const { data } = await page.command('Page.captureScreenshot', { format: 'png' });
  await writeFile(resolve(process.env.RSVP_SCREENSHOTS, name + '.png'), Buffer.from(data, 'base64'));
}

async function adapterPage(t) {
  const files = new Map([
    ['/tests/ilpost.js', await readFile(new URL('./ilpost.js', import.meta.url))],
    ['/extension/adapters/ilpost.js', await readFile(new URL('../extension/adapters/ilpost.js', import.meta.url))]
  ]);
  const server = createServer((request, response) => {
    const file = files.get(request.url);
    if (file) {
      response.writeHead(200, { 'Content-Type': 'text/javascript' }).end(file);
    } else if (request.url === '/') {
      response.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><body></body>');
    } else {
      response.writeHead(404).end();
    }
  });
  t.after(() => new Promise(resolve => server.close(resolve)));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return `http://127.0.0.1:${server.address().port}/`;
}

test('Browser adapter', async t => {
  const browser = await launchChrome(t);
  const page = await browser.page();
  await page.navigate(await adapterPage(t));
  await page.evaluate(`import('/tests/ilpost.js').then(({ runAdapterTests }) => runAdapterTests())`);
});

test('Unpacked extension', async t => {
  const browser = await launchChrome(t);
  const { id } = await browser.send('Extensions.loadUnpacked', { path: extension });
  const page = await browser.page();
  await page.intercept(routes);

  async function trigger(page) {
    const url = await page.evaluate('location.href');
    const { targetInfos } = await browser.send('Target.getTargets', { filter: [{ type: 'tab' }] });
    const tab = targetInfos.find(target => target.url === url);
    assert.ok(tab, `Could not find Chrome tab for ${url}`);
    await browser.send('Extensions.triggerAction', { id, targetId: tab.targetId });
  }
  async function openReader(page) {
    await trigger(page);
    await eventually(() => reader(page, root => root?.querySelector('dialog:modal')?.checkVisibility()),
      'a visible reader dialog');
  }
  const closed = page => eventually(() => page.evaluate('!document.querySelector("#rsvp-reader")'),
    'the reader to close');

  await t.test('Reads the article, controls playback and keeps preferences', async () => {
    await page.navigate(article);
    await openReader(page);
    assert.equal(await text(page, 'headline'), headline);
    assert.equal(await visible(page, 'word'), true);
    assert.equal(await text(page, 'word'), 'Maple');
    assert.equal(await text(page, 'context'), 'Maple leaves drift, then settle.');
    assert.equal(await text(page, 'count'), '1 / 15');
    assert.equal(await label(page), 'Play');
    assert.equal(await value(page, 'wpm'), '250');
    assert.equal(await red(page), 'true');
    assert.equal(await reader(page, root => root.getElementById('previous').disabled), true);
    await screenshot(page, 'reader-paused');

    await click(page, 'next');
    assert.equal(await text(page, 'word'), 'Lantern');
    await press(page, 'ArrowRight');
    assert.equal(await text(page, 'word'), 'Harbor');
    assert.equal(await reader(page, root => root.getElementById('next').disabled), true);
    await press(page, 'ArrowLeft');
    assert.equal(await text(page, 'word'), 'Lantern');
    await click(page, 'previous');
    assert.equal(await text(page, 'word'), 'Maple');

    await click(page, 'play');
    assert.equal(await label(page), 'Pause');
    assert.equal(await text(page, 'context'), '');
    await click(page, 'faster');
    await press(page, 'Space');
    assert.equal(await label(page), 'Resume', 'Space pauses after a mouse speed adjustment');
    await click(page, 'slower');
    await press(page, 'Space');
    assert.equal(await label(page), 'Pause');
    await eventually(async () => (await text(page, 'word')) !== 'Maple', 'playback to advance');
    await press(page, 'Space');
    assert.equal(await label(page), 'Resume');
    const pausedWord = await text(page, 'word');
    assert.equal(await reader(page, root => root.querySelector('#context strong')?.textContent), pausedWord);
    await delay(500);
    assert.equal(await text(page, 'word'), pausedWord);
    await press(page, 'Space');
    assert.equal(await label(page), 'Pause');

    await browser.page();
    await eventually(async () => await label(page) === 'Resume', 'tab switch to pause playback');
    await page.command('Page.bringToFront');
    await eventually(() => page.evaluate('!document.hidden'), 'the article tab to become active');
    assert.equal(await label(page), 'Resume');
    await press(page, 'Space');
    await click(page, 'options');
    assert.equal(await label(page), 'Resume');
    assert.equal(await visible(page, 'settings'), true);
    await click(page, 'faster');
    assert.equal(await value(page, 'wpm'), '275');
    await press(page, 'ArrowUp');
    assert.equal(await value(page, 'wpm'), '300');
    const pivotX = () => reader(page, root => {
      const { x, width } = root.getElementById('pivot').getBoundingClientRect();
      return x + width / 2;
    });
    const anchor = await pivotX();
    await click(page, 'red');
    assert.equal(await red(page), 'false');
    assert.equal(await pivotX(), anchor);
    assert.equal(await reader(page, root => getComputedStyle(root.getElementById('pivot')).color ===
      getComputedStyle(root.getElementById('word')).color), true);
    await select(page, 'theme', 'dark');
    await select(page, 'alignment', 'word');
    assert.ok(await reader(page, root => {
      const { x, width } = root.getElementById('word').getBoundingClientRect();
      return Math.abs(x + width / 2 - innerWidth / 2) < 1;
    }));
    await select(page, 'comma', '2.5');
    await select(page, 'period', '1');
    assert.equal(await reader(page, root => getComputedStyle(root.querySelector('dialog')).colorScheme), 'dark');
    await screenshot(page, 'reader-settings');

    await press(page, 'Escape');
    await closed(page);
    await openReader(page);
    assert.equal(await text(page, 'word'), 'Maple');
    assert.equal(await label(page), 'Play');
    assert.equal(await red(page), 'false');
    for (const [id, saved] of Object.entries({ wpm: '300', theme: 'dark', alignment: 'word', comma: '2.5', period: '1' })) {
      assert.equal(await value(page, id), saved, `Saved #${id}`);
    }

    await select(page, 'wpm', '750');
    await press(page, 'Space');
    await eventually(() => visible(page, 'summary'), 'the end-of-article summary');
    assert.equal(await text(page, 'shown'), '15');
    assert.equal(await text(page, 'target'), '750 wpm');
    assert.equal(await text(page, 'pauses'), '0');
    assert.equal(await text(page, 'rewinds'), '0');
    await select(page, 'effort', '4');
    assert.equal(await label(page), 'Replay');
    await screenshot(page, 'reader-summary');
    await click(page, 'play');
    assert.equal(await visible(page, 'summary'), false);
    await click(page, 'close');
    await closed(page);
    await openReader(page);
    await trigger(page);
    await closed(page);
  });

  await t.test('Does not read listings or articles on other sites', async () => {
    await page.navigate(listing);
    await openReader(page);
    assert.equal(await text(page, 'headline'), 'No article found');
    assert.equal(await visible(page, 'notice'), true);
    assert.equal(await visible(page, 'play'), false);
    await click(page, 'close');
    await closed(page);

    await page.navigate(otherSite);
    await trigger(page);
    assert.equal(await page.evaluate('document.querySelector("#rsvp-reader") === null'), true);
  });

  await t.test('Reads a public Il Post article', { skip: !liveArticle && 'Set RSVP_LIVE_URL to a public Il Post article' }, async () => {
    const url = new URL(liveArticle);
    assert.ok(['https://www.ilpost.it', 'https://ilpost.it'].includes(url.origin));
    const livePage = await browser.page();
    await livePage.navigate(url.href);
    await eventually(() => livePage.evaluate(
      'document.querySelector("main article #singleBody p")?.checkVisibility()'
    ), 'visible article content');
    await openReader(livePage);
    assert.equal(await visible(livePage, 'word'), true);
    assert.ok(await reader(livePage, root => /[\p{L}\p{N}]/u.test(root.getElementById('word').textContent)));
    assert.equal(await text(livePage, 'headline'), await livePage.evaluate(
      'document.querySelector("main article h1").innerText.trim().replace(/\\s+/g," ")'
    ));
    assert.ok(await reader(livePage, root => {
      const first = document.querySelector('main article #singleBody > p');
      return first.innerText.trim().startsWith(root.getElementById('word').textContent);
    }));
    await click(livePage, 'close');
    await closed(livePage);
  });
});
