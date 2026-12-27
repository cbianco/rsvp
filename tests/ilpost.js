import { extractArticle } from '../extension/adapters/ilpost.js';

export function runAdapterTests() {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const doc = frame.contentDocument;

  function check(name, html, expected) {
    doc.body.innerHTML = html;
    const article = extractArticle(doc);
    if (article?.title !== expected?.title ||
        JSON.stringify(article?.paragraphs) !== JSON.stringify(expected?.paragraphs) ||
        (expected === null && article !== null)) {
      throw new Error(`${name} returned ${JSON.stringify(article)}, expected ${JSON.stringify(expected)}`);
    }
  }

  try {
    check('Article reading order', `
      <h1>Site name</h1>
      <main><article>
        <h1>A <em>short</em> story<span hidden>Private</span></h1>
        <h2>Summary</h2>
        <div id="singleBody" class="contenuto all">
          <div class="adv_gam"><p>Advertisement</p></div>
          <div id="audioPlayerArticle"><p>Play</p></div>
          <p>We&nbsp;read <a href="#">a <em>book</em></a>.<br>It was <strong>good</strong>.</p>
          <div class="wp-caption"><p class="wp-caption-text">Credit</p></div>
          <figure><figcaption><p>Caption</p></figcaption></figure>
          <p><strong>– Leggi anche:</strong> <a class="leggi-anche" href="#">Other story</a></p>
          <p>Leggi anche: <a href="#">Another story</a></p>
          <h3>Chapter two</h3>
          <blockquote class="twitter-tweet"><p>Social post</p></blockquote>
          <blockquote><p>First line.</p><p>Second line.</p></blockquote>
          <blockquote>Direct quote.</blockquote>
          <ul><li>One<ul><li>Nested</li></ul></li><li><p>Two</p></li></ul>
          <p><fe_component class="ilPostSocial">Related article</fe_component></p>
          <aside><p>Recommended</p></aside>
          <p>Last <span aria-hidden="true">icon</span><span style="display:none">hidden</span>word.</p>
        </div>
        <p>Footer</p>
      </article></main>`, {
      title: 'A short story',
      paragraphs: [
        'We read a book. It was good.', 'Chapter two', 'First line.', 'Second line.',
        'Direct quote.', 'One', 'Nested', 'Two', 'Last word.'
      ]
    });

    check('Standalone URLs', `
      <main><article><div id="singleBody">
        <p> https://example.test/watch?v=12 </p>
        <p><a href="http://example.test/">http://example.test/</a></p>
        <p>See https://example.test/ for details.</p>
        <p><a href="https://example.test/watch?v=12">Watch the interview</a></p>
      </div></article></main>`, {
      title: '',
      paragraphs: ['See https://example.test/ for details.', 'Watch the interview']
    });

    check('Bold paragraph headings', `
      <main><article><div id="singleBody">
        <p><strong>First race<br>
        </strong>The race began.<br>Rain fell.</p>
        <p> <b>Second race</b> <br>The sun came out.</p>
        <p>The <strong>last race</strong><br>was close.</p>
        <p><strong>Rain</strong> fell<br>again.</p>
      </div></article></main>`, {
      title: '',
      paragraphs: [
        'First race', 'The race began. Rain fell.', 'Second race', 'The sun came out.',
        'The last race was close.', 'Rain fell again.'
      ]
    });

    check('No body', '<main><article><p>News card</p></article></main>', null);
    check('Hidden article', `
      <main><article aria-hidden="true"><div id="singleBody"><p>Text</p></div></article></main>`, null);
    check('No readable content', `
      <style>.concealed { display: none }</style>
      <main><article><div id="singleBody">
        <p>&nbsp;</p><p hidden>Hidden</p><p inert>Inert</p>
        <div class="concealed"><p>Collapsed</p></div>
        <p style="opacity:0">Transparent</p><p style="visibility:hidden">Invisible</p>
        <div class="widget"><p>Subscribe</p></div>
      </div></article></main>`, null);
  } finally {
    frame.remove();
  }
}
