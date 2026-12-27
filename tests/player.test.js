import test from 'node:test'
import assert from 'node:assert/strict'
import { Player } from '../extension/engine/player.js'

test('keeps printed words intact and aligns on letter graphemes', () => {
  const p = new Player(['«A» O’Neill — re-entry 3,14 «e\u0301lan» tomorrow!'])
  const words = []
  p.play(0)
  for (let i = 0; i < p.length; i++) {
    words.push(p.word)
    p.advance((i + 1) * 200)
  }
  assert.deepEqual(words, [
    { text: '«A»', pivot: 1 },
    { text: 'O’Neill', pivot: 3 },
    { text: 're-entry', pivot: 3 },
    { text: '3,14', pivot: 2 },
    { text: '«e\u0301lan»', pivot: 3 },
    { text: 'tomorrow!', pivot: 2 },
  ])
  assert.equal(p.length, 6)
  assert.throws(() => new Player([]), RangeError)
  assert.throws(() => new Player(['  — ... ']), RangeError)
})

test('applies live multipliers to the current dwell and remaining time', () => {
  const p = new Player(['Yesterday, yes; today: «No!»'])
  const pace = { wpm: 250, comma: 1.5, period: 2 }
  assert.equal(p.word.pivot, 3)
  assert.equal(p.remaining(pace), 1560)
  p.play(0)
  for (const t of [360, 720, 1080]) {
    assert.equal(p.delay(pace), 360)
    p.advance(t)
  }
  assert.equal(p.phase, 'playing')
  assert.equal(p.remaining(pace), 480)
  const faster = { ...pace, wpm: 500, period: 3 }
  assert.equal(p.delay(faster), 360)
  assert.equal(p.remaining(faster), 360)
  p.advance(1440)
  assert.equal(p.remaining(faster), 0)
})

test('navigates by sentence across paragraphs and restarts the first', () => {
  const p = new Player(['Go go. Next', 'Last.'])
  assert.equal(p.phase, 'ready')
  assert.equal(p.canPrevious, false)
  p.advance(0)
  p.pause()
  assert.equal(p.index, 0)
  p.move(1)
  assert.equal(p.word.text, 'Next')
  assert.equal(p.phase, 'ready')
  p.move(-1)
  p.play(0)
  p.advance(10)
  assert.deepEqual(p.context, { before: 'Go ', after: '' })
  assert.equal(p.canPrevious, true)
  p.move(-1)
  assert.equal(p.index, 0)
  p.move(1)
  p.move(1)
  assert.equal(p.canNext, false)
  p.move(1)
  assert.equal(p.word.text, 'Last.')
  p.advance(1000)
  assert.deepEqual(p.summary, { elapsedMs: 1000, shown: 5, wpm: 300, pauses: 0, rewinds: 1 })
})

test('includes paused time, excludes skipped words and resets stats on replay', () => {
  const p = new Player(['Start here. Skip. End.'])
  p.play(100)
  p.pause()
  p.pause()
  p.advance(400)
  p.play(800)
  p.pause()
  p.move(1)
  p.move(1)
  assert.equal(p.phase, 'paused')
  p.play(1600)
  assert.equal(p.summary, null)
  p.advance(1800)
  assert.equal(p.phase, 'finished')
  assert.deepEqual(p.summary, { elapsedMs: 1700, shown: 2, wpm: 71, pauses: 2, rewinds: 0 })
  assert.equal(p.canPrevious, false)
  p.move(-1)
  assert.equal(p.index, 3)
  p.play(2000)
  assert.equal(p.index, 0)
  assert.equal(p.summary, null)
  for (const t of [2250, 2500, 2750, 3000]) p.advance(t)
  assert.deepEqual(p.summary, { elapsedMs: 1000, shown: 4, wpm: 240, pauses: 0, rewinds: 0 })
})

test('a visit after two paused jumps counts once, even on the same word', () => {
  const player = new Player(['First.', 'Second.'])
  player.play(0)
  player.pause()
  player.move(1)
  player.move(-1)
  player.play(500)
  player.advance(750)
  player.advance(1000)
  assert.deepEqual(player.summary, { elapsedMs: 1000, shown: 3, wpm: 180, pauses: 1, rewinds: 1 })
})

test('applies the final dwell to a single word with a closing quote', () => {
  const player = new Player(['“𐐀e\u0301!”'])
  assert.equal(player.word.pivot, 3)
  player.play(0)
  assert.equal(player.delay({ wpm: 300, comma: 1, period: 2 }), 400)
  assert.equal(player.summary, null)
  player.advance(400)
  assert.equal(player.summary.wpm, 150)
})

test('keeps printed separators in paused context and finds repeated words', () => {
  const p = new Player(['Again — and again. Repeat it, repeat it.'])
  p.play(0)
  p.advance(200)
  p.pause()
  assert.deepEqual(p.context, { before: 'Again — ', after: ' again.' })
  p.move(1)
  p.play(400)
  p.advance(600)
  p.advance(800)
  p.pause()
  assert.deepEqual(p.context, { before: 'Repeat it, ', after: ' it.' })
})

test('keeps separated punctuation with the preceding word and uses its pause', () => {
  const p = new Player(['“Wait …” Then leave.'])
  assert.equal(p.length, 3)
  assert.equal(p.word.text, '“Wait …”')
  assert.equal(p.delay({ wpm: 250, comma: 1.5, period: 2 }), 480)
  assert.deepEqual(p.context, { before: '', after: ' Then leave.' })
})

test('an abbreviated Italian title stays with the name that follows', () => {
  const p = new Player(['Ask dott. Bianchi first. Then call.'])
  p.play(0)
  p.advance(240)
  assert.equal(p.delay({ wpm: 250, comma: 1.5, period: 2 }), 240)
  p.move(1)
  assert.equal(p.word.text, 'Then')
})
