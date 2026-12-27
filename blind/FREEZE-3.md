# Blind test 3: freeze

The tool and the harness as they run, frozen before the pre-registration (tag `blind-3-freeze`).

| Tool | Version |
|---|---|
| aequivia | command line built from aequivia-live commit 30fcade2672fe35a80fcbd04fcba78abdf09804e, SHA-256 a9a40934c1ce9b735255b7ecd008505a8c3783e512f178b4178a68c9eab16eaf |

Harness files (SHA-256):

    10acfab23e2f6d3d3250aae6f793327362fcf375e578c9397291076de654de3c  src/blind/run-salad.ts
    1d602580c9db24c427294d439a8db1bd29931a985aee4fe55ff38cb08b949d09  src/blind/salad.ts
    ea4aeaa12306e9d7349bf65b3999e93b0dca77b17a1c3c327ad1874a62a330aa  src/replay/replay-proxy.ts
    8104c9832249a93335bd28581a8df77303813d7c002b13016c436ae3496e32ca  src/replay/tnetstring.ts
    c326185a2873c08a791d273d51658432fdd65d922460a6018b0ef1061b377f67  src/blind/bad.ts
    2d6fd0b912fa0e211ff08161e5e24243728c2e003618800e3624dde015ac0c60  package-lock.json
    3ad407b2c79400b295845e7913ce4c0c7368276714788eda28de3c8951997b91  blind/blind-3-salad.json
    2af7fb755c7eef6f2bcea8701983e21af8e76d5e268a95a536ba10d61ed19f2f  blind/HANDLER-INSTRUCTIONS-3.md

Chromium for matching findings to labels: the benchmark's own Playwright (package-lock.json above).
