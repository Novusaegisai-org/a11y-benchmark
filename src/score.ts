/**
 * Scoring: per tool and per WCAG criterion, never overall.
 *
 * For a case and one of its criteria: the case is positive when its expected outcome is `failed`.
 * The tool predicts positive when it reports a `fail` finding under that criterion on the case. A
 * `review` finding with no failure is counted as `review`, not as a prediction either way. A tool
 * that cannot report the criterion at all is "not tested" for it: no counts, shown as such.
 *
 *   true-positive rate  TP / (TP + FN)
 *   false-positive rate FP / (FP + TN)
 *   false-discovery rate FP / (TP + FP)
 *   Youden's J          TPR - FPR
 *
 * Layer 1 (ACT) is scored per case: ACT's expected outcomes are per test case, not per element.
 * The expert layer adds the element match ("right element and right reason").
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { emptyTally, type Case, type Tally, type ToolCaseResult } from './model.ts';

export interface Metrics {
  readonly criterion: string;
  readonly tested: boolean;
  readonly tally: Tally;
  readonly tpr: number | null;
  readonly fpr: number | null;
  readonly fdr: number | null;
  readonly youdenJ: number | null;
}

const ratio = (a: number, b: number): number | null => (b === 0 ? null : a / b);

export function score(cases: readonly Case[], results: readonly ToolCaseResult[], coverage: ReadonlySet<string>): readonly Metrics[] {
  const byCase = new Map(results.map(r => [r.caseId, r]));
  const tallies = new Map<string, Tally>();
  for (const c of cases) {
    for (const criterion of c.criteria) {
      const t = tallies.get(criterion) ?? emptyTally();
      tallies.set(criterion, t);
      if (!coverage.has(criterion)) continue;
      const r = byCase.get(c.id);
      if (!r || r.error) { t.errors++; continue; }
      if (r.examined && !r.examined.includes(criterion)) { t.untested++; continue; }
      const fail = r.findings.some(f => f.criterion === criterion && f.kind === 'fail');
      const review = !fail && r.findings.some(f => f.criterion === criterion && f.kind === 'review');
      const positive = c.expected === 'failed';
      if (review) { t.review++; continue; }
      if (positive && fail) t.tp++;
      else if (positive) t.fn++;
      else if (fail) t.fp++;
      else t.tn++;
    }
  }
  return [...tallies.entries()].sort((a, b) => compareCriteria(a[0], b[0])).map(([criterion, tally]) => {
    const tested = coverage.has(criterion);
    const tpr = tested ? ratio(tally.tp, tally.tp + tally.fn) : null;
    const fpr = tested ? ratio(tally.fp, tally.fp + tally.tn) : null;
    return {
      criterion, tested, tally, tpr, fpr,
      fdr: tested ? ratio(tally.fp, tally.tp + tally.fp) : null,
      youdenJ: tpr !== null && fpr !== null ? tpr - fpr : null,
    };
  });
}

export function compareCriteria(a: string, b: string): number {
  const pa = a.split('.').map(Number); const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

/** The published table: one row per criterion, one column group per tool. No total row. */
export function markdownTable(byTool: ReadonlyMap<string, readonly Metrics[]>, versions: ReadonlyMap<string, string>): string {
  const tools = [...byTool.keys()];
  const criteria = [...new Set([...byTool.values()].flatMap(m => m.map(x => x.criterion)))].sort(compareCriteria);
  const pct = (v: number | null) => (v === null ? 'n/a' : `${Math.round(v * 100)}%`);
  const cell = (m: Metrics | undefined) => {
    if (!m || !m.tested) return 'not tested';
    const n = m.tally.tp + m.tally.fn + m.tally.fp + m.tally.tn;
    return `TPR ${pct(m.tpr)} · FDR ${pct(m.fdr)} · J ${m.youdenJ === null ? 'n/a' : m.youdenJ.toFixed(2)} (n=${n}${m.tally.review ? `, review ${m.tally.review}` : ''}${m.tally.errors ? `, errors ${m.tally.errors}` : ''}${m.tally.untested ? `, not examined ${m.tally.untested}` : ''})`;
  };
  return [
    `| Criterion | ${tools.map(t => `${t} ${versions.get(t) ?? ''}`.trim()).join(' | ')} |`,
    `|---|${tools.map(() => '---').join('|')}|`,
    ...criteria.map(c => `| ${c} | ${tools.map(t => cell(byTool.get(t)!.find(m => m.criterion === c))).join(' | ')} |`),
    '',
    'TPR: true-positive rate. FDR: false-discovery rate. J: Youden\'s J. n: cases scored for the criterion. "not tested": the tool, as shipped with its default settings, does not report this criterion. "review": cases where the tool asked a person to check instead of answering. "not examined": cases where the tool said it did not check the criterion there. "errors": cases the tool could not run on. None of these count as right or wrong. There is no overall score.',
  ].join('\n');
}

/**
 * Write a run's published files: table.md, metrics.json and meta.json. `meta` is recorded as given:
 * a run's own facts, plus for a rescore the reason and the date. Returns the table.
 */
export async function publish(outDir: string, byTool: ReadonlyMap<string, readonly Metrics[]>, versions: ReadonlyMap<string, string>, meta: { readonly label: string; readonly layer: string } & Record<string, unknown>): Promise<string> {
  await mkdir(outDir, { recursive: true });
  const table = markdownTable(byTool, versions);
  await writeFile(join(outDir, 'table.md'), `# Results: ${meta.label}, layer ${meta.layer}\n\n${table}\n`);
  await writeFile(join(outDir, 'metrics.json'), `${JSON.stringify(Object.fromEntries(byTool), null, 1)}\n`);
  await writeFile(join(outDir, 'meta.json'), `${JSON.stringify(meta, null, 1)}\n`);
  return table;
}
