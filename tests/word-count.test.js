import assert from 'node:assert/strict'
import test from 'node:test'
import { Player } from '../extension/engine/player.js'

const commands = ['play', 'pause', 'advance', 'previous', 'next']
const maxDepth = 7

// Each column gives the sentence jump destination from that word index.
const articles = [
  { paragraphs: ['Read.'], previous: [0], next: [0] },
  { paragraphs: ['Read Read.', 'Read.', 'Read.'], previous: [0, 0, 0, 2], next: [2, 2, 3, 3] },
]

function check(article, prefix) {
  const player = new Player(article.paragraphs)
  const length = article.next.length
  assert.equal(player.length, length)
  let phase = 'ready'
  let index = 0
  let visits = [false]
  const trace = []

  function step(command) {
    trace.push(command)
    const now = trace.length * 250
    const before = index
    switch (command) {
      case 'play':
        player.play(now)
        if (phase === 'finished') {
          visits = []
          index = 0
        }
        phase = 'playing'
        break
      case 'pause':
        player.pause()
        if (phase === 'playing') phase = 'paused'
        break
      case 'advance':
        player.advance(now)
        if (phase === 'playing') {
          if (index === length - 1) phase = 'finished'
          else index++
        }
        break
      case 'previous':
      case 'next':
        player.move(command === 'previous' ? -1 : 1)
        if (phase !== 'finished') index = article[command][index]
        break
    }

    // A visit spans consecutive steps at one position. Count it if any step plays.
    if (!visits.length || index !== before) visits.push(false)
    if (phase === 'playing') visits[visits.length - 1] = true
    assert.equal(player.phase, phase, 'phase')
    assert.equal(player.index, index, 'word index')
    if (phase === 'finished') {
      assert.equal(player.summary?.shown, visits.filter(Boolean).length, 'words shown')
    } else {
      assert.equal(player.summary, null, 'premature summary')
    }
  }

  try {
    for (const command of prefix) step(command)
    // Finish the current session to expose the count even for a paused prefix.
    if (phase === 'ready' || phase === 'paused') step('play')
    for (let i = index; i < length && phase !== 'finished'; i++) step('advance')
    assert.equal(phase, 'finished')
  } catch (error) {
    throw new Error(`${length} word(s), prefix length ${prefix.length}: ${trace.join(' → ')}`, { cause: error })
  }
}

function* sequences(length) {
  if (!length) {
    yield []
    return
  }
  for (const prefix of sequences(length - 1)) {
    for (const command of commands) yield [...prefix, command]
  }
}

test('counts each played visit once across all command sequences up to seven steps', t => {
  let checked = 0
  for (let depth = 0; depth <= maxDepth; depth++) {
    for (const prefix of sequences(depth)) {
      for (const article of articles) {
        check(article, prefix)
        checked++
      }
    }
  }
  assert.equal(checked, 195312)
  t.diagnostic(`${checked} article and command combinations checked`)
})
