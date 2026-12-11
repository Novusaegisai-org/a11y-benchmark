/**
 * axe-core, run as its own authors document: injected into the page in Chromium and called with
 * axe.run(). Violations are failures; "incomplete" results are axe asking a person to review. A
 * criterion comes from axe's own wcagNNN tags; a rule with none (best practice) is not counted
 * under any criterion.
 */

import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { chromium, type Browser } from 'playwright';

import type { Case, Finding, Tool } from '../model.ts';

const require = createRequire(import.meta.url);
const axePath = require.resolve('axe-core/axe.min.js');
const criterionOf = (tag: string): string | undefined => {
  const m = /^wcag(\d)(\d)(\d{1,2})$/.exec(tag);
  return m ? `${m[1]}.${m[2]}.${Number(m[3])}` : undefined;
};

interface AxeNode { readonly target: readonly unknown[] }
interface AxeRuleResult { readonly id: string; readonly tags: readonly string[]; readonly nodes: readonly AxeNode[] }

export function axeTool(): Tool {
  let browser: Browser | undefined;
  let source: string | undefined;
  const load = async () => (source ??= await readFile(axePath, 'utf8'));
  const axe = require('axe-core') as { version: string; getRules(): { ruleId: string; tags: string[] }[] };
  return {
    name: 'axe-core',
    async version() { return axe.version; },
    async coverage() {
      return new Set(axe.getRules().flatMap(r => r.tags.map(criterionOf).filter((c): c is string => c !== undefined)));
    },
    async run(c: Case) {
      browser ??= await chromium.launch();
      const page = await browser.newPage();
      try {
        await page.goto(c.url, { waitUntil: 'load', timeout: 30_000 });
        await page.addScriptTag({ content: await load() });
        const raw = await page.evaluate(() => (globalThis as unknown as { axe: { run(): Promise<unknown> } }).axe.run()) as { violations: AxeRuleResult[]; incomplete: AxeRuleResult[] };
        const findings: Finding[] = [];
        for (const [list, kind] of [[raw.violations, 'fail'], [raw.incomplete, 'review']] as const) {
          for (const r of list) {
            for (const criterion of r.tags.map(criterionOf).filter((x): x is string => x !== undefined)) {
              for (const n of r.nodes) findings.push({ criterion, kind, rule: r.id, selector: n.target.map(String).join(' ') });
            }
          }
        }
        return { findings, raw: { violations: raw.violations.map(slim), incomplete: raw.incomplete.map(slim) } };
      } finally {
        await page.close();
      }
    },
    async close() { await browser?.close(); },
  };
}

const slim = (r: AxeRuleResult) => ({ id: r.id, tags: r.tags, targets: r.nodes.map(n => n.target) });
