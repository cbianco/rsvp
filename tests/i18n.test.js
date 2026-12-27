import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { messages as reader } from '../extension/reader/messages.js';
import { template } from '../extension/reader/view.js';
import { messages as study } from '../extension/study/messages.js';

const read = path => readFile(new URL('../extension/' + path, import.meta.url), 'utf8');

for (const [name, dictionaries, markup] of [
  ['reader', reader, template],
  ['reading checks', study, await read('study/index.html')]
]) {
  test(name + ' provides both translations for all controls and messages', () => {
    assert.deepEqual(Object.keys(dictionaries.it).sort(), Object.keys(dictionaries.en).sort());
    for (const language of ['it', 'en']) {
      const dictionary = dictionaries[language];
      for (const [, key] of markup.matchAll(/data-(?:i18n|label|title)="([^"]+)"/g)) {
        assert.ok(dictionary[key], language + ' is missing ' + key);
      }
      for (const [key, value] of Object.entries(dictionary)) {
        assert.ok(value.trim(), language + ' has an empty ' + key);
      }
    }
  });
}

test('the Chrome listing has both descriptions and falls back to Italian', async () => {
  const manifest = JSON.parse(await read('manifest.json'));
  assert.equal(manifest.default_locale, 'it');
  for (const language of ['it', 'en']) {
    const catalog = JSON.parse(await read('_locales/' + language + '/messages.json'));
    assert.ok(catalog.description.message.trim());
  }
});
