/**
 * Blind test 3's machinery, on made-up data only (never the SALAD labels): the tnetstring reader, the
 * replay proxy over HTTP and HTTPS, and the rule that matches a finding's region to a labelled element.
 */

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser } from 'playwright';

import { readAll, readOne } from '../../src/replay/tnetstring.ts';
import { loadFlows, mainDocument, startReplay, type Replay } from '../../src/replay/replay-proxy.ts';
import { lostPaths, MATCH_ELEMENTS_IN_PAGE, MATCH_IN_PAGE, subjectsFromAppendix, totals } from '../../src/blind/salad.ts';

/** A tnetstring writer, for building test recordings in the shape mitmproxy saves. */
type V = Buffer | string | number | boolean | null | V[] | { [k: string]: V };
function tn(v: V): Buffer {
  const wrap = (body: Buffer, t: string) => Buffer.concat([Buffer.from(`${body.length}:`), body, Buffer.from(t)]);
  if (Buffer.isBuffer(v)) return wrap(v, ',');
  if (typeof v === 'string') return wrap(Buffer.from(v), ';');
  if (typeof v === 'number') return wrap(Buffer.from(String(v)), Number.isInteger(v) ? '#' : '^');
  if (typeof v === 'boolean') return wrap(Buffer.from(String(v)), '!');
  if (v === null) return wrap(Buffer.alloc(0), '~');
  if (Array.isArray(v)) return wrap(Buffer.concat(v.map(tn)), ']');
  return wrap(Buffer.concat(Object.entries(v).flatMap(([k, x]) => [tn(Buffer.from(k)), tn(x)])), '}');
}
const flow = (scheme: string, host: string, port: number, path: string, status: number, body: string, type = 'text/html; charset=utf-8', method = 'GET'): Buffer => tn({
  version: 7,
  request: { method: Buffer.from(method), scheme: Buffer.from(scheme), host: Buffer.from(host), port, path: Buffer.from(path), headers: [], content: Buffer.alloc(0) },
  response: { status_code: status, headers: [[Buffer.from('Content-Type'), Buffer.from(type)], [Buffer.from('Transfer-Encoding'), Buffer.from('chunked')]], content: Buffer.from(body) },
});

describe('tnetstring', () => {
  test('every type, nested, and several values in one file', () => {
    const one = tn({ a: [1, 2.5, true, null, 'text', Buffer.from('bytes')] });
    const { value, next } = readOne(one);
    assert.equal(next, one.length);
    const a = (value as { a: unknown[] }).a;
    assert.deepEqual(a.slice(0, 5), [1, 2.5, true, null, 'text']);
    assert.equal((a[5] as Buffer).toString(), 'bytes');
    assert.equal(readAll(Buffer.concat([one, Buffer.from('\n'), one])).length, 2);
    assert.throws(() => readOne(Buffer.from('5:abc,')), /past the end/);
  });
});

describe('the replay proxy, in real Chromium', () => {
  let dir = '';
  let replay: Replay;
  let browser: Browser;
  const PAGE = '<!doctype html><html lang="en"><head><title>Saved</title><link rel="stylesheet" href="https://cdn.invalid/s.css"></head><body><main><h1>Saved page</h1><nav id="n"><a href="/a">A</a></nav></main></body></html>';
  before(async () => {
    dir = mkdtempSync(join(tmpdir(), 'replay-test-'));
    writeFileSync(join(dir, 'flows'), Buffer.concat([
      flow('https', 'site.invalid', 443, '/', 200, PAGE),
      flow('https', 'cdn.invalid', 443, '/s.css', 200, 'h1 { color: rgb(1, 2, 3) }', 'text/css'),
      flow('http', 'plain.invalid', 80, '/x?y=1', 200, '<!doctype html><title>Plain</title><p>plain</p>'),
    ]));
    replay = await startReplay(join(dir, 'flows'));
    browser = await chromium.launch({ proxy: { server: replay.url, bypass: '<-loopback>' } });
  });
  after(async () => { await browser.close(); await replay.stop(); rmSync(dir, { recursive: true, force: true }); });

  test('HTTPS and plain HTTP answered from the recording; nothing else reached; a request it lacks is a counted 404', async () => {
    assert.equal(loadFlows(join(dir, 'flows')).size, 3);
    const page = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage();
    await page.goto('https://site.invalid/');
    assert.equal(await page.title(), 'Saved');
    assert.equal(await page.evaluate('getComputedStyle(document.querySelector("h1")).color'), 'rgb(1, 2, 3)', 'the stylesheet from another recorded host');
    await page.goto('http://plain.invalid/x?y=1');
    assert.equal(await page.title(), 'Plain');
    const missing = await page.goto('https://site.invalid/not-recorded');
    assert.equal(missing?.status(), 404);
    assert.ok(replay.misses.some(m => m.includes('/not-recorded')), replay.misses.join(' '));
    assert.ok(replay.hits() >= 3);
  });

  test('element-level matching (28 Dec 2026): a named lost element that is, holds or sits inside the label\'s element; never a whole region', async () => {
    const page = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage();
    await page.goto('https://site.invalid/');
    const m = await page.evaluate(new Function(`return ${MATCH_ELEMENTS_IN_PAGE}`)() as never, {
      xpaths: ['/html[1]/body[1]/main[1]/nav[1]/a[1]', '/html[1]/body[1]/main[1]/h1[1]'],
      findings: [['body > main > nav > a'], ['body > main'.replace('main', 'aside')], []],
    } as never) as Record<string, number>;
    assert.deepEqual(m, { rafs: 2, rafsUnresolved: 0, rafsDetected: 1, findings: 3, findingsUnresolved: 2, findingsHoldingRaf: 1 });
    const broad = await page.evaluate(new Function(`return ${MATCH_ELEMENTS_IN_PAGE}`)() as never, { xpaths: ['/html[1]/body[1]/main[1]/nav[1]/a[1]'], findings: [['body > main > h1']] } as never) as Record<string, number>;
    assert.equal(broad.rafsDetected, 0, 'a lost element elsewhere in the same region does not count');
  });

  test('the matching rule: an element is detected when a finding\'s region is it or holds it', async () => {
    const page = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage();
    await page.goto('https://site.invalid/');
    const m = await page.evaluate(new Function(`return ${MATCH_IN_PAGE}`)() as never, {
      xpaths: ['/html[1]/body[1]/main[1]/nav[1]/a[1]', '/html[1]/body[1]/main[1]/h1[1]', '/html[1]/body[1]/footer[1]'],
      selectors: ['#n', 'aside', 'nav#n > a'],
    } as never) as Record<string, number>;
    assert.deepEqual(m, { rafs: 3, rafsUnresolved: 1, rafsDetected: 1, findings: 3, findingsUnresolved: 1, findingsHoldingRaf: 2 });
  });
});

