import { Player } from '../engine/player.js';
import { languageOf, localize } from './i18n.js';
import { messages } from './messages.js';
import { Session } from './session.js';
import { defaults, focusSizes, pauses, preferences, rates } from './settings.js';
import { template } from './view.js';

let active;
const letters = new Intl.Segmenter('it', { granularity: 'grapheme' });
const playLabels = { ready: 'play', playing: 'pause', paused: 'resume', finished: 'replay' };
const menus = ['language', 'wpm', 'comma', 'period', 'alignment', 'theme', 'focusSize', 'focusBackground'];
const checkboxes = ['guides', 'fullscreen', 'hideCursor'];

function localizeReader(root, language) {
  root.querySelector('dialog').lang = language;
  const dictionary = messages[language];
  localize(root, dictionary);
  for (const button of root.querySelectorAll('[data-key]')) {
    button.title = dictionary[button.dataset.label] + ' (' + button.dataset.key + ')';
  }
}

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

async function openStudy(id) {
  const message = { type: 'openStudy' };
  if (id) message.id = id;
  const response = await chrome.runtime.sendMessage(message);
  if (!response?.ok) throw new Error('Could not open reading checks');
}

function bindPlayer(root, player, session, title, signal) {
  const { settings } = session;
  const get = id => root.getElementById(id);
  const dialog = root.querySelector('dialog');
  const progress = root.querySelector('progress');
  const play = get('play');
  const speed = get('wpm');
  const panel = get('settings');
  const focus = get('focus');
  const studies = get('studies');
  const effort = get('effort');
  const study = get('study');
  let studyId;
  let listRequest;
  let timer;
  let wordStarted;
  progress.max = player.length;
  for (let rate = rates.min; rate <= rates.max; rate += rates.step) {
    speed.add(new Option('', rate));
  }
  for (const id of ['comma', 'period']) {
    for (const factor of pauses) get(id).add(new Option('', factor));
  }
  for (const size of focusSizes) get('focusSize').add(new Option(size + ' px', size));

  function setMessage(element, key) {
    if (key) element.dataset.i18n = key;
    else delete element.dataset.i18n;
    element.textContent = key ? messages[settings.language][key] : '';
  }

  function labelPlayback() {
    const dictionary = messages[settings.language];
    const label = dictionary[playLabels[player.phase]];
    play.setAttribute('aria-label', label);
    play.title = label + ' (' + dictionary.space + ')';
  }

  function showFocus() {
    const finished = player.phase === 'finished';
    const active = settings.focus && !finished;
    const dictionary = messages[settings.language];
    focus.hidden = finished;
    focus.setAttribute('aria-pressed', String(active));
    focus.title = dictionary[active ? 'exitFocus' : 'focus'] + ' (F)';
    get('close').title = active ? dictionary.close : dictionary.close + ' (Esc)';
    if (active) dialog.dataset.focus = player.phase;
    else delete dialog.dataset.focus;
    if (active && player.phase === 'playing') {
      dialog.scrollTop = 0;
      dialog.focus({ preventScroll: true });
    }
    if (!wantsFullscreen()) exitFullscreen();
  }

  function wantsFullscreen() {
    return settings.focus && settings.fullscreen && player.phase !== 'finished' && !signal.aborted;
  }

  function exitFullscreen() {
    if (document.fullscreenElement === root.host) document.exitFullscreen();
  }

  async function enterFullscreen() {
    if (!wantsFullscreen() || document.fullscreenElement) return;
    try {
      await root.host.requestFullscreen();
      if (!wantsFullscreen()) exitFullscreen();
    } catch {
      if (signal.aborted) return;
      change('fullscreen', false);
      setMessage(get('notice'), 'fullscreenError');
      get('notice').hidden = false;
    }
  }

  function toggleFocus() {
    if (player.phase === 'finished') return;
    setOptions(false);
    change('focus', !settings.focus);
    if (settings.focus) enterFullscreen();
    if (player.phase !== 'playing' || !settings.focus) play.focus({ preventScroll: true });
  }

  function translateMenus() {
    const { language } = settings;
    const number = new Intl.NumberFormat(language);
    for (const option of speed.options) option.text = option.value + ' ' + messages[language].unit;
    for (const option of root.querySelectorAll('#comma option, #period option')) {
      option.text = number.format(option.value) + '×';
    }
  }

  function showTimeLeft() {
    const dictionary = messages[settings.language];
    get('left').textContent = player.phase === 'finished' ? dictionary.finished
      : duration(player.remaining(settings)) + ' ' + dictionary.remaining;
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
    showTimeLeft();
  }

  function resetStudy() {
    studyId = null;
    effort.disabled = study.disabled = false;
    setMessage(study, 'startStudy');
    setMessage(get('studyStatus'));
  }

  function showSummary() {
    const finishedAt = Date.now();
    const { summary } = player;
    const current = () => !signal.aborted && player.summary === summary;
    let result = session.finish(summary);
    get('shown').textContent = result.shown;
    get('elapsed').textContent = duration(result.elapsedMs);
    get('target').firstElementChild.textContent = result.finalWpm;
    get('effective').firstElementChild.textContent = result.wpm;
    get('pauses').textContent = result.pauses;
    get('rewinds').textContent = result.rewinds;
    showTimeLeft();
    get('previous').disabled = get('next').disabled = true;
    root.querySelector('h2').focus();

    const copy = get('copy');
    const status = get('studyStatus');
    effort.value = '';
    setMessage(copy, 'copy');
    resetStudy();
    effort.onchange = () => {
      if (effort.disabled) return;
      result = { ...result, effort: Number(effort.value) || null };
      setMessage(copy, 'copy');
    };
    copy.onclick = async () => {
      if (!current()) return;
      const snapshot = result;
      try {
        await navigator.clipboard.writeText(JSON.stringify(snapshot));
        if (current() && result === snapshot) setMessage(copy, 'copied');
      } catch {
        if (current() && result === snapshot) setMessage(copy, 'copyError');
      }
    };

    study.onclick = async event => {
      if (!event.isTrusted || !current() || study.disabled) return;
      study.disabled = effort.disabled = true;
      setMessage(status);
      try {
        if (!studyId) {
          const record = { id: crypto.randomUUID(), title, finishedAt, result };
          await chrome.storage.local.set({ ['study:' + record.id]: record });
          if (!current()) return;
          studyId = record.id;
          setMessage(study, 'openStudy');
        }
        await openStudy(studyId);
      } catch {
        if (current()) setMessage(status, studyId ? 'openError' : 'saveError');
      } finally {
        if (current()) {
          study.disabled = false;
          effort.disabled = Boolean(studyId);
          if (!root.activeElement) study.focus({ preventScroll: true });
        }
      }
    };
  }

  function render() {
    const playing = player.phase === 'playing';
    const finished = player.phase === 'finished';
    labelPlayback();
    get('start').toggleAttribute('hidden', playing || finished);
    get('pause').toggleAttribute('hidden', !playing);
    get('again').hidden = !finished;
    get('summary').hidden = !finished;
    get('reading').hidden = finished;
    showFocus();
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
    if (settings.focus) play.focus({ preventScroll: true });
  }

  function togglePlay() {
    if (player.phase === 'playing') return pause();
    if (document.hidden) return;
    setOptions(false);
    const now = performance.now();
    session.play(now);
    player.play(now);
    render();
    if (settings.focus) enterFullscreen();
    else play.focus({ preventScroll: true });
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
    listRequest = null;
    studies.disabled = false;
    setMessage(get('studiesStatus'));
    get('options').setAttribute('aria-expanded', String(open));
  }

  function applyPreferences() {
    if (dialog.lang !== settings.language) {
      localizeReader(root, settings.language);
      translateMenus();
      labelPlayback();
      if (player.phase === 'finished') showTimeLeft();
    }
    dialog.dataset.theme = settings.theme;
    dialog.dataset.background = settings.focusBackground;
    dialog.style.setProperty('--focus-size', settings.focusSize + 'px');
    dialog.toggleAttribute('data-guides', settings.guides);
    dialog.toggleAttribute('data-hide-cursor', settings.hideCursor);
    showFocus();
    get('red').setAttribute('aria-checked', String(settings.red));
    get('pivot').classList.toggle('lit', settings.red);
    for (const key of menus) get(key).value = settings[key];
    for (const key of checkboxes) get(key).checked = settings[key];
    get('slower').disabled = settings.wpm <= rates.min;
    get('faster').disabled = settings.wpm >= rates.max;
    if (player.phase !== 'finished') paintWord();
  }

  function change(key, value) {
    if (!session.change(key, value, player.index, performance.now())) return;
    if (key === 'wpm' && player.phase === 'playing') {
      clearTimeout(timer);
      schedule(wordStarted);
    }
    applyPreferences();
    chrome.storage.local.set({ [key]: value }).catch(() => {
      get('notice').hidden = false;
      setMessage(get('notice'), 'temporary');
    });
  }

  for (const key of menus) {
    get(key).onchange = event => {
      const { value } = event.target;
      const selected = typeof defaults[key] === 'number' ? Number(value) : value;
      change(key, preferences({ [key]: selected })[key]);
      play.focus({ preventScroll: true });
    };
  }
  for (const key of checkboxes) {
    get(key).onchange = event => {
      change(key, event.target.checked);
      if (key === 'fullscreen' && settings.fullscreen) enterFullscreen();
    };
  }
  focus.onclick = toggleFocus;
  dialog.addEventListener('click', event => {
    if (!dialog.hasAttribute('data-focus') || !panel.hidden) return;
    if (event.target.closest('button, label, select, header, .meter, #controls, footer')) return;
    togglePlay();
  });
  root.host.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && wantsFullscreen()) change('focus', false);
  }, { signal });
  get('red').onclick = () => change('red', !settings.red);
  get('slower').onclick = () => change('wpm', settings.wpm - rates.step);
  get('faster').onclick = () => change('wpm', settings.wpm + rates.step);
  get('options').onclick = event => {
    setOptions(panel.hidden);
    if (event.detail && panel.hidden) play.focus({ preventScroll: true });
  };
  studies.onclick = async event => {
    if (!event.isTrusted || signal.aborted || panel.hidden || studies.disabled) return;
    studies.disabled = true;
    setMessage(get('studiesStatus'));
    const request = openStudy();
    listRequest = request;
    const error = await request.catch(() => 'studiesError');
    if (signal.aborted || request !== listRequest) return;
    if (error) setMessage(get('studiesStatus'), error);
    studies.disabled = false;
    if (!root.activeElement) studies.focus({ preventScroll: true });
  };
  get('previous').onclick = () => move(-1);
  get('next').onclick = () => move(1);
  play.onclick = togglePlay;
  get('controls').addEventListener('click', event => {
    if (event.detail && event.target.closest('button')) play.focus({ preventScroll: true });
  });
  const shortcuts = {
    KeyF: toggleFocus,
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
        root.activeElement?.matches('input, button:focus-visible')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat || event.code.startsWith('Arrow')) action();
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
  return changes => {
    if (changes.language) applyPreferences();
    const saved = changes['study:' + studyId];
    if (saved && !saved.newValue) resetStudy();
  };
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
    const session = new Session(preferences(saved));
    const player = article?.paragraphs.some(text => /[\p{L}\p{N}]/u.test(text)) ? new Player(article.paragraphs) : null;
    const title = article?.title || 'Il Post';
    const headline = root.getElementById('headline');
    dialog.dataset.theme = session.settings.theme;
    root.getElementById('close').onclick = close;
    dialog.oncancel = event => {
      event.preventDefault();
      if (dialog.hasAttribute('data-focus')) root.getElementById('focus').click();
      else close();
    };
    if (player) {
      headline.textContent = headline.title = title;
      headline.lang = 'it';
    } else {
      headline.dataset.i18n = headline.dataset.title = 'noArticle';
      root.querySelector('main').hidden = true;
      root.getElementById('focus').hidden = true;
      root.getElementById('options').hidden = true;
      const notice = root.getElementById('notice');
      notice.dataset.i18n = 'noArticleHint';
      notice.hidden = false;
      localizeReader(root, session.settings.language);
    }
    document.documentElement.append(host);
    dialog.showModal();
    const refresh = player ? bindPlayer(root, player, session, title, signal)
      : () => localizeReader(root, session.settings.language);
    const onChanged = (changes, area) => {
      if (area !== 'local') return;
      if (changes.language) session.change('language', languageOf(changes.language.newValue), player?.index, performance.now());
      refresh(changes);
    };
    chrome.storage.onChanged.addListener(onChanged);
    signal.addEventListener('abort', () => chrome.storage.onChanged.removeListener(onChanged), { once: true });
  } catch (error) {
    close();
    throw error;
  }
}
