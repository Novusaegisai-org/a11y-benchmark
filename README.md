# a11y-benchmark

A maintained, per-criterion, open-submission benchmark of automated web accessibility checkers.

It measures how often each tool is right, criterion by criterion, against cases whose correct
answer is known: the W3C ACT Rules test cases, a seeded test site for what ACT does not cover,
and real pages labelled independently by two accessibility experts. Anyone can reproduce every
published number from this repository with one command.

## What it reports, and what it never does

- **Per WCAG success criterion only.** For each tool and criterion: true-positive rate,
  false-discovery rate, and Youden's J (true-positive rate minus false-positive rate).
- **"Needs review" and "not tested" are reported separately**, never counted as a pass, a fail
  or a zero. A tool that does not test a criterion is shown as not testing it.
- **No overall score, no ranking, no winner.** Automated checkers cover different parts of WCAG,
  and a single number would hide exactly what this benchmark exists to show.
- **Pinned versions and raw outputs.** Every run records each tool's exact version and keeps its
  unedited output, so a number can be traced back to what the tool said.

## Layers

| Layer | What | Ground truth |
|---|---|---|
| 1 | W3C ACT Rules test cases | The ACT Rules' own expected outcomes |
| 2 | A seeded multi-page site: reading order, focus order, reflow, non-text contrast, text spacing, consistent navigation, target size, journeys | Each planted defect has a correct twin |
| 3 | Real web pages, snapshotted | Two independent expert labels, adjudicated, with agreement reported (Cohen's kappa); part held back and rotated each release |

## Running it

Node 22 or later.

```bash
npm install
npx playwright install chromium
git clone --depth 1 https://github.com/w3c/wcag-act-rules ../wcag-act-rules   # the W3C's source of the ACT test cases
npm run benchmark -- --act-dir ../wcag-act-rules/content-assets/wcag-act-rules  # every tool, layer 1, writes runs/<date>/
npm run benchmark -- --rules 23a2a8,97a4e1 --label try   # two ACT rules only
npm run benchmark -- --layer seeded                # layer 2: the seeded pages in seeded/
npm run rescore -- --label 2026-12-act-v0.1 --reason "why"   # recompute a release's table from its kept raw outputs
npm test                                           # the scoring's own tests
```

Each run writes `runs/<label>/table.md` (the published table), `metrics.json` (every count behind
it), `meta.json` (exact tool versions, date, case count) and `raw/<tool>/<case>.json` (each tool's
unedited output for each case, or why it could not run there). `npm run rescore` recomputes the table,
metrics and meta from those raw outputs without running any tool, by the same code a run uses: it is
how a correction is applied to a release and how anyone can check one. It refuses if an installed
tool's version differs from the run's. The W3C ACT test cases are read from a clone of the W3C's own
repository, so a run needs no network access and puts no load on www.w3.org; `meta.json` records the
commit. Without `--act-dir`, they are fetched once, one request at a time, into `cache/act/`.

## Layer 2: the seeded pages

[seeded/pages/](seeded/pages/) holds one small page per case. Each plants one defect for one
criterion, or is that defect's correct twin: the same page with only the defect taken out.
[seeded/cases.json](seeded/cases.json) gives every page's criterion, expected outcome, the reason,
and the WCAG document (a failure technique or the Understanding page) behind it.

The labels are checked, not taken on trust: [src/seeded/verify.ts](src/seeded/verify.ts) measures
each page the way its criterion is tested (sideways scrolling at 320 CSS pixels for 1.4.10, the
contrast ratio for 1.4.11, clipping under WCAG's text spacing for 1.4.12, size and spacing for
2.5.8, Tab order for 2.4.3, shown order against DOM order for 1.3.2), and `npm test` fails if a
page does not measure as labelled. A few pages only a person can judge are marked `measured: false`.

Each page was checked against the W3C's own documents (the failure techniques and Understanding
pages, read from github.com/w3c/wcag; `cases.json` records the commit), and where the W3C gives a
failing example, the page follows it. Version 0.2 has 38 pages for 1.3.2, 1.4.10, 1.4.11, 1.4.12,
2.4.3 and 2.5.8. Consistent navigation
and identification (3.2.3, 3.2.4) and journeys need several pages each and come next. A page that
seems mislabelled can be disputed like any result ([CONTRIBUTING.md](CONTRIBUTING.md)).

