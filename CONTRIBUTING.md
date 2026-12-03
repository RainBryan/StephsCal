# Contributing to StephsCal

Thanks for helping. Bug reports, ideas and pull requests are all welcome. Please follow our [code of conduct](CODE_OF_CONDUCT.md).

## Setup

See "Building from source" in the [README](README.md), then:

```bash
npm test                 # frontend unit tests
npm run typecheck
cd src-tauri && cargo clippy --all-targets && cargo test
```

Please make sure all of these pass before opening a pull request.

## Guidelines

- Read [CLAUDE.md](CLAUDE.md) for the architecture and project rules.
- **Never include real personal data** (calendar links, calendar IDs, event names, addresses, emails) in code, tests, screenshots or issues. Use made-up sample data.
- Keep logic in small, pure, tested functions where possible.
- Changing the settings format? Bump `SETTINGS_VERSION` and add a migration with tests.
- New or changed text goes through `t()` and into all nine translation catalogs in `src/i18n/` (`npm test` checks). Keep it short, in sentence case, with US spelling.
- Changed how something looks? Check it in the preview (`npm run dev`, then http://localhost:1420/preview.html) and retake the README screenshots with `scripts/capture-screenshots.ps1`.
- One focused change per pull request, with a short description of what and why.

## Reporting bugs

Include your Windows version (Settings → System → About), StephsCal version, whether widgets are behind the icons or floating, and whether you use a live-wallpaper app such as Wallpaper Engine or Lively.
