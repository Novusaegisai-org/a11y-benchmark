# Handler log: BAD (W3C WAI Before and After Demonstration), blind-1

Handler: automated agent acting as the sole party with sight of the material.
Date: 2026-12-13 (UTC, approx. 11:18-11:25).
Working directory: ~/aeq-blind/blind-1/bad/ (nothing written elsewhere, except one
temporary file noted under "Rule deviations").

## Step A: acquisition

1. Fetched the BAD landing page https://www.w3.org/WAI/demos/bad/ and searched it for a zip link.
   It links one archive, relative href `bad.zip`. A copy of the landing page as fetched is kept at
   `landing-page.html` (SHA-256 2fcae716bdff85d6e316aa2880c3632fc56a3f91340dc7056ad34081faf32c47).
2. Downloaded https://www.w3.org/WAI/demos/bad/bad.zip with curl (following redirects; none occurred,
   HTTP/2 200) to `download/bad.zip`. Response headers saved in `download-headers.txt`
   (content-length 590387, last-modified Mon, 20 Feb 2012 20:41:54 GMT, etag "90233-4b96b531ea880").
3. bad.zip: 590387 bytes,
   SHA-256 `fd538ed4a594eb397fd99e75ab25744d1419fceece961bbfe0bcee9785123216`.

## Step B: extraction and manifest

