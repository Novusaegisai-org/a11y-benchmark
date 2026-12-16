# Blind test 2 — handler log (answer key)

Handler: a Claude agent acting as handler. Date: 2026-12-17 (local). Python 3.14.8.
This log contains no case content (no case IDs, file names, paths below the repository root, criteria per case or page text).

## Rules followed

- Wrote only inside `~/aeq-blind/blind-2/`. Did not modify the clone (`git status --porcelain` empty before and after; manifest re-hashed after).
- Ran no accessibility checker. Opened no HTML test or sample page; sample files were only checked with `os.path.isfile`.
- Did not open anything in `~/Project/`.

## Step 1 — manifest check

Inputs: clone `~/aeq-blind/blind-2/gsa-baseline/` (HEAD `b3da9104ab949808d7c082e701a22f7e2bb696fc`, confirmed with `git rev-parse HEAD`), manifest `~/aeq-blind/blind-2/gsa-baseline.manifest.sha256`.

Recomputed the manifest the same way it was made (format inferred from the existing manifest: `./`-relative paths, `.git/` excluded, locale sort order):

```
cd ~/aeq-blind/blind-2/gsa-baseline
find . -type f -not -path './.git/*' -print0 | sort -z | xargs -0 sha256sum > ../manifest-recheck.sha256
cd .. && sha256sum manifest-recheck.sha256
cmp manifest-recheck.sha256 gsa-baseline.manifest.sha256
```

Result: `f207630475aee8b3adc20a4e4e041e54cd42b676b5e8d4159abade4378c17c18` = registered value; `cmp` reports the files identical. PASS.
(A first attempt that wrote the recheck file to `/tmp` was blocked by the permission system, as it is outside the allowed directory; it was rerun writing inside `blind-2/`. The recheck file `manifest-recheck.sha256` is kept.)
Repeated after generating key.csv (piped straight to `sha256sum`): same value.

## Step 2 — key.csv

Source: YAML front matter of every file in `testcases/` (147 Markdown files, all with front matter, all `layout: testcase`). This is the same source counted earlier with `scripts/count.py` (sha256 `40c4cb183a83619d68799232ad8507df82f2d69e52cdfccfcdca76839c629f7a`, rerun unchanged to confirm field names and totals).

Before writing the script, only value *shapes* were inspected (letters/digits masked with `sed`), not values: field names, the form of the sample URL (all root-relative, three segments, first segment the test-files directory), the form of the standard reference (all WCAG refs are a single `d.d.d`), the form of the result field, absence of CR characters, and tcid uniqueness (no duplicates).

Script: `~/aeq-blind/blind-2/scripts/make_key.py`, sha256 `9665b9530b47acffb9bde87742760091115422626daf25627e506a468a9e1299`.

```
cd ~/aeq-blind/blind-2
python3 -I scripts/make_key.py "$PWD/gsa-baseline" "$PWD/key.csv"
```

Mapping and decisions:
- `case_id` = front matter `tcid` (the repository's test case ID field).
- `sample_file` = front matter `sample`; scheme/host and the site baseurl would be stripped if present (none were), query/fragment removed, leading `/` removed, resolved against the repository root; accepted only if it stays inside the clone and is an existing regular file. Otherwise empty and counted. Unresolved: 0.
- `criterion` = for `standard: WCAG`, the single `d.d.d` found in `standard-ref` (script counts any case with not exactly one; count 0). For `standard: '508'`, the literal `508`.
- `expected` = `result`, upper-cased. Decision: 29 cases write the result in title case (`Pass`/`Fail`); they were normalised to `PASS`/`FAIL`, the only spellings allowed by the column spec. No other value occurs.
- `standard` = `WCAG` or `508` (quotes stripped).
- Sorted by `case_id` (Python string order, code point), RFC 4180 via Python `csv.writer` (minimal quoting), LF line endings, final newline. Checked: 148 lines (header + 147), no CR, last byte LF.

## Step 3 — hash

```
sha256sum key.csv
```
`168bfe1c8ee6aa09e609310b33f11546aafe47f40f59e2ad9aa654b10d2d8927`

## Aggregate results (as printed by the script)

- Rows: 147.
- standard × expected: WCAG PASS 48, WCAG FAIL 67, WCAG DNA 21; 508 PASS 2, 508 FAIL 3, 508 DNA 6.
- Distinct WCAG criteria: 21.
- Distinct sample files: 136; rows that share a sample file with another row: 17.
- Unresolved sample_file: 0. Sample file extensions: all `.html` (none `.htm` or other; none needing server-side processing by extension).

## Files written

- `~/aeq-blind/blind-2/manifest-recheck.sha256`
- `~/aeq-blind/blind-2/scripts/make_key.py`
- `~/aeq-blind/blind-2/key.csv`
- `~/aeq-blind/blind-2/HANDLER-LOG.md`

## Follow-up — 23 vs 21 distinct criteria (coordinator query)

Question: the earlier count gave 23 distinct three-part numbers; key.csv has 21 distinct WCAG criteria. Checked with two inline `python3 -I -` heredoc scripts (read-only; parse front matter the same way as `make_key.py`, print counts only; no file written):
1. For each front matter field (`standard-ref`, `standard-ref-url`, `title`, `descr`, `result-descr`), split by standard, counted distinct numbers under three patterns: word-bounded `\b\d\.\d\.\d+\b`, the anchored pattern used in `make_key.py`, and an unanchored `\d+\.\d+\.\d+`.
2. Union of unanchored matches over all `standard-ref` values; overlap between WCAG and 508 sets; re-check of every WCAG key row against the unanchored pattern.

Findings (counts only):
- WCAG `standard-ref`: 21 distinct under all three patterns. No other field contains any such number for WCAG cases.
- 508 `standard-ref`: 0 under the word-bounded and anchored patterns, but 2 distinct numbers under the unanchored pattern (the Section 508 provision numbers themselves, first segment of three digits, found in 5 of the 11 508 rows; the same 2 also appear in their `standard-ref-url`). Overlap with the WCAG set: 0.
- Union over all references with the unanchored pattern: 23 = 21 + 2. So the difference comes from the regex: the earlier figure of 23 counted three-part numbers in all references, including 2 that appear only in the reference text of 508 rows and are not WCAG success criteria.
- Every WCAG row has exactly one number under the unanchored pattern too, and it equals key.csv's criterion: 0 mismatches. No key row is wrong, and no file was changed except this log. key.csv SHA-256 is still `168bfe1c8ee6aa09e609310b33f11546aafe47f40f59e2ad9aa654b10d2d8927`.
