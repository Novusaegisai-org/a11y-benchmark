import { test } from 'node:test';
import assert from 'node:assert/strict';

import { score, markdownTable } from '../src/score.ts';
import { conformanceCriteria } from '../src/act/cases.ts';
import type { Case, ToolCaseResult } from '../src/model.ts';

const c = (id: string, expected: Case['expected'], criteria = ['1.1.1']): Case => ({ id, layer: 'act', url: 'u', criteria, expected, source: { title: id, origin: 'o' } });
const r = (caseId: string, findings: ToolCaseResult['findings'] = [], extra: Partial<ToolCaseResult> = {}): ToolCaseResult => ({ tool: 't', caseId, findings, ...extra });
const fail = { criterion: '1.1.1', kind: 'fail' as const, rule: 'image-alt' };

test('per criterion: TP, FN, FP, TN, and the rates from them', () => {
  const cases = [c('a', 'failed'), c('b', 'failed'), c('d', 'passed'), c('e', 'inapplicable'), c('f', 'passed')];
  const results = [r('a', [fail]), r('b'), r('d', [fail]), r('e'), r('f')];
  const [m] = score(cases, results, new Set(['1.1.1']));
  assert.deepEqual(m!.tally, { tp: 1, fn: 1, fp: 1, tn: 2, review: 0, errors: 0, untested: 0 });
  assert.equal(m!.tpr, 0.5);
  assert.equal(m!.fdr, 0.5);
  assert.ok(Math.abs(m!.fpr! - 1 / 3) < 1e-9);
  assert.ok(Math.abs(m!.youdenJ! - (0.5 - 1 / 3)) < 1e-9);
});

test('"review", "not tested", "not examined here" and errors are never counted as right or wrong', () => {
  const cases = [c('a', 'failed'), c('b', 'failed'), c('d', 'failed'), c('e', 'passed', ['1.1.1', '2.4.4'])];
  const results = [
    r('a', [{ criterion: '1.1.1', kind: 'review', rule: 'x' }]),
    r('b', [], { error: 'timeout' }),
    r('d', [], { examined: ['2.4.4'] }),
    r('e'),
  ];
  const metrics = score(cases, results, new Set(['1.1.1']));
  const m111 = metrics.find(m => m.criterion === '1.1.1')!;
  assert.deepEqual(m111.tally, { tp: 0, fn: 0, fp: 0, tn: 1, review: 1, errors: 1, untested: 1 });
  assert.equal(m111.tpr, null, 'no positives scored: no rate, not zero');
  const m244 = metrics.find(m => m.criterion === '2.4.4')!;
  assert.equal(m244.tested, false);
  assert.equal(m244.tpr, null);
});

test('the table has no total row and says "not tested", never zero', () => {
  const md = markdownTable(new Map([['t', score([c('a', 'failed', ['1.1.1', '2.4.4'])], [r('a', [fail])], new Set(['1.1.1']))]]), new Map([['t', '1.0']]));
  assert.match(md, /\| 2\.4\.4 \| not tested \|/);
  assert.doesNotMatch(md, /^\| *(total|overall|all criteria|rank)/im, 'no total, overall or rank row');
  assert.match(md, /There is no overall score/);
});

test('an ACT rule counts only where it maps to a criterion for conformance', () => {
  assert.deepEqual(conformanceCriteria({
    'wcag20:1.1.1': { forConformance: true }, 'wcag20:4.1.2': {}, 'wcag-technique:ARIA4': { forConformance: true }, 'wcag21:1.4.10': { forConformance: true },
  }), ['1.1.1', '1.4.10']);
});

test('a Pa11y code names its criterion', async () => {
  const { criterionOfCode } = await import('../src/tools/pa11y.ts');
  assert.equal(criterionOfCode('WCAG2AA.Principle1.Guideline1_1.1_1_1.H37'), '1.1.1');
  assert.equal(criterionOfCode('WCAG2AA.Principle1.Guideline1_4.1_4_3.G18.Fail'), '1.4.3');
  assert.equal(criterionOfCode('WCAG2AA.Principle2.Guideline2_4.2_4_10'), '2.4.10');
  assert.equal(criterionOfCode('something.else'), undefined);
});
