import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../extension/engine/player.js';
import { Session } from '../extension/reader/session.js';
import { defaults } from '../extension/reader/settings.js';

test('uses the first play settings and records real changes across a pause and resume', () => {
  const player = new Player(['First. Last.']);
  const session = new Session(defaults);
  const change = (key, value, now) => session.change(key, value, player.index, now);
  change('wpm', 325, 10);
  session.play(100);
  player.play(100);
  change('wpm', 325, 125);
  change('red', false, 150.5);
  player.advance(175);
  change('wpm', 350, 200);
  player.pause();
  change('theme', 'dark', 400);
  change('alignment', 'word', 400);
  player.move(-1);
  change('comma', 1, 650);
  session.play(800);
  player.play(800);
  change('period', 3, 950);
  player.advance(1000);
  player.advance(1300);
  assert.deepEqual(session.finish(player.summary), {
    elapsedMs: 1200, shown: 4, pauses: 1, rewinds: 1, wpm: 200, finalWpm: 350, effort: null,
    initialSettings: { ...defaults, wpm: 325 },
    finalSettings: { language: 'it', wpm: 350, comma: 1, period: 3, red: false, alignment: 'word', theme: 'dark' },
    changes: [
      { atMs: 50.5, word: 1, key: 'red', value: false },
      { atMs: 100, word: 2, key: 'wpm', value: 350 },
      { atMs: 300, word: 2, key: 'theme', value: 'dark' },
      { atMs: 300, word: 2, key: 'alignment', value: 'word' },
      { atMs: 550, word: 1, key: 'comma', value: 1 },
      { atMs: 850, word: 1, key: 'period', value: 3 }
    ]
  });
});

test('a replay starts a fresh history without changing the finished result', () => {
  const session = new Session(defaults);
  const summary = { elapsedMs: 1000, shown: 1, pauses: 0, rewinds: 0, wpm: 60 };
  session.play(0);
  const first = session.finish(summary);
  session.change('wpm', 400, 0, 1300);
  session.play(2000);
  session.change('red', false, 0, 2100);
  const replay = session.finish(summary);
  assert.deepEqual(first, {
    ...summary, finalWpm: 250, effort: null,
    initialSettings: defaults, finalSettings: defaults, changes: []
  });
  assert.deepEqual(replay.initialSettings, { ...defaults, wpm: 400 });
  assert.deepEqual(replay.finalSettings, { ...defaults, wpm: 400, red: false });
  assert.deepEqual(replay.changes, [{ atMs: 100, word: 1, key: 'red', value: false }]);
});
