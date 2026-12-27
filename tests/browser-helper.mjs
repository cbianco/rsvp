import { spawn } from 'node:child_process';
import { existsSync, globSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

function chromePath() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  const app = 'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
  if (existsSync(join('/Applications', app))) return join('/Applications', app);
  const cache = join(homedir(), 'Library/Caches/ms-playwright/chromium-*/chrome-mac-*', app);
  return globSync(cache).sort().at(-1) ?? 'chrome';
}
const timeout = 10_000;

export async function eventually(check, description) {
  const end = performance.now() + timeout;
  do {
    const result = await check();
    if (result) return result;
    await delay(25);
  } while (performance.now() < end);
  throw new Error(`Timed out waiting for ${description}`);
}

export async function launchChrome(t) {
  const profile = await mkdtemp(join(tmpdir(), 'rsvp-chrome-'));
  const child = spawn(chromePath(), [
    '--headless',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    '--window-size=1440,900',
    '--remote-debugging-pipe',
    '--enable-unsafe-extension-debugging',
    `--user-data-dir=${profile}`,
    'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  const commands = new Map();
  const handlers = new Map();
  let nextId = 0;
  let failure;
  let stderr = '';
  let buffer = '';

  function fail(error) {
    failure ??= error;
    for (const { finish } of commands.values()) finish(failure);
  }

  child.stderr.setEncoding('utf8').on('data', chunk => {
    stderr = (stderr + chunk).slice(-4096);
  });
  const closed = new Promise(resolve => {
    child.once('close', (code, signal) => {
      fail(new Error(`Chrome for Testing exited (${signal ?? code}). ${stderr.trim()}`));
      resolve();
    });
  });
  child.on('error', error => {
    fail(new Error('Could not launch Chrome for Testing. Set CHROME_BIN to its executable.', { cause: error }));
  });

  function send(method, params = {}, sessionId) {
    if (failure) return Promise.reject(failure);
    return new Promise((resolve, reject) => {
      const id = ++nextId;
      const timer = setTimeout(() => finish(new Error(`Chrome did not answer ${method}`)), timeout);
      function finish(error, result) {
        clearTimeout(timer);
        commands.delete(id);
        if (error) reject(error);
        else resolve(result);
      }
      commands.set(id, { method, finish });
      child.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0', error => {
        if (error) finish(error);
      });
    });
  }

  child.stdio[4].setEncoding('utf8').on('data', chunk => {
    buffer += chunk;
    const messages = buffer.split('\0');
    buffer = messages.pop();
    for (const message of messages) {
      const { id, error, result, method, params, sessionId } = JSON.parse(message);
      const command = commands.get(id);
      if (command) {
        command.finish(error && new Error(`${command.method}: ${error.message}`), result);
      }
      const handler = handlers.get(`${sessionId}:${method}`);
      if (handler) handler(params).catch(fail);
    }
  });

  t.after(async () => {
    const kill = setTimeout(() => child.kill('SIGKILL'), 3_000);
    try {
      await send('Browser.close').catch(() => {});
      await closed;
    } finally {
      clearTimeout(kill);
      await rm(profile, { recursive: true, force: true, maxRetries: 3 });
    }
  });
  await send('Browser.getVersion');

  return {
    send,
    async page(existingId) {
      const targetId = existingId ?? (await send('Target.createTarget', { url: 'about:blank' })).targetId;
      await send('Target.activateTarget', { targetId });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const command = (method, params) => send(method, params, sessionId);
      return {
        command,
        async evaluate(expression) {
          const { result, exceptionDetails } = await command('Runtime.evaluate', {
            expression, awaitPromise: true, returnByValue: true
          });
          if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
          return result.value;
        },
        async navigate(url) {
          const { errorText, loaderId } = await command('Page.navigate', { url });
          if (errorText) throw new Error(`Could not open ${url}: ${errorText}`);
          await eventually(async () => {
            const { frameTree: { frame } } = await command('Page.getFrameTree');
            return (!loaderId || frame.loaderId === loaderId) &&
              await this.evaluate('document.readyState !== "loading"');
          }, `${url} to load`);
        },
        async intercept(routes) {
          const origins = new Set([...routes.keys()].map(url => new URL(url).origin));
          handlers.set(`${sessionId}:Fetch.requestPaused`, async ({ requestId, request }) => {
            const html = routes.get(request.url);
            await command('Fetch.fulfillRequest', {
              requestId,
              responseCode: html === undefined ? 404 : 200,
              responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }],
              body: Buffer.from(html ?? '').toString('base64')
            });
          });
          await command('Fetch.enable', { patterns: [...origins].map(origin => ({ urlPattern: origin + '/*' })) });
        }
      };
    }
  };
}
