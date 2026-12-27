/**
 * Blind test 3, the reflow check on the SALAD dataset (Chiou, Winn, Alotaibi, Halfond, "Automatically
 * Detecting Reflow Accessibility Issues in Responsive Web Pages", ICSE 2024; data Zenodo 10140605,
 * CC BY 4.0). What a label is, and how a finding is matched to one, as pre-registered in
 * blind/PREREGISTRATION-3.md.
 *
 * A label ("functionality" in krf_gt.json) is a control the authors found keyboard-users cannot reach
 * once the page reflows (a Responsive Accessibility Failure, RAF), given by an absolute XPath. A
 * finding is Aequivia's `reflow-content-lost` barrier, whose selector names the region of the page
 * where content was lost. An RAF is detected when a finding's region, on the page as replayed at the
 * scanner's desktop size, is the RAF's element or contains it.
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export interface Raf {
  readonly description: string;
  readonly xpath: string;
}

/** The labels of one subject. */
export async function readRafs(gtDir: string, subject: string): Promise<readonly Raf[]> {
  const raw = JSON.parse(await readFile(join(gtDir, subject, 'krf_gt.json'), 'utf8')) as { functionalities?: { functionality?: Record<string, string>[] }[] };
  const out: Raf[] = [];
  for (const f of raw.functionalities ?? []) {
    const parts = f.functionality ?? [];
    const description = parts.find(p => typeof p['description'] === 'string')?.['description'] ?? '';
    const xpath = parts.find(p => typeof p['node'] === 'string')?.['node'];
    if (xpath) out.push({ description, xpath });
  }
  return out;
}

/** The subjects and their URLs, from the dataset's appendix table (Appendix.pdf, text extracted with pdftotext -layout). */
export function subjectsFromAppendix(text: string): { id: string; url: string }[] {
  const out: { id: string; url: string }[] = [];
  for (const line of text.split('\n')) {
    const m = /^\s*([a-z0-9_]+)\s+(?:Moz Top 500|KAFE|ReDeCheck)\s+(https?:\/\/\S+)/.exec(line);
    if (m) out.push({ id: m[1]!, url: m[2]! });
  }
  return out;
}

/** What is matched on one page: per RAF, whether a finding's region holds it; per finding, whether it holds any RAF. */
export interface PageMatch {
  readonly rafs: number;
  /** RAFs whose XPath found no element on the replayed page: reported, counted as not detected. */
  readonly rafsUnresolved: number;
  readonly rafsDetected: number;
  readonly findings: number;
  readonly findingsUnresolved: number;
  readonly findingsHoldingRaf: number;
}

/** Runs in the page: resolves each XPath and selector and checks containment. Plain JS, no dependencies. */
export const MATCH_IN_PAGE = `({ xpaths, selectors }) => {
  const byXpath = xpaths.map(x => { try { return document.evaluate(x, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue; } catch { return null; } });
  const regions = selectors.map(s => { try { return document.querySelector(s); } catch { return null; } });
  const holds = (region, node) => !!region && !!node && (region === node || region.contains(node));
  return {
    rafs: xpaths.length,
    rafsUnresolved: byXpath.filter(n => !n).length,
    rafsDetected: byXpath.filter(n => n && regions.some(r => holds(r, n))).length,
    findings: selectors.length,
    findingsUnresolved: regions.filter(r => !r).length,
    findingsHoldingRaf: regions.filter(r => r && byXpath.some(n => holds(r, n))).length,
  };
}`;

export interface Totals {
  readonly pages: number;
  readonly pagesWithRaf: number;
  readonly rafs: number;
  readonly rafsUnresolved: number;
  readonly rafsDetected: number;
  readonly findings: number;
  readonly findingsUnresolved: number;
  readonly findingsHoldingRaf: number;
  /** Pages with at least one RAF and at least one finding, pages with neither, and the two mixed kinds. */
  readonly pageLevel: { readonly both: number; readonly neither: number; readonly flaggedNoRaf: number; readonly rafNotFlagged: number };
}

export function totals(pages: readonly PageMatch[]): Totals {
  const sum = (k: keyof PageMatch) => pages.reduce((n, p) => n + p[k], 0);
  return {
    pages: pages.length,
    pagesWithRaf: pages.filter(p => p.rafs > 0).length,
    rafs: sum('rafs'), rafsUnresolved: sum('rafsUnresolved'), rafsDetected: sum('rafsDetected'),
    findings: sum('findings'), findingsUnresolved: sum('findingsUnresolved'), findingsHoldingRaf: sum('findingsHoldingRaf'),
    pageLevel: {
      both: pages.filter(p => p.rafs > 0 && p.findings > 0).length,
      neither: pages.filter(p => p.rafs === 0 && p.findings === 0).length,
      flaggedNoRaf: pages.filter(p => p.rafs === 0 && p.findings > 0).length,
      rafNotFlagged: pages.filter(p => p.rafs > 0 && p.findings === 0).length,
    },
  };
}
