# Verify RSVP Reader

Use Node.js 24 or later and a current Chrome for Testing executable. The tests use Node's built-in modules. No package install or build step is required.

## 1. Check playback and settings

Run the following command at the project root.

```sh
node --test
```

The unit tests supply timestamps directly. They check word boundaries, focus letters, duration estimates, sentence jumps, paused time, replays, preference validation, and site selection.

The suite also checks the word count for every sequence of up to seven playback commands on two short texts. Run `node --test tests/word-count.test.js` to isolate this check. See [verify-rsvp-count](../.agents/skills/verify-rsvp-count/SKILL.md) for the bounds and how to replay a failure.

## 2. Check extraction in a rendered document

Set `CHROME_BIN` to the Chrome for Testing executable if the runner cannot find it. The runner checks the macOS Applications directory, an existing local browser cache, and the `chrome` command.

```sh
node --test --test-name-pattern='Browser adapter' tests/chrome.mjs
```

Chrome renders local fixtures. The adapter must preserve the order of article paragraphs, lists, and quotations. It must skip hidden text, advertisements, recommendations, and captions.

## 3. Check the installed extension

```sh
node tests/chrome.mjs
```

The browser tests create temporary profiles. They use Chrome's private debugging pipe to load the unpacked extension and trigger its toolbar action. Chrome receives local HTML fixtures for the test URLs. The checks cover the dialog, playback, keyboard controls, tab switching, saved preferences, session results, and unsupported pages.

Set `RSVP_SCREENSHOTS` to a directory to save screenshots of the local fixtures. For example, run `RSVP_SCREENSHOTS=results node tests/chrome.mjs`.

The live check requires network access. Set `RSVP_LIVE_URL` to an accessible Il Post article. The test compares the headline and first word with the rendered article. It does not save the article or use your personal Chrome profile.

```sh
RSVP_LIVE_URL=https://www.ilpost.it/2026/12/26/banane-sport-ciclismo-tennis-corsa/ node tests/chrome.mjs
```
