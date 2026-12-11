/**
 * axe-core, run through its authors' own Playwright integration (@axe-core/playwright, pinned to
 * the same axe-core) with its default options: AxeBuilder injects axe into every frame and merges
 * the results, as axe.run() alone in the top frame does not. Violations are failures; "incomplete" results are axe asking a
 * person to review. A criterion comes from axe's own wcagNNN tags; a rule with none (best practice)
 * is not counted under any criterion.
 *
 * Coverage is the rules axe runs by default, read from axe itself in a page, not every rule it
 * ships: some are off unless a user turns them on (AAA rules, experimental ones, target-size in
 * 4.14), and a criterion only such a rule reports is "not tested" for axe as shipped.
 */

import { createRequire } from 'node:module';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium, type Browser, type Page } from 'playwright';

import type { Case, Finding, Tool } from '../model.ts';

const require = createRequire(import.meta.url);
export const criterionOf = (tag: string): string | undefined => {
  const m = /^wcag(\d)(\d)(\d{1,2})$/.exec(tag);
  return m ? `${m[1]}.${m[2]}.${Number(m[3])}` : undefined;
};
const criteriaOf = (tags: readonly string[]) => tags.map(criterionOf).filter((c): c is string => c !== undefined);

interface AxeNode { readonly target: readonly unknown[] }
interface AxeRuleResult { readonly id: string; readonly tags: readonly string[]; readonly nodes: readonly AxeNode[] }
interface SlimResult { readonly id: string; readonly tags: readonly string[]; readonly targets: readonly (readonly unknown[])[] }
interface Raw { readonly violations: readonly SlimResult[]; readonly incomplete: readonly SlimResult[] }

/** Findings from axe's raw output: violations fail, incomplete asks for review. */
export function axeFindings(raw: Raw): Finding[] {
  const findings: Finding[] = [];
  for (const [list, kind] of [[raw.violations, 'fail'], [raw.incomplete, 'review']] as const) {
    for (const r of list) {
      for (const criterion of criteriaOf(r.tags)) {
        for (const t of r.targets) findings.push({ criterion, kind, rule: r.id, selector: t.map(String).join(' ') });
      }
    }
  }
  return findings;
}

type AxeResults = Record<'passes' | 'violations' | 'incomplete' | 'inapplicable', AxeRuleResult[]>;

export function axeTool(): Tool {
  let browser: Browser | undefined;
  let covered: Set<string> | undefined;
  // A page in its own context, as AxeBuilder requires; closing the page's context closes both.
  const open = async (): Promise<Page> => (await (browser ??= await chromium.launch()).newContext()).newPage();
  const analyze = async (page: Page) => (await new AxeBuilder({ page }).analyze()) as unknown as AxeResults;
  const axe = require('axe-core') as { version: string };
  return {
    name: 'axe-core',
    async version() { return axe.version; },
    async coverage() {
      if (covered) return covered;
      // Every rule axe runs with its default options reports itself in one of the four lists,
      // even on an empty page; a rule that is off by default appears in none.
      const page = await open();
      try {
        await page.setContent('<!doctype html><html lang="en"><title>t</title><body><p>t</p></body></html>');
        const o = await analyze(page);
        return (covered = new Set([...o.passes, ...o.violations, ...o.incomplete, ...o.inapplicable].flatMap(r => criteriaOf(r.tags))));
      } finally {
        await page.context().close();
      }
    },
    async run(c: Case) {
      const page = await open();
      try {
        await page.goto(c.url, { waitUntil: 'load', timeout: 30_000 });
        const raw = await analyze(page);
        return { violations: raw.violations.map(slim), incomplete: raw.incomplete.map(slim) } satisfies Raw;
      } finally {
        await page.context().close();
      }
    },
    findings(raw) { return { findings: axeFindings(raw as Raw) }; },
    async close() { await browser?.close(); },
  };
}

const slim = (r: AxeRuleResult): SlimResult => ({ id: r.id, tags: r.tags, targets: r.nodes.map(n => n.target) });
