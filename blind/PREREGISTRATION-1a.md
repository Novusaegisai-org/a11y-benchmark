# Blind test 1a: pre-registration

Written and approved before anyone who builds a tool tested here has seen the test set's pages,
labels or any tool's results on it. The git tag `blind-1a-prereg` marks it; the run must come after.

## 1. What is tested

All five tools in this benchmark, at the versions in FREEZE-1a.md, on the W3C WAI Before and After
Demonstration (BAD, https://www.w3.org/WAI/demos/bad/): 5 pages, each in an inaccessible ("before")
and an accessible ("after") version, 10 pages in all, served unmodified from a local copy.

Files, as registered in blind/blind-1a-bad.json and checked by SHA-256 before the run: the zip
(fd538ed4…123216), every one of its 130 files against the handler's manifest, and the two answer keys.

## 2. Who has seen what

- **Handler:** a separate Claude agent with no tool's code in its context (the owner's choice). It
  downloaded the set, hashed it and transcribed BAD's documented issues. Its instructions, its log
  and its output are published with the result.
- **Team** (the owner, and Claude in the working session): only metadata (licence, size, format),
  the files' column names and value domains, counts and hashes. Not one page, label or verdict.
- **Disclosed:** the team knows the set has 5 page pairs, 61 WCAG 2.0 criteria in its reports, 73
  annotation rows for 48 issues, and the kinds of discrepancy the handler found (section 4).

## 3. Answer keys

- **Primary: BAD's own per-page conformance reports** (report-results.csv, 610 rows: a pass or fail
  for each of 61 WCAG 2.0 criteria on each of the 10 pages). Complete, with explicit passes, so false
  positives are measured.
- **Secondary: BAD's annotations** (key.csv): for each documented issue and criterion, the before
  page is expected to fail it and the after page to pass it.

Both are scored on the same, single set of tool outputs and published side by side.

## 4. Known discrepancies and how each is handled (decided before the run)

| Discrepancy (reported by the handler, content-free) | Rule |
|---|---|
| The reports mark more page/criterion failures (94) than the annotations document, and 3 annotated issues cite a criterion the report marks as passing | Kept as they are. The keys are scored separately; neither is corrected by the other |
| 2 annotation rows give a criterion number that disagrees with the criterion name beside it | Kept exactly as BAD states them; not corrected |
| 2 annotation issues have no WCAG criterion ("unmapped") | Not scored; counted in the result |
| 3 annotation issues exist only in form-submitted states (PHP pages) | Not scored for any tool; counted in the result |
| 9 references to a WCAG guideline rather than a success criterion | Not scored (no criterion to score) |
| Each page includes the demo's own navigation header and footer | Part of the page; scanned as it is |

## 5. How a result is scored

For each tool, each page and each criterion in a key:
- the tool **flags** the page for the criterion when it reports a failure (not a request for review)
  for that criterion anywhere on the page;
- expected fail and flagged: TP; expected fail, not flagged: FN; expected pass and flagged: FP;
  expected pass, not flagged: TN;
- a tool that asks a person to review the criterion on the page, without reporting a failure: counted
  as **review**, not as right or wrong (as everywhere in this benchmark);
- a criterion the tool does not test as shipped: **not tested**;
- a page the tool could not run on: **error**, counted, never retried selectively;
- findings for criteria the key does not contain (for example WCAG 2.1 or 2.2 criteria) are not scored.

Reported per tool and per criterion: TP, FN, FP, TN, review, errors, true-positive rate, false-positive
rate, false-discovery rate, Youden's J, with every count. No overall score and no ranking.

## 6. When something goes wrong

- A tool errors on a page: counted, reported. One whole-run retry is allowed only for an infrastructure
  failure, for every tool at once, logged.
- The harness fails: a fix is allowed only if it needs no look at any page, label or result (a path, a
  timeout, a parse error on the registered format); it is logged here with its diff, and the whole run
  is repeated for every tool. A fix that needs looking at content ends the test: the set is reported
  as not blind.
- A mistake found after publication: an erratum with the corrected numbers beside the original.

## 7. What is published, whatever the result

The tables and every count for both keys, every tool's raw output on every page, this document, the
freeze record, the registration with all hashes, the handler's instructions, log and transcription,
and any deviation. The BAD pages themselves are published only unmodified with the W3C notice, or
not at all, under the W3C Document License.

## 8. What we will say about the result

Only what the numbers show, per criterion, with their counts. This is one small, old (2012, WCAG 2.0)
set; no claim beyond it. If Aequivia does badly on any criterion, that is published as prominently as
anything else, and fixes made afterwards count only on blind test 2, a set nobody on the team has seen.
