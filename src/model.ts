/**
 * The benchmark's shapes. Every tool's output is normalised to `ToolCaseResult`; every case has a
 * known correct answer per criterion. Kept small on purpose: a reader should be able to check the
 * scoring against this file in a few minutes.
 */

export type Expected = 'failed' | 'passed' | 'inapplicable';

export interface Case {
  readonly id: string;
  readonly layer: 'act' | 'seeded' | 'expert' | 'blind';
  /** Where the tool is pointed (a local mirror for ACT); for a set of pages, the first. */
  readonly url: string;
  /**
   * A set of pages, in the order a person moves through them, for criteria about a set
   * (consistent navigation, identification and help, redundant entry). Each tool is run on the
   * set as it documents doing so: a single-page tool on every page, its findings combined; a
   * tool that walks journeys, as one journey (`Tool.runSet`).
   */
  readonly pages?: readonly string[];
  /** Form steps within the set, for a multi-step process: on page `page`, fill, then follow `next`. */
  readonly steps?: readonly SetStep[];
  /** The criteria this case has a correct answer for, and that answer. */
  readonly criteria: readonly string[];
  readonly expected: Expected;
  /** Where the case comes from (for ACT, the rule), for the raw outputs and disputes. */
  readonly source: { readonly ruleId?: string; readonly title: string; readonly origin: string };
}

export interface SetStep {
  readonly page: number;
  readonly fill: Readonly<Record<string, string>>;
  /** The control that moves to the next page (a submit button or a link). */
  readonly next: string;
}

export interface Finding {
  readonly criterion: string;
  /** `fail`: the tool says the criterion fails here. `review`: the tool asks a person to check. */
  readonly kind: 'fail' | 'review';
  readonly rule: string;
  readonly selector?: string;
}

export interface ToolCaseResult {
  readonly tool: string;
  readonly caseId: string;
  readonly findings: readonly Finding[];
  /**
   * The criteria the tool examined on this case, when it says. A criterion it did not examine here
   * is "not tested" for this case, never a miss. Absent: everything in its coverage was examined.
   */
  readonly examined?: readonly string[];
  /** Did the run itself fail (crash, timeout)? Such a case is reported, never scored. */
  readonly error?: string;
}

export interface Tool {
  readonly name: string;
  /** The exact version run, recorded with every result. */
  version(): Promise<string>;
  /**
   * The WCAG success criteria this tool reports as shipped, with its default configuration: a rule
   * that is off by default does not count. Others are "not tested".
   */
  coverage(): Promise<ReadonlySet<string>>;
  /** Run the tool on a case and return its output as it gave it (what raw/<tool>/<case>.json keeps). */
  run(c: Case): Promise<unknown>;
  /**
   * Read the tool's findings from that raw output. Pure, and the only place a tool's output is
   * interpreted, so `npm run rescore` recomputes a published table from the kept raw outputs by
   * exactly the same step as the run that produced it. Call `coverage()` first: some tools need it.
   */
  findings(raw: unknown): { readonly findings: readonly Finding[]; readonly examined?: readonly string[] };
  /** A tool with its own way to check a set of pages (a journey) runs a set with this; without it, every page is run and the findings combined. */
  runSet?(c: Case): Promise<unknown>;
  close?(): Promise<void>;
}

/** Per tool and criterion: the counts every published number is computed from. */
export interface Tally {
  tp: number; fn: number; fp: number; tn: number;
  /** Cases where the tool asked for review on this criterion and reported no failure. */
  review: number;
  /** Cases the tool could not run. */
  errors: number;
  /** Cases where the tool covers the criterion but said it did not examine it here. */
  untested: number;
}

export const emptyTally = (): Tally => ({ tp: 0, fn: 0, fp: 0, tn: 0, review: 0, errors: 0, untested: 0 });
