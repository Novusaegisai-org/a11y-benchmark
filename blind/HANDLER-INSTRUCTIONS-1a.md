# Blind test 1a: the handler's instructions

The handler was a separate Claude agent, started with only the instructions below, no tool's code and
no other context. It was given two tasks; its log (HANDLER-LOG.md) and its outputs are published with
the result. The team saw only its two reports, which contained hashes, counts and file formats.

## Task 1 (13 Dec 2026): acquire, hash and transcribe

Acquire the W3C WAI "Before and After Demonstration" (BAD), store it privately, transcribe its
documented issues into a machine-readable key, and report back only hashes, counts and formats.
Rules: write only inside the handler's folder; do not open anything belonging to the tool vendor; do
not run any accessibility checker; do not modify any downloaded file (the W3C licence forbids modified
versions); report no content (no page text, issue descriptions, criterion numbers, element names).
Steps: download the official zip and hash it; unzip without modification and hash every file into a
manifest; identify the 5 page pairs and whether pages need server-side processing or carry inline
annotations; transcribe every documented issue into key.csv with the columns
issue_id,page,criterion,before_file,after_file,annotation_ref,description, one row per issue and per
success criterion BAD itself states, writing "unmapped" where BAD states none and never inferring one;
hash the key; write a log of every step and decision.

## Task 2 (13 Dec 2026): describe one file's format

For report-results.csv (BAD's per-page conformance results, which the handler also extracted), report
only its column names, each column's type and value domain (literal values only for small verdict
vocabularies), its coverage as counts, how form-submitted states appear, and whether it can be joined
to key.csv, all in content-free terms. Change no file.
