import { Player } from '../engine/player.js';
import { defaults, pauses, preferences, rates } from './settings.js';
import { template } from './view.js';

let active;
const letters = new Intl.Segmenter('it', { granularity: 'grapheme' });

function duration(ms) {
  const seconds = Math.ceil(ms / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function positionWord(root, alignment) {
  const word = root.getElementById('word');
  if (!word.offsetWidth) return;
  const anchor = alignment === 'word' ? word.offsetWidth / 2 :
    root.getElementById('before').offsetWidth + root.getElementById('pivot').offsetWidth / 2;
  const available = word.parentElement.clientWidth / 2 - 4;
  const scale = Math.min(1, available / Math.max(anchor, word.offsetWidth - anchor));
  word.style.transform = `scale(${scale}) translateX(-${anchor}px)`;
}

function showContext(box, player) {
  box.replaceChildren();
  if (player.phase === 'playing') return;
  const current = document.createElement('strong');
  current.textContent = player.word.text;
  const { before, after } = player.context;
  box.append(before, current, after);
  box.scrollTop = current.getBoundingClientRect().top - box.getBoundingClientRect().top +
    box.scrollTop - (box.clientHeight - current.offsetHeight) / 2;
}

function bindPlayer(root, player, settings, signal) {
  const get = id => root.getElementById(id);
  const dialog = root.querySelector('dialog');
  const progress = root.querySelector('progress');
  const play = get('play');
  const speed = get('wpm');
  const panel = get('settings');
  let timer;
  let wordStarted;
  let result;
  progress.max = player.length;
  for (let rate = rates.min; rate <= rates.max; rate += rates.step) {
    speed.add(new Option(rate + ' wpm', rate));
  }
  for (const id of ['comma', 'period']) {
    for (const factor of pauses) get(id).add(new Option(factor + '×', factor));
  }

  function paintWord() {
    const { text, pivot } = player.word;
    const letter = letters.segment(text).containing(pivot).segment;
    get('before').textContent = text.slice(0, pivot);
    get('pivot').textContent = letter;
    get('after').textContent = text.slice(pivot + letter.length);
    positionWord(root, settings.alignment);
    get('previous').disabled = !player.canPrevious;
    get('next').disabled = !player.canNext;
    progress.value = player.index + 1;
    get('count').textContent = (player.index + 1) + ' / ' + player.length;
    get('left').textContent = duration(player.remaining(settings)) + ' left';
  }

  function showSummary() {
    result = { ...player.summary, finalWpm: settings.wpm };
    get('shown').textContent = result.shown;
    get('elapsed').textContent = duration(result.elapsedMs);
    get('target').textContent = result.finalWpm + ' wpm';
    get('effective').textContent = result.wpm + ' wpm';
    get('pauses').textContent = result.pauses;
    get('rewinds').textContent = result.rewinds;
    get('effort').value = '';
    get('copy').textContent = 'Copy results';
    get('left').textContent = 'Finished';
    get('previous').disabled = get('next').disabled = true;
    root.querySelector('h2').focus();
  }

  function render() {
    const playing = player.phase === 'playing';
    const finished = player.phase === 'finished';
    const labels = { ready: 'Play', playing: 'Pause', paused: 'Resume', finished: 'Replay' };
    play.setAttribute('aria-label', labels[player.phase]);
    play.title = labels[player.phase] + ' (Space)';
    get('start').toggleAttribute('hidden', playing || finished);
    get('pause').toggleAttribute('hidden', !playing);
    get('again').hidden = !finished;
    get('summary').hidden = !finished;
    get('reading').hidden = finished;
    if (finished) return showSummary();
    paintWord();
    showContext(get('context'), player);
  }

  function schedule(start) {
    wordStarted = start;
    const deadline = start + player.delay(settings);
    timer = setTimeout(() => {
      const now = performance.now();
      player.advance(now);
      if (player.phase === 'finished') return render();
      paintWord();
      schedule(now);
    }, Math.max(0, deadline - performance.now()));
  }

  function pause() {
    if (player.phase !== 'playing') return;
    clearTimeout(timer);
    player.pause();
    render();
  }

  function togglePlay() {
    if (player.phase === 'playing') return pause();
    if (document.hidden) return;
    setOptions(false);
    const now = performance.now();
    player.play(now);
    render();
    play.focus({ preventScroll: true });
    schedule(now);
  }

  function move(direction) {
    if (direction === -1 ? !player.canPrevious : !player.canNext) return;
    clearTimeout(timer);
    player.move(direction);
    render();
    if (player.phase === 'playing') schedule(performance.now());
  }

  function setOptions(open) {
    if (open) pause();
    panel.hidden = !open;
    get('options').setAttribute('aria-expanded', String(open));
  }

  function applyPreferences() {
    dialog.dataset.theme = settings.theme;
    get('red').setAttribute('aria-checked', String(settings.red));
    get('pivot').classList.toggle('lit', settings.red);
    for (const key of ['wpm', 'comma', 'period', 'alignment', 'theme']) get(key).value = settings[key];
    get('slower').disabled = settings.wpm <= rates.min;
    get('faster').disabled = settings.wpm >= rates.max;
    if (player.phase !== 'finished') paintWord();
  }

  function change(key, value) {
    settings[key] = value;
    if (key === 'wpm' && player.phase === 'playing') {
      clearTimeout(timer);
      schedule(wordStarted);
    }
    applyPreferences();
    chrome.storage.local.set({ [key]: value }).catch(() => {
      get('notice').hidden = false;
      get('notice').textContent = 'Changes apply to this session only.';
    });
  }

  for (const key of ['wpm', 'comma', 'period', 'alignment', 'theme']) {
    get(key).onchange = event => {
      const value = event.target.value;
      change(key, typeof defaults[key] === 'number' ? Number(value) : value);
      play.focus({ preventScroll: true });
    };
  }
  get('red').onclick = () => change('red', !settings.red);
  get('slower').onclick = () => change('wpm', settings.wpm - rates.step);
  get('faster').onclick = () => change('wpm', settings.wpm + rates.step);
  get('options').onclick = () => setOptions(panel.hidden);
  get('previous').onclick = () => move(-1);
  get('next').onclick = () => move(1);
  play.onclick = togglePlay;
  get('controls').addEventListener('click', event => {
    if (event.detail && event.target.closest('button')) play.focus({ preventScroll: true });
  });
  get('effort').onchange = () => { get('copy').textContent = 'Copy results'; };
  get('copy').onclick = async () => {
    const effort = Number(get('effort').value) || null;
    try {
      await navigator.clipboard.writeText(JSON.stringify({ ...result, effort }));
      get('copy').textContent = 'Copied';
    } catch {
      get('copy').textContent = 'Copy failed';
    }
  };

  const shortcuts = {
    Space: togglePlay,
    ArrowLeft: () => move(-1),
    ArrowRight: () => move(1),
    ArrowDown: () => get('slower').click(),
    ArrowUp: () => get('faster').click()
  };
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    const action = shortcuts[event.code];
    if (!action || root.activeElement instanceof HTMLSelectElement) return;
    if (event.code === 'Space' && root.activeElement !== play &&
        root.activeElement?.matches('button:focus-visible')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat || event.code !== 'Space') action();
  }, { capture: true, signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }, { signal });
  const resize = new ResizeObserver(() => positionWord(root, settings.alignment));
  resize.observe(get('word').parentElement);
  signal.addEventListener('abort', () => {
    clearTimeout(timer);
    resize.disconnect();
  }, { once: true });
  applyPreferences();
  render();
}

