# Blind test 3: pre-registration (reflow, on the SALAD dataset)

Written before anyone on the team has seen a scored subject's labels, saved page or result. The
git tag `blind-3-prereg` marks it; the run must come after. Tools and harness are frozen first (tag
`blind-3-freeze`, FREEZE-3.md).

## 1. What is tested, and what it is not

Aequivia's reflow content-loss check (WCAG 1.4.10, failure F102; rule `reflow-content-lost`) on the
dataset of Chiou, Winn, Alotaibi and Halfond, "Automatically Detecting Reflow Accessibility Issues in
Responsive Web Pages" (ICSE 2024): Zenodo record 10140605, CC BY 4.0. Only Aequivia is run: the other
tools in this benchmark have no reflow check, so they would report nothing to score.

**The dataset's labels and our check measure different things, and the result must be read with that
in mind.** A label is a Responsive Accessibility Failure (RAF): a control that "keyboard-based users are
unable to access" once the page is zoomed or narrow (the artifact's abstract; the paper is not openly
available). Aequivia's check reports content present at 1280 px and not available at 320 px after it
opens the page's menus and disclosures by clicking and follows "read more" links. So:
- a control behind a menu that opens with a mouse but not with a keyboard is an RAF and, for our check,
  reachable: a miss here that is not a miss of what our check claims to find;
- lost text and lost links that are not controls are findings for us and never labels: a finding with
  no RAF in its region is not necessarily wrong.
Recall on RAFs is therefore a lower bound on what our check finds of keyboard-unreachable controls,
and "findings holding an RAF" is not a precision in the usual sense. Both are reported as such.

Aequivia is tested at aequivia-live commit `30fcade2672fe35a80fcbd04fcba78abdf09804e` (main, with the `--proxy-server` and
`--ignore-https-errors` options the replay needs), as its command line built from that commit with
`node platform/scripts/build-cli.mjs`: packages/cli/dist/aequivia.mjs, SHA-256 `a9a40934c1ce9b735255b7ecd008505a8c3783e512f178b4178a68c9eab16eaf`. Not a
published release: the content-loss check is not in 0.6.2.

## 2. Files

Registered in blind/blind-3-salad.json and checked by SHA-256 before the run:
- Ground_Truth.zip `94474d8971d1e0a15dec21f2198b363dd9bff176bc5c5eaa8642484b93c82a74`
- Subject_Caches.zip `21d74e3f7476281149e114e4b7ecc04a300486b562f44ffd2e92a0971eff0742`
- Appendix.pdf `e9d9596d107f8470a1fed135f53652d65971f60cd20a6c2661ff137d96d31608`
- the command line above.

## 3. Who has seen what

- **Team** (the owner, and Claude in the working session): the record's metadata; the appendix table,
  which lists for every subject its URL, element counts, number of RAFs and SALAD's own TP/FP/FN; the
  label file's format; the saved-page format; and one subject in full, `ask` (its labels, its saved
  page, and Aequivia's result on it), used to learn the formats and to build and test the replay.
  **`ask` is excluded from scoring.** No other subject's labels, saved page or result has been seen.
- **Handler:** a separate Claude agent, given only HANDLER-INSTRUCTIONS-3.md, unpacks the data, checks
  the hashes and runs `npm run blind-salad` once. It reports totals; per-page results are published
  with the totals.

## 4. Subjects

The 62 subjects of the appendix table, minus `ask`: 61. Each is loaded from its saved traffic through
the replay proxy (src/replay/replay-proxy.ts); nothing goes to the network. A request the recording
does not hold gets an empty 404 and is counted; the totals report how many.

## 5. How a result is scored (src/blind/salad.ts)

Aequivia scans each subject's URL once, at its default desktop profile, through the replay. Its
`reflow-content-lost` findings (primary) and all its `reflow-*` findings (secondary) are matched to the
subject's RAFs on the page replayed again at 1280 × 720 in a browser:
- an RAF is **detected** when the element its XPath names is a finding's region or inside one;
- an RAF whose XPath names no element on the replayed page is **unresolved**, reported, and counted as
  not detected;
- a finding **holds an RAF** when its region is or contains at least one RAF's element.

Reported, for primary and secondary: RAFs detected / all RAFs (recall, a lower bound as section 1
explains), RAFs unresolved, findings holding an RAF / all findings, and the page-level table (pages
with RAFs and findings, with neither, with findings and no RAF, with RAFs and no finding). Also scans
completed, and replay requests answered and not recorded. For comparison, SALAD's own published
counts from the appendix (TP, FP, FN per subject, minus `ask`).

## 6. Run once, publish whatever it shows

One run. Whatever it shows is published in runs/blind-3-salad/ and in the README, with this file. Any
fault found afterwards is fixed after publication and measured on a different set.