### Sets of pages

Some criteria are about a set of pages, not one: consistent navigation (3.2.3), consistent
identification (3.2.4), consistent help (3.2.6) and redundant entry (3.3.7). Since seeded/cases.json
v0.3, layer 2 has 16 such cases in [seeded/sets/](seeded/sets/): a few pages each, with a correct
twin for every failure, and, where the W3C says so, a case that looks like a failure and is not
(a sub-navigation added between repeated links, "Next: page 2" becoming "Next: page 3", a page with
no help link, re-typing a new password to confirm it).

Every tool gets the same pages, run the way it documents checking more than one page: a tool that
checks one page at a time is run on every page and its findings are combined; Aequivia, which walks
journeys, walks the set as one journey, filling the form where a case has one. A tool with no rule
for a criterion is "not tested" on it, which for these four is most of them.

Each set's label is measured like the single pages' (src/seeded/verify.ts): the relative order of
the repeated links or items across the pages, the name of the repeated component, whether the
field asked again at the next step is empty.

## Tools

axe-core, Siteimprove Alfa, IBM Equal Access, Pa11y and Aequivia, each at a pinned version.
Other tools are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Who runs this

Started by Aequivia, which makes one of the tools measured here. That is a conflict of interest,
and this project is built to make it checkable rather than to ask for trust: the data and every
tool's raw output are public, anyone can rerun everything, results can be disputed in the open
([CONTRIBUTING.md](CONTRIBUTING.md)), corrections go in [ERRATA.md](ERRATA.md), and we are
seeking an independent academic co-owner for the expert-labelled layer.

## Earlier work

This builds on, and does not claim to be the first of, earlier evaluations including:
InterA11y (University of Washington, 2026), López-Gil and Pereira (2026, ACT-based), and the
UK Government Digital Service's accessibility tool audit (archived 2026), whose deliberately broken
page is the model for layer 2's planted defects; layer 2 adds a correct twin for each, and covers
reflow, text spacing and target size. Also Vigo, Brown and Conway, "Benchmarking web accessibility
evaluation tools" (W4A 2013, doi:10.1145/2461121.2461124), and Fischer, Lundell and Gamalielsson's study of tool coverage, which
calls for a benchmark suite. Corrections to this
list are welcome.

## Licences

