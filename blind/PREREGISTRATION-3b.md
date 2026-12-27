# Blind test 3b: amended pre-registration (second attempt of blind test 3)

Blind test 3 is registered in PREREGISTRATION-3.md (tag `blind-3-prereg`). Everything there holds for
3b, except what this file changes. The tag `blind-3b-prereg` marks it; the run must come after; the tool
and harness are frozen first (tag `blind-3b-freeze`, FREEZE-3b.md).

## Attempt 1 was void

Run once on 27 Dec 2026 by the handler, with every hash check passing, it measured nothing: none of the
61 scans started. The frozen command line had been placed (by the team) where it could not load its
dependency, playwright, and the runner swallowed the command line's errors, so it finished instead of
stopping. Its output and the handler's log are kept in runs/blind-3-salad/ as the record.

**What attempt 1 revealed** (to the team, from the totals it printed; no Aequivia output was produced,
so nothing about the check under test was seen): the scored subjects hold 559 labelled RAFs; 42 have at
least one and 19 have none; and 200 of the 559 XPaths named no element on the pages as the matching
browser loaded them. Checked afterwards on the excluded subject `ask` only, all 6 of its XPaths resolve;
the cause on the scored subjects is not known and is to be read from 3b's per-page load records.

## What changes for 3b

- The command line is run from packages/cli/dist/aequivia.mjs in the aequivia-live checkout, where its
  dependencies are, after checking its SHA-256 (the same build: commit 30fcade, `a9a40934…6eaf`).
- The runner checks the command line starts before anything runs, and **stops at the first scan that
  writes no report**, printing the command line's error. A stopped run is reported as void, not scored.
- The runner records, per subject, whether the page loaded in the matching browser (status and whether
  it has a title), and reports how many did, beside the count of unresolved RAFs.
- Registration: blind/blind-3b-salad.json (same files, hashes, exclusion and rules as 3).

Scoring, metrics and "run once, publish whatever it shows" are as in PREREGISTRATION-3.md. The 64% bound
on recall implied by 200 unresolved XPaths (if it recurs) is reported with the result.
