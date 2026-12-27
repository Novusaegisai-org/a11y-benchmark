# Blind test 3b: handler log

Handler: a separate Claude agent, following blind/HANDLER-INSTRUCTIONS-3b.md. 27 Dec 2026 (times IST, +05:30).

## Steps

1. 17:08:55: made the new empty folder ~/blind-3b-handler/ and copied Ground_Truth.zip, Subject_Caches.zip
   and Appendix.pdf into it, unchanged, from ~/Project/aequivia-research/reflow/salad-download/.
   Unpacked them there (`unzip -q ... -d gt`, `unzip -q ... -d caches`, `pdftotext -layout Appendix.pdf appendix.txt`).
   Nothing was run from inside the unpacked data.
2. My own SHA-256 checks, all matching blind/blind-3b-salad.json:
   - Ground_Truth.zip `94474d8971d1e0a15dec21f2198b363dd9bff176bc5c5eaa8642484b93c82a74`
   - Subject_Caches.zip `21d74e3f7476281149e114e4b7ecc04a300486b562f44ffd2e92a0971eff0742`
   - Appendix.pdf `e9d9596d107f8470a1fed135f53652d65971f60cd20a6c2661ff137d96d31608`
   - ~/Project/aequivia-live/packages/cli/dist/aequivia.mjs `a9a40934c1ce9b735255b7ecd008505a8c3783e512f178b4178a68c9eab16eaf`
   - `node .../aequivia.mjs --version` printed `0.6.3`.
   The command line was run from where it is; not rebuilt or copied.
3. In ~/Project/a11y-benchmark: `git checkout blind-3b-prereg` (HEAD 7f256d06c9b49f745c84451e2b6f026486ae46b4, detached).
4. 17:09:10: started the run once, as a background command:
   `npm run blind-salad -- --data ~/blind-3b-handler --registration blind/blind-3b-salad.json --cli ~/Project/aequivia-live/packages/cli/dist/aequivia.mjs --label blind-3b-salad`
   17:22:59: it finished, exit code 0 (about 14 minutes). It was not run a second time.
   The runner's own checks (file and command-line hashes, command line starts, every scan writes a report)
   all passed: none printed a stop, 61 progress marks, 61 raw reports in runs/blind-3b-salad/raw/.
5. `git checkout main` afterwards. Nothing committed, pushed, branched or tagged.

## Final printed totals

```
61 pages, 61 scans completed; replay 14018 answered, 1223 not recorded
matching browser: 46 of 61 pages loaded with a title
primary (reflow-content-lost): RAFs detected 322/559 (197 unresolved); findings holding an RAF 48/88
page level: both 30, neither 12, flagged with no RAF 7, RAF not flagged 12
saved runs/blind-3b-salad/result.json
```

## Problems

None in the procedure. Noted from the totals only: 15 of 61 pages did not load with a title in the
matching browser, and 197 of 559 RAF XPaths were unresolved (attempt 1 had 200). The run printed only
the primary totals; secondary results, if any, are in result.json.
