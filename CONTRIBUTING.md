# Contributing

Thanks for looking. This is a small project, and small, focused changes are the easiest to review. [docs/development.md](docs/development.md) explains how the project is laid out and built.

## Good contributions

- **Facts that have gone stale.** [`skills/rental-finder/references/memberships.md`](skills/rental-finder/references/memberships.md) and [`skills/rental-finder/references/tools.md`](skills/rental-finder/references/tools.md) are dated. If a partner list, discount or tool has changed, update the line, put today's date at the top of the file, as 2026-12-11, and link the page you read in the pull request.
- **Bugs in the generator or the date helper**, with a `report.json` or a command that shows the problem.
- **Layout problems** in one of the three views, with a screenshot and the browser or assistant you saw it in.
- **Other assistants.** If you run the skill in an assistant whose [guide](docs/platforms.md) is marked Loads, Installed only or Untested, open an issue with the **Report from an assistant** template and say what worked and what did not. That is how a status changes.

Open an issue from the [new issue page](https://github.com/brettyandell/rental-finder/issues/new/choose), which lists the templates.

## Ground rules

- No scrapers, and nothing that works around a sign-in, a robot check (CAPTCHA) or a site's terms.
- No company logos, car photos or other third-party artwork in the repository. The sample uses invented companies on purpose.
- No real trips in examples, sample data or screenshots. Examples use the Denver to Phoenix sample.
- Keep the scripts dependency-free and working on Node.js 18.
- `SKILL.md` is read by an assistant on every run, so keep it short. Detail belongs in `references/`.

## Before you open a pull request

Run the tests:

```bash
npm test
```

Rebuild the sample report and the report viewer:

```bash
npm run sample
```

```bash
npm run viewer
```

Commit the rebuilt `docs/demo` and `skills/rental-finder/assets/report-viewer.html`. CI checks that they are up to date.

If you changed anything in the skill folder, check that the upload zips still build:

```bash
npm run package
```

This writes `dist/rental-finder-skill.zip` and `dist/rental-finder-claude.zip`. The `dist` folder is not committed.

If you changed how a view looks, run `npm run screenshots` and include the new images.

If you changed the generator, open `docs/demo/index.html` at phone width and check that it scrolls, that the bottom bar jumps to each section, and that picking a date changes the deal.
