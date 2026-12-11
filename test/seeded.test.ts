import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

import { seededManifest, serveSeeded } from '../src/seeded/cases.ts';
import { contrast, measure } from '../src/seeded/verify.ts';

test('contrast: the WCAG formula', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
  assert.ok(Math.abs(contrast('#767676', '#ffffff') - 4.54) < 0.01);
});

test('every seeded defect has a correct twin, and every reference is a WCAG document', async () => {
  const { cases } = await seededManifest();
  const ids = new Set(cases.map(c => c.id));
  assert.equal(ids.size, cases.length, 'ids are unique');
  for (const c of cases.filter(x => x.expected === 'failed')) {
    assert.ok(ids.has(c.id.replace(/-fail$/, '-pass')), `${c.id} has a twin`);
  }
  for (const c of cases) assert.match(c.reference, /^https:\/\/www\.w3\.org\/WAI\/WCAG22\//);
});

test('every measurable seeded page measures as it is labelled', async () => {
  const { cases } = await seededManifest();
  const { server, origin } = await serveSeeded();
  const browser = await chromium.launch();
  try {
    for (const c of cases.filter(x => x.measured)) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page.goto(`${origin}/${c.id}.html`);
      assert.equal(await measure(page, c.criterion), c.expected, `${c.id}: ${c.why}`);
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
});
