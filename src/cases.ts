/**
 * Running one case with one tool, and reading what it found, in one place: a run and a rescore
 * must read raw outputs identically, including a set of pages.
 *
 * A set run by a single-page tool is kept as { perPage: [{ url, output }] }, every page's output
 * as the tool gave it; its findings are the union of each page's, and a criterion counts as
 * examined if it was examined on any page.
 */

import type { Case, Finding, Tool } from './model.ts';

interface PerPage { readonly perPage: readonly { readonly url: string; readonly output: unknown }[] }
const isPerPage = (raw: unknown): raw is PerPage => typeof raw === 'object' && raw !== null && Array.isArray((raw as PerPage).perPage);

export async function runCase(tool: Tool, c: Case): Promise<unknown> {
  if (!c.pages || c.pages.length < 2) return tool.run(c);
  if (tool.runSet) return tool.runSet(c);
  const perPage: { url: string; output: unknown }[] = [];
  for (const url of c.pages) perPage.push({ url, output: await tool.run({ ...c, url, pages: [url] }) });
  return { perPage } satisfies PerPage;
}

export function findingsOf(tool: Tool, raw: unknown): { findings: readonly Finding[]; examined?: readonly string[] } {
  if (!isPerPage(raw)) return tool.findings(raw);
  const findings: Finding[] = [];
  let examined: Set<string> | undefined;
  for (const p of raw.perPage) {
    const r = tool.findings(p.output);
    findings.push(...r.findings);
    if (r.examined) for (const c of r.examined) (examined ??= new Set()).add(c);
  }
  return { findings, ...(examined ? { examined: [...examined] } : {}) };
}
