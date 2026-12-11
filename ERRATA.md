# Errata

Corrections to published results, newest first. Each names the release corrected, what changed,
why, and who raised it.

## 2026-12-act-v0.1, erratum 1 (12 December 2026)

**What changed.** Aequivia's barriers from its own probes are now counted as failures. Four
Aequivia cells change; nothing else does:

| Criterion | Before | After |
|---|---|---|
| 2.1.2 | n=7, review 9 (no rate) | TPR 100% · FDR 0% (n=9, review 7) |
| 2.4.7 | n=8, review 1 (no rate) | TPR 100% · FDR 0% (n=9) |
| 3.3.1 | TPR 0% (n=7, review 2) | TPR 20% · FDR 50% (n=9) |
| 4.1.2 | TPR 94% · FDR 17% (n=134, review 26) | TPR 94% · FDR 19% (n=135, review 25) |

**Why.** The adapter counted a barrier as a failure only when its basis was `engine-tag`, so a
barrier Aequivia determined with its own probe (`aequivia-probe`) was read as a request for review.
Aequivia's report marks the barriers it wants a person to confirm with a `confirm` question; the
adapter now reads that instead. In every Aequivia output kept here, each `aequivia-mapping` barrier
has the question and no `aequivia-probe` or `engine-tag` barrier does.

**Who raised it.** Found by the maintainers while building layer 2, where Aequivia's probe findings
on the seeded pages were all counted as review.

**How to check.** `npm run rescore -- --label 2026-12-act-v0.1 --reason "..."` from the kept raw
outputs; meta.json records the rescore.
