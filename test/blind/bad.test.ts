import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, writeFile, cp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { buildBadCases, parseCsv, readKey, readReport, sha256File } from '../../src/blind/bad.ts';
import { verifyFiles, verifyVersions, type Registration } from '../../src/blind/run-bad.ts';

const FIX = 'test/blind/fixtures';
const report = () => readFile(join(FIX, 'report-results.csv'), 'utf8').then(readReport);
const key = () => readFile(join(FIX, 'key.csv'), 'utf8').then(readKey);

describe('reading the answer keys, on synthetic data', () => {
  test('CSV: quoted fields with commas and doubled quotes', () => {
    const rows = parseCsv('a,b\n1,"x, ""y"""\n');
    assert.deepEqual(rows, [{ a: '1', b: 'x, "y"' }]);
  });

  test('a wrong column set, or a value outside its registered domain, stops it', () => {
    assert.throws(() => readReport('side,page,criterion,result\nbefore,p,1.1.1,fail\n'), /columns/);
    assert.throws(() => readReport('side,page,criterion,result,report_file\nbefore,p,1.1.1,maybe,r\n'), /result outside/);
    assert.throws(() => readReport('side,page,criterion,result,report_file\nmiddle,p,1.1.1,fail,r\n'), /side outside/);
    assert.throws(() => readKey('issue_id,page,criterion,before_file,after_file,annotation_ref,description\nS,p,1.1,b,a,r,d\n'), /criterion/);
  });

  test('primary: grouped by page, side and verdict; secondary: before fails, after passes; exclusions counted', async () => {
    const bad = buildBadCases(await report(), await key(), 'http://x');
    assert.deepEqual(bad.pages.map(p => p.file), ['after/shop.html', 'before/shop.html']);
    const byId = Object.fromEntries(bad.primary.map(c => [c.id, c]));
    assert.deepEqual(byId['primary:before:shop:failed']!.criteria, ['1.1.1']);
    assert.deepEqual(byId['primary:before:shop:passed']!.criteria, ['2.4.2']);
    assert.deepEqual(byId['primary:after:shop:passed']!.criteria, ['1.1.1', '2.4.2']);
    assert.deepEqual(bad.secondary.map(c => [c.id, c.criteria]), [['secondary:after:shop:passed', ['1.1.1']], ['secondary:before:shop:failed', ['1.1.1']]]);
    assert.deepEqual(bad.excluded, { unmapped: 1, formOnly: 1 });
    assert.equal(bad.pageOf.get('secondary:before:shop:failed'), 'before_shop');
  });

  test('a key row naming files other than the registered join stops it', async () => {
    const rows = (await key()).map(k => k.issue_id === 'S1' ? { ...k, before_file: 'elsewhere/shop.html' } : k);
    const reportRows = await report();
    assert.throws(() => buildBadCases([], rows, 'http://x'), /page the report does not have/);
    assert.throws(() => buildBadCases(reportRows, rows, 'http://x'), /are not before\/shop\.html/);
  });
});

describe('the run refuses anything not registered', () => {
  const reg = async (): Promise<Registration> => ({
    set: 'synthetic',
    files: { 'key.csv': await sha256File(join(FIX, 'key.csv')), 'report-results.csv': await sha256File(join(FIX, 'report-results.csv')), 'source-manifest.sha256': await sha256File(join(FIX, 'source-manifest.sha256')) },
    versions: { 'axe-core': '4.14.1' },
  });

  test('registered files pass', async () => { await verifyFiles(FIX, await reg()); });

  test('a changed answer key stops it', async () => {
    const r = await reg();
    await assert.rejects(verifyFiles(FIX, { ...r, files: { ...r.files, 'key.csv': '0'.repeat(64) } }), /not the registered/);
  });

  test('a changed page stops it', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'blind-'));
    try {
      await cp(FIX, dir, { recursive: true });
      await writeFile(join(dir, 'source', 'after', 'shop.html'), 'changed');
      await assert.rejects(verifyFiles(dir, await reg()), /does not match the manifest/);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });

  test('a tool at another version stops it', () => {
    assert.throws(() => verifyVersions({ set: 's', files: {}, versions: { 'axe-core': '0.0.1' } }), /frozen version/);
    verifyVersions({ set: 's', files: {}, versions: { 'axe-core': '4.14.1' } });
    // A package that does not export its package.json (found before the freeze).
    verifyVersions({ set: 's', files: {}, versions: { '@axe-core/playwright': '4.14.1' } });
  });
});

describe('end to end on the synthetic set', () => {
  test('every tool runs once per page; both keys are scored from the same outputs', { timeout: 600_000 }, async () => {
    const dir = await mkdtemp(join(tmpdir(), 'blind-run-'));
    const label = `synthetic-${Date.now()}`;
    try {
      const r = await reg();
      const regFile = join(dir, 'reg.json');
      await writeFile(regFile, JSON.stringify({ ...r, versions: { 'axe-core': '4.14.1', aequivia: '0.6.2' } }));
      await promisify(execFile)(process.execPath, ['--import', 'tsx', 'src/blind/run-bad.ts', '--dir', FIX, '--registration', regFile, '--label', label], { timeout: 600_000 });
      const meta = JSON.parse(await readFile(join('runs', label, 'meta.json'), 'utf8'));
      assert.equal(meta.pages, 2);
      assert.deepEqual(meta.excluded, { unmapped: 1, formOnly: 1 });
      const primary = JSON.parse(await readFile(join('runs', label, 'metrics-primary.json'), 'utf8'));
      const axe111 = primary['axe-core'].find((m: { criterion: string }) => m.criterion === '1.1.1');
      // The synthetic before page has an image with no alt; the after page has one.
      assert.deepEqual({ tp: axe111.tally.tp, fn: axe111.tally.fn, fp: axe111.tally.fp, tn: axe111.tally.tn }, { tp: 1, fn: 0, fp: 0, tn: 1 });
      assert.ok(await readFile(join('runs', label, 'secondary.md'), 'utf8'));
    } finally {
      await rm(dir, { recursive: true, force: true });
      await rm(join('runs', label), { recursive: true, force: true });
    }
  });
  async function reg(): Promise<Registration> {
    return { set: 'synthetic', files: { 'key.csv': await sha256File(join(FIX, 'key.csv')), 'report-results.csv': await sha256File(join(FIX, 'report-results.csv')), 'source-manifest.sha256': await sha256File(join(FIX, 'source-manifest.sha256')) }, versions: {} };
  }
});
