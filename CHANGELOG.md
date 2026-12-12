# Changelog

## Unreleased

### Changed

- New README banner and social preview: the icon inside cyan-to-emerald rings, with four stripes. The skill itself is unchanged.

### Added

- A ring version of the logo and a LinkedIn kit in `.github/assets/linkedin/`.

## 2.1.1 - 2026-12-12

### Fixed

- A trailing space or a blank line in an option's `terms` no longer counts as an extra sentence. Before, the chat widget could say "2 more on the full page" when one more existed, and the page drew an empty line.
- Long text with no spaces, such as a long web address, now wraps instead of making the page or the summary card wider than the screen.
- A report that uses `__proto__` as a name is refused, because the page and the summary card could read it differently.
- A date grid in which no option has a `cell` now gets a build warning, and required text that is only spaces is reported as missing.
- When the output cannot be written, the build prints one plain message instead of a stack trace.

### Release snapshot

- Reference screenshots of the built sample report: [desktop](docs/builds/v2.1.1/screenshot-desktop.png), [mobile](docs/builds/v2.1.1/screenshot-mobile.png).

## 2.1.0 - 2026-12-12

First public release. Earlier versions were private.

### Added

- A seven-step workflow for finding the cheapest US rental car on live booking pages: trip details, date check, what to price, live totals, fuel, report, and showing the report.
- Coverage of one-way rentals, the round-trip alternative, airport and neighborhood branches, a grid of nearby dates, and member rates. Comparison-site prices count as leads until confirmed on the company's own site, and the assistant never books.
- Reference notes, dated 2026-12-11, on AAA, Costco, Sam's Club and other memberships, and on trackers, comparison sites and connectors.
- A fuel estimate with fill-up stops planned from regular-gas prices by ZIP, including fill-ups while at the destination on a long stay.
- `build-report.mjs`, which turns one `report.json` into three views: a summary card and an interactive report for showing inside a chat, and a self-contained full page. Images can be given as files or as base64 `data:` URIs.
- One set of checks for `report.json`. A report that would break a view stops the build with a plain list of what to fix. Among the checks: an option total must be under 1,000,000, `fuel.mpgChoices` may not repeat a value, `fuel.localMiles` may not exceed 20 tanks at the lowest mpg, and `fuel.stops` may list at most 200 towns.
- Warnings when content will not fit the fixed-height chat widget, including a limit on the length of each Options line so the company name is not cut at 340 px.
- The report viewer, `assets/report-viewer.html`, which draws the full page from a `report.json` pasted into it or stored inside it, for assistants that cannot run Node.js. `build-report.mjs --viewer <file> --data <report.json>` checks a report and stores it in a copy of the viewer so that no text in it can break the page.
- Rules for which view to show: the summary card by default when the chat can display HTML, the interactive report on request, the full page for a phone or a link. [How rental-finder shows results](docs/report-views.md) describes each.
- `trip-check.mjs` for weekdays, Sunday and holiday flags and flexible dates, using the local date (or `--today`).
- Installers for five skills folders (`claude`, `agents`, `gemini`, `antigravity`, `copilot`), or `all`, or any folder. They refuse to install over the copy they are installing from.
- Claude Code plugin manifests (installing through `/plugin` is untested).
- Two upload zips built by `npm run package`: `rental-finder-skill.zip` (`SKILL.md` at the top) and `rental-finder-claude.zip` (the `rental-finder` folder at the top, for the Claude apps).
- Guides for eight assistants in `docs/guides/`, each marked with how far it has been tested, and an [install prompt](docs/install-prompt.md) for assistants that work on your computer.
- A sample report with invented companies (Denver to Phoenix), a test suite, CI, and a script that rebuilds the README images.

### Release snapshot

- Reference screenshots of the built sample report: [desktop](docs/builds/v2.1.0/screenshot-desktop.png), [mobile](docs/builds/v2.1.0/screenshot-mobile.png).
