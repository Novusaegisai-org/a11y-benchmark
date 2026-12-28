/**
 * Blind test 3, the reflow check on the SALAD dataset: the one run (blind/PREREGISTRATION-3.md).
 * `npm run blind-salad -- --data <dir> --registration blind/blind-3-salad.json --cli <aequivia.mjs> --label <name>`
 *
 * <dir> holds Ground_Truth.zip, Subject_Caches.zip and Appendix.pdf as downloaded from Zenodo 10140605,
 * unpacked beside them (gt/Ground Truth/<id>/krf_gt.json, caches/Subject Caches/<id>) and appendix.txt
 * (pdftotext -layout). Before anything runs, the registered hashes of the three downloads and of the
 * frozen command line are checked; any difference stops it. Then, for each subject but the excluded
 * ones, the saved page is replayed (src/replay/replay-proxy.ts), Aequivia's command line scans it once
 * through the replay, the raw output is kept, and the page is replayed again to match findings to
 * labels in a browser (src/blind/salad.ts). Only totals are printed; per-page results go to the files.
 *
 * Attempt 2 (blind-3b, 27 Dec 2026): attempt 1 measured nothing, because the command line could not
 * start where it was stored and this runner swallowed its errors. Now it checks the command line
 * starts before anything runs, stops at the first scan that writes no report (with the command
 * line's own error), and records whether each page loaded in the matching browser.
 */

import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { chromium } from 'playwright';

import { sha256File } from './bad.ts';
import { lostPaths, MATCH_ELEMENTS_IN_PAGE, MATCH_IN_PAGE, readRafs, subjectsFromAppendix, totals, type PageMatch } from './salad.ts';
import { mainDocument, startReplay } from '../replay/replay-proxy.ts';

const run = promisify(execFile);

interface Registration {
  readonly files: Record<string, string>;
  readonly cli: { readonly sha256: string; readonly commit: string };
  readonly exclude: readonly string[];
  /** The rule ids that count as finding lost content: primary, then secondary. */
  readonly primaryRules: readonly string[];
  readonly secondaryRules: readonly string[];
  /** Where each page's address comes from (28 Dec 2026): the appendix (blind test 3b) or the recording. */
  readonly urlsFrom?: 'appendix' | 'recording';
  /** Region containment (blind test 3b) or element-level matching on the lost elements a finding names. */
  readonly match?: 'region' | 'element';
}

const args = process.argv.slice(2);
const flag = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const data = flag('--data');
const regPath = flag('--registration');
const cli = flag('--cli');
const label = flag('--label') ?? 'blind-3-salad';
if (!data || !regPath || !cli) { console.error('give --data, --registration and --cli'); process.exit(2); }

const reg = JSON.parse(await readFile(regPath, 'utf8')) as Registration;
for (const [name, want] of Object.entries(reg.files)) {
  const got = await sha256File(join(data, name));
  if (got !== want) { console.error(`${name}: SHA-256 ${got} is not the registered ${want}; stopping`); process.exit(1); }
}
const cliHash = await sha256File(cli);
if (cliHash !== reg.cli.sha256) { console.error(`the command line's SHA-256 ${cliHash} is not the registered ${reg.cli.sha256}; stopping`); process.exit(1); }

// The command line must start before anything runs (attempt 1: it could not, and nothing said so).
try {
  await run(process.execPath, [cli, '--version'], { timeout: 60_000 });
} catch (e) {
  const err = e as { stderr?: string; message?: string };
  console.error(`the command line does not start: ${(err.stderr ?? err.message ?? '').split('\n').slice(0, 3).join(' | ')}; stopping`);
  process.exit(1);
}

const gtDir = join(data, 'gt', 'Ground Truth');
const cacheDir = join(data, 'caches', 'Subject Caches');
const subjects = subjectsFromAppendix(await readFile(join(data, 'appendix.txt'), 'utf8')).filter(s => !reg.exclude.includes(s.id))
  .map(s => (reg.urlsFrom === 'recording' ? { ...s, url: mainDocument(join(cacheDir, s.id)) ?? s.url } : s));
const out = join('runs', label);
await mkdir(join(out, 'raw'), { recursive: true });

interface Barrier { readonly ruleId: string; readonly selector: string; readonly detail?: string }
const pages: { id: string; url: string; completed: boolean; replay: { hits: number; misses: number; tlsErrors: number }; matchLoad: { status: number | null; title: boolean; error?: string }; primary: PageMatch; secondary: PageMatch }[] = [];

