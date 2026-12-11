/**
 * Pa11y, as its authors ship it: its default runner (HTML_CodeSniffer), standard WCAG2AA, driving
 * the same pinned Chromium every other tool here uses (Playwright's), so no tool gets a different browser. An "error" is a failure; a "warning" or "notice" is HTML_CodeSniffer asking a person to
 * check, so it is review. A criterion comes from the issue code (WCAG2AA.Principle1.Guideline1_1.1_1_1.H37
 * is 1.1.1).
 */

import { createRequire } from 'node:module';

import { chromium } from 'playwright';

import type { Case, Finding, Tool } from '../model.ts';
import { ALL_AA } from './aequivia.ts';

const require = createRequire(import.meta.url);

interface Pa11yIssue { readonly code: string; readonly type: 'error' | 'warning' | 'notice'; readonly selector: string }

export const criterionOfCode = (code: string): string | undefined => {
  const m = /\.(\d)_(\d)_(\d{1,2})(?:\.|$)/.exec(code);
  return m ? `${m[1]}.${m[2]}.${Number(m[3])}` : undefined;
};

export function pa11yTool(): Tool {
  const pa11y = require('pa11y') as (url: string, o: object) => Promise<{ issues: Pa11yIssue[] }>;
  return {
    name: 'pa11y',
    async version() { return (require('pa11y/package.json') as { version: string }).version; },
    // HTML_CodeSniffer's WCAG2AA standard has a sniff (often a notice) for each A and AA criterion.
    async coverage() { return new Set(ALL_AA); },
    async run(c: Case) {
      const out = await pa11y(c.url, { standard: 'WCAG2AA', includeWarnings: true, includeNotices: true, timeout: 60_000, chromeLaunchConfig: { executablePath: chromium.executablePath(), args: ['--no-sandbox'] } });
      return out.issues;
    },
    findings(raw) {
      const findings: Finding[] = [];
      for (const i of raw as Pa11yIssue[]) {
        const criterion = criterionOfCode(i.code);
        if (criterion) findings.push({ criterion, kind: i.type === 'error' ? 'fail' : 'review', rule: i.code, selector: i.selector });
      }
      return { findings };
    },
  };
}
