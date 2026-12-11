/**
 * Aequivia, run through its published command line (the npm package "aequivia"), as any user would:
 * `aequivia scan <url> --json <file>`. A black box like every other tool: nothing here reads its
 * source. A barrier is a failure unless it carries a `confirm` question, which is Aequivia asking a
 * person to check it; then it is review. Other criteria a barrier is also evidence for
 * (`alsoEvidences`, which do not say which kind they are) and checks it could not decide are review.
 * A criterion the scan did not examine on a case is "not tested" there.
 */

import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';

import type { Case, Finding, Tool } from '../model.ts';

const run = promisify(execFile);
const require = createRequire(import.meta.url);
const pkg = require.resolve('aequivia/package.json');
const cli = join(dirname(pkg), (require(pkg) as { bin: Record<string, string> }).bin['aequivia'] ?? 'dist/aequivia.mjs');

interface Report {
  readonly scan: {
    readonly barriers: readonly { criterion: string; ruleId: string; selector: string; basis: string; confirm?: string; alsoEvidences?: readonly string[] }[];
    readonly unresolved: readonly { criterion: string; ruleId: string; selector: string }[];
    readonly criteriaExamined: readonly string[];
  };
}

export function aequiviaTool(): Tool {
  return {
    name: 'aequivia',
    async version() { return (require(pkg) as { version: string }).version; },
    async coverage() {
      // Every WCAG 2.2 A and AA criterion it might examine; whether it did, per case, is `examined`.
      return new Set(ALL_AA);
    },
    async run(c: Case) {
      const dir = await mkdtemp(join(tmpdir(), 'bench-aequivia-'));
      try {
        const out = join(dir, 'report.json');
        await run(process.execPath, [cli, 'scan', c.url, '--json', out], { timeout: 180_000, maxBuffer: 16 * 1024 * 1024 });
        return (JSON.parse(await readFile(out, 'utf8')) as Report).scan;
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
    findings(raw) {
      const scan = raw as Report['scan'];
      const findings: Finding[] = [
        ...scan.barriers.flatMap((b): Finding[] => [
          // A barrier that asks a person to confirm it carries the question (`confirm`); one that
          // does not is a failure Aequivia asserts, from the engine or its own probe.
          { criterion: b.criterion, kind: b.confirm === undefined ? 'fail' : 'review', rule: b.ruleId, selector: b.selector },
          // Other criteria the same barrier is evidence for. The report does not say which of
          // them the engine tags and which Aequivia maps itself, so none is read as a failure.
          ...(b.alsoEvidences ?? []).map((criterion): Finding => ({ criterion, kind: 'review', rule: b.ruleId, selector: b.selector })),
        ]),
        ...scan.unresolved.map((u): Finding => ({ criterion: u.criterion, kind: 'review', rule: u.ruleId, selector: u.selector })),
      ];
      return { findings, examined: scan.criteriaExamined };
    },
  };
}

/** WCAG 2.2 Level A and AA success criteria. */
export const ALL_AA = [
  '1.1.1', '1.2.1', '1.2.2', '1.2.3', '1.2.4', '1.2.5', '1.3.1', '1.3.2', '1.3.3', '1.3.4', '1.3.5', '1.4.1', '1.4.2', '1.4.3', '1.4.4', '1.4.5',
  '1.4.10', '1.4.11', '1.4.12', '1.4.13', '2.1.1', '2.1.2', '2.1.4', '2.2.1', '2.2.2', '2.3.1', '2.4.1', '2.4.2', '2.4.3', '2.4.4', '2.4.5', '2.4.6',
  '2.4.7', '2.4.11', '2.5.1', '2.5.2', '2.5.3', '2.5.4', '2.5.7', '2.5.8', '3.1.1', '3.1.2', '3.2.1', '3.2.2', '3.2.3', '3.2.4', '3.2.6', '3.3.1',
  '3.3.2', '3.3.3', '3.3.4', '3.3.7', '3.3.8', '4.1.2', '4.1.3',
];
