# Blind test 3b: instructions for the handler

You are the handler for blind test 3b (blind/PREREGISTRATION-3b.md), the second attempt of blind test 3.
The team has not seen the scored subjects' labels, saved pages or results; do not show them any of
these, only the totals the run prints and the files it writes.

1. Make a new empty folder outside both repositories, `~/blind-3b-handler/`. Copy into it, unchanged,
   `Ground_Truth.zip`, `Subject_Caches.zip` and `Appendix.pdf` from
   `~/Project/aequivia-research/reflow/salad-download/`. Do not use any folder already unpacked elsewhere.
2. Unpack them in your folder: `unzip -q Ground_Truth.zip -d gt`, `unzip -q Subject_Caches.zip -d caches`,
   and `pdftotext -layout Appendix.pdf appendix.txt`. Never run anything from inside the unpacked data.
3. The frozen command line is `~/Project/aequivia-live/packages/cli/dist/aequivia.mjs`, run from where it
   is (its dependencies are beside it). Check its SHA-256 is the one in blind/blind-3b-salad.json and
   that `node ~/Project/aequivia-live/packages/cli/dist/aequivia.mjs --version` prints a version. If
   either fails, stop and report; do not rebuild or copy it.
4. From `~/Project/a11y-benchmark`, at the tag `blind-3b-prereg` (`git checkout blind-3b-prereg`), run once,
   as a background command, and wait for it (it can take one to three hours):
   `npm run blind-salad -- --data ~/blind-3b-handler --registration blind/blind-3b-salad.json --cli ~/Project/aequivia-live/packages/cli/dist/aequivia.mjs --label blind-3b-salad`
   If a check stops it, or a scan writes no report, stop and report the printed reason; do not edit
   anything to make it pass, and do not run it a second time.
5. Write a short log to runs/blind-3b-salad/HANDLER-LOG.md. Report: the totals the run printed, whether
   every check passed, how long it took, the path of runs/blind-3b-salad/result.json, and anything that
   went wrong. Do not quote any subject's labels or per-page results. Then `git checkout main`. Do not
   commit, push, branch or tag.
