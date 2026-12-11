/**
 * Layer 1: the W3C ACT Rules test cases (https://www.w3.org/WAI/standards-guidelines/act/rules/).
 *
 * Fetched from the W3C, politely (one request at a time; www.w3.org answers a burst with a
 * Cloudflare challenge page, sometimes with status 200, which must never be cached as a test case),
 * cached under cache/act/, and served locally at the same paths the W3C uses, so the test cases'
 * absolute asset links resolve. Not copied into this repository: they stay under the W3C's licence.
 *
 * A test case has a correct answer for a criterion only where its rule maps to that criterion for
 * conformance. A "secondary" mapping (the criterion is less strict than the rule) is left out: an
 * ACT failure there does not mean the criterion fails.
 */

import { createServer, type Server } from 'node:http';
import { access, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import type { AddressInfo } from 'node:net';

import type { Case, Expected } from '../model.ts';

const ACT_BASE = 'https://www.w3.org/WAI/content-assets/wcag-act-rules/';
const ACT_PATH = '/WAI/content-assets/wcag-act-rules/';
const CHALLENGE = /_cf_chl_opt|<title>Just a moment\.\.\.<\/title>/;

interface ActTestCase {
  readonly testcaseId: string; readonly testcaseTitle: string; readonly url: string; readonly relativePath: string;
  readonly expected: Expected; readonly ruleId: string; readonly ruleName: string;
  readonly ruleAccessibilityRequirements?: Record<string, { forConformance?: boolean }>;
}

const exists = (p: string) => access(p).then(() => true, () => false);
let last = 0;
let chain: Promise<unknown> = Promise.resolve();

async function fetchTo(url: string, file: string): Promise<boolean> {
  const run = chain.then(async () => {
    for (let attempt = 0; attempt < 6; attempt++) {
      const wait = last + 250 - Date.now();
      if (wait > 0) await new Promise(r => setTimeout(r, wait));
      last = Date.now();
      const res = await fetch(url, { headers: { 'user-agent': 'a11y-benchmark (one request at a time)' } });
      if (res.status === 429 || res.status === 503) {
        await new Promise(r => setTimeout(r, Math.min(Number(res.headers.get('retry-after')) || 2 ** attempt * 5, 120) * 1000));
        continue;
      }
      if (!res.ok) return false;
      const body = Buffer.from(await res.arrayBuffer());
      if (CHALLENGE.test(body.subarray(0, 4096).toString('latin1'))) { await new Promise(r => setTimeout(r, 2 ** attempt * 5000)); continue; }
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, body);
      return true;
    }
    return false;
  });
  chain = run.catch(() => {});
  return run;
}

/** The WCAG criteria a rule maps to for conformance: "wcag20:1.1.1" etc., secondary mappings excluded. */
export function conformanceCriteria(req: ActTestCase['ruleAccessibilityRequirements']): string[] {
  return Object.entries(req ?? {})
    .filter(([k, v]) => /^wcag2\d:\d\.\d{1,2}\.\d{1,2}$/.test(k) && v.forConformance === true)
    .map(([k]) => k.split(':')[1]!);
}

export async function actCases(o: { cacheDir: string; origin: string; rules?: readonly string[]; limit?: number; offline?: boolean }): Promise<Case[]> {
  const file = join(o.cacheDir, 'testcases.json');
  if (!(await exists(file))) {
    if (o.offline || !(await fetchTo(`${ACT_BASE}testcases.json`, file))) throw new Error('testcases.json is not cached and could not be fetched');
  }
  let all = (JSON.parse(await readFile(file, 'utf8')) as { testcases: ActTestCase[] }).testcases;
  if (o.rules?.length) all = all.filter(t => o.rules!.includes(t.ruleId));
  const cases: Case[] = [];
  for (const t of all) {
    const criteria = conformanceCriteria(t.ruleAccessibilityRequirements);
    if (criteria.length === 0) continue;
    const local = join(o.cacheDir, t.relativePath);
    if (!(await exists(local))) {
      if (o.offline || !(await fetchTo(t.url, local))) throw new Error(`could not fetch ${t.url}`);
    } else if (CHALLENGE.test((await readFile(local)).subarray(0, 4096).toString('latin1'))) {
      throw new Error(`${local} is a Cloudflare challenge page, not a test case; delete it and re-run`);
    }
    cases.push({
      id: `act:${t.ruleId}:${t.testcaseId}`, layer: 'act', url: `${o.origin}${ACT_PATH}${t.relativePath}`, criteria, expected: t.expected,
      source: { ruleId: t.ruleId, title: `${t.ruleName}: ${t.testcaseTitle}`, origin: t.url },
    });
    if (o.limit && cases.length >= o.limit) break;
  }
  return cases;
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.xml': 'application/xml',
  '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.webm': 'video/webm', '.vtt': 'text/vtt', '.json': 'application/json',
};

/** Serves the cache at the W3C's own path; a file not yet cached is fetched once unless offline. */
export async function serveAct(cacheDir: string, offline = false): Promise<{ server: Server; origin: string }> {
  const root = resolve(cacheDir);
  const server = createServer((req, res) => {
    void (async () => {
      const path = decodeURIComponent((req.url ?? '/').split(/[?#]/)[0]!);
      if (!path.startsWith(ACT_PATH)) { res.writeHead(404).end(); return; }
      const rel = normalize(path.slice(ACT_PATH.length) + (path.endsWith('/') ? 'index.html' : ''));
      const file = resolve(root, rel);
      if (!file.startsWith(`${root}/`) || rel.startsWith('..')) { res.writeHead(403).end(); return; }
      if (await stat(file).then(s => s.isDirectory(), () => false)) { res.writeHead(301, { location: `${path}/` }).end(); return; }
      if (!(await exists(file)) && (offline || !(await fetchTo(ACT_BASE + rel, file).catch(() => false)))) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream' });
      res.end(await readFile(file));
    })().catch(() => { if (!res.headersSent) res.writeHead(500); res.end(); });
  });
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
  return { server, origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}
