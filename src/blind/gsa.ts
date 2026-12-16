/**
 * Blind test 2, the US GSA ICT Testing Baseline Alignment test cases (Section 508; public domain,
 * CC0): reading the handler's answer key and turning it into cases. Written from the key's schema
 * only (registered 17 Dec 2026, before the handler wrote it), and tested on synthetic data: nobody
 * building this has seen a case, a page or a verdict.
 *
 * key.csv, one row per test case, from each case's own metadata:
 *   case_id      the set's own test-case id
 *   sample_file  the case's sample page, relative to the repository root ("" if unresolved)
 *   criterion    a WCAG success criterion number (d.d.d), or "508" for a Section 508 case
 *   expected     PASS | FAIL | DNA (does not apply), as the set states it
 *   standard     WCAG | 508
 *
 * Scoring, decided before the run and the same for every tool (owner-approved 17 Dec 2026):
 *   primary    WCAG cases expected PASS or FAIL, each on its own criterion and its own page.
 *              FAIL measures detection; PASS measures false positives.
 *   secondary  the same plus DNA cases, scored as "should not be flagged".
 *   excluded   Section 508 cases (no WCAG criterion) and rows with no sample file: counted and
 *              reported, never scored.
 * Each tool runs once per sample page; every case on that page is scored on that one output.
 */

import type { Case } from '../model.ts';
import { parseCsv } from './bad.ts';

export interface GsaRow {
  readonly case_id: string;
  readonly sample_file: string;
  readonly criterion: string;
  readonly expected: 'PASS' | 'FAIL' | 'DNA';
  readonly standard: 'WCAG' | '508';
}

const COLUMNS = ['case_id', 'sample_file', 'criterion', 'expected', 'standard'];
const SC = /^\d\.\d{1,2}\.\d{1,2}$/;

/** The registered columns exactly, in order, and every value in its registered domain. Errors name a row number, never its content. */
export function readGsaKey(text: string): GsaRow[] {
  const first = text.split(/\r?\n/, 1)[0];
  if (first !== COLUMNS.join(',')) throw new Error(`key.csv: columns are not the registered "${COLUMNS.join(',')}"`);
  const seen = new Set<string>();
  return parseCsv(text).map((r, n) => {
    const where = `key row ${n + 2}`;
    if (!r['case_id']) throw new Error(`${where}: no case_id`);
    if (seen.has(r['case_id'])) throw new Error(`${where}: a case_id appears twice`);
    seen.add(r['case_id']);
    if (r['expected'] !== 'PASS' && r['expected'] !== 'FAIL' && r['expected'] !== 'DNA') throw new Error(`${where}: expected outside {PASS, FAIL, DNA}`);
    if (r['standard'] !== 'WCAG' && r['standard'] !== '508') throw new Error(`${where}: standard outside {WCAG, 508}`);
    if (r['standard'] === 'WCAG' && !SC.test(r['criterion']!)) throw new Error(`${where}: a WCAG case's criterion is not a success criterion number`);
    if (r['standard'] === '508' && r['criterion'] !== '508') throw new Error(`${where}: a 508 case's criterion is not "508"`);
    if (/(^|\/)\.\.(\/|$)/.test(r['sample_file']!) || r['sample_file']!.startsWith('/')) throw new Error(`${where}: sample_file leaves the repository`);
    return r as unknown as GsaRow;
  });
}

export interface GsaCases {
  /** The pages every tool runs on, once each: id and path relative to the repository root. */
  readonly pages: readonly { readonly id: string; readonly file: string }[];
  readonly primary: readonly Case[];
  readonly secondary: readonly Case[];
  /** Which page each case is scored on. */
  readonly pageOf: ReadonlyMap<string, string>;
  readonly excluded: { readonly section508: number; readonly noSampleFile: number; readonly dna: number };
}

/** A page id from its path: stable, file-system safe, and the same for every case on that page. */
export const pageId = (file: string): string => file.replace(/[^A-Za-z0-9._-]+/g, '_');

export function buildGsaCases(rows: readonly GsaRow[], origin: string): GsaCases {
  const pages = new Map<string, { id: string; file: string }>();
  const pageOf = new Map<string, string>();
  let section508 = 0;
  let noSampleFile = 0;
  let dna = 0;
  const primary: Case[] = [];
  const secondary: Case[] = [];
  for (const r of [...rows].sort((a, b) => a.case_id.localeCompare(b.case_id))) {
    if (r.standard === '508') { section508++; continue; }
    if (!r.sample_file) { noSampleFile++; continue; }
    const id = pageId(r.sample_file);
    pages.set(id, { id, file: r.sample_file });
    const c = (prefix: string): Case => {
      const caseId = `${prefix}:${r.case_id}`;
      pageOf.set(caseId, id);
      return {
        id: caseId,
        layer: 'blind',
        url: `${origin}/${r.sample_file.split('/').map(encodeURIComponent).join('/')}`,
        criteria: [r.criterion],
        expected: r.expected === 'FAIL' ? 'failed' : 'passed',
        source: { title: r.case_id, origin: 'GSA ICT Testing Baseline Alignment' },
      };
    };
    if (r.expected === 'DNA') { dna++; secondary.push(c('secondary')); continue; }
    primary.push(c('primary'));
    secondary.push(c('secondary'));
  }
  return { pages: [...pages.values()].sort((a, b) => a.id.localeCompare(b.id)), primary, secondary, pageOf, excluded: { section508, noSampleFile, dna } };
}
