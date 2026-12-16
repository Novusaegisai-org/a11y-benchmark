/**
 * Blind test 2 (GSA ICT Testing Baseline) harness, on SYNTHETIC data only: test/blind/fixtures-gsa is
 * made up for these tests, in the registered key schema. Nobody building this has seen the real set.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { sha256File } from '../../src/blind/bad.ts';
import { buildGsaCases, pageId, readGsaKey } from '../../src/blind/gsa.ts';
import { MANIFEST, verifyGsaFiles } from '../../src/blind/run-gsa.ts';
import type { Registration } from '../../src/blind/run-bad.ts';

const FIX = 'test/blind/fixtures-gsa';
const HEADER = 'case_id,sample_file,criterion,expected,standard';

describe('reading the key, in the registered schema', () => {
  test('a wrong column set, or a value outside its domain, stops it, naming only the row', () => {
    assert.throws(() => readGsaKey('case_id,sample_file,criterion,expected\nA,p.html,1.1.1,FAIL\n'), /columns/);
    assert.throws(() => readGsaKey(`${HEADER}\nA,p.html,1.1.1,MAYBE,WCAG\n`), /row 2: expected outside/);
    assert.throws(() => readGsaKey(`${HEADER}\nA,p.html,1.1,FAIL,WCAG\n`), /row 2: a WCAG case's criterion/);
    assert.throws(() => readGsaKey(`${HEADER}\nA,p.html,1.1.1,FAIL,508\n`), /row 2: a 508 case's criterion/);
    assert.throws(() => readGsaKey(`${HEADER}\nA,p.html,1.1.1,FAIL,ADA\n`), /row 2: standard outside/);
    assert.throws(() => readGsaKey(`${HEADER}\nA,p.html,1.1.1,FAIL,WCAG\nA,q.html,1.1.1,PASS,WCAG\n`), /row 3: a case_id appears twice/);
    assert.throws(() => readGsaKey(`${HEADER}\nA,../x.html,1.1.1,FAIL,WCAG\n`), /leaves the repository/);
  });
});

describe('cases: the registered scoring rules', () => {
  test('primary: PASS and FAIL on their own criterion; secondary adds DNA as "should not be flagged"; 508 and unresolved counted, not scored', async () => {
    const g = buildGsaCases(readGsaKey(await readFile(join(FIX, 'key.csv'), 'utf8')), 'http://x');
    assert.deepEqual(g.primary.map(c => [c.id, c.criteria, c.expected]), [['primary:S-1', ['1.1.1'], 'failed'], ['primary:S-2', ['1.1.1'], 'passed']]);
    assert.deepEqual(g.secondary.map(c => [c.id, c.criteria, c.expected]), [['secondary:S-1', ['1.1.1'], 'failed'], ['secondary:S-2', ['1.1.1'], 'passed'], ['secondary:S-3', ['1.4.3'], 'passed']]);
    assert.deepEqual(g.excluded, { section508: 1, noSampleFile: 1, dna: 1 });
    assert.deepEqual(g.pages.map(p => p.file), ['cases/a/img-noalt.html', 'cases/b/img-alt.html']);
    assert.equal(g.pageOf.get('secondary:S-3'), pageId('cases/b/img-alt.html'), 'two cases on one page share its one run');
    assert.equal(g.primary[0]!.url, 'http://x/cases/a/img-noalt.html');
  });
});

describe('the run refuses anything not registered', () => {
  const reg = async (): Promise<Registration> => ({ set: 'synthetic', files: { 'key.csv': await sha256File(join(FIX, 'key.csv')), [MANIFEST]: await sha256File(join(FIX, MANIFEST)) }, versions: {} });

  test('registered files pass; every file in the clone is checked', async () => { assert.equal(await verifyGsaFiles(FIX, await reg()), 2); });

  test('a changed key stops it', async () => {
    const r = await reg();
    await assert.rejects(verifyGsaFiles(FIX, { ...r, files: { ...r.files, 'key.csv': '0'.repeat(64) } }), /not the registered/);
  });

  test('a changed page in the clone stops it', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'blind-gsa-'));
    try {
      await cp(FIX, dir, { recursive: true });
      await writeFile(join(dir, 'gsa-baseline', 'cases', 'b', 'img-alt.html'), 'changed');
      await assert.rejects(verifyGsaFiles(dir, await reg()), /does not match the manifest/);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
});

describe('end to end on the synthetic set', () => {
  test('every tool runs once per page; both scores from the same outputs', { timeout: 600_000 }, async () => {
    const dir = await mkdtemp(join(tmpdir(), 'blind-gsa-run-'));
    const label = `synthetic-gsa-${Date.now()}`;
    try {
      const regFile = join(dir, 'reg.json');
      await writeFile(regFile, JSON.stringify({ set: 'synthetic', files: { 'key.csv': await sha256File(join(FIX, 'key.csv')), [MANIFEST]: await sha256File(join(FIX, MANIFEST)) }, versions: { 'axe-core': '4.14.1', aequivia: '0.6.2' } }));
      await promisify(execFile)(process.execPath, ['--import', 'tsx', 'src/blind/run-gsa.ts', '--dir', FIX, '--registration', regFile, '--label', label], { timeout: 600_000 });
      const meta = JSON.parse(await readFile(join('runs', label, 'meta.json'), 'utf8'));
      assert.equal(meta.pages, 2);
      assert.deepEqual(meta.excluded, { section508: 1, noSampleFile: 1, dna: 1 });
      const primary = JSON.parse(await readFile(join('runs', label, 'metrics-primary.json'), 'utf8'));
      const axe111 = primary['axe-core'].find((m: { criterion: string }) => m.criterion === '1.1.1');
      assert.deepEqual({ tp: axe111.tally.tp, fn: axe111.tally.fn, fp: axe111.tally.fp, tn: axe111.tally.tn }, { tp: 1, fn: 0, fp: 0, tn: 1 });
      assert.match(await readFile(join('runs', label, 'primary.md'), 'utf8'), /Not scored: 1 Section 508 cases/);
    } finally {
      await rm(dir, { recursive: true, force: true });
      await rm(join('runs', label), { recursive: true, force: true });
    }
  });
});
