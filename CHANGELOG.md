# Changelog

## [Unreleased]

## [0.2.1] - 2026-12-24

- Compatibility: align with DeepSeek Harness 0.4.0-alpha.1 (`dsh-v0.4.0-alpha.1`); refresh devDependencies/toolchain pins, append-only peer/engines clauses, and the five-language README verification stamps.

## [0.2.0] - 2026-12-24

### Changed

- feat(codemod): add DSH_040_* static upgrade-corridor rules
- feat(dshdev): wire init, ai-taste, clinic, score, and codemod subcommands

## [0.1.3] - 2026-12-23

- Maintenance release: sync the latest repository state, metadata and documentation.

## [0.1.2] - 2026-12-21

### Changed

- Renamed the npm package from `@perrylink/dshdev` to the unscoped name `dsh-plugin-devtools`.
- No CLI behavior changes.

## [0.1.1] - 2026-12-21

### Changed

- Publish the npm package under the scoped name `@perrylink/dshdev`; the unscoped `dshdev` name is rejected by npm as too similar to the existing `dsh-dev` package.
- No CLI behavior changes.

## [0.1.0] - 2026-12-21

### Added

- Initial public prototype of the `dshdev` developer CLI.
- `preflight` / `ready`: basic `package.json`, bundle patch, engines, description length, install-script and `binding.gyp` checks.
- `migrations` and `tools`: legacy package to subcommand mapping.
- Zero-dependency ESM package with `node --test` coverage.

### Known limitations

- `init`, `clinic`, `score` and `codemod` are not implemented yet and exit with code 2.
