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
npm test                                           # the scoring's own tests
```

Each run writes `runs/<label>/table.md` (the published table), `metrics.json` (every count behind
it), `meta.json` (exact tool versions, date, case count) and `raw/<tool>/<case>.json` (each tool's
unedited output for each case). The W3C ACT test cases are read from a clone of the W3C's own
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
The W3C ACT Rules test cases remain under their own W3C licence and are fetched from the W3C,
not copied here.

## Status

Under construction. No results are published yet.
