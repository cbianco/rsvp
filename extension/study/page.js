import { languageOf, localize } from '../reader/i18n.js';
import { messages as reader } from '../reader/messages.js';
import { messages } from './messages.js';
import { dueAt, phase, submit } from './study.mjs';

const $ = selector => document.querySelector(selector);
const storage = chrome.storage.local;
const key = 'study:' + location.hash.slice(1);
const status = $('[role="status"]');
let language;
let labels = messages.it;
let date;
let timer;

function setLanguage(value) {
  const next = languageOf(value);
  if (next === language) return;
  language = next;
  labels = messages[language];
  document.documentElement.lang = language;
  $('#language').value = language;
  localize(document, labels);
  for (const field of document.querySelectorAll('[required]')) field.setCustomValidity('');
  date = new Intl.DateTimeFormat(language === 'it' ? 'it-IT' : 'en-GB', {
    dateStyle: 'medium', timeStyle: 'medium'
  }).format;
}

function showSession(result) {
  const names = reader[language];
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format;
  function setting(key, value) {
    if (typeof value === 'boolean') return names[key] + ' ' + (value ? labels.on : labels.off);
    switch (key) {
      case 'language': return value === 'it' ? 'Italiano' : 'English';
      case 'wpm': return value + ' ' + names.unit;
      case 'comma':
      case 'period': return names[key] + ' ' + number(value) + '×';
      case 'focusSize': return names.focusSize + ' ' + value + ' px';
      case 'focusBackground': return names.focusBackground + ' ' + (value === 'theme' ? names.matchTheme : names[value]);
      default: return names[value];
    }
  }
  const metrics = [
    names.shown + ' ' + result.shown, names.elapsed + ' ' + number(result.elapsedMs / 1000) + ' s',
    names.target + ' ' + setting('wpm', result.finalWpm), names.effective + ' ' + setting('wpm', result.wpm),
    names.pauses + ' ' + result.pauses, names.rewinds + ' ' + result.rewinds
  ];
  if (result.effort) metrics.push(names.effort + ' ' + result.effort + '/5');
  $('#pace').textContent = metrics.join(' · ');
  const keys = ['wpm', 'comma', 'period', 'alignment', 'red', 'theme', 'language',
    'focus', 'guides', 'focusSize', 'focusBackground', 'fullscreen', 'hideCursor'];
  const initial = keys.filter(key => Object.hasOwn(result.initialSettings, key))
    .map(key => setting(key, result.initialSettings[key]));
  $('#settings').textContent = [labels.initial, ...initial].join(' · ');
  $('#changes').replaceChildren(...result.changes.map(({ atMs, word, key, value }) => {
    const item = document.createElement('li');
    item.textContent = number(atMs / 1000) + ' s · ' + labels.position + ' ' + word + ' · ' + setting(key, value);
    return item;
  }));
}

function refreshAt(time) {
  clearTimeout(timer);
  if (Number.isFinite(time)) timer = setTimeout(load, Math.max(time - Date.now(), 0));
}

function library(records, now) {
  const studies = Object.keys(records).filter(k => k.startsWith('study:')).map(k => records[k]);
  const list = $('ul');
  list.replaceChildren();
  $('#library p').textContent = studies.length ? labels.libraryHelp : labels.empty;
  let next = Infinity;
  for (const study of studies.sort((a, b) => b.finishedAt - a.finishedAt)) {
    const step = phase(study, now);
    const due = dueAt(study);
    if (due > now) next = Math.min(next, due);
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = '#' + study.id;
    link.textContent = study.title;
    const info = document.createElement('span');
    info.textContent = date(study.finishedAt) + ' · ' + (step === 'recall' ? labels.ready : labels[step]);
    if (step === 'waiting') info.textContent += ' ' + date(due);
    link.append(info);
    item.append(link);
    list.append(item);
  }
  $('#library').hidden = false;
  refreshAt(next);
}

