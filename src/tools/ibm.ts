/**
 * IBM Equal Access, its engine (accessibility-checker-engine) injected into the page as its own
 * browser extension does, checked against its WCAG_2_2 guideline. A VIOLATION that FAILs is a
 * failure; a VIOLATION that is POTENTIAL or MANUAL asks a person to review; RECOMMENDATION and
 * INFORMATION are best practice, not WCAG, and are not counted. A rule's criteria come from the
 * guideline's own checkpoints.
 */

import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { chromium, type Browser } from 'playwright';

import type { Case, Finding, Tool } from '../model.ts';

const require = createRequire(import.meta.url);
const enginePath = require.resolve('accessibility-checker-engine/ace.js');

interface IbmOut { readonly results: readonly { ruleId: string; value: readonly [string, string]; path: { dom: string } }[]; readonly ruleCriteria: Record<string, string[]>; readonly version: string }

export function ibmTool(): Tool {
  let browser: Browser | undefined;
  let source: string | undefined;
  let cached: { coverage: Set<string>; ruleCriteria: Record<string, string[]> } | undefined;
  const check = async (url: string): Promise<IbmOut> => {
    browser ??= await chromium.launch();
    const page = await browser.newPage();
    try {
      await page.goto(url, { waitUntil: 'load', timeout: 30_000 });
      await page.addScriptTag({ content: (source ??= await readFile(enginePath, 'utf8')) });
      return await page.evaluate(async () => {
        const ace = (globalThis as unknown as { ace: { Checker: new () => { getGuidelines(): { id: string; checkpoints: { num: string; rules?: { id: string }[] }[] }[]; check(d: unknown, g: string[]): Promise<{ results: unknown[] }> }; version?: string } }).ace;
        const checker = new ace.Checker();
        const ruleCriteria: Record<string, string[]> = {};
        for (const cp of checker.getGuidelines().find(g => g.id === 'WCAG_2_2')?.checkpoints ?? []) {
          for (const r of cp.rules ?? []) (ruleCriteria[r.id] ??= []).push(cp.num);
        }
        const report = await checker.check(document, ['WCAG_2_2']);
        return { results: report.results as IbmOut['results'], ruleCriteria, version: String(ace.version ?? '') };
      });
    } finally {
      await page.close();
    }
  };
  return {
    name: 'ibm-equal-access',
    async version() { return (require('accessibility-checker-engine/package.json') as { version: string }).version; },
    async coverage() {
      if (!cached) {
        const out = await check('data:text/html,<html lang="en"><title>t</title><body></body></html>');
        cached = { coverage: new Set(Object.values(out.ruleCriteria).flat()), ruleCriteria: out.ruleCriteria };
      }
      return cached.coverage;
    },
    async run(c: Case) {
      return (await check(c.url)).results.filter(r => r.value[1] !== 'PASS');
    },
    findings(raw) {
      // Which criteria a rule reports comes from the engine's own WCAG_2_2 guideline, read once by
      // coverage(), so it is the same for every case.
      if (!cached) throw new Error('call coverage() before findings()');
      const findings: Finding[] = [];
      for (const r of raw as IbmOut['results']) {
        const [level, result] = r.value;
        if (level !== 'VIOLATION' || result === 'PASS') continue;
        const kind = result === 'FAIL' ? 'fail' : 'review';
        for (const criterion of cached.ruleCriteria[r.ruleId] ?? []) findings.push({ criterion, kind, rule: r.ruleId, selector: r.path.dom });
      }
      return { findings };
    },
    async close() { await browser?.close(); },
  };
}