describe('a page\'s address from its recording, and the lost elements a finding names (28 Dec 2026)', () => {
  test('the first GET answered with HTML or a redirect, default ports left out', () => {
    const dir = mkdtempSync(join(tmpdir(), 'main-doc-'));
    try {
      writeFileSync(join(dir, 'a'), Buffer.concat([
        flow('https', 'cdn.invalid', 443, '/x.css', 200, 'a{}', 'text/css'),
        flow('https', 'site.invalid', 443, '/form', 200, '<p>posted</p>', 'text/html', 'POST'),
        flow('https', 'site.invalid', 443, '/sign-in?next=%2F', 200, '<!doctype html><title>s</title>'),
        flow('https', 'site.invalid', 443, '/later', 200, '<!doctype html><title>l</title>'),
      ]));
      assert.equal(mainDocument(join(dir, 'a')), 'https://site.invalid/sign-in?next=%2F');
      writeFileSync(join(dir, 'b'), Buffer.concat([flow('http', 'old.invalid', 8080, '/', 301, '', 'text/plain'), flow('https', 'new.invalid', 443, '/', 200, '<!doctype html>')]));
      assert.equal(mainDocument(join(dir, 'b')), 'http://old.invalid:8080/', 'a redirect is where the page starts');
      writeFileSync(join(dir, 'c'), flow('https', 'cdn.invalid', 443, '/x.css', 200, 'a{}', 'text/css'));
      assert.equal(mainDocument(join(dir, 'c')), undefined);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test('the lost elements, read from the detail Aequivia writes; none from an older detail that named words', () => {
    const d = 'At 1280px wide this part of the page has 2 links and 1 piece of text: body > div > aside > ul > li:nth-of-type(1) > a, #m > a:nth-of-type(2) (and 3 more). At 320px wide (400% zoom), loaded afresh, they are not on the page.';
    assert.deepEqual(lostPaths(d), ['body > div > aside > ul > li:nth-of-type(1) > a', '#m > a:nth-of-type(2)']);
    assert.deepEqual(lostPaths('At 1280px wide this part of the page has 1 link: body > nav > a. At 320px wide …'), ['body > nav > a']);
    assert.deepEqual(lostPaths('At 1280px wide this part of the page has 2 links, such as "Blog" and "Archive". At 320px wide …'), []);
  });
});

describe('subjects and totals', () => {
  test('the appendix table gives each subject and its URL; totals add up', () => {
    const text = ' aboutads            Moz Top 500   https://youradchoices.com/   Jul-2023 287\n airbnb              ReDeCheck     https://www.airbnb.com/   Jan-2017 881\n Table 1: the table';
    assert.deepEqual(subjectsFromAppendix(text), [{ id: 'aboutads', url: 'https://youradchoices.com/' }, { id: 'airbnb', url: 'https://www.airbnb.com/' }]);
    const t = totals([
      { rafs: 2, rafsUnresolved: 0, rafsDetected: 1, findings: 1, findingsUnresolved: 0, findingsHoldingRaf: 1 },
      { rafs: 0, rafsUnresolved: 0, rafsDetected: 0, findings: 2, findingsUnresolved: 0, findingsHoldingRaf: 0 },
      { rafs: 0, rafsUnresolved: 0, rafsDetected: 0, findings: 0, findingsUnresolved: 0, findingsHoldingRaf: 0 },
    ]);
    assert.equal(t.rafsDetected, 1);
    assert.deepEqual(t.pageLevel, { both: 1, neither: 1, flaggedNoRaf: 1, rafNotFlagged: 0 });
  });
});
