# Read an article

[Load the extension in Chrome](../README.md) and open an article on Il Post. Pin **RSVP Reader** from the extensions menu for one-click access.

Click the extension icon. Check the headline and first sentence before starting. The reading clock starts when you press **Play**.

The reader and saved checks start in Italian, even if Chrome uses English. This guide uses the English controls. Click the sliders next to the headline and select **English** in the first menu. You can also change the language on the saved checks page. Open tabs update together. The article and your answers keep their original wording.

| Control | Action |
| --- | --- |
| Space | Play, pause, or resume. After the last word, start a new session. |
| Left arrow | Return to the previous sentence. Within the first sentence, restart it. |
| Right arrow | Jump to the next sentence. |
| Up and down arrows | Change the target pace by 25 words per minute. |
| Pace menu | Choose a pace between 150 and 750 words per minute. |
| Red letter | Toggle the highlight without moving the word. |
| F or the target icon | Toggle Focus mode at the current word. |
| Reading settings | Choose language, alignment, theme, punctuation pauses, and focus preferences. Open **Saved checks**. |
| Escape | Leave Focus mode. In the regular reader, close and discard unsaved results. |
| Extension icon | Close the reader and discard unsaved results. |

When you pause, the sentence appears with the current word in bold. Switching tabs pauses playback. Resume when you return. While using a menu, use its native keyboard controls.

## Read in Focus mode

Press **F** or click the target next to the settings icon. Press **Space** to start. During playback the word fills the center of the browser window. Click the reading area or press **Space** to pause and see the sentence and controls. Repeat to resume. The arrow keys still change the pace and move between sentences.

Open the sliders and find **Focus mode**. Chrome remembers these choices for the next article.

| Setting | Effect |
| --- | --- |
| Guides | Off by default. Turn on two short vertical marks above and below the center. The red letter and alignment remain independent. |
| Text size | Start at 72 px. Choose a size between 40 and 128 px. Long words shrink to fit the window. |
| Background | Match the current theme or choose ivory, charcoal, or black. |
| Full screen | Hide the browser toolbar too. Chrome requires an action such as starting playback or entering Focus mode. |
| Hide pointer | Hide the mouse pointer during playback. It returns when you pause. |

Press **Esc** to return to the regular reader at the current word. At the end, the summary appears automatically. Your session result includes the focus preferences and any changes you made during reading. Older checks retain their original settings.

## Adjust the pace

The initial pace is 250 words per minute. The reader holds a word for 1.5 times its usual duration at a comma, colon, or semicolon. It doubles the duration at a sentence ending. Choose **1×** in both pause menus for a uniform pace.

**Focus letter** keeps one letter between the guides. **Word center** centers the whole word. The highlighted letter can move in this mode. Try both settings at the same pace.

## Keep a session result

At the end, choose an optional effort rating between 1 and 5. Click **Copy results** to copy the session as JSON before you close or replay the article. Copying leaves the saved checks list unchanged.

Effective pace uses the number of word presentations divided by total elapsed minutes, including pauses. Replayed words count again. Skipped words do not count. The final setting is the last pace you chose. The progress bar tracks the current position in the article. None of these measures scores comprehension.

The result includes the settings at first play and at the end. Each change includes elapsed milliseconds and the word position, starting at 1. Changes during a pause count. Changes after the last word apply to your next session. Replay starts a fresh record.

## Check comprehension and recall

1. Choose your effort rating before you click **Start reading check**. This optional step saves the session and opens a new tab.
2. Answer both questions from memory right away. State one explicit fact and explain one inference from two details.
3. If you have a reading partner, ask them to enter three reference ideas in the optional guide. Leave the guide blank if you read alone.
4. Click **Save answers**. This locks the answers and hides them until you submit your recall. Bookmark the article separately if you want to find it later.
5. After 24 hours, right-click **RSVP Reader** in Chrome and choose **Options**. You can also open **Saved checks** in the reader settings.
6. Select the article. Recall the main idea and up to two supporting ideas before you reread the text.
7. Save your recall. Reopen the original article and compare your answers with the text. Score the fact and the inference separately, each out of 1. Score recall out of 3.
8. Click **Save scores** to lock the scores. You can still review the answers. Use **Copy JSON** or **Download JSON** to keep a copy.

The 24 hours start when reading ends. If you skip the first questions, the recall check still opens. The two missing scores remain empty. A score of zero means you attempted the question. These self-ratings help you compare your own sessions. They do not establish a validated reading speed.

## What stays on this device

Chrome saves preferences in your local profile. Only **Start reading check** saves the article title, timestamps, session result, and any answers, reference ideas, and scores you submit. Choose **Delete check** to remove a saved check from Chrome. Copies you exported remain yours to delete.

The extension reads visible text in the active tab. It saves neither the article body nor the URL and sends no text to a server. A missing article body produces a notice. On an unsupported site, hover over the extension's exclamation badge for details.

JSON keys stay the same in both languages. The session contains `initialSettings`, `finalSettings`, and `changes`. Each change has `atMs`, `word`, `key`, and `value`. A saved check embeds this session in `result`. Compare `finishedAt`, `immediate.at` when available, and `recall.at` to see the actual delays in milliseconds. Missing comprehension scores use `null`.
