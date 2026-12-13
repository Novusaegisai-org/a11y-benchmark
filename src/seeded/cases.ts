/**
 * Layer 2: the seeded site (seeded/pages/), for criteria the W3C ACT test cases do not cover.
 *
 * Every page plants one defect for one criterion, or is the defect's correct twin: the same page
 * with only the defect taken out. seeded/cases.json gives each page's criterion, expected outcome,
 * the reason and the WCAG document behind it. Where the defect can be measured (a width, a contrast
 * ratio, a size, an order), src/seeded/verify.ts measures it, and `npm test` fails if a page does
 * not measure as labelled; `measured: false` marks the few that only a person can judge.
 *
 * Served locally, so a run needs no network. The pages are data under CC BY 4.0.
 */

import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize } from 'node:path';
import type { AddressInfo } from 'node:net';

import type { Case, Expected } from '../model.ts';

export interface SeededCase {
  readonly id: string;
  readonly criterion: string;
  readonly expected: Extract<Expected, 'failed' | 'passed'>;
  readonly title: string;
  readonly why: string;
  readonly reference: string;
  readonly measured: boolean;
  /** A set of pages (files in seeded/sets/<id>/), in order; a single-page case has none. */
  readonly pages?: readonly string[];
  /** Form steps within the set (redundant entry). */
  readonly steps?: Case['steps'];
}

export const SEEDED_DIR = 'seeded';

export async function seededManifest(dir = SEEDED_DIR): Promise<{ version: string; cases: SeededCase[] }> {
  return JSON.parse(await readFile(join(dir, 'cases.json'), 'utf8')) as { version: string; cases: SeededCase[] };
}

/** Serve seeded/pages/ on a local port, HTML only. */
export async function serveSeeded(dir = SEEDED_DIR): Promise<{ server: Server; origin: string }> {
  const root = join(dir, 'pages');
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0]!)).replace(/^(\.\.[/\\])+/, '');
    if (!path.endsWith('.html')) { res.writeHead(404).end(); return; }
    try {
      // A set of pages lives in seeded/sets/<case>/; a single page in seeded/pages/.
      const body = await readFile(path.startsWith('/sets/') || path.startsWith('sets/') ? join(dir, path) : join(root, path));
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
  return { server, origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}

export async function seededCases(origin: string, opts: { dir?: string; criteria?: readonly string[]; limit?: number } = {}): Promise<Case[]> {
  const { version, cases } = await seededManifest(opts.dir);
  const chosen = cases.filter(c => !opts.criteria || opts.criteria.includes(c.criterion));
  return chosen.slice(0, opts.limit ?? chosen.length).map(c => ({
    id: `seeded_${c.id}`,
    layer: 'seeded',
    url: c.pages ? `${origin}/sets/${c.id}/${c.pages[0]}` : `${origin}/${c.id}.html`,
    ...(c.pages ? { pages: c.pages.map(p => `${origin}/sets/${c.id}/${p}`) } : {}),
    ...(c.steps ? { steps: c.steps } : {}),
    criteria: [c.criterion],
    expected: c.expected,
    source: { title: c.title, origin: `seeded/cases.json v${version}: ${c.why}` },
  }));
}
