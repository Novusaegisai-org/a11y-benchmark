/**
 * Siteimprove Alfa, through its official Playwright bridge (@siteimprove/alfa-playwright) and its
 * own rule set (@siteimprove/alfa-rules), audited with @siteimprove/alfa-act. "failed" is a failure;
 * "cantTell" asks a person to review. A criterion comes from the rule's own WCAG requirements.
 */

import { createRequire } from 'node:module';
import { chromium, type Browser } from 'playwright';

import type { Case, Finding, Tool } from '../model.ts';

const require = createRequire(import.meta.url);
const SC = /^\d\.\d{1,2}\.\d{1,2}$/;

interface AlfaJson { readonly outcome: string; readonly rule?: { readonly uri: string; readonly requirements?: readonly { chapter?: string }[] } }
interface RawOutcome { readonly outcome: string; readonly rule: string; readonly criteria: readonly string[] }
interface Rule { toJSON(): { uri: string; requirements?: readonly { chapter?: string }[] } }

const criteriaOf = (reqs: readonly { chapter?: string }[] | undefined) => [...new Set((reqs ?? []).map(r => r.chapter ?? '').filter(c => SC.test(c)))];

export function alfaTool(): Tool {
  let browser: Browser | undefined;
  const { Playwright } = require('@siteimprove/alfa-playwright') as { Playwright: { toPage(h: unknown): Promise<unknown> } };
  const { Audit } = require('@siteimprove/alfa-act') as { Audit: { of(i: unknown, r: Iterable<unknown>): { evaluate(): Promise<Iterable<{ toJSON(): AlfaJson }>> } } };
  const mod = require('@siteimprove/alfa-rules') as { default: Iterable<Rule>; alfaVersion: string };
  const rules = () => [...mod.default];
  return {
    name: 'alfa',
    async version() { return mod.alfaVersion; },
    async coverage() { return new Set(rules().flatMap(r => criteriaOf(r.toJSON().requirements))); },
    async run(c: Case) {
      browser ??= await chromium.launch();
      const page = await browser.newPage();
      try {
        await page.goto(c.url, { waitUntil: 'load', timeout: 30_000 });
        const alfaPage = await Playwright.toPage(await page.evaluateHandle(() => document));
        const outcomes = [...await Audit.of(alfaPage, rules()).evaluate()].map(o => o.toJSON());
        return outcomes
          .filter(o => o.outcome === 'failed' || o.outcome === 'cantTell')
          .map((o): RawOutcome => ({ outcome: o.outcome, rule: o.rule?.uri ?? '', criteria: criteriaOf(o.rule?.requirements) }));
      } finally {
        await page.close();
      }
    },
    findings(raw) {
      return { findings: (raw as RawOutcome[]).flatMap(o => o.criteria.map((criterion): Finding => ({ criterion, kind: o.outcome === 'failed' ? 'fail' : 'review', rule: o.rule }))) };
    },
    async close() { await browser?.close(); },
  };
}
