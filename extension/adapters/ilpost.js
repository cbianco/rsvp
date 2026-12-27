const hidden = '[hidden], [inert], [aria-hidden="true" i]';
const excluded = `
  ${hidden}, script, style, noscript, template, svg, iframe, audio, video,
  form, button, nav, aside, footer, figure, figcaption, .wp-caption, .wp-caption-text,
  .adv_gam, [id^="ilpost_gam_"], #audioPlayerArticle, fe_component, .ilPostSocial,
  .twitter-tweet, .instagram-media, .tiktok-embed, .fb-post, .wp-block-embed,
  .widget, .related-posts, .leggi-anche
`;

function atBreak(node, direction) {
  while (node?.nodeType === Node.TEXT_NODE && !node.data.trim()) node = node[direction];
  return node?.localName === 'br';
}

function readBlocks(root) {
  if (!root || root.closest(hidden)) return [];

  const blocks = [];
  let text = '';

  function flush() {
    const line = text.replace(/\s+/g, ' ').trim();
    if (line && !/^[-–—]?\s*leggi anche\s*(?::|$)/i.test(line)) blocks.push(line);
    text = '';
  }

  function visit(element, reading) {
    if (element.matches(excluded)) return;
    const visible = element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    if (!visible && getComputedStyle(element).display !== 'contents') return;

    const heading = element.matches('p > :is(strong, b):first-child') && !text.trim() &&
      (atBreak(element.lastChild, 'previousSibling') || atBreak(element.nextSibling, 'nextSibling'));
    const block = heading || element.matches('p, h2, h3, h4, h5, h6, li, blockquote') ||
      (element === root && element.localName === 'h1');
    if (block) flush();
    for (const child of element.childNodes) {
      if (child.nodeType === Node.TEXT_NODE && (reading || block)) text += child.data;
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      if (child.localName === 'br') text += ' ';
      else visit(child, reading || block);
    }
    if (block) flush();
  }

  visit(root, false);
  return blocks;
}

export function extractArticle(doc) {
  const body = doc.querySelector('main article #singleBody');
  const paragraphs = readBlocks(body).filter(line => !/^https?:\/\/\S+$/i.test(line));
  if (!paragraphs.length) return null;

  const heading = body.closest('article').querySelector('h1');
  return { title: readBlocks(heading).join(' '), paragraphs };
}
