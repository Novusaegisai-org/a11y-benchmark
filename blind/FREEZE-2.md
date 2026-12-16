# Blind test 2: freeze record

Frozen on 2026-12-17 for blind test 2 (US GSA ICT Testing Baseline Alignment, a general blind test:
it has no 1.3.2 or 2.4.3 cases, so it does not measure the fixes made after blind test 1a). Nothing
below changes until the result is published, except under PREREGISTRATION-2.md, and every such change
is logged there.

## Tools (frozen at the owner's approval of G0, 2026-12-17; the versions of blind test 1a)

| Package | Version |
|---|---|
| axe-core | 4.14.1 |
| @axe-core/playwright | 4.14.1 |
| @siteimprove/alfa-rules, @siteimprove/alfa-act | 0.121.0 |
| @siteimprove/alfa-playwright | 0.84.5 |
| accessibility-checker-engine (IBM Equal Access) | 4.0.35 |
| pa11y | 10.0.0 |
| aequivia | 0.6.2 |
| playwright, playwright-core | 1.62.1 |

The run checks every one of these against blind/blind-2-gsa.json before it starts, and stops if any
differs, as it does for the answer key's hash and every file of the clone against the handler's manifest.

## Harness (SHA-256 of each file at the freeze)

    2e54620de0c92de6c2c8731b8e493685123d133f16161b530055cafc1a9f8b5f  src/blind/gsa.ts
    6e9272cad897558967cb1429dc3918d6fd21f42f8f0928d33f8a63626c764c21  src/blind/run-gsa.ts
    c326185a2873c08a791d273d51658432fdd65d922460a6018b0ef1061b377f67  src/blind/bad.ts
    7b3f60eaebedd0e2cea6088753765d6dfc83df07e73e1940b4efebf530ea02f9  src/blind/run-bad.ts
    845cfbc3e1c25420436c253c6493e4d6ca43d0292988cc8d3fb10adfa1538e98  src/cases.ts
    e8ed5ae46b5104c8cc372f64025ee1e39759f10046f600ee9b6f3c37ff672740  src/score.ts
    d73eccf919d0d77be5cccdf800bab447fcb18bcc6e7f3577f7b90a248eb862e6  src/model.ts
    67a733eaa04f8e1bb3e66b7bff3b1d49c7821915856dd1f1a1fc419abc2f860c  src/tools/aequivia.ts
    a8b03cb867ee690c5a155911bd069f0fc2a238a963ad07a6a6f97b842c38b563  src/tools/alfa.ts
    e411d2c23b55a19c46cd0d695bfbb3a63924227ab4961cf4c22471de9ed27fa1  src/tools/axe.ts
    3bf4e6400cdbc828faf6c00ee853dccbfab2dc0216a7de3bad2052fdf64171ec  src/tools/ibm.ts
    5523049c9c6e736799e41d886e52b5d3ee9c8566c1c3c7422d88d98ec3310301  src/tools/index.ts
    dacc53bbf5301fe377a021f7b969dc14c8c3861bba1719e22056a43e415712de  src/tools/pa11y.ts
    2d6fd0b912fa0e211ff08161e5e24243728c2e003618800e3624dde015ac0c60  package-lock.json

The git tag `blind-2-freeze` points at the commit that adds this file.
