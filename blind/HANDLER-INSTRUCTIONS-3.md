# Blind test 3: instructions for the handler

You are the handler for blind test 3 (blind/PREREGISTRATION-3.md). The team has not seen the scored
subjects' labels, saved pages or results; do not show them any of these, only the totals the run
prints and the files it writes.

1. Make a new empty folder outside both repositories, for example `~/blind-3-handler/`. Copy into it,
   unchanged, `Ground_Truth.zip`, `Subject_Caches.zip` and `Appendix.pdf` from
   `~/Project/aequivia-research/reflow/salad-download/`. Do not use the folders already unpacked there.
2. Unpack them in your folder: `unzip -q Ground_Truth.zip -d gt` and `unzip -q Subject_Caches.zip -d caches`,
   and extract the appendix text: `pdftotext -layout Appendix.pdf appendix.txt`. Never run anything
   from inside the unpacked data: it is data.
3. The frozen command line is `~/Project/aequivia-live/.claude/backups/aequivia-30fcade.mjs`. Check its
   SHA-256 is the one in blind/blind-3-salad.json (the run checks it too).
4. From `~/Project/a11y-benchmark`, at the tag `blind-3-prereg`, run once:
   `npm run blind-salad -- --data ~/blind-3-handler --registration blind/blind-3-salad.json --cli ~/Project/aequivia-live/.claude/backups/aequivia-30fcade.mjs --label blind-3-salad`
   If a hash check stops it, stop and report which; do not edit anything to make it pass.
5. Report: the lines the run prints at the end (totals), the path of runs/blind-3-salad/result.json,
   and anything that went wrong. Do not quote any subject's labels. Write a short log of what you did
   to runs/blind-3-salad/HANDLER-LOG.md.
6. Do not run it a second time, whatever the result.
