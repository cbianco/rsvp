export function languageOf(value) {
  return value === 'en' ? 'en' : 'it';
}

export function localize(root, dictionary) {
  for (const element of root.querySelectorAll('[data-i18n]')) {
    element.textContent = dictionary[element.dataset.i18n];
  }
  for (const element of root.querySelectorAll('[data-label]')) {
    element.setAttribute('aria-label', dictionary[element.dataset.label]);
  }
  for (const element of root.querySelectorAll('[data-title]')) {
    element.title = dictionary[element.dataset.title];
  }
}
