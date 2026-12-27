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
  assert.deepEqual(preferences({ ...saved, text: 'unrelated' }), saved);
  assert.equal(preferences({ wpm: 150 }).wpm, 150);
});

test('default to Italian for new profiles, legacy settings and unknown languages', () => {
  for (const language of [undefined, 'it', 'unknown', null]) {
    assert.equal(preferences({ language, wpm: 300 }).language, 'it');
  }
});
