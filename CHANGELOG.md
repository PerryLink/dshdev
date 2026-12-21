# Changelog

## [0.1.0] - 2026-12-21

### Added

- Initial public prototype of the `dshdev` developer CLI.
- `preflight` / `ready`: basic `package.json`, bundle patch, engines, description length, install-script and `binding.gyp` checks.
- `migrations` and `tools`: legacy package to subcommand mapping.
- Zero-dependency ESM package with `node --test` coverage.

### Known limitations

- `init`, `clinic`, `score` and `codemod` are not implemented yet and exit with code 2.
