/**
 * One command: `npm run benchmark -- [options]` runs the chosen tools over the chosen layer and
 * writes, under runs/<label>/:
 *
 *   table.md       the published table: per criterion, per tool, no overall score
 *   metrics.json   the same numbers with every count behind them
 *   meta.json      when, on what, with which exact tool versions, how many cases
 *   raw/<tool>/    each tool's unedited output for each case (<case>.json), or why it could not
 *                  run there (<case>.error.json), for anyone to check a number against
 *
 * `npm run rescore -- --label <name>` recomputes the first three from raw/ without running anything.
 *
 * Options: --layer act (default) | seeded · --criteria <list> (seeded) · --tools axe-core,alfa,ibm-equal-access,pa11y,aequivia · --rules <ACT rule ids> · --limit n
 *          --concurrency n (default 4) · --label <name> (default the date) · --offline
 *          --act-dir <path> (a clone's content-assets/wcag-act-rules; read locally, never fetched)
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { actCases, serveAct } from './act/cases.ts';
import { seededCases, seededManifest, serveSeeded } from './seeded/cases.ts';
import { compareCriteria, publish, score, type Metrics } from './score.ts';
import { TOOLS } from './tools/index.ts';
import { findingsOf, runCase } from './cases.ts';
import type { Case, ToolCaseResult } from './model.ts';

function args(argv: readonly string[]) {
  const o = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (!a.startsWith('--')) continue;
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) { o.set(a.slice(2), next); i++; } else o.set(a.slice(2), 'true');
  }
  return o;
}

async function pool<T, R>(items: readonly T[], n: number, work: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.max(1, n) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await work(items[i]!); }
  }));
  return out;
}

/** Which W3C source the cases came from: the clone's commit when it is one. */
async function actSource(dir: string): Promise<string> {
  try {
    const { execFile } = await import('node:child_process');
    const { promisify } = await import('node:util');
    const { stdout } = await promisify(execFile)('git', ['-C', dir, 'log', '-1', '--format=%H %cs']);
    return `github.com/w3c/wcag-act-rules @ ${stdout.trim()}`;
  } catch { return 'www.w3.org (cache/act)'; }
}

/** This checkout's commit, so a seeded run names the exact pages it ran. */
async function gitHead(): Promise<string> {
  try {
    const { execFile } = await import('node:child_process');
    const { promisify } = await import('node:util');
    const { stdout } = await promisify(execFile)('git', ['log', '-1', '--format=%H']);
    const { stdout: dirty } = await promisify(execFile)('git', ['status', '--porcelain', 'seeded']);
    return `commit ${stdout.trim()}${dirty.trim() ? ' (with uncommitted changes to seeded/)' : ''}`;
  } catch { return 'commit unknown'; }
}

const safe = (id: string) => id.replace(/[^A-Za-z0-9._-]+/g, '_');

async function main() {
  const o = args(process.argv.slice(2));
  const layer = o.get('layer') ?? 'act';
  if (layer !== 'act' && layer !== 'seeded') throw new Error(`layer ${layer} is not built yet; "act" and "seeded" are`);
  const toolNames = (o.get('tools') ?? Object.keys(TOOLS).join(',')).split(',');
  for (const t of toolNames) if (!TOOLS[t]) throw new Error(`unknown tool ${t}; known: ${Object.keys(TOOLS).join(', ')}`);
  const label = o.get('label') ?? new Date().toISOString().slice(0, 10);
  const outDir = join('runs', label);
  // The W3C's own source (a clone of github.com/w3c/wcag-act-rules) when given: read locally, never
  // fetched. Otherwise cache/act, filled from www.w3.org one request at a time.
  const actDir = o.get('act-dir') ?? 'cache/act';
  const offline = o.has('offline') || o.has('act-dir');

  const mirror = layer === 'act' ? await serveAct(actDir, offline) : await serveSeeded();
  try {
    const cases: Case[] = layer === 'act'
      ? await actCases({
        cacheDir: actDir, origin: mirror.origin, offline,
        ...(o.get('rules') ? { rules: o.get('rules')!.split(',') } : {}),
        ...(o.get('limit') ? { limit: Number(o.get('limit')) } : {}),
      })
      : await seededCases(mirror.origin, {
        ...(o.get('criteria') ? { criteria: o.get('criteria')!.split(',') } : {}),
        ...(o.get('limit') ? { limit: Number(o.get('limit')) } : {}),
      });
    console.error(`${cases.length} cases (layer ${layer}); tools: ${toolNames.join(', ')}`);
    const byTool = new Map<string, readonly Metrics[]>();
    const versions = new Map<string, string>();
    const coverages = new Map<string, ReadonlySet<string>>();
    for (const name of toolNames) {
      const tool = TOOLS[name]!();
      const version = await tool.version();
      versions.set(name, version);
      const coverage = await tool.coverage();
      let done = 0;
      const results = await pool(cases, Number(o.get('concurrency') ?? 4), async (c): Promise<ToolCaseResult> => {
        await mkdir(join(outDir, 'raw', name), { recursive: true });
        let r: ToolCaseResult;
        try {
          const raw = await runCase(tool, c);
          await writeFile(join(outDir, 'raw', name, `${safe(c.id)}.json`), `${JSON.stringify({ case: c, tool: name, version, output: raw }, null, 1)}\n`);
          r = { tool: name, caseId: c.id, ...findingsOf(tool, raw) };
        } catch (cause) {
          const error = cause instanceof Error ? cause.message.slice(0, 300) : String(cause);
          // Kept, so an error is as checkable as a result, and a rescore counts it the same way.
          await writeFile(join(outDir, 'raw', name, `${safe(c.id)}.error.json`), `${JSON.stringify({ case: c, tool: name, version, error }, null, 1)}\n`);
          r = { tool: name, caseId: c.id, findings: [], error };
        }
        if (++done % 50 === 0) console.error(`  ${name}: ${done}/${cases.length}`);
        return r;
      });
      await tool.close?.();
      byTool.set(name, score(cases, results, coverage));
      coverages.set(name, coverage);
    }
    const table = await publish(outDir, byTool, versions, {
      label, layer, at: new Date().toISOString(), node: process.version, cases: cases.length,
      ...(layer === 'act' ? { actSource: await actSource(actDir) } : { seededSource: `seeded/cases.json v${(await seededManifest()).version}, ${await gitHead()}` }),
      tools: Object.fromEntries(versions),
      coverage: Object.fromEntries([...coverages].map(([t, c]) => [t, [...c].sort(compareCriteria)])),
    });
    console.log(table);
  } finally {
    mirror.server.close();
  }
}

// Exit when done: a tool's library may leave a timer or socket open, and a run must end.
main().then(() => process.exit(0), e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
