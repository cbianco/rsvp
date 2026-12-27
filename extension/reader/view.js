const paths = {
  close: 'M6 6l12 12M18 6 6 18',
  focus: 'M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  settings: 'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  previous: 'M5 5v14M19 5 9 12l10 7Z',
  next: 'M19 5v14M5 5l10 7-10 7Z',
  slower: 'M5 12h14',
  faster: 'M5 12h14M12 5v14',
  replay: 'M4 10a8.3 8.3 0 1 1 1 6M4 4v6h6'
};

const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;

export const template = `
<dialog aria-labelledby="headline">
  <header>
    <div class="brand">
      <svg viewBox="0 0 20 22" aria-hidden="true"><path d="M1 4h5m8 0h5M1 18h5m8 0h5"/>
        <path class="signal" d="M10 1v6m0 8v6"/><circle class="signal" cx="10" cy="11" r="1"/></svg>
      RSVP
    </div>
    <h1 id="headline"></h1>
    <button id="focus" data-label="focus" data-key="F" aria-keyshortcuts="F" aria-pressed="false">${icon('focus')}</button>
    <button id="options" aria-controls="settings" aria-expanded="false" data-label="options" data-title="options">${icon('settings')}</button>
    <button id="close" data-label="close" data-key="Esc">${icon('close')}</button>
  </header>
  <div id="settings" hidden>
    <label><span data-i18n="language"></span><select id="language">
      <option value="it" lang="it">Italiano</option><option value="en" lang="en">English</option>
    </select></label>
    <label><span data-i18n="alignment"></span><select id="alignment">
      <option value="letter" data-i18n="letter"></option><option value="word" data-i18n="word"></option>
    </select></label>
    <label><span data-i18n="theme"></span><select id="theme">
      <option value="auto" data-i18n="auto"></option><option value="light" data-i18n="light"></option><option value="dark" data-i18n="dark"></option>
    </select></label>
    <label><span data-i18n="comma"></span><select id="comma"></select></label>
    <label><span data-i18n="period"></span><select id="period"></select></label>
    <button id="studies" data-i18n="studies"></button>
    <p id="studiesStatus" role="status"></p>
    <fieldset>
      <legend data-i18n="focus"></legend>
      <label><span data-i18n="focusSize"></span><select id="focusSize"></select></label>
      <label><span data-i18n="focusBackground"></span><select id="focusBackground">
        <option value="theme" data-i18n="matchTheme"></option>
        <option value="ivory" data-i18n="ivory"></option>
        <option value="charcoal" data-i18n="charcoal"></option>
        <option value="black" data-i18n="black"></option>
      </select></label>
      <label><input id="guides" type="checkbox"><span data-i18n="guides"></span></label>
      <label><input id="fullscreen" type="checkbox"><span data-i18n="fullscreen"></span></label>
      <label><input id="hideCursor" type="checkbox"><span data-i18n="hideCursor"></span></label>
    </fieldset>
  </div>
  <p id="notice" role="status" hidden></p>
  <main>
    <div id="reading" lang="it">
      <div class="stage" aria-hidden="true">
        <div id="word"><span id="before"></span><span id="pivot"></span><span id="after"></span></div>
      </div>
      <div id="context" lang="it" aria-live="polite"></div>
    </div>
    <div id="summary" hidden>
      <h2 tabindex="-1" data-i18n="summary"></h2>
      <dl>
        <div><dt data-i18n="shown"></dt><dd id="shown"></dd></div>
        <div><dt data-i18n="elapsed"></dt><dd id="elapsed"></dd></div>
        <div><dt data-i18n="target"></dt><dd id="target"><span></span> <span data-i18n="unit"></span></dd></div>
        <div><dt data-i18n="effective"></dt><dd id="effective"><span></span> <span data-i18n="unit"></span></dd></div>
        <div><dt data-i18n="pauses"></dt><dd id="pauses"></dd></div>
        <div><dt data-i18n="rewinds"></dt><dd id="rewinds"></dd></div>
      </dl>
      <div class="rating">
        <label><span data-i18n="effort"></span><select id="effort">
          <option value="" data-i18n="optional"></option><option value="1" data-i18n="low"></option><option>2</option>
          <option>3</option><option>4</option><option value="5" data-i18n="high"></option>
        </select></label>
        <button id="copy" data-i18n="copy"></button>
        <button id="study" aria-describedby="studyDetails" data-i18n="startStudy"></button>
      </div>
      <p id="studyDetails" data-i18n="studyDetails"></p>
      <p id="studyStatus" role="status"></p>
    </div>
    <div class="meter">
      <span id="count"></span>
      <progress data-label="progress"></progress>
      <span id="left"></span>
    </div>
    <div id="controls">
      <button id="red" role="switch" aria-checked="true"><span></span><span data-i18n="red"></span></button>
      <div class="transport">
        <button id="previous" data-label="previous" data-key="←">${icon('previous')}</button>
        <button id="play" aria-keyshortcuts="Space" autofocus>
          <svg id="start" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.9Q7 3.2 8.5 4l12 7q1.6 1 0 2l-12 7Q7 20.8 7 19Z"/></svg>
          <svg id="pause" viewBox="0 0 24 24" aria-hidden="true" hidden><path d="M5 4h5v16H5zM14 4h5v16h-5z"/></svg>
          <span id="again" hidden>${icon('replay')}</span>
        </button>
        <button id="next" data-label="next" data-key="→">${icon('next')}</button>
      </div>
      <div class="pace">
        <button id="slower" data-label="slower" data-key="↓">${icon('slower')}</button>
        <select id="wpm" data-label="wpm"></select>
        <button id="faster" data-label="faster" data-key="↑">${icon('faster')}</button>
      </div>
    </div>
    <footer>
      <span data-i18n="focusTip"></span>
      <span><kbd data-i18n="space"></kbd> <span data-i18n="toggle"></span></span>
      <span><kbd>←</kbd> <kbd>→</kbd> <span data-i18n="sentence"></span></span>
      <span><kbd>↓</kbd> <kbd>↑</kbd> <span data-i18n="pace"></span></span>
      <span><kbd>F</kbd> <span data-i18n="focus"></span></span>
    </footer>
  </main>
</dialog>`;
