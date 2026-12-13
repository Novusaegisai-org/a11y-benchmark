/**
 * Blind test 1, W3C BAD: the one run. `npm run blind-bad -- --dir <handler's bad folder>
 * --registration blind/blind-1.json --label <name>`.
 *
 * Before anything is run, it checks that every file is the one registered (the answer keys and
 * every page against the handler's manifest) and that every installed tool is at its frozen
 * version; any difference stops it. Then each tool runs once on each of the 10 pages, every raw
 * output is kept, and both answer keys are scored on those same outputs (src/blind/bad.ts).
 */

import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';
import type { AddressInfo } from 'node:net';

import { buildBadCases, readKey, readReport, sha256File } from './bad.ts';
import { findingsOf } from '../cases.ts';
import { markdownTable, score, type Metrics } from '../score.ts';
import { TOOLS } from '../tools/index.ts';
import type { Case, ToolCaseResult } from '../model.ts';


export interface Registration {
  readonly set: string;
  /** SHA-256 of each named file in the handler's folder. */
  readonly files: Readonly<Record<string, string>>;
  /** Package name to frozen version. */
  readonly versions: Readonly<Record<string, string>>;
}

/** Every registered file has its registered hash, and every source file matches the manifest. */
export async function verifyFiles(dir: string, reg: Registration): Promise<void> {
  for (const [name, want] of Object.entries(reg.files)) {
    const got = await sha256File(join(dir, name));
    if (got !== want) throw new Error(`${name}: SHA-256 ${got} is not the registered ${want}; stopping`);
  }
  const manifest = await readFile(join(dir, 'source-manifest.sha256'), 'utf8');
  let n = 0;
  for (const line of manifest.split('\n').filter(Boolean)) {
    const m = /^([0-9a-f]{64})\s+\*?(.+)$/.exec(line);
    if (!m) throw new Error('source-manifest.sha256: a line is not "<sha256>  <path>"');
    const got = await sha256File(join(dir, 'source', m[2]!));
    if (got !== m[1]) throw new Error(`source file ${m[2]} does not match the manifest; stopping`);
    n++;
  }
  if (n === 0) throw new Error('source-manifest.sha256 lists no files');
}

/**
 * Every frozen package is installed at its registered version. Read from the installed
 * node_modules/<package>/package.json file itself: some packages (@axe-core/playwright) do not
 * export their package.json, so require() cannot reach it (found before the freeze, 13 Dec 2026).
 */
export function verifyVersions(reg: Registration, root = process.cwd()): void {
  for (const [pkg, want] of Object.entries(reg.versions)) {
    const got = (JSON.parse(readFileSync(join(root, 'node_modules', pkg, 'package.json'), 'utf8')) as { version: string }).version;
    if (got !== want) throw new Error(`${pkg} ${got} is installed; the frozen version is ${want}; stopping`);
  }
}

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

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
  if (!dir || !regPath || !label) throw new Error('usage: npm run blind-bad -- --dir <bad folder> --registration <json> --label <name>');
  const reg = JSON.parse(await readFile(regPath, 'utf8')) as Registration;

  verifyVersions(reg);
  await verifyFiles(dir, reg);
  console.error('every file and every tool version is the registered one');

  const report = readReport(await readFile(join(dir, 'report-results.csv'), 'utf8'));
  const key = readKey(await readFile(join(dir, 'key.csv'), 'utf8'));
  const { server, origin } = await serve(join(dir, 'source'));
  const out = join('runs', label);
  try {
    const bad = buildBadCases(report, key, origin);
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
      for (const p of bad.pages) {
        const c: Case = { id: p.id, layer: 'blind', url: `${origin}/${p.file}`, criteria: [], expected: 'passed', source: { title: p.id, origin: 'W3C WAI BAD' } };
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
        const page = byPage.get(bad.pageOf.get(c.id)!);
        if (!page) throw new Error(`case ${c.id} has no page result`);
        return { ...page, caseId: c.id };
      });
      primary.set(name, score(bad.primary, resultsFor(bad.primary), coverage));
      secondary.set(name, score(bad.secondary, resultsFor(bad.secondary), coverage));
    }
    await writeFile(join(out, 'primary.md'), `# Blind test 1, W3C BAD: primary (BAD's per-page conformance reports)\n\n${markdownTable(primary, versions)}\n`);
    await writeFile(join(out, 'secondary.md'), `# Blind test 1, W3C BAD: secondary (BAD's annotations)\n\n${markdownTable(secondary, versions)}\n\nNot scored: ${bad.excluded.unmapped} rows with no criterion, ${bad.excluded.formOnly} rows only in form-submitted states.\n`);
    await writeFile(join(out, 'metrics-primary.json'), `${JSON.stringify(Object.fromEntries(primary), null, 1)}\n`);
    await writeFile(join(out, 'metrics-secondary.json'), `${JSON.stringify(Object.fromEntries(secondary), null, 1)}\n`);
    await writeFile(join(out, 'meta.json'), `${JSON.stringify({
      label, set: reg.set, at: new Date().toISOString(), node: process.version, registration: reg,
      tools: Object.fromEntries(versions), coverage: coverages, pages: bad.pages.length,
      cases: { primary: bad.primary.length, secondary: bad.secondary.length }, excluded: bad.excluded,
    }, null, 1)}\n`);
    console.error(`written to ${out}/ (primary.md, secondary.md, metrics, meta, raw/)`);
  } finally {
    server.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().then(() => process.exit(0), e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
}
