# Blind test 2: the handler's instructions

The handler was a separate Claude agent, started with only the instructions below, no tool's code and
no other context. Its log (HANDLER-LOG.md) and its outputs are published with the result. The team saw
only its reports, which contained hashes, counts, file formats and field names.

## Task 0 (17 Dec 2026): does the set cover 1.3.2 and 2.4.3? Counts only

Clone https://github.com/GSA/baselinealignment into the handler's folder outside the repository;
record the commit and a SHA-256 manifest of every file; from the machine-readable index (or the
metadata it is generated from) count the test cases mapped to WCAG 2.0 SC 1.3.2 and 2.4.3 by expected
result, and the totals; confirm the licence. Do not open any HTML test or sample page. Report no file
name, path below the repository root, test-case ID or name, page title, element, description, or any
statement about which case passes or fails; no index rows.

Result: commit b3da9104ab949808d7c082e701a22f7e2bb696fc; manifest SHA-256
f207630475aee8b3adc20a4e4e041e54cd42b676b5e8d4159abade4378c17c18 (1002 files); CC0 / US public
domain; no 1.3.2 and no 2.4.3 cases; 147 cases (50 PASS, 70 FAIL, 27 DNA).

## Task 1 (17 Dec 2026): write the answer key in the registered schema

Verify the clone against the manifest. From each case's own metadata write key.csv with exactly the
columns `case_id,sample_file,criterion,expected,standard` (criterion: the WCAG SC number d.d.d, or
"508" for a Section 508 case; expected: PASS, FAIL or DNA as the case states; standard: WCAG or 508),
RFC 4180, sorted by case_id. Hash it. Write a step-by-step log with no case content. Do not open the
HTML pages except to confirm a sample file exists, do not run any checker, write only in the handler's
folder. Report only the manifest check, the key's SHA-256 and counts, sample-file counts and
extensions, and the script's hash; no case ID, file name, path, criterion tied to a case, or the set
of criterion numbers.

Result: manifest re-verified; key.csv 147 rows (WCAG 48 PASS / 67 FAIL / 21 DNA; 508 2 / 3 / 6); 136
distinct sample files, all .html, none unresolved, none needing server-side processing; 29 expected
values written as "Pass"/"Fail" normalised to PASS/FAIL (logged).

## Follow-up (17 Dec 2026): 23 vs 21 criteria, content-free

Task 0 reported 23 distinct WCAG numbers; key.csv has 21. Asked to explain without naming any: a loose,
unanchored pattern in task 0 also matched 2 Section 508 provision numbers in 5 of the 11 Section 508
rows' references. Every WCAG row has exactly one number under every pattern, matching key.csv. key.csv
unchanged (SHA-256 168bfe1c8ee6aa09e609310b33f11546aafe47f40f59e2ad9aa654b10d2d8927). The correct count
is 21 WCAG criteria.
