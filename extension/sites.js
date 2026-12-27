const adapters = new Map([
  ['https://www.ilpost.it', 'adapters/ilpost.js'],
  ['https://ilpost.it', 'adapters/ilpost.js']
]);

export function adapterFor(url) {
  return URL.canParse(url) ? adapters.get(new URL(url).origin) : undefined;
}
