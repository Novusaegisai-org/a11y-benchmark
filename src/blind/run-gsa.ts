/**
 * Blind test 2, GSA ICT Testing Baseline Alignment: the one run.
 * `npm run blind-gsa -- --dir <handler's blind-2 folder> --registration blind/blind-2-gsa.json --label <name>`
 *
 * <dir> holds key.csv, gsa-baseline.manifest.sha256 and the clone gsa-baseline/. Before anything runs,
 * every registered file hash, every file in the clone (against the handler's manifest) and every
 * frozen tool version is checked; any difference stops it. Then each tool runs once on each sample
 * page, every raw output is kept, and both scores are computed on those outputs (src/blind/gsa.ts).
 *
 * run-bad.ts is left untouched: its hash is part of blind test 1a's freeze.
 */

import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import type { AddressInfo } from 'node:net';

import { sha256File } from './bad.ts';
import { buildGsaCases, readGsaKey } from './gsa.ts';
import { verifyVersions, type Registration } from './run-bad.ts';
import { findingsOf } from '../cases.ts';
import { markdownTable, score, type Metrics } from '../score.ts';
import { TOOLS } from '../tools/index.ts';
import type { Case, ToolCaseResult } from '../model.ts';

export const CLONE = 'gsa-baseline';
export const MANIFEST = 'gsa-baseline.manifest.sha256';

/** Every registered file has its registered hash, and every file in the clone matches the manifest. */
export async function verifyGsaFiles(dir: string, reg: Registration): Promise<number> {
  for (const [name, want] of Object.entries(reg.files)) {
    const got = await sha256File(join(dir, name));
    if (got !== want) throw new Error(`${name}: SHA-256 ${got} is not the registered ${want}; stopping`);
  }
  const manifest = await readFile(join(dir, MANIFEST), 'utf8');
  let n = 0;
  for (const line of manifest.split('\n').filter(Boolean)) {
    const m = /^([0-9a-f]{64})\s+\*?(.+)$/.exec(line);
    if (!m) throw new Error(`${MANIFEST}: a line is not "<sha256>  <path>"`);
    const rel = m[2]!.replace(/^\.\//, '');
    const got = await sha256File(join(dir, CLONE, rel));
    if (got !== m[1]) throw new Error(`a file in the clone does not match the manifest; stopping`);
    n++;
  }
  if (n === 0) throw new Error(`${MANIFEST} lists no files`);
  return n;
}

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.vtt': 'text/vtt', '.json': 'application/json' };

/** A static server for the clone. Paths are kept inside the root. */
async function serve(root: string) {
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0]!)).replace(/^(\.\.[/\\])+/, '');
    try {
      const body = await readFile(join(root, path));
      res.writeHead(200, { 'content-type': TYPES[extname(path).toLowerCase()] ?? 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
  return { server, origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}

function args(argv: readonly string[]) {
  const o = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) if (argv[i]!.startsWith('--') && argv[i + 1] !== undefined) { o.set(argv[i]!.slice(2), argv[i + 1]!); i++; }
  return o;
}

async function main() {
  const o = args(process.argv.slice(2));
  const dir = o.get('dir'); const regPath = o.get('registration'); const label = o.get('label');
  if (!dir || !regPath || !label) throw new Error('usage: npm run blind-gsa -- --dir <blind-2 folder> --registration <json> --label <name>');
  const reg = JSON.parse(await readFile(regPath, 'utf8')) as Registration;

  verifyVersions(reg);
  const files = await verifyGsaFiles(dir, reg);
  console.error(`every file (${files} in the clone) and every tool version is the registered one`);

  const rows = readGsaKey(await readFile(join(dir, 'key.csv'), 'utf8'));
  const { server, origin } = await serve(join(dir, CLONE));
  const out = join('runs', label);
  try {
    const gsa = buildGsaCases(rows, origin);
    const primary = new Map<string, readonly Metrics[]>();
    const secondary = new Map<string, readonly Metrics[]>();
    const versions = new Map<string, string>();
    const coverages: Record<string, string[]> = {};
    for (const [name, make] of Object.entries(TOOLS)) {
      const tool = make();
      versions.set(name, await tool.version());
      const coverage = await tool.coverage();
      coverages[name] = [...coverage].sort();
      const byPage = new Map<string, Omit<ToolCaseResult, 'caseId'>>();
      await mkdir(join(out, 'raw', name), { recursive: true });
      for (const p of gsa.pages) {
        const c: Case = { id: p.id, layer: 'blind', url: `${origin}/${p.file.split('/').map(encodeURIComponent).join('/')}`, criteria: [], expected: 'passed', source: { title: p.id, origin: 'GSA ICT Testing Baseline Alignment' } };
        try {
          const raw = await tool.run(c);
          await writeFile(join(out, 'raw', name, `${p.id}.json`), `${JSON.stringify({ page: p.file, tool: name, version: versions.get(name), output: raw }, null, 1)}\n`);
          byPage.set(p.id, { tool: name, ...findingsOf(tool, raw) });
        } catch (cause) {
          const error = cause instanceof Error ? cause.message.slice(0, 300) : String(cause);
          await writeFile(join(out, 'raw', name, `${p.id}.error.json`), `${JSON.stringify({ page: p.file, tool: name, version: versions.get(name), error }, null, 1)}\n`);
          byPage.set(p.id, { tool: name, findings: [], error });
        }
        console.error(`  ${name}: ${p.id}`);
      }
      await tool.close?.();
      const resultsFor = (cases: readonly Case[]): ToolCaseResult[] => cases.map(c => {
        const page = byPage.get(gsa.pageOf.get(c.id)!);
        if (!page) throw new Error(`case ${c.id} has no page result`);
        return { ...page, caseId: c.id };
      });
      primary.set(name, score(gsa.primary, resultsFor(gsa.primary), coverage));
      secondary.set(name, score(gsa.secondary, resultsFor(gsa.secondary), coverage));
    }
    const notScored = `Not scored: ${gsa.excluded.section508} Section 508 cases (no WCAG criterion), ${gsa.excluded.noSampleFile} with no sample page.`;
    await writeFile(join(out, 'primary.md'), `# Blind test 2, GSA ICT Testing Baseline: primary (PASS and FAIL cases)\n\n${markdownTable(primary, versions)}\n\n${notScored}\n`);
    await writeFile(join(out, 'secondary.md'), `# Blind test 2, GSA ICT Testing Baseline: secondary (PASS, FAIL and ${gsa.excluded.dna} DNA cases as "should not be flagged")\n\n${markdownTable(secondary, versions)}\n\n${notScored}\n`);
    await writeFile(join(out, 'metrics-primary.json'), `${JSON.stringify(Object.fromEntries(primary), null, 1)}\n`);
    await writeFile(join(out, 'metrics-secondary.json'), `${JSON.stringify(Object.fromEntries(secondary), null, 1)}\n`);
    await writeFile(join(out, 'meta.json'), `${JSON.stringify({
      label, set: reg.set, at: new Date().toISOString(), node: process.version, registration: reg,
      tools: Object.fromEntries(versions), coverage: coverages, pages: gsa.pages.length,
      cases: { primary: gsa.primary.length, secondary: gsa.secondary.length }, excluded: gsa.excluded,
    }, null, 1)}\n`);
    console.error(`written to ${out}/ (primary.md, secondary.md, metrics, meta, raw/)`);
  } finally {
    server.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().then(() => process.exit(0), e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
}
