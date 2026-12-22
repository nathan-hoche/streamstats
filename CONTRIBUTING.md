# Contributing to StreamStats

Thanks for your interest in contributing! StreamStats is an unofficial, non-commercial fan project. Contributions of all sizes are welcome — bug reports, translations, UI ideas, documentation fixes and code improvements.

By participating, you agree to follow our [Code of Conduct](./CODE_OF_CONDUCT.md). For security issues, please follow [SECURITY.md](./SECURITY.md) instead of opening a public issue.

## Ground rules

- **Never share personal listening data.** Do not commit raw Spotify exports, `data/generated/`, screenshots or logs containing real listening history, IP addresses, countries, account details or tokens. Use the committed mock dataset or synthetic fixtures for tests, examples and screenshots.
- **Keep it unofficial.** Do not add Spotify/Deezer logos, imply endorsement, or remove the footer credits/disclaimer.
- **Respect artwork and third-party terms.** Do not add bulk artwork downloads, scrapers, rehosted album covers/artist photos, or bundled image files from Spotify/Deezer. Artwork should remain lazily resolved or linked from the providers.
- **No secrets.** Never commit API keys, tokens, `.env` files or credentials. This project should not require any for its core functionality.
- **Language parity.** The UI supports English and French; update both dictionaries in `src/i18n/translations.ts` for user-facing strings.

## Local development

Requirements: **Node 22+** and **Git**.

```bash
git clone https://github.com/nathan-hoche/streamstats.git
cd streamstats
npm install
npm run dev
```

The default demo dataset in `public/data/` is simulated listening history over real music metadata. No personal export is needed to work on the app.

### Using your own export locally

If you want to test with a real export, follow the [Get started section](./README.md#get-started). Raw exports belong only in the gitignored `data/` folder and sanitized output goes to gitignored `data/generated/`; neither should ever appear in a commit or PR.

### Useful scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm test` | Run unit tests with the Node test runner |
| `npm run test:e2e` | Build the site and run Playwright browser smoke tests |
| `npm run build` | Validate data, type-check and build the static site |
| `npm run validate:data` | Run schema + privacy checks on generated data |
| `npm run generate:mock` | Regenerate the deterministic demo dataset |
| `npm run fetch:mock-catalog` | Optional: refresh the real-music metadata snapshot from Deezer |
| `npm run build:data -- "<folder>"` | Build sanitized aggregates from a local Spotify export |
| `npm run enrich:images` | Optional: prefetch cached highlight artwork |

## Before opening a pull request

1. Create a focused branch from `main` (e.g. `fix/mobile-heatmap`, `feat/playlist-filter`).
2. Make your changes and keep commits reasonably scoped. Conventional commit messages (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`) are appreciated but not mandatory.
3. Run the checks locally:

   ```bash
   npm test
   npm run validate:data
   npm run build
   ```

   CI runs the same checks on every pull request. `npm run build` includes TypeScript checking and a data privacy guard.

4. If you changed mock data generation or committed mock files intentionally, explain why in the PR. Otherwise, keep `public/data/` unchanged.
5. Fill out the pull request template, including screenshots from the mock dataset when changing the UI.
6. Link any related issue and describe what you tested (browser/device, mock data vs local export).

## Good first contributions

- Improve EN/FR translations or wording.
- Fix responsive/accessibility issues on mobile/desktop.
- Improve documentation or add small unit/smoke tests.
- Polish charts, tables and keyboard navigation.
- Add support for edge cases in the Spotify export parser (while using synthetic test data).

## Reporting bugs & requesting features

Use the issue templates on GitHub. Include reproduction steps, expected vs actual behavior and browser/OS details. **Do not attach raw Spotify exports or personal screenshots** — a small synthetic JSON snippet or description is enough.

## License

By contributing, you agree that your code contributions are licensed under the repository's [MIT License](./LICENSE). Third-party artwork, names, trademarks and APIs are not covered by that license.
