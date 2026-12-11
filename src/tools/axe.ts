/**
 * axe-core, run as its own authors document: injected into the page in Chromium and called with
 * axe.run() and its default options. Violations are failures; "incomplete" results are axe asking a
 * person to review. A criterion comes from axe's own wcagNNN tags; a rule with none (best practice)
 * is not counted under any criterion.
 *
 * Coverage is the rules axe runs by default, read from axe itself in a page, not every rule it
 * ships: some are off unless a user turns them on (AAA rules, experimental ones, target-size in
 * 4.14), and a criterion only such a rule reports is "not tested" for axe as shipped.
 */

import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { chromium, type Browser, type Page } from 'playwright';

import type { Case, Finding, Tool } from '../model.ts';

const require = createRequire(import.meta.url);
const axePath = require.resolve('axe-core/axe.min.js');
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

export function axeTool(): Tool {
  let browser: Browser | undefined;
  let source: string | undefined;
  let covered: Set<string> | undefined;
  const open = async (): Promise<Page> => (browser ??= await chromium.launch()).newPage();
  const inject = async (page: Page) => page.addScriptTag({ content: (source ??= await readFile(axePath, 'utf8')) });
  const axe = require('axe-core') as { version: string };
  return {
    name: 'axe-core',
    async version() { return axe.version; },
    async coverage() {
      if (covered) return covered;
      // Every rule axe.run() runs with no options reports itself in one of the four lists, even on
      // an empty page; a rule that is off by default appears in none.
      const page = await open();
      try {
        await page.setContent('<!doctype html><html lang="en"><title>t</title><body><p>t</p></body></html>');
        await inject(page);
        const ran = await page.evaluate(async () => {
          const o = await (globalThis as unknown as { axe: { run(): Promise<Record<'passes' | 'violations' | 'incomplete' | 'inapplicable', { tags: string[] }[]>> } }).axe.run();
          return [...o.passes, ...o.violations, ...o.incomplete, ...o.inapplicable].map(r => r.tags);
        });
        return (covered = new Set(ran.flatMap(criteriaOf)));
      } finally {
        await page.close();
      }
    },
    async run(c: Case) {
      const page = await open();
      try {
        await page.goto(c.url, { waitUntil: 'load', timeout: 30_000 });
        await inject(page);
        const raw = await page.evaluate(() => (globalThis as unknown as { axe: { run(): Promise<unknown> } }).axe.run()) as { violations: AxeRuleResult[]; incomplete: AxeRuleResult[] };
        return { violations: raw.violations.map(slim), incomplete: raw.incomplete.map(slim) } satisfies Raw;
      } finally {
        await page.close();
      }
    },
    findings(raw) { return { findings: axeFindings(raw as Raw) }; },
    async close() { await browser?.close(); },
  };
}

const slim = (r: AxeRuleResult): SlimResult => ({ id: r.id, tags: r.tags, targets: r.nodes.map(n => n.target) });
