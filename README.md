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
UK Government Digital Service's accessibility tool audit (archived 2026). Corrections to this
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
- Errors were counted but their messages were not kept in this release (later runs keep them as
  `raw/<tool>/<case>.error.json`): 15 of 966 cases for axe-core, 4 for Alfa, 15 for IBM, 4 for
  Pa11y, 0 for Aequivia.
- Before publication, the table was rescored once to count only rules each tool runs by default
  (meta.json records it). Every other number is as the run produced it.

Aequivia makes one of the tools measured. Its results here include its own weak points: on 4.1.2 it
finds fewer failures than axe-core, which it runs internally, and on 2.1.1 its keyboard probe
raises false alarms. Both are being worked on in Aequivia, and the next release will show whether
they are fixed.

## Status

Layer 1 (W3C ACT) is published. Layer 2 (seeded site) is being built. Layer 3 (expert labels) waits
for an independent academic co-owner.