1. `unzip -q download/bad.zip -d source` (no options that alter content). Archive has 141 entries:
   130 files + 11 directories. source/ holds 130 files, 1,980,164 bytes total (matches the
   archive's own uncompressed total).
2. `source-manifest.sha256`: sha256sum output for all 130 files, paths relative to source/,
   sorted in C locale. SHA-256 of the manifest:
   `20369e95293e4b42a53731700e787a35af41cbd885dc277876a6a982b0899027`.
3. `sha256sum -c` against the manifest passed after all later steps (no file under source/ was
   modified). No file under source/ was ever written to after extraction.

## Step C: page pairs, server-side processing, annotations

- Five page pairs, named as the demo names them: home, news, tickets, survey, template.
  Inaccessible: `before/<page>.html`; accessible: `after/<page>.html`.
- The survey pair additionally exists as `before/survey.php` / `after/survey.php`. The static
  `survey.html` files render without a server; their form posts to `survey.php`, which needs PHP
  to produce the submitted-form states (error / confirmation). So: 0 of the 5 primary pages need
  server-side processing to render; the survey form-submission states (2 PHP files, one per side)
  do.
- Annotations are NOT inline in the plain pages. They live in separate files:
  `before/annotated/*.html` (+ `before/annotated/survey.php`) and `after/annotated/*`. The plain
  pages only carry a link to their annotated twin. Neither `js/annotations.js` nor annotation
  markup is loaded by the plain pages (verified by grep of script tags and annotation ids).
- Note for the evaluation: every plain page (before and after) contains the demo's own
  navigation wrapper (a header block and footer block styled by `css/meta.css`) in the same file
  as the demo page content. This is demo chrome, not annotation, and a checker scanning the
  file will see it.
- Conformance report pages also exist (`before/reports/*.html`, `after/reports/*.html`); these are
  separate files, one per page per side.

## Step D: transcription to key.csv

Source used: the numbered "Note NN" annotations in `before/annotated/<page>.html` (div ids
`annot_NN`). Each note has a title (h3, "Note NN: <title>") and a definition list whose `dt`
entries name the WCAG reference(s) for that note. Parsing was done by a script
(`scripts/extract.py`, `scripts/build_key.py`) using Python's html.parser, run with `python3 -I`
from outside source/; output was then counted and spot-checked by hand.

Decisions:
1. Issue unit = one annotation note on a before page. issue_id = `<page>-<NN>` using the demo's
   own note number.
2. description = the note's title text after "Note NN: ", whitespace-normalised, verbatim
   otherwise. All are 20 words or fewer.
3. criterion: every `dt` entry that states a three-part number (x.y.z), whether labelled
   "Success Criterion", "Success Criteria", "Success criteria", or "Success Criteria - ", gives
   one row, using the number exactly as written. No numbers were inferred.
4. `dt` entries that reference a WCAG *Guideline* (two-part number, x.y) are not success
   criteria, so they produce no row in key.csv. To keep them, they are recorded in a
   supplementary file `key-guideline-refs.csv` (9 references; SHA-256
   bc2483bc25644b0ec135b017a37541d5ae5a82e52ceb3ff655ad512fb2406e6b).
5. Notes whose only references are Guidelines (2 notes: news-08 and template-04) get a single
   row with criterion `unmapped`.
6. Survey: `before/annotated/survey.php` repeats notes 01-07 of `before/annotated/survey.html`
   identically (titles and references compared programmatically) and adds notes 08-10, which
   document the submitted-form states. Notes 01-07 are transcribed once, from the .html, with
   before/after files `before/survey.html` / `after/survey.html`. Notes 08-10 are transcribed from
   the .php with before/after files `before/survey.php` / `after/survey.php` and
   annotation_ref `before/annotated/survey.php#annot_NN`.
7. annotation_ref = `<annotated file relative to source/>#annot_NN`.
8. The after-side annotated pages document the repairs, not issues; they were not transcribed.

Result: key.csv has 73 data rows (+ header), 48 distinct issue_ids, 2 rows `unmapped`.
Per page (issues): home 10, news 10, tickets 8, survey 10 (7 static + 3 PHP-state),
template 10.

Ambiguities found in the source (transcribed as stated, not corrected):
- Two `dt` entries state an SC number whose stated name belongs to a different SC (per BAD's own
  SC-name table in its report pages): one in tickets-01, one in template-03. The number was
  transcribed as written. Evaluators may wish to treat these two rows as doubtful.
- One `dt` in `before/annotated/survey.php` (note 10) begins with a typo ("uccess Criterion");
  the number is clear and was transcribed. One other `dt` there (note 08) links to the quickref
  root without an anchor; the number is clear.
- The `dt` labels are inconsistent (Criterion / Criteria / criteria, some with an extra " - ");
  treated as equivalent.
- Cross-check against the before reports: 3 issue rows name an SC that the corresponding
  before-page report marks as passing (tickets-04 for one of its SCs; survey-08 and survey-10,
  which document the PHP submitted states that the report apparently does not cover). Conversely
  the reports mark many more SCs as failing per page (137 fail verdicts across the 5 before
  reports) than the annotations cover; 94 page/SC fail verdicts have no annotation row. All 5
  after reports mark 0 failures.
- Report verdicts are recorded, for reference only, in `report-results.csv` (side, page,
  criterion, result, report_file; 610 rows = 10 reports x 61 SCs; SHA-256
  fbc7c15149ca8ff243cc5ae124c4ec75bc4dea5e524ecc7b32e7f0d32b536d31). They are page-level
  verdicts, not issue instances, and are not part of key.csv.

## Step E

key.csv SHA-256: `0efe3b53846272a7e9b92ad1404ff2704601adadbff00bdab525a4e2a6e98af0`
(UTF-8, actually pure ASCII; LF line endings; RFC 4180 quoting where needed).
Columns: issue_id,page,criterion,before_file,after_file,annotation_ref,description

## Files in this directory

- download/bad.zip, download-headers.txt, landing-page.html
- source/ (unmodified extraction), source-manifest.sha256
- key.csv, key-guideline-refs.csv, report-results.csv
- scripts/: extract.py (73a243b9...), dump.py (e261c1b2...), build_key.py (77946dec...),
  report_results.py (564ffd35...) - full hashes can be recomputed; scripts were run with
  `python3 -I` and never from inside source/.
- HANDLER-LOG.md (this file)

## Rule deviations

- The landing page was first saved to /tmp/bad-index.html (outside the permitted directory), then
  copied into this directory and the /tmp copy deleted. No other writes outside this directory.
- Nothing under ~/Project/ was opened, read or listed.
- No accessibility checker was run on any page. No downloaded file was modified.
