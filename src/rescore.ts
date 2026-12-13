/**
 * `npm run rescore -- --label <name> --reason "<why>"` recomputes runs/<name>/table.md, metrics.json
 * and meta.json from the raw outputs kept in runs/<name>/raw/, without running any tool on any case.
 *
 * It reads each raw output with the same `findings()` step a run uses, and each tool's coverage as
 * the installed version reports it, so a correction to how an output is read (a mapping, a rule
 * that is off by default) can be applied to a published release and checked by anyone. It refuses
 * if an installed tool's version differs from the one the run recorded. The reason is kept in
 * meta.json; a correction to a published release also goes in ERRATA.md.
 */

import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { compareCriteria, publish, score, type Metrics } from './score.ts';
import { TOOLS } from './tools/index.ts';
import { findingsOf } from './cases.ts';
import type { Case, ToolCaseResult } from './model.ts';

interface Kept { readonly case: Case; readonly tool: string; readonly version: string; readonly output?: unknown; readonly error?: string }

function args(argv: readonly string[]) {
  const o = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a.startsWith('--') && argv[i + 1] !== undefined && !argv[i + 1]!.startsWith('--')) { o.set(a.slice(2), argv[i + 1]!); i++; }
  }
  return o;
}

async function main() {
  const o = args(process.argv.slice(2));
  const label = o.get('label');
  const reason = o.get('reason');
  if (!label || !reason) throw new Error('usage: npm run rescore -- --label <name> --reason "<why>"');
  const dir = join('runs', label);
  const meta = JSON.parse(await readFile(join(dir, 'meta.json'), 'utf8')) as { label: string; layer: string; tools: Record<string, string>; rescored?: unknown[] } & Record<string, unknown>;

  // Every tool's kept files, by case. A case is known from any tool's file; a tool with no file for
  // a case could not run there (a run before errors were kept wrote nothing for them).
  const kept = new Map<string, Map<string, Kept>>();
  const cases = new Map<string, Case>();
  for (const name of Object.keys(meta.tools)) {
    const byCase = new Map<string, Kept>();
    for (const f of (await readdir(join(dir, 'raw', name))).filter(f => f.endsWith('.json'))) {
      const k = JSON.parse(await readFile(join(dir, 'raw', name, f), 'utf8')) as Kept;
      if (k.version !== meta.tools[name]) throw new Error(`${name}/${f} was written by version ${k.version}, the run recorded ${meta.tools[name]}`);
      byCase.set(k.case.id, k);
      cases.set(k.case.id, k.case);
    }
    kept.set(name, byCase);
  }
  if (cases.size !== meta['cases']) throw new Error(`the kept outputs name ${cases.size} cases, the run recorded ${String(meta['cases'])}`);
  const all = [...cases.values()];

  const byTool = new Map<string, readonly Metrics[]>();
  const versions = new Map<string, string>();
  const coverages = new Map<string, readonly string[]>();
  for (const [name, recorded] of Object.entries(meta.tools)) {
    const make = TOOLS[name];
    if (!make) throw new Error(`the run used ${name}, which this checkout does not have`);
    const tool = make();
    try {
      const installed = await tool.version();
      if (installed !== recorded) throw new Error(`${name} ${installed} is installed; the run used ${recorded}. Install that version to rescore it.`);
      const coverage = await tool.coverage();
      const results = all.map((c): ToolCaseResult => {
        const k = kept.get(name)!.get(c.id);
        if (!k) return { tool: name, caseId: c.id, findings: [], error: 'no output kept: the tool could not run on this case' };
        if (k.error !== undefined) return { tool: name, caseId: c.id, findings: [], error: k.error };
        return { tool: name, caseId: c.id, ...findingsOf(tool, k.output) };
      });
      byTool.set(name, score(all, results, coverage));
      versions.set(name, recorded);
      coverages.set(name, [...coverage].sort(compareCriteria));
    } finally {
      await tool.close?.();
    }
  }
  const table = await publish(dir, byTool, versions, {
    ...meta,
    coverage: Object.fromEntries(coverages),
    rescored: [...(meta.rescored ?? []), { at: new Date().toISOString(), node: process.version, reason }],
  });
  console.log(table);
}

main().then(() => process.exit(0), e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
