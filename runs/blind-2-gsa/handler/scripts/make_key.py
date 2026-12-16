"""Blind test 2 handler: build key.csv from test case front matter.

Usage: python3 -I make_key.py <repo_root> <out_csv>
Prints only aggregate counts (no case content).
"""
import collections
import csv
import os
import re
import sys

root, out = sys.argv[1], sys.argv[2]
tcdir = os.path.join(root, "testcases")

rows = []
problems = collections.Counter()
for name in sorted(os.listdir(tcdir)):
    with open(os.path.join(tcdir, name), encoding="utf-8") as fh:
        text = fh.read()
    m = re.match(r"---\s*\n(.*?)\n---", text, re.S)
    if not m:
        problems["no_front_matter"] += 1
        continue
    fm = {}
    for line in m.group(1).splitlines():
        mm = re.match(r"^([A-Za-z0-9_-]+):\s*(.*)$", line)
        if mm:
            fm[mm.group(1)] = mm.group(2).strip().strip("\"'")
    if fm.get("layout") != "testcase":
        problems["not_testcase_layout"] += 1
        continue

    case_id = fm.get("tcid", "")
    standard = fm.get("standard", "")
    if standard not in ("WCAG", "508"):
        problems["unknown_standard"] += 1

    expected = fm.get("result", "").upper()
    if expected not in ("PASS", "FAIL", "DNA"):
        problems["unknown_result"] += 1
    if fm.get("result", "") != expected:
        problems["result_case_normalised"] += 1

    if standard == "WCAG":
        scs = set(re.findall(r"(?<![\d.])(\d\.\d\.\d+)(?![\d.])", fm.get("standard-ref", "")))
        if len(scs) != 1:
            problems["wcag_sc_count_not_1"] += 1
        criterion = sorted(scs)[0] if len(scs) == 1 else ""
    else:
        criterion = "508"

    sample = fm.get("sample", "")
    # Strip scheme/host and the site baseurl if present; resolve relative to repo root.
    sample = re.sub(r"^https?://[^/]+", "", sample)
    sample = re.sub(r"^/baselinealignment(?=/)", "", sample)
    rel = sample.split("#")[0].split("?")[0].lstrip("/")
    full = os.path.normpath(os.path.join(root, rel))
    inside = full.startswith(os.path.normpath(root) + os.sep)
    if rel and inside and os.path.isfile(full):
        sample_file = rel
    else:
        sample_file = ""
        problems["sample_unresolved"] += 1

    rows.append([case_id, sample_file, criterion, expected, standard])

rows.sort(key=lambda r: r[0])
ids = [r[0] for r in rows]
if len(set(ids)) != len(ids):
    problems["duplicate_case_id"] += 1

with open(out, "w", encoding="utf-8", newline="") as fh:
    w = csv.writer(fh, lineterminator="\n", quoting=csv.QUOTE_MINIMAL)
    w.writerow(["case_id", "sample_file", "criterion", "expected", "standard"])
    w.writerows(rows)

files = collections.Counter(r[1] for r in rows if r[1])
print("rows", len(rows))
print("by standard x expected", dict(sorted(collections.Counter((r[4], r[3]) for r in rows).items())))
print("distinct sample files", len(files))
print("rows sharing a sample file", sum(c for c in files.values() if c > 1))
print("distinct criteria (WCAG)", len({r[2] for r in rows if r[4] == "WCAG" and r[2]}))
print("sample extensions", dict(collections.Counter(os.path.splitext(f)[1].lower() for f in files)))
print("problems", dict(problems))
