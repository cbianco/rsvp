# <img src="docs/media/rsvp.svg" width="48" height="48" alt="" align="absmiddle"> RSVP Reader

RSVP Reader is a desktop Chrome extension that shows an article **one word at a time** in a fixed spot. You choose the pace, pause to see the full sentence, and go back when you miss a detail.

Version 0.3.0 supports **[Il Post](https://www.ilpost.it/) articles only**. It reads the text you can see on the page. Homepages, section pages, PDFs, and other sites are unsupported.

RSVP stands for *rapid serial visual presentation*. Try reading a sentence in the video to see how the format affects your eye movements and comprehension.

https://github.com/user-attachments/assets/0dc84e3e-c950-4382-ab14-27c7ea43814b

[Download the video](https://raw.githubusercontent.com/cbianco/rsvp/main/docs/media/why-rsvp.mp4) (720p, 2:13) · [English captions](docs/media/why-rsvp.vtt) · [Research and sources](docs/why-rsvp.md)

## Read your first article

1. [Download the extension ZIP](https://github.com/cbianco/rsvp/releases/download/v0.3.0/rsvp-reader-0.3.0.zip) and unzip it.
2. Open `chrome://extensions` in Chrome and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder that contains `manifest.json`.
4. Open [an article on Il Post](https://www.ilpost.it/2026/12/26/banane-sport-ciclismo-tennis-corsa/). Click **RSVP Reader** in Chrome's extensions menu.
5. Press **Space** to start. The default pace is 250 words per minute.

The interface starts in Italian. To switch to English, click the sliders next to the headline and select **English** under **Lingua**. The article stays in its original language.

## Reading controls

| Key | Action |
| --- | --- |
| Space | Pause to see the sentence, or resume reading. |
| ← or → | Go to the previous or next sentence. |
| ↑ or ↓ | Adjust the pace in steps of 25, between 150 and 750 words per minute. |
| F | Toggle Focus mode to show just the word during playback. |
| Esc | Leave Focus mode or close the reader. |

You can turn off the red letter, center each word, or adjust pauses at punctuation. [Focus settings](docs/reader.md#read-in-focus-mode) include text size, background, guides, and full screen.

## What did you remember?

At the end, compare your target pace with your actual pace, including pauses. Choose **Start reading check** to record a fact and an inference. After 24 hours, recall the main ideas and [score your own answers](docs/reader.md#check-comprehension-and-recall).

Chrome stores preferences and optional checks locally. A check includes the article title, session results, and your answers. The extension never saves the article body or URL. It sends no reading data to a server.

## More details

- [Reader guide](docs/reader.md) with settings and session exports
- [Research dossier in Italian](docs/ricerca/Lettura_RSVP.pdf), [bibliography](docs/ricerca/Bibliografia_RSVP.ris), and [reading experiment in Italian](docs/prima-prova.md)
- [Test instructions](docs/verification.md) for developers. If you cloned this repository, load the [extension folder](extension/) directly in Chrome. No build is required.

## License

[MIT License](LICENSE) © 2026 Cristian Bianco
