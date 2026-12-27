import { adapterFor } from './sites.js';

chrome.action.onClicked.addListener(async tab => {
  const tabId = tab.id;
  const adapter = adapterFor(tab.url);
  let message = '';
  if (!adapter) {
    message = 'Open an article on ilpost.it to use RSVP Reader.';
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
      if (!injection.result) message = 'Reload the article and try RSVP Reader again.';
    } catch (error) {
      console.error(error);
      message = 'Could not open RSVP Reader. Reload the article and try again.';
    }
  }
  await chrome.action.setBadgeText({ tabId, text: message ? '!' : '' });
  await chrome.action.setTitle({ tabId, title: message || 'Read with RSVP' });
});
