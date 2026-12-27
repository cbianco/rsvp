import { adapterFor } from './sites.js';
import { languageOf } from './reader/i18n.js';

const notices = {
  it: {
    unsupported: 'Apri un articolo del Post per usare RSVP Reader.',
    reload: 'Ricarica la pagina e riprova ad aprire RSVP Reader.'
  },
  en: {
    unsupported: 'Open an article on Il Post to use RSVP Reader.',
    reload: 'Reload the page and try opening RSVP Reader again.'
  }
};

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'openStudy' || !adapterFor(sender.url)) return;
  const url = new URL(chrome.runtime.getURL(chrome.runtime.getManifest().options_ui.page));
  if (message.id) url.hash = encodeURIComponent(message.id);
  chrome.tabs.create({ url: url.href }).then(
    () => respond({ ok: true }),
    () => respond({ ok: false })
  );
  return true;
});

chrome.action.onClicked.addListener(async tab => {
  const tabId = tab.id;
  const adapter = adapterFor(tab.url);
  let issue;
  if (!adapter) {
    issue = 'unsupported';
  } else {
    try {
      const [injection] = await chrome.scripting.executeScript({
        target: { tabId },
        func: async (path, origin) => {
          if (location.origin !== origin) return false;
          const { toggle } = await import(chrome.runtime.getURL('reader/reader.js'));
          const { extractArticle } = await import(chrome.runtime.getURL(path));
          await toggle(extractArticle);
          return true;
        },
        args: [adapter, new URL(tab.url).origin]
      });
      if (!injection.result) issue = 'reload';
    } catch (error) {
      console.error(error);
      issue = 'reload';
    }
  }
  const { language } = await chrome.storage.local.get('language');
  await chrome.action.setBadgeText({ tabId, text: issue ? '!' : '' });
  await chrome.action.setTitle({ tabId, title: issue ? notices[languageOf(language)][issue] : 'RSVP Reader' });
});
