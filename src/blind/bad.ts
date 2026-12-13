/**
 * Blind test 1, the W3C WAI "Before and After Demonstration" (BAD): reading its answer keys and
 * turning them into cases. Written from the files' schemas only (reported by the handler, who alone
 * has seen them), and tested on synthetic data: nobody building this has seen BAD's verdicts.
 *
 * Two answer keys, both scored on the same tool outputs:
 *
 *   primary    report-results.csv: BAD's own per-page conformance reports, a pass or fail for every
 *              one of its WCAG 2.0 criteria on every page, before and after. Complete, with explicit
 *              passes, so false positives can be measured.
 *   secondary  key.csv: the issues BAD's annotations document, one row per issue and criterion.
 *              The before page fails each listed criterion; the after page, its fixed twin, passes it.
 *
 * Excluded from scoring, counted and reported (decided before the run, the same for every tool):
 * rows with criterion "unmapped"; rows whose page exists only after a form is submitted (a .php
 * file), which no tool reaches by scanning the page.
 */

import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

import type { Case } from '../model.ts';

export interface ReportRow { readonly side: 'before' | 'after'; readonly page: string; readonly criterion: string; readonly result: 'pass' | 'fail'; readonly report_file: string }
export interface KeyRow { readonly issue_id: string; readonly page: string; readonly criterion: string; readonly before_file: string; readonly after_file: string; readonly annotation_ref: string; readonly description: string }

/** RFC 4180 CSV: quoted fields, doubled quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row); }
  const [header, ...body] = rows;
  if (!header) return [];
  return body.map((r, n) => {
    if (r.length !== header.length) throw new Error(`CSV row ${n + 2} has ${r.length} fields, the header has ${header.length}`);
    return Object.fromEntries(header.map((h, k) => [h, r[k]!]));
  });
}

const REPORT_COLUMNS = ['side', 'page', 'criterion', 'result', 'report_file'];
const KEY_COLUMNS = ['issue_id', 'page', 'criterion', 'before_file', 'after_file', 'annotation_ref', 'description'];
const SC = /^\d\.\d{1,2}\.\d{1,2}$/;

/** The file's columns must be exactly the registered ones, in order; every value must be in its registered domain. */
export function readReport(text: string): ReportRow[] {
  const first = text.split(/\r?\n/, 1)[0];
  if (first !== REPORT_COLUMNS.join(',')) throw new Error(`report-results.csv: columns are "${first}", registered "${REPORT_COLUMNS.join(',')}"`);
  return parseCsv(text).map((r, n) => {
    if (r['side'] !== 'before' && r['side'] !== 'after') throw new Error(`report row ${n + 2}: side outside {before, after}`);
    if (r['result'] !== 'pass' && r['result'] !== 'fail') throw new Error(`report row ${n + 2}: result outside {pass, fail}`);
    if (!SC.test(r['criterion']!)) throw new Error(`report row ${n + 2}: criterion is not a success criterion number`);
    return r as unknown as ReportRow;
  });
}

export function readKey(text: string): KeyRow[] {
  const first = text.split(/\r?\n/, 1)[0];
  if (first !== KEY_COLUMNS.join(',')) throw new Error(`key.csv: columns are "${first}", registered "${KEY_COLUMNS.join(',')}"`);
  return parseCsv(text).map((r, n) => {
    if (r['criterion'] !== 'unmapped' && !SC.test(r['criterion']!)) throw new Error(`key row ${n + 2}: criterion neither a success criterion number nor "unmapped"`);
    return r as unknown as KeyRow;
  });
}

/** The page a report row is about: report_file "<side>/reports/<page>.html" tests "<side>/<page>.html" (as registered). */
export const pageFile = (side: string, page: string): string => `${side}/${page}.html`;

export interface BadCases {
  /** The pages every tool runs on, once each. */
  readonly pages: readonly { readonly id: string; readonly file: string }[];
  readonly primary: readonly Case[];
  readonly secondary: readonly Case[];
  /** Which page each case (primary and secondary) is scored on. */
  readonly pageOf: ReadonlyMap<string, string>;
  /** What the registered rules left out of the secondary key, and why. */
  readonly excluded: { readonly unmapped: number; readonly formOnly: number };
}

/**
 * Cases grouped by page, side and expected outcome: every criterion in a case shares its answer,
 * and every case on a page is scored on that page's one tool output (case id `<key>:<side>:<page>:<expected>`).
 */
export function buildBadCases(report: readonly ReportRow[], key: readonly KeyRow[], origin: string): BadCases {
  const pages = new Map<string, { id: string; file: string }>();
  const pageId = (side: string, page: string) => `${side}_${page}`;
  for (const r of report) pages.set(pageId(r.side, r.page), { id: pageId(r.side, r.page), file: pageFile(r.side, r.page) });

  const pageOf = new Map<string, string>();
  const group = (prefix: string, rows: readonly { side: string; page: string; criterion: string; expected: 'failed' | 'passed' }[], title: string): Case[] => {
    const by = new Map<string, { side: string; page: string; expected: 'failed' | 'passed'; criteria: Set<string> }>();
    for (const r of rows) {
      const k = `${r.side}:${r.page}:${r.expected}`;
      (by.get(k) ?? by.set(k, { side: r.side, page: r.page, expected: r.expected, criteria: new Set() }).get(k)!).criteria.add(r.criterion);
    }
    return [...by.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, g]) => (pageOf.set(`${prefix}:${k}`, pageId(g.side, g.page)), {
      id: `${prefix}:${k}`,
      layer: 'blind' as const,
      url: `${origin}/${pageFile(g.side, g.page)}`,
      criteria: [...g.criteria].sort(),
      expected: g.expected,
      source: { title: `${g.page} (${g.side})`, origin: `W3C WAI BAD, ${title}` },
    }));
  };

  const primary = group('primary', report.map(r => ({ side: r.side, page: r.page, criterion: r.criterion, expected: r.result === 'fail' ? 'failed' as const : 'passed' as const })), 'its per-page conformance report');

  let unmapped = 0;
  let formOnly = 0;
  const kept: { side: string; page: string; criterion: string; expected: 'failed' | 'passed' }[] = [];
  const known = new Set(report.map(r => r.page));
  for (const k of key) {
    if (k.criterion === 'unmapped') { unmapped++; continue; }
    if (/\.php$/i.test(k.before_file) || /\.php$/i.test(k.after_file)) { formOnly++; continue; }
    // The registered join: key rows name the same tested files as the report's pages. Checked,
    // not assumed; the error names paths only, never an issue.
    if (!known.has(k.page)) throw new Error(`key.csv: a row names a page the report does not have`);
    if (k.before_file !== pageFile('before', k.page) || k.after_file !== pageFile('after', k.page)) {
      throw new Error(`key.csv: a row's before/after files (${k.before_file}, ${k.after_file}) are not ${pageFile('before', k.page)} and ${pageFile('after', k.page)}`);
    }
    kept.push({ side: 'before', page: k.page, criterion: k.criterion, expected: 'failed' });
    kept.push({ side: 'after', page: k.page, criterion: k.criterion, expected: 'passed' });
  }
  const secondary = group('secondary', kept, 'its annotations (before fails, after passes)');
  return { pages: [...pages.values()].sort((a, b) => a.id.localeCompare(b.id)), primary, secondary, pageOf, excluded: { unmapped, formOnly } };
}

/** SHA-256 of a file, hex. */
export async function sha256File(path: string): Promise<string> {
  return createHash('sha256').update(await readFile(path)).digest('hex');
}
