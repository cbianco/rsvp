const sentences = new Intl.Segmenter('it', { granularity: 'sentence' })
const graphemes = new Intl.Segmenter('it', { granularity: 'grapheme' })
const title = /\b(?:dott|sig|prof|ing|avv|dr)\.$/iu
const printedWord = /(?:\p{Sc}\s+)?\S+(?:\s+[\p{Pe}\p{Pf}.!?,…;:%]+(?=\s|$))*/gu

function* sentenceTexts(paragraph) {
  let pending = ''
  for (const { segment } of sentences.segment(paragraph)) {
    pending += segment
    if (title.test(pending.trimEnd())) continue
    yield pending.trim()
    pending = ''
  }
  if (pending) yield pending.trim()
}

/** The pivot is a UTF-16 offset at the start of a complete grapheme. */
function makeWord(text) {
  const offsets = []
  for (const { index, segment } of graphemes.segment(text)) {
    if (/[\p{L}\p{N}]/u.test(segment)) offsets.push(index)
  }
  const n = offsets.length
  if (n === 0) return null
  return { text, pivot: offsets[n === 1 ? 0 : n <= 5 ? 1 : n <= 8 ? 2 : 3] }
}

function framesFor(paragraphs) {
  const frames = []
  for (const paragraph of paragraphs) {
    for (const text of sentenceTexts(paragraph)) {
      const sentence = { text, start: frames.length }
      for (const match of text.matchAll(printedWord)) {
        const word = makeWord(match[0])
        if (!word) continue
        const end = word.text.replace(/[\p{Pe}\p{Pf}"'’”]+$/u, '')
        const pause = /[.!?…]$/.test(end) && !title.test(end) ? 'period' : /[,;:]$/.test(end) ? 'comma' : null
        frames.push({ word, sentence, offset: match.index, pause })
      }
      sentence.end = frames.length
    }
  }
  if (!frames.length) throw new RangeError('The article contains no words')

  let commas = 0, periods = 0
  for (let i = frames.length - 1; i >= 0; i--) {
    const frame = frames[i]
    if (frame.pause === 'comma') commas++
    if (frame.pause === 'period') periods++
    frame.commas = commas
    frame.periods = periods
  }
  return frames
}

/** Pass monotonic milliseconds to playback controls. Call advance after each dwell. */
export class Player {
  #frames
  #run
  phase = 'ready'
  index = 0
  summary = null

  /** @param {string[]} paragraphs Article paragraphs in reading order. */
  constructor(paragraphs) {
    this.#frames = framesFor(paragraphs)
  }

  get length() { return this.#frames.length }
  get #current() { return this.#frames[this.index] }
  get word() { return this.#current.word }
  get context() {
    const { sentence, offset, word } = this.#current
    return {
      before: sentence.text.slice(0, offset),
      after: sentence.text.slice(offset + word.text.length)
    }
  }
  get canPrevious() { return this.phase !== 'finished' && this.index > 0 }
  get canNext() { return this.phase !== 'finished' && this.#current.sentence.end < this.length }

  /** @param {{wpm: number, comma: number, period: number}} settings Pause values are multipliers. */
  delay(settings) {
    const { pause } = this.#current
    return (60000 / settings.wpm) * (pause ? settings[pause] : 1)
  }

  /** Estimated milliseconds including the full current dwell. */
  remaining({ wpm, comma, period }) {
    if (this.phase === 'finished') return 0
    const { commas, periods } = this.#current
    return (60000 / wpm) * (this.length - this.index + commas * (comma - 1) + periods * (period - 1))
  }

  #visit(index) {
    if (this.#run && index !== this.index) this.#run.displayed = false
    this.index = index
    if (this.phase === 'playing' && !this.#run.displayed) {
      this.#run.displayed = true
      this.#run.shown++
    }
  }

  play(now) {
    if (this.phase === 'finished') {
      this.index = 0
      this.summary = null
      this.#run = null
    }
    this.#run ??= { started: now, shown: 0, pauses: 0, rewinds: 0, displayed: false }
    this.phase = 'playing'
    this.#visit(this.index)
  }

  pause() {
    if (this.phase !== 'playing') return
    this.phase = 'paused'
    this.#run.pauses++
  }

  /** Jump to the previous or next sentence. Back within the first restarts it. */
  move(direction) {
    const { start, end } = this.#current.sentence
    if (direction === -1 && this.canPrevious) {
      if (this.#run) this.#run.rewinds++
      this.#visit(start ? this.#frames[start - 1].sentence.start : 0)
    } else if (direction === 1 && this.canNext) {
      this.#visit(end)
    }
  }

  advance(now) {
    if (this.phase !== 'playing') return
    if (this.index + 1 < this.length) return this.#visit(this.index + 1)
    const { started, shown, pauses, rewinds } = this.#run
    const elapsedMs = now - started
    const wpm = elapsedMs > 0 ? Math.round(60000 * shown / elapsedMs) : 0
    this.phase = 'finished'
    this.summary = { elapsedMs, shown, wpm, pauses, rewinds }
  }
}
