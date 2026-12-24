# dshdev

Zero-dependency developer CLI for DeepSeek Harness (DSH) plugins — the single entry point being built to replace the legacy developer tool suite (`dsh-plugin-start`, `dsh-plugin-ready`, `dsh-plugin-tools`, `dsh-scaffold`, `dsh-score`, `dsh-clinic`, `dsh-codemod`).

> Community tool, not affiliated with DeepSeek.

<!-- automd:npm-downloads -->
> npm total downloads: **307** (2026-12-21 to 2026-12-21, [official API](https://api.npmjs.org/downloads/point/2026-12-21:2026-12-21/dsh-plugin-devtools); raw npm count incl. CI/mirrors/bots)
<!-- /automd:npm-downloads -->

## Status (0.2.0)

Early prototype. The binary and repository are named `dshdev`; the npm package is published as `dsh-plugin-devtools` (the unscoped name `dshdev` collides with the existing `dsh-dev` package under npm's punctuation-normalized naming rule).

npm: https://www.npmjs.com/package/dsh-plugin-devtools

| Command | Status |
| :--- | :--- |
| `dshdev preflight <dir>` (`ready`) | Implemented: basic `package.json`, bundle patch, engines, description length, lifecycle scripts and `binding.gyp` checks |
| `dshdev migrations [--json]` | Implemented: legacy package to subcommand map |
| `dshdev tools [--json]` | Implemented: prints the consolidation map |
| `dshdev init` | Not implemented yet (exit code 2) |
| `dshdev clinic` | Not implemented yet (exit code 2) |
| `dshdev score` | Not implemented yet (exit code 2) |
| `dshdev codemod` | Not implemented yet (exit code 2) |

## Install

```sh
npx dsh-plugin-devtools --help
npm install -g dsh-plugin-devtools
```

## Usage

```sh
dshdev preflight <plugin-dir> [--json] [--dry-run]
dshdev migrations [--json]
dshdev tools [--json]
dshdev --version
```

## Legacy Migration Map

| Legacy Package | Target Command | Role | Status |
| :--- | :--- | :--- | :--- |
| `dsh-plugin-start` | `dshdev init` | Minimal DSH plugin skeleton | Planned |
| `dsh-plugin-ready` | `dshdev preflight` | Format 1 and supply-chain preflight | Available (basic checks) |
| `dsh-plugin-tools` | `dshdev tools` | Toolchain diagnostics | Mapping only |
| `dsh-scaffold` | `dshdev init --with-seams` | Provider seam and gate templates | Planned |
| `dsh-score` | `dshdev score` | Multi-dimensional plugin quality scoring | Planned |
| `dsh-clinic` | `dshdev clinic` | Static and headless sandbox smoke detector | Planned |
| `dsh-codemod` | `dshdev codemod` | Peer and host upgrade corridor scanner | Planned |

## Verification

```sh
node --test tests/*.test.mjs
```

## License

Apache-2.0