Code: [MIT](LICENSE). Data (test cases we add, labels, results): [CC BY 4.0](DATA_LICENSE.md).
The W3C ACT Rules test cases remain under their own W3C licence and are read from the W3C's own
repository, not copied here (a tool's kept output may quote a fragment of a case it reports on).

## Results

### 2026-12-act-v0.1: layer 1, the W3C ACT test cases

**[The full table](runs/2026-12-act-v0.1/table.md)** · [every count](runs/2026-12-act-v0.1/metrics.json) ·
[versions, coverage and source](runs/2026-12-act-v0.1/meta.json) · [raw outputs](runs/2026-12-act-v0.1/raw/)

966 test cases from the W3C ACT Rules (github.com/w3c/wcag-act-rules at commit 72ae720, 7 December
2026), run on 11 December 2026 against axe-core 4.14.1, Siteimprove Alfa 0.121.0, IBM Equal Access
4.0.35, Pa11y 10.0.0 and Aequivia 0.5.0, each with its default settings, in Playwright's Chromium.
axe-core runs through its authors' own Playwright integration (@axe-core/playwright 4.14.1).

How to read it:

- Each cell is one tool on one criterion. Compare tools within a row, never across the table: the
  number of cases per criterion ranges from a handful to 157, and a small n is shown as such.
- A tool that does not report a criterion with its default settings is "not tested" there, not
  zero. axe-core, for example, ships rules for AAA criteria such as 1.4.6 and 2.4.9 that are off
  unless a user turns them on, so it is "not tested" on them.
- "review" counts cases where a tool asked a person to check instead of answering. Pa11y (through
  HTML_CodeSniffer) asks for review far more than the others: that is how it is designed, and its
  numbers should be read with its review counts.
- A "TPR 0%" with no false positives usually means a tool's rule for that criterion runs but does
  not decide the ACT cases on its own (much of 1.2, captions and audio description, is like this).

Known limits of this release:

- ACT outcomes are per test case, not per element, so a tool that flags the right page for the
  wrong element still counts as right here. The expert layer (3) will add the element match.
- ACT covers only part of WCAG 2.2 A and AA, and some criteria only with a few cases. Layer 2, a
  seeded site, will add reading order, focus order, reflow, non-text contrast, text spacing,
  consistent navigation and target size.
- The first run counted errors but did not keep their messages: 4 of 966 cases for Alfa, 15 for
  IBM, 4 for Pa11y, 0 for Aequivia. axe-core's rerun keeps its 4 as `raw/axe-core/<case>.error.json`
  (pages that navigate away while being checked), as every later run does for every tool.
- Pa11y (HTML_CodeSniffer) checks only the top document, not the content of iframes. That is how
  it ships, so it is measured that way; the other four tools check iframes.
- Corrected before publication, each recorded in meta.json:
  1. Coverage counts only the rules each tool runs by default, so axe-core's off-by-default rules
     (AAA, experimental) no longer make their criteria count as tested and missed.
  2. axe-core was first run with axe injected into the top frame only, so it never saw iframe
     content. It was rerun through @axe-core/playwright, which checks every frame, as its
     authors ship it.
  3. Aequivia's report lists other criteria a barrier is evidence for (`alsoEvidences`); the
     adapter had ignored them. They are now read as review, because the report does not say
     which are the engine's and which are Aequivia's own mapping.

  Every other number is as the first run produced it. Corrections since publication are in
  [ERRATA.md](ERRATA.md).

Aequivia makes one of the tools measured, and runs axe-core inside it, so on most criteria the two
give the same answer. Where they differ, the table shows both directions: Aequivia's own checks find
more on 1.4.4 and 2.4.4, and it adds false positives axe-core does not make on 1.3.1 (FDR 5% against
0%) and 4.1.2 (19% against 13%); its check for 2.4.6 decides none of the ACT cases, and on 3.3.1
it finds 1 of 5 failures with as many false positives. Its
2.1.1 false positives are axe-core's own (`frame-focusable-content`), and axe-core shows the same.

### 2026-12-seeded-v0.2: layer 2, the seeded pages

**[The full table](runs/2026-12-seeded-v0.2/table.md)** · [every count](runs/2026-12-seeded-v0.2/metrics.json) ·
[versions, coverage and source](runs/2026-12-seeded-v0.2/meta.json) · [raw outputs](runs/2026-12-seeded-v0.2/raw/)

The 38 pages of seeded/cases.json v0.2 (commit 2e30bc5), run on 12 December 2026 with the same tool
versions as layer 1.

How to read it:

- **The numbers are small.** Each criterion has 6 to 8 pages, 3 or 4 of them failing, so one page
  moves a rate by 25 to 33 points. Read this layer as which kinds of defect each tool catches, and
  look at the raw outputs per page, more than at the percentages.
- Most of these criteria are not tested by most tools as shipped: that, more than any rate, is what
  this layer shows. axe-core's target-size rule is off by default, so it is "not tested" on 2.5.8.
- Pa11y asks a person to review almost all of these criteria rather than answering.

Aequivia makes one of the tools measured. On these pages its reflow check finds a page with a
minimum width but not a fixed-width article or unwrapped text; its non-text contrast check misses
the low-contrast icon button; its text-spacing check finds the fixed-height box but not the clipped
button or the truncated text; it does not examine 1.3.2; and on focus order it asks a person to
confirm both positive-tabindex pages and misses the grid-placement page. The next release will show
whether these are fixed.

### Aequivia 0.6.0: 2026-12-act-v0.2 and 2026-12-seeded-v0.3

**[Layer 1 table](runs/2026-12-act-v0.2/table.md)** · **[Layer 2 table](runs/2026-12-seeded-v0.3/table.md)**

Aequivia 0.6.0 (13 December 2026) changes the checks layer 2 found missing in 0.5.0 (above), and
these two releases measure it on the same cases. Only Aequivia was run again: the other four tools
are at the same versions, so their raw outputs are carried over unchanged from the previous
release, and `meta.json` says so (`carried`). Every number is rescored from the raw outputs.

- **Layer 1 (W3C ACT):** every Aequivia number is the same as 0.5.0. None of the changes touches a
  criterion the ACT cases score.
- **Layer 2 (seeded pages):**

| Criterion | 0.5.0 | 0.6.0 |
|---|---|---|
| 1.3.2 Meaningful Sequence | not examined | all 4 failing pages flagged for a person to review; no passing page flagged |
| 1.4.10 Reflow | 1 of 3 failing pages found | all 3 flagged for review; no passing page flagged |
| 1.4.11 Non-text Contrast | 2 of 3 found | 3 of 3 found; no false positive |
| 1.4.12 Text Spacing | 1 of 3 found | all 3 flagged for review; no passing page flagged |
| 2.4.3 Focus Order | none found | all 3 flagged for review; no passing page flagged |

Read the table with this in mind: a case where a tool asks a person to review is counted as
**review**, never as a true positive, so Aequivia 0.6.0's reflow row reads "TPR n/a (review 3)"
although it flags every failing page and no passing one. That is deliberate. In 0.5.0, Aequivia
reported some of these checks as determined failures when its own definitions say a person must
confirm them; 0.6.0 reports them as what they are, and this benchmark does not give a request for
review the credit of an answer. Every tool is held to the same rule.

### 2026-12-seeded-v0.4: layer 2 with sets of pages

**[The full table](runs/2026-12-seeded-v0.4/table.md)** · [every count](runs/2026-12-seeded-v0.4/metrics.json) ·
[meta](runs/2026-12-seeded-v0.4/meta.json) · [raw outputs](runs/2026-12-seeded-v0.4/raw/)

All five tools, run afresh on the 54 cases of seeded/cases.json v0.3 (commit 74410ed): the 38 single
pages and the 16 new sets of pages, with Aequivia at 0.6.1. On the 38 single pages every number is the
same as 2026-12-seeded-v0.3, every tool run again independently.

On the sets:

| Criterion | axe-core, Alfa, IBM | Pa11y | Aequivia 0.6.1 |
|---|---|---|---|
| 3.2.3 Consistent Navigation | not tested | asks for review on all 5 | both failures flagged for review; no passing set flagged |
| 3.2.4 Consistent Identification | not tested | asks for review on all 5 | "Sign in" / "Log on" flagged for review; "Search" / "Find" missed |
| 3.2.6 Consistent Help | not tested | none found | the moved help link missed |
| 3.3.7 Redundant Entry | not tested | none found | the email asked again missed |

None of the tools raises a false positive on any passing set. Aequivia's three misses are its own:
its identification check compares links, not buttons (F31's own example is a button), and its help
and redundant-entry checks did not match what these pages plant. The next release will show whether
they are fixed.

### Aequivia 0.6.2: 2026-12-seeded-v0.5

**[The full table](runs/2026-12-seeded-v0.5/table.md)** · [meta](runs/2026-12-seeded-v0.5/meta.json)

Aequivia 0.6.2 (13 December 2026) changes the three cross-page checks 2026-12-seeded-v0.4 found
missing. Only Aequivia was run again; the other four tools are carried over unchanged from v0.4
(`carried` in meta.json). On the sets:

| Criterion | 0.6.1 | 0.6.2 |
|---|---|---|
| 3.2.4 Consistent Identification | "Sign in" / "Log on" flagged; "Search" / "Find" missed | both flagged for review |
| 3.2.6 Consistent Help | the moved help link missed | flagged for review |
| 3.3.7 Redundant Entry | the email asked again missed | flagged for review |

No passing set is flagged, including the three the W3C says look like failures and are not, and
no other number changed. As with every check that asks a person, these count as review, not as an
answer.

## Blind test 1a: the W3C BAD demo, run once under a pre-registered protocol

Layer 2 is our own exam: we wrote its pages, and Aequivia was then fixed against them. Blind tests use
test sets nobody building a tested tool has seen, with the order fixed in advance: tool versions frozen
(tag `blind-1a-freeze`), scoring rules registered (tag `blind-1a-prereg`,
[PREREGISTRATION-1a.md](blind/PREREGISTRATION-1a.md)), one run, everything published whatever it shows.

**The set:** the W3C WAI [Before and After Demonstration](https://www.w3.org/WAI/demos/bad/) (2012,
WCAG 2.0): 5 pages, each inaccessible and fixed, 10 pages. A separate Claude agent, with no tool's code
in its context, downloaded, hashed and transcribed it ([its instructions](blind/HANDLER-INSTRUCTIONS-1a.md),
[its log and output](runs/blind-1a-bad/handler/)); the team saw only hashes, counts and file formats until
the run on 13 December 2026, 11:30 UTC.

**Results:** [primary](runs/blind-1a-bad/primary.md) (BAD's own per-page conformance reports: a pass or
fail for each of 61 criteria on each page) and [secondary](runs/blind-1a-bad/secondary.md) (its
annotations), every count in the metrics files, every raw output in [raw/](runs/blind-1a-bad/raw/).
All five tools ran on all 10 pages with no error.

From the primary key, per criterion with an expected failure (found of 5 inaccessible pages; false
positives of 5 fixed pages; "review" counted apart):

| Criterion | axe-core | Alfa | IBM | Pa11y | Aequivia 0.6.2 |
|---|---|---|---|---|---|
| 1.1.1 | 5/5 | 5/5 | 5/5 | 5/5 (review) | 5/5 |
| 1.3.1 | 0/5 | 2/5 | 5/5, 1 false positive | 5/5, 2 false positives | 5/5 |
| 1.3.2 | not tested | not tested | 0/5 | review only | **0/5** |
| 1.4.1 | 0/5 | 0/5 | review only | review only | 0/5 |
| 2.1.1 | 0/5 | 0/5 | 0/5 | review only | **5/5** |
| 2.4.1 | 0/5 | not tested | 0/5 | review only | review only, on all 10 pages |
| 2.4.4 | 5/5 | 5/5 | 5/5 | review only | 5/5 |
| 2.4.7 | not tested | 0/5 | review only | review only | **0/5** |
| 3.1.1 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 |
| 4.1.2 | 5/5 | 5/5 | 5/5 | 5/5 (review) | 5/5 |

The full tables include every other criterion, including contrast (1.4.3), which most tools mostly
leave to review, and the AAA criteria where Alfa's 10 false positives fall.

How to read it: 5 pages per criterion is a very small sample, from one old demo; it shows which kinds
of defect each tool catches here, not general accuracy. Aequivia makes one of the tools. On this set it
reported no false positive in either key and was the only tool to find the keyboard failures (2.1.1); it
also missed every reading-order (1.3.2) and focus-visible (2.4.7) failure, and on bypass blocks (2.4.1)
and focus order (2.4.3) it asked for review on nearly every page, fixed ones included, which gives a
reader nothing. Its reading-order check was added this month and passed every case on our own seeded
pages: this is the gap a blind test exists to show. Fixes made now count only on blind test 2.

Deviations and disclosures, all before the run: the handler briefly saved one file outside its folder
(logged); the test was split into 1a (this) and 1b (InterA11y, awaiting its authors' permission); a
planned sensitivity check excluding 2 doubtful annotation rows was dropped, as finding them would have
meant reading the key. For publication, the handler log's home-folder path was shortened to "~/"
([NOTICE](runs/blind-1a-bad/handler/NOTICE.md)). BAD's pages are not copied here; get them from the
W3C and check them against the published manifest.

## Blind test 2: the US government's ICT Testing Baseline test cases, run once

A general blind test, under the same protocol: tool versions frozen (tag `blind-2-freeze`,
[FREEZE-2.md](blind/FREEZE-2.md)), scoring rules registered (tag `blind-2-prereg`,
[PREREGISTRATION-2.md](blind/PREREGISTRATION-2.md)), one run, everything published.

**The set:** the US GSA / Section 508 [ICT Testing Baseline Alignment](https://github.com/GSA/baselinealignment)
test cases at commit `b3da9104` (public domain, CC0; WCAG 2.0): 147 cases, each one criterion on one small
page, with passing, failing and does-not-apply examples. It has no reading-order (1.3.2) or focus-order
(2.4.3) cases, so it does not measure the fixes made after blind test 1a. A separate Claude agent cloned,
hashed and turned its metadata into an answer key ([its instructions](blind/HANDLER-INSTRUCTIONS-2.md),
[its log and output](runs/blind-2-gsa/handler/)); the team saw only hashes and counts until the run on
16 December 2026, 19:44 UTC. The set exists so that testing tools can align with it, so some vendors may
have tuned to it; Aequivia had never been run on it.

**Results:** [primary](runs/blind-2-gsa/primary.md) (115 cases expected to pass or fail, each scored on
its own criterion) and [secondary](runs/blind-2-gsa/secondary.md) (adds 21 does-not-apply cases as "should
not be flagged"); every count in the metrics files, every raw output in [raw/](runs/blind-2-gsa/raw/).
All five tools ran on all 132 pages with no error; 11 Section 508 cases have no WCAG criterion and are
not scored.

Per criterion, from the primary score (failures found of those expected; false positives; "review"
counted apart):

| Criterion | axe-core | Alfa | IBM | Pa11y | Aequivia 0.6.2 |
|---|---|---|---|---|---|
| 1.1.1 | 1/9, 1 false positive | 1/8, 1 false positive (+1 review) | 3/8, 1 false positive (+1 review) | 1/3, 5 false positives (+9 review) | 1/9, 1 false positive |
| 1.2.1 | not tested | 0/3 | 0/3 | review only | not examined |
| 1.2.2 | 0/1 (+1 review) | 0/2 | 0/1 (+1 review) | review only | 0/1 (+1 review) |
| 1.2.5 | not tested | 0/1 | 0/1 | review only | not examined |
| 1.3.1 | 3/20 (+2 review) | 3/22 | 3/19 (+4 review) | 2/15 (+8 review) | 4/20 (+2 review) |
| 1.4.3 | 4/6 | 4/6 | 4/6 | 0/6 | 4/6 |
| 1.4.5 | not tested | not tested | not tested | review only | not examined |
| 2.1.1 | 0/2 | 0/2 | 0/1 (+1 review) | 0/2 | **1/2** |
| 2.4.2 | 1/2 | 1/2 | 1/2 | 1/1 (+2 review) | 1/2 |
| 2.4.4 | 1/2 | 1/2 | 1/2 | review only | 1/1 (+2 review) |
| 2.4.6 | not tested | not tested | 0/1 | review only | 0/1 |
| 3.1.1 | 3/4 | 3/4 | 3/4 | 2/4 | 3/4 |
| 3.1.2 | 1/3 | 1/3 | 1/3 | review only | 1/3 |
| 3.2.2 | not tested | not tested | 0/3 | 0/3 | not examined |
| 3.3.1 | not tested | not tested | 0/3 | 0/3 | 0/3 |
| 3.3.2 | 0/1 | not tested | 0/1 | 0/1 | review (the 1 failure) |
| 3.3.4 | not tested | not tested | not tested | 0/1 | not examined |
| 4.1.2 | 1/1, 1 false positive | 1/1, 1 false positive | 1/1, 1 false positive | 1/1, 2 false positives | 1/1, **2 false positives** |

How to read it: every tool misses most of the failures in this set (Aequivia found 17 of 53, axe-core
15 of 51, IBM 17 of 59; the totals differ because review answers are counted apart): each case is one criterion on a small page, and many need a person or an interaction
no scanner performs. Aequivia makes one of the tools. Here it found the one keyboard failure (2.1.1) no
other tool found, as in blind test 1a, and the most info-and-relationships failures (1.3.1); it added
nothing to axe-core on text alternatives (1.1.1, 1 of 9, where IBM found 3 of 8), and it raised **one
false positive more than axe-core, Alfa and IBM on name, role, value (4.1.2)**: 2 against 1. Five
criteria it reports as not examined on these pages rather than answering. The does-not-apply cases
added no false positive for it. Fixes made now count only on a later set nobody on the team has seen.

Deviations and disclosures, all before the run: the handler's first count reported 23 WCAG criteria
instead of 21 (2 Section 508 provision numbers matched by a loose pattern; explained without content,
key unchanged); it normalised 29 expected values from "Pass"/"Fail" to PASS/FAIL (logged). The GSA pages
are not copied here ([NOTICE](runs/blind-2-gsa/handler/NOTICE.md)).

## Blind test 3: reflow content loss, on the SALAD dataset's labels, run once

Aequivia's reflow content-loss check (WCAG 1.4.10, F102; `reflow-content-lost`) against labels nobody on
the team wrote: the dataset of Chiou, Winn, Alotaibi and Halfond, "Automatically Detecting Reflow
Accessibility Issues in Responsive Web Pages" (ICSE 2024; Zenodo 10140605, CC BY 4.0). 61 saved pages
(62 minus `ask`, which the team used to build the replay), replayed offline from their recorded traffic.
Only Aequivia is run; no other tool here has a reflow check. Registered in
[blind/PREREGISTRATION-3.md](blind/PREREGISTRATION-3.md) and, after a void first attempt,
[blind/PREREGISTRATION-3b.md](blind/PREREGISTRATION-3b.md); run once by a handler on 27 Dec 2026
([log](runs/blind-3b-salad/HANDLER-LOG.md), [result](runs/blind-3b-salad/result.json), raw reports in
runs/blind-3b-salad/raw/). Aequivia: command line built from aequivia-live commit 30fcade (not a release).

**Read this first.** The labels are Responsive Accessibility Failures: controls that keyboard users cannot
reach once the page is zoomed or narrow. Aequivia's check finds content lost at 320px after opening menus
by clicking. Different things: recall on these labels is a lower bound for what the check finds of
keyboard-unreachable controls, and "findings holding a label" is not a precision.

**Pre-registered result** (all 61 pages):

| | |
|---|---|
| Scans completed | 61 / 61 |
| Labels (RAFs) detected | **322 / 559 (58%)**; 197 labels named no element on the replayed page |
| Findings holding at least one label | 48 / 88 |
| Pages with labels and findings / labels and none / findings and no labels / neither | 30 / 12 / 7 / 12 |
| All `reflow-*` rules (secondary) | the same, plus one finding on a page without labels |

**What the 58% hides, found after the run** (not pre-registered; [analysis](src/blind/posthoc-salad-regions.ts)):

- **15 pages never loaded.** Their main page is not in the recording, so the browser got an empty 404 and
  Aequivia scanned that. The URLs came from the appendix PDF's text, which damaged several (a mathematical
  italic "i" in "sign-in", a truncated path, a lost query string); for the rest, the address in the
  appendix is not the one recorded (not examined further). They hold 190 of the 197 unresolved labels. This is a fault of the harness, not of
  the tool. On the **46 pages that loaded**: 314 of 361 labels detected (87%), 7 unresolved; findings
  holding a label 46 / 86; 28 of 29 pages with labels flagged, 7 of 17 without labels flagged.
- **The matching rule is generous.** A label counts as detected when it sits anywhere inside a flagged
  region, and the regions are coarse: the median region holding a detected label has about 200 elements.
  Of the 314, about 86 sit in a region of at most 10% of the page and 179 in one of at most 25%; all in
  one of at most half. A stricter, element-level match would find far fewer.

**For comparison**, the paper's own tool on its own labels (appendix sums, minus `ask`): 520 true positives,
96 false positives, 33 false negatives: 84.4% precision, 94.0% recall, with a matching of its own.

**What we take from it.** On pages that load, the check flags the region of almost every page where
keyboard-unreachable controls are, without being built for keyboard reachability; but it names a
region, not the control, so it says where to look rather than what is wrong. To be fixed after this
publication and measured on a different set: take each page's address from its recording, not the PDF;
and have the check report the lost items themselves so a match can be made per element.

## Status

Layer 1 (W3C ACT) is published. Blind test 1a (W3C BAD), blind test 2 (GSA ICT Testing Baseline) and blind test 3 (reflow, SALAD dataset) are published; 1b (InterA11y) awaits its authors' permission. Layer 2 (seeded pages) v0.3, with 16 sets of pages for 3.2.3, 3.2.4, 3.2.6 and 3.3.7, is published. Layer 3 (expert labels) waits
for an independent academic co-owner.
