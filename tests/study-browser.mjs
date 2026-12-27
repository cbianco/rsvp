import assert from 'node:assert/strict';
import { eventually } from './browser-helper.mjs';

export async function checkStudy(browser, id, headline, screenshot, checkEnglishReader) {
  const url = `chrome-extension://${id}/study/index.html`;
  const target = await eventually(async () => {
    const { targetInfos } = await browser.send('Target.getTargets');
    return targetInfos.find(t => t.type === 'page' && t.url.startsWith(url + '#'));
  }, 'a new reading check tab');
  const page = await browser.page(target.targetId);
  const evaluate = expression => page.evaluate(expression);
  const visible = selector => eventually(() => evaluate(
    `document.querySelector(${JSON.stringify(selector)})?.checkVisibility()`
  ), selector);
  const record = () => evaluate('chrome.storage.local.get("study:" + location.hash.slice(1)).then(Object.values).then(items => items[0])');
  const submit = (section, values) => evaluate(`(() => {
    const form = document.querySelector('#${section} form');
    for (const [name, value] of Object.entries(${JSON.stringify(values)})) {
      form.elements[name].value = value;
      form.elements[name].dispatchEvent(new Event('input', { bubbles: true }));
    }
    form.requestSubmit();
  })()`);

  await visible('#immediate');
  const switchTo = language => evaluate(`(() => {
    const menu = document.getElementById('language');
    menu.value = '${language}';
    menu.dispatchEvent(new Event('change'));
  })()`);
  assert.equal(await evaluate('document.documentElement.lang'), 'it');
  assert.equal(await evaluate('document.querySelector("#immediate h2").textContent'), 'Comprensione');
  const saved = await record();
  assert.equal(saved.title, headline);
  assert.equal(saved.id, target.url.split('#')[1]);
  assert.ok(saved.finishedAt > 0 && saved.finishedAt <= Date.now());
  assert.equal(JSON.stringify(saved).includes('Maple'), false);
  assert.equal(await evaluate('document.querySelector("#recall").hidden'), true);
  await screenshot(page, 'comprehension');
  await page.command('Emulation.setDeviceMetricsOverride', {
    width: 375, height: 812, deviceScaleFactor: 1, mobile: false
  });
  assert.ok(await evaluate('document.body.scrollWidth <= innerWidth'));
  await screenshot(page, 'comprehension-narrow');
  await page.command('Emulation.clearDeviceMetricsOverride');
  await submit('immediate', { literal: 'Leaves fall.' });
  assert.ok(await evaluate('document.querySelector("[name=inference]").validationMessage.includes("Rispondi")'));
  await switchTo('en');
  await eventually(() => evaluate('document.documentElement.lang === "en"'), 'English on the study page');
  assert.equal(await evaluate('document.querySelector("#immediate h2").textContent'), 'Comprehension');
  assert.equal(await evaluate('document.querySelector("textarea").value'), 'Leaves fall.');
  await checkEnglishReader();
  await switchTo('it');
  await eventually(() => evaluate('document.documentElement.lang === "it"'), 'Italian on the study page');
  await submit('immediate', { inference: 'It might be autumn.', reference: 'First\nSecond\nThird' });
  await visible('#waiting');
  await screenshot(page, 'waiting');
  assert.equal(await evaluate('document.body.innerText.includes("Leaves fall.")'), false);
  assert.equal(await evaluate('document.querySelector("#copy").hidden'), true);
  assert.equal(await evaluate('document.querySelector("#download").hidden'), true);
  await page.navigate(url);
  await visible('#library li a');
  assert.equal(await evaluate('document.querySelectorAll("li").length'), 1);
  assert.ok(await evaluate('document.querySelector("li").innerText.includes("Ricordo dal")'));
  await screenshot(page, 'saved-checks');
  await evaluate('document.querySelector("li a").click()');
  await visible('#waiting');
  assert.equal((await record()).immediate.literal, 'Leaves fall.');

  const tomorrow = saved.finishedAt + 86_400_000;
  await page.command('Page.enable');
  await page.command('Page.addScriptToEvaluateOnNewDocument', { source: `Date.now = () => ${tomorrow};` });
  await page.command('Page.reload');
  await eventually(async () => await evaluate('Date.now()') === tomorrow, 'study page clock at the recall deadline');
  await visible('#recall');
  assert.equal(await evaluate('document.body.innerText.includes("Leaves fall.")'), false);
  assert.equal(await evaluate('document.body.innerText.includes("First")'), false);
  await screenshot(page, 'recall');
  await submit('recall', { ideas: 'A quiet day.' });
  await visible('#review');
  await evaluate('document.querySelector("#review summary").click()');
  await visible('#literal');
  assert.equal(await evaluate('document.querySelector("#literal").textContent'), 'Leaves fall.');
  assert.ok(await evaluate('document.querySelector("#reference").innerText.includes("Third")'));
  await screenshot(page, 'scoring');
  await submit('review', { literal: '1', inference: '0', recall: '2' });
  await visible('#complete');
  await visible('#complete summary');
  await evaluate('document.querySelector("#complete summary").click()');
  assert.ok(await evaluate('document.body.innerText.includes("Leaves fall.")'));
  assert.equal(await evaluate('document.querySelector("#complete select:enabled")'), null);
  await evaluate('document.querySelector("#complete summary").click()');
  const study = await record();
  assert.deepEqual(study.scores, { literal: 1, inference: 0, recall: 2 });
  assert.equal(study.recall.at, tomorrow);
  assert.equal(study.recall.ideas, 'A quiet day.');
  assert.deepEqual(study.result, saved.result);
  await evaluate('document.querySelector("#session summary").click()');
  assert.equal(await evaluate('document.querySelectorAll("#changes li").length'), study.result.changes.length);
  assert.ok(await evaluate('document.querySelector("#settings").innerText.includes("300 ppm")'));
  await screenshot(page, 'scores');
  const exported = await evaluate(`new Promise(resolve => {
    document.addEventListener('click', event => {
      if (!event.target.download) return;
      event.preventDefault();
      fetch(event.target.href).then(response => response.json()).then(resolve);
    });
    document.getElementById('download').click();
  })`);
  assert.deepEqual(exported, study);
  await evaluate('window.confirm = () => true; document.querySelector("#delete").click()');
  await visible('#library');
  await eventually(() => evaluate('document.querySelectorAll("#library li").length === 0'), 'empty library');
  assert.deepEqual(await evaluate('chrome.storage.local.get(null).then(items => Object.keys(items).filter(k => k.startsWith("study:")))'), []);
  await page.command('Page.close');
  return study;
}
