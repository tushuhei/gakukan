# Project Rules

## Language Policy

- Write all documentation, source code comments, CLI help text, progress logs, error messages, and package metadata in **English** by default.
- Japanese text is used only where required as example sentences, test fixtures, kanji tables/data, or explicitly localized files (such as `README.ja.md` and the Japanese demo UI).

## Bilingual README Synchronization

- `README.md` (English) and `README.ja.md` (Japanese) must stay strictly in sync.
- Whenever you modify either `README.md` or `README.ja.md`, you **must** update the counterpart in the same commit/PR and verify that there are no discrepancies in:
  - Section structure and headings
  - Project tree and file paths
  - CLI usage, options, defaults, and environment variables
  - Library API signatures, exports, and code examples
  - Level definitions, limitations, and license/source notes

## Verification Before PR

Before committing or opening a pull request, run:

```sh
npm run typecheck
npm test
npm run build
```
