import test from 'node:test';
import assert from 'node:assert/strict';
import { dueAt, phase, submit } from '../extension/study/study.mjs';

const start = Date.parse('2026-03-28T15:40:00Z');
const tomorrow = Date.parse('2026-03-29T15:40:00Z');
const study = { id: 'a', title: 'News', result: { changes: [{ key: 'wpm', value: 300 }] }, finishedAt: start };
const answers = new Map([['literal', ' A fact. '], ['inference', 'A connection.']]);
const ideas = new Map([['ideas', 'I remember the main idea.']]);
const marks = new Map([['literal', '0'], ['inference', '1'], ['recall', '3']]);

test('Recall opens exactly 24 hours after reading, even if the answers came later', () => {
  assert.equal(phase(study, start), 'immediate');
  const first = submit(study, 'immediate', answers, start + 3000);
  assert.equal(first.immediate.literal, 'A fact.');
  assert.equal(dueAt(first), tomorrow);
  assert.equal(phase(first, tomorrow - 1), 'waiting');
  assert.throws(() => submit(first, 'recall', ideas, tomorrow - 1));
  assert.throws(() => submit(first, 'immediate', answers, start + 4000));
  assert.throws(() => submit(first, 'review', marks, tomorrow));
  assert.equal(phase(first, tomorrow), 'recall');
});

test('A saved check keeps all three self-scores distinct, including zero and the original reading data', () => {
  const first = submit(study, 'immediate', answers, start);
  const review = submit(JSON.parse(JSON.stringify(first)), 'recall', ideas, tomorrow);
  assert.equal(phase(review, tomorrow), 'review');
  assert.equal(review.recall.at, tomorrow);
  assert.throws(() => submit(review, 'recall', ideas, tomorrow + 1));
  assert.throws(() => submit(review, 'review', new Map(), tomorrow));
  assert.throws(() => submit(review, 'review', new Map(marks).set('literal', '2'), tomorrow));
  assert.throws(() => submit(review, 'review', new Map(marks).set('recall', '4'), tomorrow));
  const result = submit(review, 'review', marks, tomorrow);
  assert.deepEqual(result.scores, { literal: 0, inference: 1, recall: 3 });
  assert.equal(phase(result, tomorrow), 'complete');
  assert.deepEqual(result.result, study.result);
  assert.throws(() => submit(result, 'review', marks, tomorrow));
});

test('A missed comprehension check stays unscored and recall still works', () => {
  assert.throws(() => submit(study, 'immediate', answers, tomorrow));
  const review = submit(study, 'recall', ideas, tomorrow + 100);
  const result = submit(review, 'review', new Map([['recall', '0']]), tomorrow + 200);
  assert.deepEqual(result.scores, { literal: null, inference: null, recall: 0 });
});

test('Blank answers never advance a check', () => {
  assert.throws(() => submit(study, 'immediate', new Map(answers).set('inference', '  '), start));
  assert.throws(() => submit(study, 'recall', new Map(), tomorrow));
});

test('a partner can set three reference ideas before the recall deadline', () => {
  const form = new Map(answers).set('reference', ' Main point.\nOne detail.');
  assert.throws(() => submit(study, 'immediate', form, start));
  form.set('reference', ' Main point.\nOne detail.\n Another detail.\n');
  const first = submit(study, 'immediate', form, start);
  assert.deepEqual(first.immediate.reference, ['Main point.', 'One detail.', 'Another detail.']);
  assert.throws(() => submit(first, 'immediate', answers, tomorrow - 1));
  const later = submit(first, 'recall', ideas, tomorrow);
  assert.deepEqual(later.immediate.reference, first.immediate.reference);
});
