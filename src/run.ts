/**
 * One command: `npm run benchmark -- [options]` runs the chosen tools over the chosen layer and
 * writes, under runs/<label>/:
 *
 *   table.md       the published table: per criterion, per tool, no overall score
 *   metrics.json   the same numbers with every count behind them
 *   meta.json      when, on what, with which exact tool versions, how many cases
 *   raw/<tool>/    each tool's unedited output for each case, for anyone to check a number against
 *
 * Options: --layer act (default) · --tools axe-core,alfa,ibm-equal-access,pa11y,aequivia · --rules <ACT rule ids> · --limit n
 *          --concurrency n (default 4) · --label <name> (default the date) · --offline
 *          --act-dir <path> (a clone's content-assets/wcag-act-rules; read locally, never fetched)
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { actCases, serveAct } from './act/cases.ts';
import { markdownTable, score, type Metrics } from './score.ts';
import { axeTool } from './tools/axe.ts';
import { aequiviaTool } from './tools/aequivia.ts';
import { alfaTool } from './tools/alfa.ts';
import { ibmTool } from './tools/ibm.ts';
import { pa11yTool } from './tools/pa11y.ts';
import type { Case, Tool, ToolCaseResult } from './model.ts';

const TOOLS: Record<string, () => Tool> = { 'axe-core': axeTool, alfa: alfaTool, 'ibm-equal-access': ibmTool, pa11y: pa11yTool, aequivia: aequiviaTool };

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

const safe = (id: string) => id.replace(/[^A-Za-z0-9._-]+/g, '_');

async function main() {
  const o = args(process.argv.slice(2));
  const layer = o.get('layer') ?? 'act';
  if (layer !== 'act') throw new Error(`layer ${layer} is not built yet; only "act" is`);
  const toolNames = (o.get('tools') ?? Object.keys(TOOLS).join(',')).split(',');
  for (const t of toolNames) if (!TOOLS[t]) throw new Error(`unknown tool ${t}; known: ${Object.keys(TOOLS).join(', ')}`);
  const label = o.get('label') ?? new Date().toISOString().slice(0, 10);
  const outDir = join('runs', label);
  // The W3C's own source (a clone of github.com/w3c/wcag-act-rules) when given: read locally, never
  // fetched. Otherwise cache/act, filled from www.w3.org one request at a time.
  const actDir = o.get('act-dir') ?? 'cache/act';
  const offline = o.has('offline') || o.has('act-dir');

  const mirror = await serveAct(actDir, offline);
  try {
    const cases: Case[] = await actCases({
      cacheDir: actDir, origin: mirror.origin, offline,
      ...(o.get('rules') ? { rules: o.get('rules')!.split(',') } : {}),
      ...(o.get('limit') ? { limit: Number(o.get('limit')) } : {}),
    });
    console.error(`${cases.length} cases (layer ${layer}); tools: ${toolNames.join(', ')}`);
    const byTool = new Map<string, readonly Metrics[]>();
    const versions = new Map<string, string>();
    for (const name of toolNames) {
      const tool = TOOLS[name]!();
      const version = await tool.version();
      versions.set(name, version);
      const coverage = await tool.coverage();
      let done = 0;
      const results = await pool(cases, Number(o.get('concurrency') ?? 4), async (c): Promise<ToolCaseResult> => {
        let r: ToolCaseResult;
        try {
          const got = await tool.run(c);
          await mkdir(join(outDir, 'raw', name), { recursive: true });
          await writeFile(join(outDir, 'raw', name, `${safe(c.id)}.json`), `${JSON.stringify({ case: c, tool: name, version, output: got.raw }, null, 1)}\n`);
          r = { tool: name, caseId: c.id, findings: got.findings, ...(got.examined ? { examined: got.examined } : {}) };
        } catch (cause) {
          r = { tool: name, caseId: c.id, findings: [], error: cause instanceof Error ? cause.message.slice(0, 300) : String(cause) };
        }
        if (++done % 50 === 0) console.error(`  ${name}: ${done}/${cases.length}`);
        return r;
      });
      await tool.close?.();
      byTool.set(name, score(cases, results, coverage));
    }
    await mkdir(outDir, { recursive: true });
    const table = markdownTable(byTool, versions);
    await writeFile(join(outDir, 'table.md'), `# Results: ${label}, layer ${layer}\n\n${table}\n`);
    await writeFile(join(outDir, 'metrics.json'), `${JSON.stringify(Object.fromEntries(byTool), null, 1)}\n`);
    await writeFile(join(outDir, 'meta.json'), `${JSON.stringify({
      label, layer, at: new Date().toISOString(), node: process.version, cases: cases.length, actSource: await actSource(actDir),
      tools: Object.fromEntries(versions), source: layer === 'act' ? 'https://www.w3.org/WAI/content-assets/wcag-act-rules/testcases.json' : undefined,
    }, null, 1)}\n`);
    console.log(table);
  } finally {
    mirror.server.close();
  }
}

// Exit when done: a tool's library may leave a timer or socket open, and a run must end.
main().then(() => process.exit(0), e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
