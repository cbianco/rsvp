const paths = {
  close: 'M6 6l12 12M18 6 6 18',
  settings: 'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  previous: 'M5 5v14M19 5 9 12l10 7Z',
  next: 'M19 5v14M5 5l10 7-10 7Z',
  slower: 'M5 12h14',
  faster: 'M5 12h14M12 5v14',
  replay: 'M4 10a8.3 8.3 0 1 1 1 6M4 4v6h6'
};

const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;

export const template = `
<dialog aria-labelledby="headline" lang="en">
  <header>
    <div class="brand">
      <svg viewBox="0 0 20 22" aria-hidden="true"><path d="M1 4h5m8 0h5M1 18h5m8 0h5"/>
        <path class="signal" d="M10 1v6m0 8v6"/><circle class="signal" cx="10" cy="11" r="1"/></svg>
      RSVP
    </div>
    <h1 id="headline"></h1>
    <button id="options" aria-controls="settings" aria-expanded="false" aria-label="Reading settings" title="Reading settings">${icon('settings')}</button>
    <button id="close" aria-label="Close reader" title="Close reader (Esc)">${icon('close')}</button>
  </header>
  <div id="settings" hidden>
    <label>Alignment<select id="alignment">
      <option value="letter">Focus letter</option><option value="word">Word center</option>
    </select></label>
    <label>Theme<select id="theme">
      <option value="auto">System</option><option value="light">Light</option><option value="dark">Dark</option>
    </select></label>
    <label>Comma pause<select id="comma"></select></label>
    <label>Sentence pause<select id="period"></select></label>
  </div>
  <p id="notice" role="status" hidden></p>
  <main>
    <div id="reading">
      <div class="stage" aria-hidden="true">
        <div id="word"><span id="before"></span><span id="pivot"></span><span id="after"></span></div>
      </div>
      <div id="context" lang="it" aria-live="polite"></div>
    </div>
    <div id="summary" hidden>
      <h2 tabindex="-1">End of article</h2>
      <dl>
        <div><dt>Words shown</dt><dd id="shown"></dd></div>
        <div><dt>Elapsed</dt><dd id="elapsed"></dd></div>
        <div><dt>Final setting</dt><dd id="target"></dd></div>
        <div><dt>Effective pace</dt><dd id="effective"></dd></div>
        <div><dt>Pauses</dt><dd id="pauses"></dd></div>
        <div><dt>Rewinds</dt><dd id="rewinds"></dd></div>
      </dl>
      <div class="rating">
        <label>Effort<select id="effort">
          <option value="">Optional</option><option value="1">1 · Low</option><option>2</option>
          <option>3</option><option>4</option><option value="5">5 · High</option>
        </select></label>
        <button id="copy">Copy results</button>
      </div>
    </div>
    <div class="meter">
      <span id="count"></span>
      <progress aria-label="Article progress"></progress>
      <span id="left"></span>
    </div>
    <div id="controls">
      <button id="red" role="switch" aria-checked="true"><span></span>Red letter</button>
      <div class="transport">
        <button id="previous" aria-label="Previous sentence" title="Previous sentence (←)">${icon('previous')}</button>
        <button id="play" aria-keyshortcuts="Space" autofocus>
          <svg id="start" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.9Q7 3.2 8.5 4l12 7q1.6 1 0 2l-12 7Q7 20.8 7 19Z"/></svg>
          <svg id="pause" viewBox="0 0 24 24" aria-hidden="true" hidden><path d="M5 4h5v16H5zM14 4h5v16h-5z"/></svg>
          <span id="again" hidden>${icon('replay')}</span>
        </button>
        <button id="next" aria-label="Next sentence" title="Next sentence (→)">${icon('next')}</button>
      </div>
      <div class="pace">
        <button id="slower" aria-label="Slower" title="Slower (↓)">${icon('slower')}</button>
        <select id="wpm" aria-label="Words per minute"></select>
        <button id="faster" aria-label="Faster" title="Faster (↑)">${icon('faster')}</button>
      </div>
    </div>
    <footer><span><kbd>Space</kbd> Play / pause</span><span><kbd>←</kbd> <kbd>→</kbd> Sentence</span><span><kbd>↓</kbd> <kbd>↑</kbd> Pace</span></footer>
  </main>
</dialog>`;
