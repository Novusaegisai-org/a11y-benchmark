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
 */

import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { chromium } from 'playwright';

import { sha256File } from './bad.ts';
import { MATCH_IN_PAGE, readRafs, subjectsFromAppendix, totals, type PageMatch } from './salad.ts';
import { startReplay } from '../replay/replay-proxy.ts';

const run = promisify(execFile);

interface Registration {
  readonly files: Record<string, string>;
  readonly cli: { readonly sha256: string; readonly commit: string };
  readonly exclude: readonly string[];
  /** The rule ids that count as finding lost content: primary, then secondary. */
  readonly primaryRules: readonly string[];
  readonly secondaryRules: readonly string[];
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

const subjects = subjectsFromAppendix(await readFile(join(data, 'appendix.txt'), 'utf8')).filter(s => !reg.exclude.includes(s.id));
const gtDir = join(data, 'gt', 'Ground Truth');
const cacheDir = join(data, 'caches', 'Subject Caches');
const out = join('runs', label);
await mkdir(join(out, 'raw'), { recursive: true });

interface Barrier { readonly ruleId: string; readonly selector: string }
const pages: { id: string; url: string; completed: boolean; replay: { hits: number; misses: number; tlsErrors: number }; primary: PageMatch; secondary: PageMatch }[] = [];

for (const s of subjects) {
  const scanReplay = await startReplay(join(cacheDir, s.id));
  let scan: { barriers: Barrier[]; journeyRun: { completed: boolean } } | undefined;
  try {
    const file = join(out, 'raw', `${s.id}.json`);
    await run(process.execPath, [cli, 'scan', s.url, '--proxy-server', scanReplay.url, '--ignore-https-errors', '--json', file], { timeout: 600_000, maxBuffer: 64 * 1024 * 1024 })
      .catch(() => undefined); // exit 2 (barriers found) is not a failure; the report decides
    scan = JSON.parse(await readFile(file, 'utf8')).scan;
  } catch { scan = undefined; }
  const replayStats = { hits: scanReplay.hits(), misses: scanReplay.misses.length, tlsErrors: scanReplay.tunnels().tlsErrors.length };
  await scanReplay.stop();

  const rafs = await readRafs(gtDir, s.id);
  const pick = (rules: readonly string[]) => (scan?.barriers ?? []).filter(b => rules.includes(b.ruleId)).map(b => b.selector);
  const matchReplay = await startReplay(join(cacheDir, s.id));
  const browser = await chromium.launch({ proxy: { server: matchReplay.url, bypass: '<-loopback>' } });
  try {
    const page = await (await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 720 } })).newPage();
    await page.goto(s.url, { waitUntil: 'load', timeout: 60_000 }).catch(() => undefined);
    const match = new Function(`return ${MATCH_IN_PAGE}`)() as never;
    const xpaths = rafs.map(r => r.xpath);
    const primary = await page.evaluate(match, { xpaths, selectors: pick(reg.primaryRules) } as never) as PageMatch;
    const secondary = await page.evaluate(match, { xpaths, selectors: pick(reg.secondaryRules) } as never) as PageMatch;
    pages.push({ id: s.id, url: s.url, completed: Boolean(scan?.journeyRun?.completed), replay: replayStats, primary, secondary });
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
  primary: totals(pages.map(p => p.primary)),
  secondary: totals(pages.map(p => p.secondary)),
  pages,
};
await writeFile(join(out, 'result.json'), JSON.stringify(result, null, 2));
const t = result.primary;
console.log(`\n${result.subjects} pages, ${result.scansCompleted} scans completed; replay ${result.replay.hits} answered, ${result.replay.misses} not recorded`);
console.log(`primary (${reg.primaryRules.join(', ')}): RAFs detected ${t.rafsDetected}/${t.rafs} (${t.rafsUnresolved} unresolved); findings holding an RAF ${t.findingsHoldingRaf}/${t.findings}`);
console.log(`page level: both ${t.pageLevel.both}, neither ${t.pageLevel.neither}, flagged with no RAF ${t.pageLevel.flaggedNoRaf}, RAF not flagged ${t.pageLevel.rafNotFlagged}`);
console.log(`saved ${join(out, 'result.json')}`);
