import test from 'node:test';
import assert from 'node:assert/strict';
import { adapterFor } from '../extension/sites.js';
import { defaults, preferences } from '../extension/reader/settings.js';

test('route only the two supported secure Il Post origins', () => {
  for (const host of ['ilpost.it', 'www.ilpost.it']) {
    assert.equal(adapterFor(`https://${host}/2026/12/01/story/?ref=home`), 'adapters/ilpost.js');
  }
  for (const url of [undefined, 'not a URL', 'chrome://extensions', 'http://ilpost.it/',
    'https://ilpost.it.example.org/', 'https://info.ilpost.it/', 'https://www.ilpost.it:8443/']) {
    assert.equal(adapterFor(url), undefined);
  }
});

test('restore only valid preferences and preserve an explicit false', () => {
  assert.deepEqual(preferences({}), defaults);
  for (const wpm of [149, 151, 800, null, '250']) {
    assert.deepEqual(preferences({ wpm, red: 1, period: -1, comma: 0, theme: 'unknown' }), defaults);
  }
  const saved = { language: 'en', wpm: 750, comma: 1, period: 2.5, red: false, alignment: 'word', theme: 'dark' };
  assert.deepEqual(preferences({ ...saved, text: 'unrelated' }), {
    ...saved, focus: false, guides: false, focusSize: 72, focusBackground: 'theme',
    fullscreen: false, hideCursor: true
  });
  assert.equal(preferences({ wpm: 150 }).wpm, 150);
});

test('restore focus controls independently and accept only listed sizes and backgrounds', () => {
  const saved = { focus: true, guides: true, fullscreen: true, hideCursor: false };
  assert.deepEqual(preferences(saved), { ...defaults, ...saved });
  for (const focusSize of [40, 48, 56, 64, 72, 80, 96, 112, 128]) {
    assert.equal(preferences({ focusSize }).focusSize, focusSize);
  }
  for (const focusBackground of ['theme', 'ivory', 'charcoal', 'black']) {
    assert.equal(preferences({ focusBackground }).focusBackground, focusBackground);
  }
  for (const focusSize of [32, 68, 144, '96', null]) {
    assert.deepEqual(preferences({
      focusSize, focusBackground: 'dark', focus: 1, guides: 'true', fullscreen: 'false', hideCursor: 0
    }), defaults);
  }
  assert.equal(preferences({ focus: false, guides: true }).guides, true);
});

test('default to Italian for new profiles, legacy settings and unknown languages', () => {
  for (const language of [undefined, 'it', 'unknown', null]) {
    assert.equal(preferences({ language, wpm: 300 }).language, 'it');
  }
});
