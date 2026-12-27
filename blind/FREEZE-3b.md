# Blind test 3b: freeze

The tool and the harness for the second attempt of blind test 3 (tag `blind-3b-freeze`).

| Tool | Version |
|---|---|
| aequivia | command line built from aequivia-live commit 30fcade2672fe35a80fcbd04fcba78abdf09804e, SHA-256 a9a40934c1ce9b735255b7ecd008505a8c3783e512f178b4178a68c9eab16eaf, run from packages/cli/dist/ |

Harness files (SHA-256):

    8987de527013b5a026155b5a9bb01c16abe4c94a671d8ca75c30527d850d9630  src/blind/run-salad.ts
    1d602580c9db24c427294d439a8db1bd29931a985aee4fe55ff38cb08b949d09  src/blind/salad.ts
    ea4aeaa12306e9d7349bf65b3999e93b0dca77b17a1c3c327ad1874a62a330aa  src/replay/replay-proxy.ts
    8104c9832249a93335bd28581a8df77303813d7c002b13016c436ae3496e32ca  src/replay/tnetstring.ts
    c326185a2873c08a791d273d51658432fdd65d922460a6018b0ef1061b377f67  src/blind/bad.ts
    2d6fd0b912fa0e211ff08161e5e24243728c2e003618800e3624dde015ac0c60  package-lock.json
    1dd5e3f139e1146469b95605f8d6a82737b9ffd4cbde9665db668dd2accd284d  blind/blind-3b-salad.json
    11aa74cf862255a7cebed4850c9be6c00b65e1464cade3f11b49b45318568242  blind/HANDLER-INSTRUCTIONS-3b.md

Changed since FREEZE-3.md: src/blind/run-salad.ts (checks the command line starts, stops when a scan
writes no report, records each matching page's load).