export async function toggle(extractArticle) {
  if (active) return active.abort();
  const controller = new AbortController();
  active = controller;
  const { signal } = controller;
  const host = document.createElement('div');
  host.id = 'rsvp-reader';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = template;
  const dialog = root.querySelector('dialog');
  const close = () => controller.abort();
  signal.addEventListener('abort', () => {
    dialog.close();
    host.remove();
    active = null;
  }, { once: true });
  window.addEventListener('pagehide', close, { signal });
  window.navigation?.addEventListener('currententrychange', close, { signal });
  try {
    const [stylesheet, saved] = await Promise.all([
      fetch(chrome.runtime.getURL('reader/reader.css')).then(response => response.text()),
      chrome.storage.local.get(defaults)
    ]);
    if (signal.aborted) return;
    const styles = new CSSStyleSheet();
    styles.replaceSync(stylesheet);
    root.adoptedStyleSheets = [styles];
    const article = extractArticle(document);
    const settings = preferences(saved);
    const player = article?.paragraphs.some(text => /[\p{L}\p{N}]/u.test(text)) ? new Player(article.paragraphs) : null;
    const headline = root.getElementById('headline');
    headline.textContent = player ? article.title || 'Il Post' : 'No article found';
    headline.title = headline.textContent;
    dialog.dataset.theme = settings.theme;
    root.getElementById('close').onclick = close;
    dialog.oncancel = event => { event.preventDefault(); close(); };
    if (!player) {
      root.querySelector('main').hidden = true;
      root.getElementById('options').hidden = true;
      const notice = root.getElementById('notice');
      notice.textContent = 'Open an article on Il Post and wait for the text to load, then try again.';
      notice.hidden = false;
    }
    document.documentElement.append(host);
    dialog.showModal();
    if (player) bindPlayer(root, player, settings, signal);
  } catch (error) {
    close();
    throw error;
  }
}