for (const s of subjects) {
  const scanReplay = await startReplay(join(cacheDir, s.id));
  let scan: { barriers: Barrier[]; journeyRun: { completed: boolean } } | undefined;
  const file = join(out, 'raw', `${s.id}.json`);
  let cliError = '';
  // A non-zero exit can mean barriers were found; the report decides. No report is a failure.
  await run(process.execPath, [cli, 'scan', s.url, '--proxy-server', scanReplay.url, '--ignore-https-errors', '--json', file], { timeout: 600_000, maxBuffer: 64 * 1024 * 1024 })
    .catch(e => { cliError = String((e as { stderr?: string }).stderr ?? e).split('\n').filter(Boolean).slice(-3).join(' | '); });
  try { scan = JSON.parse(await readFile(file, 'utf8')).scan; } catch { scan = undefined; }
  if (!scan) {
    await scanReplay.stop();
    console.error(`\n${s.id}: the command line wrote no report (${cliError || 'no error given'}); stopping, as the pre-registration says`);
    process.exit(1);
  }
  const replayStats = { hits: scanReplay.hits(), misses: scanReplay.misses.length, tlsErrors: scanReplay.tunnels().tlsErrors.length };
  await scanReplay.stop();

  const rafs = await readRafs(gtDir, s.id);
  const pick = (rules: readonly string[]) => (scan?.barriers ?? []).filter(b => rules.includes(b.ruleId)).map(b => b.selector);
  const pickElements = (rules: readonly string[]) => (scan?.barriers ?? []).filter(b => rules.includes(b.ruleId)).map(b => lostPaths(b.detail ?? ''));
  const matchReplay = await startReplay(join(cacheDir, s.id));
  const browser = await chromium.launch({ proxy: { server: matchReplay.url, bypass: '<-loopback>' } });
  try {
    const page = await (await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 720 } })).newPage();
    let matchLoad: { status: number | null; title: boolean; error?: string };
    try {
      const res = await page.goto(s.url, { waitUntil: 'load', timeout: 60_000 });
      matchLoad = { status: res?.status() ?? null, title: (await page.title()).trim().length > 0 };
    } catch (e) {
      matchLoad = { status: null, title: false, error: String(e).split('\n')[0]!.slice(0, 160) };
    }
    const xpaths = rafs.map(r => r.xpath);
    const byElement = reg.match === 'element';
    const match = new Function(`return ${byElement ? MATCH_ELEMENTS_IN_PAGE : MATCH_IN_PAGE}`)() as never;
    const arg = (rules: readonly string[]) => (byElement ? { xpaths, findings: pickElements(rules) } : { xpaths, selectors: pick(rules) });
    const primary = await page.evaluate(match, arg(reg.primaryRules) as never) as PageMatch;
    const secondary = await page.evaluate(match, arg(reg.secondaryRules) as never) as PageMatch;
    pages.push({ id: s.id, url: s.url, completed: Boolean(scan?.journeyRun?.completed), replay: replayStats, matchLoad, primary, secondary });
  } finally {
    await browser.close();
    await matchReplay.stop();
  }
  process.stdout.write(`.`);
}

const result = {
  label, at: new Date().toISOString(), cli: reg.cli, excluded: reg.exclude, subjects: pages.length,
  scansCompleted: pages.filter(p => p.completed).length,
  replay: { hits: pages.reduce((n, p) => n + p.replay.hits, 0), misses: pages.reduce((n, p) => n + p.replay.misses, 0) },
  matchPagesLoaded: pages.filter(p => p.matchLoad.status !== null && p.matchLoad.status < 400 && p.matchLoad.title).length,
  primary: totals(pages.map(p => p.primary)),
  secondary: totals(pages.map(p => p.secondary)),
  pages,
};
await writeFile(join(out, 'result.json'), JSON.stringify(result, null, 2));
const t = result.primary;
console.log(`\n${result.subjects} pages, ${result.scansCompleted} scans completed; replay ${result.replay.hits} answered, ${result.replay.misses} not recorded`);
console.log(`matching browser: ${result.matchPagesLoaded} of ${result.subjects} pages loaded with a title`);
console.log(`primary (${reg.primaryRules.join(', ')}): RAFs detected ${t.rafsDetected}/${t.rafs} (${t.rafsUnresolved} unresolved); findings holding an RAF ${t.findingsHoldingRaf}/${t.findings}`);
console.log(`page level: both ${t.pageLevel.both}, neither ${t.pageLevel.neither}, flagged with no RAF ${t.pageLevel.flaggedNoRaf}, RAF not flagged ${t.pageLevel.rafNotFlagged}`);
console.log(`saved ${join(out, 'result.json')}`);
