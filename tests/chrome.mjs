import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { eventually, launchChrome } from './browser-helper.mjs';
import { checkStudy } from './study-browser.mjs';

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
  const keys = { Space: 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Escape: 27, KeyF: 70 };
  const key = code === 'Space' ? ' ' : code === 'KeyF' ? 'f' : code;
  for (const type of ['rawKeyDown', 'keyUp']) {
    await page.command('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: keys[code] });
  }
}

async function activate(page) {
  await page.command('Page.bringToFront');
  await eventually(() => page.evaluate('!document.hidden && document.hasFocus()'), 'the article tab to receive input');
  await page.evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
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

async function checkWordPixels(page) {
  const clip = await reader(page, root => {
    const { x, y, width, height } = root.getElementById('word').getBoundingClientRect();
    return { x, y, width, height, scale: 1 };
  });
  const { data } = await page.command('Page.captureScreenshot', { format: 'png', clip });
  const contrast = await page.evaluate(`(async () => {
    const image = await createImageBitmap(new Blob([Uint8Array.fromBase64('${data}')], { type: 'image/png' }));
    const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d');
    canvas.drawImage(image, 0, 0);
    const pixels = canvas.getImageData(0, 0, image.width, image.height).data;
    let min = 255, max = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      min = Math.min(min, pixels[i + 1]);
      max = Math.max(max, pixels[i + 1]);
    }
    return max - min;
  })()`);
  assert.ok(contrast > 80, 'the word must be painted above the full-screen backdrop');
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

async function installReader(t) {
  const browser = await launchChrome(t);
  const { id } = await browser.send('Extensions.loadUnpacked', { path: extension });
  await eventually(async () => {
    const { targetInfos } = await browser.send('Target.getTargets');
    return targetInfos.some(t => t.type === 'service_worker' && t.url === `chrome-extension://${id}/background.js`);
  }, 'the installed extension service worker');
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
  return { browser, id, page, trigger, openReader, closed };
}

test('Focus mode keeps the word centered, hides controls and remembers the guides', async t => {
  const { page, openReader, closed } = await installReader(t);
  await page.navigate(article);
  await openReader(page);
  const focus = () => reader(page, root => root.getElementById('focus').getAttribute('aria-pressed'));
  const full = () => page.evaluate('document.fullscreenElement?.id === "rsvp-reader"');
  async function checkStage({ guides, hideCursor }) {
    const state = await reader(page, root => {
      const dialog = root.querySelector('dialog');
      const stage = root.querySelector('.stage');
      const word = root.getElementById('word');
      const bounds = word.getBoundingClientRect();
      const pivot = root.getElementById('pivot').getBoundingClientRect();
      return {
        viewport: dialog.clientWidth === innerWidth && dialog.clientHeight === innerHeight,
        centered: Math.abs(pivot.x + pivot.width / 2 - innerWidth / 2) < 1 &&
          Math.abs(bounds.y + bounds.height / 2 - innerHeight / 2) < 1,
        fits: bounds.left >= 0 && bounds.right <= innerWidth,
        content: dialog.innerText.trim(),
        word: word.innerText,
        cursor: getComputedStyle(word).cursor,
        lines: getComputedStyle(stage).backgroundImage,
        ticks: ['::before', '::after'].map(pseudo => {
          const style = getComputedStyle(stage, pseudo);
          return style.display !== 'none' && style.content !== 'none' && parseFloat(style.height) > 0;
        })
      };
    });
    assert.equal(state.content, state.word);
    assert.ok(state.viewport && state.fits && state.centered, JSON.stringify(state));
    assert.equal(state.lines, 'none');
    assert.deepEqual(state.ticks, [guides, guides]);
    assert.equal(state.cursor === 'none', hideCursor);
    assert.equal(await visible(page, 'play'), false);
  }

  assert.equal(await focus(), 'false');
  await click(page, 'options');
  await select(page, 'alignment', 'letter');
  await select(page, 'wpm', '150');
  assert.equal(await value(page, 'focusSize'), '72');
  await click(page, 'options');
  await press(page, 'KeyF');
  assert.equal(await focus(), 'true');
  assert.equal(await text(page, 'word'), 'Maple');
  await press(page, 'Space');
  await checkStage({ guides: false, hideCursor: true });
  await screenshot(page, 'word-only');
  await click(page, 'word');
  assert.equal(await label(page), 'Riprendi');
  assert.ok(await visible(page, 'context'));
  await press(page, 'ArrowUp');
  assert.equal(await value(page, 'wpm'), '175');
  await press(page, 'ArrowRight');
  assert.equal(await text(page, 'word'), 'Lantern');
  await click(page, 'options');
  await select(page, 'focusSize', '96');
  await select(page, 'focusBackground', 'black');
  await click(page, 'guides');
  await click(page, 'hideCursor');
  await screenshot(page, 'focus-settings');
  await click(page, 'options');
  await click(page, 'word');
  assert.equal(await label(page), 'Pausa');
  await checkStage({ guides: true, hideCursor: false });
  assert.equal(await reader(page, root => getComputedStyle(root.getElementById('word')).fontSize), '96px');
  assert.equal(await reader(page, root => getComputedStyle(root.querySelector('dialog')).backgroundColor), 'rgb(0, 0, 0)');
  await screenshot(page, 'guided');
  await press(page, 'Space');
  const position = await text(page, 'count');
  await press(page, 'Escape');
  assert.equal(await focus(), 'false');
  assert.equal(await text(page, 'count'), position);
  await click(page, 'focus');
  await click(page, 'close');
  await closed(page);
  await openReader(page);
  assert.equal(await focus(), 'true');
  assert.equal(await value(page, 'focusSize'), '96');
  await page.command('Emulation.setDeviceMetricsOverride', {
    width: 375, height: 812, deviceScaleFactor: 1, mobile: false
  });
  await click(page, 'options');
  await screenshot(page, 'focus-narrow');
  await click(page, 'hideCursor');
  await click(page, 'options');
  await press(page, 'Space');
  await checkStage({ guides: true, hideCursor: true });
  await press(page, 'KeyF');
  assert.equal(await label(page), 'Pausa');
  assert.ok(await visible(page, 'play'));
  await press(page, 'Space');
  await page.command('Emulation.clearDeviceMetricsOverride');
  await click(page, 'options');
  await click(page, 'fullscreen');
  await click(page, 'focus');
  await eventually(full, 'native full screen for the reader');
  await press(page, 'Space');
  await checkStage({ guides: true, hideCursor: true });
  await screenshot(page, 'fullscreen');
  await checkWordPixels(page);
  await press(page, 'Escape');
  await eventually(async () => !(await full()) && await focus() === 'false', 'Escape back to the reader');
  await press(page, 'Space');
  await select(page, 'wpm', '750');
  await press(page, 'KeyF');
  await eventually(full, 'full screen after re-entering focus mode');
  await press(page, 'Space');
  await eventually(() => visible(page, 'summary'), 'the summary after full-screen playback');
  await eventually(async () => !(await full()), 'release full screen when reading ends');
  assert.equal(await text(page, 'shown'), '15');
  await press(page, 'Escape');
  await closed(page);
});

test('Unpacked extension', async t => {
  const { browser, id, page, trigger, openReader, closed } = await installReader(t);
  await t.test('Reads the article, controls playback and keeps preferences', async () => {
    await page.navigate(article);
    await openReader(page);
    assert.equal(await text(page, 'headline'), headline);
    assert.equal(await visible(page, 'word'), true);
    assert.equal(await text(page, 'word'), 'Maple');
    assert.equal(await text(page, 'context'), 'Maple leaves drift, then settle.');
    assert.equal(await text(page, 'count'), '1 / 15');
    assert.equal(await value(page, 'language'), 'it');
    assert.equal(await label(page), 'Avvia');
    assert.equal(await reader(page, root => root.getElementById('play').title), 'Avvia (Spazio)');
    assert.equal(await value(page, 'wpm'), '250');
    assert.equal(await red(page), 'true');
    assert.equal(await reader(page, root => root.getElementById('previous').disabled), true);
    await screenshot(page, 'reader-paused');
    await click(page, 'options');
    assert.equal(await reader(page, root => root.querySelector('#comma option:checked').text), '1,5×');
    assert.equal(await text(page, 'studies'), 'Prove salvate');
    await screenshot(page, 'reader-settings-it');
    await page.command('Emulation.setDeviceMetricsOverride', {
      width: 375, height: 812, deviceScaleFactor: 1, mobile: false
    });
    assert.ok(await reader(page, root => {
      const dialog = root.querySelector('dialog');
      return dialog.scrollWidth <= dialog.clientWidth;
    }));
    await screenshot(page, 'reader-narrow');
    await page.command('Emulation.clearDeviceMetricsOverride');
    await select(page, 'language', 'en');
    assert.equal(await label(page), 'Play');
    assert.equal(await reader(page, root => root.querySelector('#comma option:checked').text), '1.5×');
    await click(page, 'options');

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
    await activate(page);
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
    for (const [id, saved] of Object.entries({ language: 'en', wpm: '300', theme: 'dark', alignment: 'word', comma: '2.5', period: '1' })) {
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
    await click(page, 'options');
    await select(page, 'language', 'it');
    await trigger(page);
    await closed(page);
  });

  await t.test('Does not read listings or articles on other sites', async () => {
    await page.navigate(listing);
    await openReader(page);
    assert.equal(await text(page, 'headline'), 'Nessun articolo trovato');
    assert.equal(await visible(page, 'focus'), false);
    assert.equal(await visible(page, 'notice'), true);
    assert.equal(await visible(page, 'play'), false);
    await click(page, 'close');
    await closed(page);

    await page.navigate(otherSite);
    await trigger(page);
    assert.equal(await page.evaluate('document.querySelector("#rsvp-reader") === null'), true);
  });

  await t.test('Records settings only for the current run and starts a local reading check', async () => {
    await page.navigate(article);
    await openReader(page);
    await click(page, 'options');
    await select(page, 'alignment', 'word');
    await select(page, 'wpm', '300');
    await press(page, 'Space');
    await click(page, 'options');
    assert.equal(await label(page), 'Riprendi');
    await select(page, 'language', 'en');
    assert.equal(await label(page), 'Resume');
    await select(page, 'language', 'it');
    const before = await red(page);
    await click(page, 'red');
    await select(page, 'alignment', 'letter');
    await select(page, 'wpm', '725');
    await press(page, 'KeyF');
    await press(page, 'Space');
    assert.equal(await visible(page, 'play'), false);
    await press(page, 'ArrowUp');
    await eventually(() => visible(page, 'summary'), 'reading check summary');
    await select(page, 'effort', '3');
    await click(page, 'slower');
    assert.equal(await text(page, 'target'), '750 ppm');
    assert.equal(await text(page, 'study'), 'Inizia la prova');
    assert.equal(await label(page), 'Rileggi');
    await screenshot(page, 'reading-check');

    await click(page, 'study');
    const { result } = await checkStudy(browser, id, headline, screenshot, async () => {
      await eventually(async () => await label(page) === 'Replay', 'English in the open reader');
      assert.equal(await text(page, 'target'), '750 wpm');
      assert.equal(await text(page, 'study'), 'Open reading check');
    });
    assert.equal(result.shown, 15);
    assert.equal(result.pauses, 1);
    assert.equal(result.effort, 3);
    assert.equal(result.finalWpm, 750);
    assert.equal(result.initialSettings.wpm, 300);
    assert.equal(result.initialSettings.language, 'it');
    assert.equal(result.finalSettings.language, 'it');
    assert.equal(result.initialSettings.focus, false);
    assert.equal(result.finalSettings.focus, true);
    assert.equal(String(result.initialSettings.red), before);
    assert.equal(result.finalSettings.red, before !== 'true');
    assert.equal(result.finalSettings.alignment, 'letter');
    assert.deepEqual(result.changes.map(c => [c.key, c.value]), [
      ['language', 'en'], ['language', 'it'],
      ['red', before !== 'true'], ['alignment', 'letter'], ['wpm', 725], ['focus', true], ['wpm', 750]
    ]);
    for (const change of result.changes) {
      assert.ok(change.word >= 1 && change.word <= 15);
      assert.ok(change.atMs >= 0 && change.atMs <= result.elapsedMs);
    }
    await activate(page);
    await eventually(async () => await text(page, 'study') === 'Inizia la prova', 'deletion reflected in the reader');
    await click(page, 'options');
    await click(page, 'studies');
    const libraryTab = await eventually(async () => {
      const { targetInfos } = await browser.send('Target.getTargets');
      return targetInfos.find(t => t.type === 'page' && t.url === `chrome-extension://${id}/study/index.html`);
    }, 'saved checks from the reader settings');
    const library = await browser.page(libraryTab.targetId);
    await eventually(() => library.evaluate('document.querySelector("#library")?.checkVisibility()'), 'saved checks');
    assert.equal(await library.evaluate('document.querySelectorAll("li").length'), 0);
    await library.command('Page.close');
    await activate(page);
    await click(page, 'close');
    await closed(page);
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