function show(study, now) {
  if (!study) {
    $('article').hidden = true;
    status.textContent = labels.missing;
    return;
  }
  const step = phase(study, now);
  $('article h1').textContent = study.title;
  $('#finished').textContent = labels.finished + ' ' + date(study.finishedAt);
  showSession(study.result);
  for (const section of document.querySelectorAll('article section')) {
    section.hidden = section.id !== step;
  }
  $('#missed').hidden = step === 'immediate' || Boolean(study.immediate);
  $('#due').textContent = study.recall
    ? labels.submitted + ' ' + date(study.recall.at)
    : (step === 'recall' ? labels.since : labels.opens) + ' ' + date(dueAt(study));
  $('#download').hidden = $('#copy').hidden = !study.recall;
  if (study.recall) {
    $('#ideas').textContent = study.recall.ideas;
    const reference = study.immediate?.reference;
    $('#reference').hidden = !reference?.length;
    if (reference?.length) $('#reference').textContent = [labels.reference, ...reference].join('\n');
    $('#first').hidden = $('#first').disabled = !study.immediate;
    for (const name of ['literal', 'inference']) {
      $('#' + name).textContent = study.immediate?.[name] ?? '';
    }
  }
  if (step === 'complete') {
    const { literal, inference, recall } = study.scores;
    $('#factScore').textContent = literal === null ? labels.skipped : literal + ' / 1';
    $('#inferenceScore').textContent = inference === null ? labels.skipped : inference + ' / 1';
    $('#recallScore').textContent = recall + ' / 3';
    const answers = $('#answers');
    if (answers.parentElement.id !== 'complete') {
      answers.open = false;
      $('#complete').append(answers);
      for (const control of answers.querySelectorAll('button, select')) control.hidden = control.disabled = true;
    }
  }
  $('article').hidden = false;
  refreshAt(dueAt(study) > now ? dueAt(study) : Infinity);
}

async function load() {
  status.textContent = '';
  try {
    const records = await storage.get(location.hash ? [key, 'language'] : null);
    setLanguage(records.language);
    if (!location.hash) library(records, Date.now());
    else show(records[key], Date.now());
  } catch {
    setLanguage(language);
    status.textContent = labels.cannotLoad;
  }
}

async function update(form) {
  try {
    await navigator.locks.request(key, async () => {
      if (!form) {
        await storage.remove(key);
        location.replace('index.html');
        return;
      }
      const saved = (await storage.get(key))[key];
      if (!saved) return show(null);
      const next = submit(saved, form.closest('section').id, new FormData(form), Date.now());
      await storage.set({ [key]: next });
      form.reset();
      status.textContent = '';
      show(next, Date.now());
      $('article section:not([hidden]) h2').focus();
    });
  } catch (error) {
    status.textContent = labels[error.message] || labels.cannotSave;
    status.scrollIntoView({ block: 'nearest' });
  }
}

document.addEventListener('invalid', ({ target }) => {
  if (target.validity.valueMissing) {
    target.setCustomValidity(target instanceof HTMLSelectElement ? labels.invalidScore : labels.blankAnswer);
  }
}, true);
document.addEventListener('input', ({ target }) => target.setCustomValidity(''));
document.addEventListener('submit', event => {
  event.preventDefault();
  update(event.target);
});

$('#delete').onclick = () => {
  if (confirm(labels.confirmDelete)) update(null);
};

$('#language').onchange = async event => {
  try {
    await storage.set({ language: languageOf(event.target.value) });
  } catch {
    event.target.value = language;
    status.textContent = labels.cannotSave;
  }
};

async function exportStudy(download) {
  try {
    const study = (await storage.get(key))[key];
    if (!study?.recall) return load();
    const json = JSON.stringify(study, null, 2);
    if (!download) {
      await navigator.clipboard.writeText(json);
      status.textContent = labels.copied;
      return;
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    link.download = 'rsvp-' + study.id + '.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } catch {
    status.textContent = download ? labels.cannotDownload : labels.cannotCopy;
  }
}

$('#copy').onclick = () => exportStudy(false);
$('#download').onclick = () => exportStudy(true);
window.addEventListener('hashchange', () => location.reload());
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.language || (location.hash ? changes[key] : Object.keys(changes).some(k => k.startsWith('study:')))) load();
});
window.addEventListener('pageshow', event => { if (event.persisted) load(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
load();
