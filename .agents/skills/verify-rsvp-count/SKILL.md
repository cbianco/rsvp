---
name: verify-rsvp-count
description: Check the RSVP Player word count exhaustively within a fixed bound. Use when changing pause, resume, sentence jumps, replay, or how the session counts word presentations.
---

# Verify the RSVP word count

Each uninterrupted visit to a word position counts once if playback runs there, even across repeated pauses. A double count inflates the effective reading speed in the session summary.

From the RSVP root, run the focused check with Node.js 24 or later (verified on v26.15.1).

```sh
node --test tests/word-count.test.js
```

## Coverage

[The check](../../../tests/word-count.test.js) drives the real [Player](../../../extension/engine/player.js) through every sequence of zero through seven calls to `play`, `pause`, `advance`, `move(-1)` and `move(1)`. Each call is synchronous and the clock advances by 250 ms per step. The two inputs have one word and four words respectively. The second has three sentences with repeated text. Expect 195,312 combinations.

The reference tracks visits by position using fixed jump destinations. A paused jump alone adds nothing. Leaving a word and returning starts another visit, even during a pause. Replay starts a fresh count. Compare the public phase and index after each step and `summary.shown` at each finish. For unfinished prefixes the checker resumes if needed and advances to the end to read the summary.

This covers the counting behavior of `Player.#visit` and the five calls above. It assumes the fixture word boundaries. It leaves out other texts, longer arbitrary sequences, browser events, rendering, timer accuracy and the WPM calculation.

## Investigate a failure

Replay the printed calls on the named fixture. The prefix length separates the chosen commands from the automatic finish. Check the first differing phase, index or count against the [reader contract](../../../docs/reader.md) and [playback cases](../../../tests/player.test.js). If the trace is valid and the player violates the documented contract, report the bug with expected and actual values. Preserve the failing case. Correct a stale fixture or rule only with evidence of a changed contract.

To test sensitivity, copy `package.json`, the player and the check to a temporary directory with their relative paths intact. In that copy only, insert `this.#run.displayed = false` after `this.#run.pauses++`. If a refactor removed those fields, introduce the same fault in the new code by making resume count the current word again. Run the check. On the one-word input, play, pause, resume and advance must expose two presentations instead of one. Discard the scratch edit and rerun the original check.

## Last review

The initial commit (`git rev-list --max-parents=0 HEAD`) contains the reviewed player. The reviewed SHA-256 of `extension/engine/player.js` is `b839c2911d7a2173d567f64dafa7ae52a204cdff39b7821ada19fa71c8289a86`. Compare with `shasum -a 256 extension/engine/player.js`. If it differs, review all paths that change position, phase or count, including any new commands. Recheck the bounds, reproduce the deliberate failure and rerun clean before updating this record. For later reviews, record the reviewed commit from `git rev-parse HEAD` only when it contains the verified code.
