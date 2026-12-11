import { test } from 'node:test';
import assert from 'node:assert/strict';

import { axeFindings, criterionOf } from '../src/tools/axe.ts';
import { criterionOfCode } from '../src/tools/pa11y.ts';

test('axe: violations fail, incomplete asks for review, one finding per criterion and element; best practice counts nowhere', () => {
  const f = axeFindings({
    violations: [{ id: 'image-alt', tags: ['wcag2a', 'wcag111', 'section508'], targets: [['img.a'], ['img.b']] }, { id: 'region', tags: ['best-practice'], targets: [['div']] }],
    incomplete: [{ id: 'color-contrast', tags: ['wcag2aa', 'wcag143'], targets: [['iframe', 'p']] }],
  });
  assert.deepEqual(f, [
    { criterion: '1.1.1', kind: 'fail', rule: 'image-alt', selector: 'img.a' },
    { criterion: '1.1.1', kind: 'fail', rule: 'image-alt', selector: 'img.b' },
    { criterion: '1.4.3', kind: 'review', rule: 'color-contrast', selector: 'iframe p' },
  ]);
  assert.equal(criterionOf('wcag1410'), '1.4.10');
  assert.equal(criterionOf('wcag2aa'), undefined);
});

test('pa11y: the criterion comes from the HTML_CodeSniffer code', () => {
  assert.equal(criterionOfCode('WCAG2AA.Principle1.Guideline1_1.1_1_1.H37'), '1.1.1');
  assert.equal(criterionOfCode('WCAG2AA.Principle1.Guideline1_4.1_4_10.C32'), '1.4.10');
  assert.equal(criterionOfCode('WCAG2AA.Principle4.Guideline4_1.4_1_2'), '4.1.2');
});
