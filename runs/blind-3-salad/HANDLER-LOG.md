# Blind test 3 (SALAD reflow): handler log

Handler: a separate Claude agent, following blind/HANDLER-INSTRUCTIONS-3.md. Times are IST (+05:30), 27 Dec 2026.

## Steps
1. 16:57:03: created the empty folder ~/blind-3-handler/ (outside both repositories) and copied Ground_Truth.zip,
   Subject_Caches.zip and Appendix.pdf into it unchanged from ~/Project/aequivia-research/reflow/salad-download/.
   Unpacked them with `unzip -q Ground_Truth.zip -d gt` and `unzip -q Subject_Caches.zip -d caches`, and ran
   `pdftotext -layout Appendix.pdf appendix.txt`. Nothing was run from inside the unpacked data.
2. Hash checks (sha256sum, compared with blind/blind-3-salad.json). All four matched:
   - Ground_Truth.zip   94474d8971d1e0a15dec21f2198b363dd9bff176bc5c5eaa8642484b93c82a74
   - Subject_Caches.zip 21d74e3f7476281149e114e4b7ecc04a300486b562f44ffd2e92a0971eff0742
   - Appendix.pdf       e9d9596d107f8470a1fed135f53652d65971f60cd20a6c2661ff137d96d31608
   - aequivia-30fcade.mjs a9a40934c1ce9b735255b7ecd008505a8c3783e512f178b4178a68c9eab16eaf
3. `git checkout blind-3-prereg` in ~/Project/a11y-benchmark (HEAD 7448571c770bbb54c7be3a303540499c98f4cf59, detached).
4. 16:57:19: ran ONCE:
   `npm run blind-salad -- --data ~/blind-3-handler --registration blind/blind-3-salad.json --cli ~/Project/aequivia-live/.claude/backups/aequivia-30fcade.mjs --label blind-3-salad`
   It finished at 16:58:48 (about 1.5 minutes), exit code 0. The run's own hash checks did not stop it.

## Final printed lines
```
61 pages, 0 scans completed; replay 0 answered, 0 not recorded
primary (reflow-content-lost): RAFs detected 0/559 (200 unresolved); findings holding an RAF 0/0
page level: both 0, neither 19, flagged with no RAF 0, RAF not flagged 42
saved runs/blind-3-salad/result.json
```

## What went wrong
No scan completed: runs/blind-3-salad/raw/ is empty and the replay answered no requests. The harness
(src/blind/run-salad.ts) ignores the CLI's exit errors, so the cause was not recorded. After the run, the
handler ran only `node aequivia-30fcade.mjs --version` and `scan --help` (no subject data, no scan). Both fail at once:

    Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'playwright' imported from
    /home/novus/Project/aequivia-live/.claude/backups/aequivia-30fcade.mjs

So the frozen CLI cannot find its `playwright` dependency from where it is stored, and every scan crashed
before it loaded a page. The totals above therefore measure no Aequivia output. They are not a result of the
reflow check. Under the protocol the run was not repeated, and nothing was edited.

Afterwards: `git checkout main` in ~/Project/a11y-benchmark. Nothing was committed, pushed, branched or tagged.
