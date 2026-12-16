# Blind test 2: pre-registration

Written and approved before anyone who builds a tool tested here has seen the test set's pages,
labels or any tool's results on it. The git tag `blind-2-prereg` marks it; the run must come after.
The tools and harness were frozen first (tag `blind-2-freeze`, FREEZE-2.md).

## 1. What is tested, and what it is not

All five tools in this benchmark, at the versions in FREEZE-2.md (the versions of blind test 1a), on
the US GSA ICT Testing Baseline Alignment test cases (https://github.com/GSA/baselinealignment at commit
b3da9104ab949808d7c082e701a22f7e2bb696fc; CC0 1.0 and US public domain), served unmodified from a
local copy.

This is a **general** blind test. The set has no cases for 1.3.2 (Meaningful Sequence) or 2.4.3
(Focus Order), so it says nothing about the fixes made to Aequivia after blind test 1a; those wait for
a set that covers them. Aequivia is tested at 0.6.2, the published version: the changes since touch
source attribution, 1.3.2 and 2.4.3 only, none of which this set scores.

Files, as registered in blind/blind-2-gsa.json and checked by SHA-256 before the run: the answer key
(168bfe1c…8927) and the clone's manifest (f2076304…c18), with every one of the clone's 1,002 files
checked against that manifest.

## 2. Who has seen what

- **Handler:** a separate Claude agent with no tool's code and no session history in its context. It
  cloned the set, hashed it and wrote the answer key from each case's own metadata. Its instructions
  (HANDLER-INSTRUCTIONS-2.md), its log and its scripts are published with the result.
- **Team** (the owner, and Claude in the working session): only metadata (licence, size, format, the
  index's field names and value domains), counts and hashes. Not one page, case, criterion or verdict.
- **Disclosed:** the team knows the set has 147 cases (50 PASS, 70 FAIL, 27 does-not-apply); 136 cite
  WCAG 2.0 (48 PASS, 67 FAIL, 21 DNA) across 21 success criteria, one per case, and 11 cite Section 508
  (2, 3, 6); 136 distinct sample pages, all .html, 17 cases sharing a page with another; 29 expected
  values written "Pass"/"Fail", normalised to PASS/FAIL by the handler (logged). Also that the set has
  no 1.3.2 or 2.4.3 cases.
- **The set is built for tool alignment:** its purpose is that testing tools can check themselves
  against it, so some vendors may have tuned to it. Aequivia has not been run on it, and nobody on the
  team had seen it before this test.

## 3. Answer key and cases

key.csv, written by the handler: `case_id, sample_file, criterion, expected, standard`, one row per
test case. Each case names one sample page and one criterion.

- **Primary:** the 115 WCAG cases expected PASS or FAIL, each scored **only on its own criterion and on
  its own sample page**. FAIL: expected to fail; PASS: expected to pass.
- **Secondary:** the same plus the 21 WCAG does-not-apply cases, scored as expected to pass (the
  criterion has nothing to apply to, so a tool reporting a failure there is a false positive).
- **Not scored, counted and reported:** the 11 Section 508 cases (no WCAG criterion) and any row with
  no sample page (the handler found none).

Both are scored on the same, single set of tool outputs and published side by side.

## 4. How a result is scored

Each tool runs **once on each sample page**; every case on that page is scored from that one output.
For each case:
- the tool **flags** the case when it reports a failure (not a request for review) for the case's
  criterion anywhere on the page;
- expected fail and flagged: TP; expected fail, not flagged: FN; expected pass and flagged: FP;
  expected pass, not flagged: TN;
- a tool that asks a person to review the criterion on the page, without reporting a failure: counted
  as **review**, not as right or wrong (as everywhere in this benchmark);
- a criterion the tool does not test as shipped: **not tested**;
- a page the tool could not run on: **error**, counted, never retried selectively;
- findings on a page for criteria other than its cases' criteria are not scored.

Reported per tool and per criterion: TP, FN, FP, TN, review, errors, true-positive rate, false-positive
rate, false-discovery rate, Youden's J, with every count. No overall score and no ranking.

## 5. Known limits, stated before the run

| Limit | Handling |
|---|---|
| WCAG 2.0 only, and each case tests one criterion on a small purpose-built page | Reported as such; no claim about real sites or other criteria |
| The working group's labelling process (number of experts, adjudication) is not published | Stated with the result; the set's own expected results are used as they are, never corrected |
| Several cases share a sample page | One run per page, all its cases scored from it (section 4) |
| Some cases may need interaction (keyboard, a state after a click) that no tool reaches by scanning the page | Scored as they are, the same for every tool; not removed after the fact |

## 6. When something goes wrong

- A tool errors on a page: counted, reported. One whole-run retry is allowed only for an infrastructure
  failure, for every tool at once, logged.
- The harness fails: a fix is allowed only if it needs no look at any page, label or result (a path, a
  timeout, a parse error on the registered format); it is logged here with its diff, and the whole run
  is repeated for every tool. A fix that needs looking at content ends the test: the set is reported
  as not blind.
- A mistake found after publication: an erratum with the corrected numbers beside the original.

## 7. What is published, whatever the result

The tables and every count for both scores, every tool's raw output on every page, this document, the
freeze record, the registration with all hashes, the handler's instructions, log, scripts and answer
key, and any deviation. The GSA pages are public domain and may be published unmodified with the
result, with their source and commit.

## 8. What we will say about the result

Only what the numbers show, per criterion, with their counts. One set, WCAG 2.0, purpose-built pages;
no claim beyond it. If Aequivia does badly on any criterion, that is published as prominently as
anything else, and fixes made afterwards count only on a later set nobody on the team has seen.
