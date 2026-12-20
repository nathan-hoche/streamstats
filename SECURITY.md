# Security Policy

## Supported versions

StreamStats is a static client-side project deployed from the `main` branch. Only the latest version on `main` receives security fixes.

## Reporting a vulnerability

Please **do not open a public issue** for security vulnerabilities.

Report them privately through GitHub's Security Advisories:

- [Report a vulnerability](https://github.com/nathan-hoche/streamstats/security/advisories/new)

Please include:

- A description of the issue and its potential impact
- Steps to reproduce or a proof of concept
- Affected browser/OS or environment details
- Any suggested fix (optional)

Do not include raw Spotify exports, personal listening history, IP addresses, tokens, or other sensitive data in your report. Use synthetic examples where possible.

This is a small, non-commercial volunteer project, so responses are best-effort. We will acknowledge reports when possible and coordinate disclosure once a fix is available.

## Scope

- **In scope:** code in this repository, the static site, browser-side import/aggregation, data validation, and the GitHub Pages deployment workflow.
- **Out of scope:** vulnerabilities or policy issues in Spotify, Deezer, or other third-party services/APIs; issues requiring access to a contributor's local machine or private export; social engineering.

Note that third-party artwork and metadata are loaded from the providers' public CDNs/APIs and are subject to their own terms and security practices. Never commit secrets, `.env` files, or personal Spotify data.
