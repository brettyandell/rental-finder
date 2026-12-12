# Development

rental-finder has no dependencies. You need Node.js 18 or later, and Chrome, Chromium or Edge only to rebuild the README images.

## Layout

The tree below shows what each folder holds.

```text
.claude-plugin/              Claude Code plugin and marketplace manifests (must stay at the root)
.github/
  workflows/ci.yml           tests and build checks on Node.js 18, 20 and 22, on Linux and Windows
  ISSUE_TEMPLATE/            bug report, out-of-date fact, report from an assistant
  assets/                    brand kit: banner, icon, wordmark, social preview, LinkedIn kit
  SECURITY.md                how to report a security problem
  pull_request_template.md   the checklist shown on a new pull request
docs/
  README.md                  index of these pages
  platforms.md               what the skill needs, how to install, index of the guides
  guides/                    one install-and-use guide per assistant
  report-views.md            the ways a report is shown
  install-prompt.md          prompts that make an assistant install, update or remove the skill
  development.md             this page
  demo/                      the built sample report (generated, committed)
  images/                    README screenshots (generated, committed)
  builds/vX.Y.Z/             a copy of the sample full page and two screenshots per release
skills/rental-finder/        the skill itself; this folder is what gets installed
  SKILL.md                   the workflow the assistant follows
  references/                memberships, tools, fuel, the report format
  assets/                    the sample trip, its drawings, and the report viewer
  scripts/                   trip-check.mjs, build-report.mjs, shrink-logos.py
tests/                       node:test suite for the fuel planner, the generator, the viewer and the date helper
tools/
  package.mjs                builds the two upload zips
  make-screenshots.mjs       captures the six README images with headless Chrome
  frame.css, frame-chat.html, frame-phone.html   the frame and the two pages it captures
install.ps1, install.sh      copy skills/rental-finder into an assistant's skills folder
```

## Commands

Each command runs from the project folder.

| Command | What it does | Writes to |
|---|---|---|
| `npm test` | Runs the test suite | Nothing |
| `npm run sample` | Builds the three report views from the sample trip | `docs/demo/` |
| `npm run viewer` | Builds the report viewer, the page that needs no Node.js | `skills/rental-finder/assets/report-viewer.html` |
| `npm run screenshots` | Rebuilds the sample, then captures the README images | `docs/images/` |
| `npm run package` | Builds the two upload zips | `dist/` (not committed) |

## Generated files that are committed

`docs/demo/` and `skills/rental-finder/assets/report-viewer.html` are build output. They are committed so that people can open them without building anything. On Linux, CI rebuilds both and fails if a byte differs. After any change to the generator or the sample, run `npm run sample` and `npm run viewer` and commit the result. Never edit these files by hand.

`docs/images/` is rebuilt with `npm run screenshots`. CI does not check the images, so look at them before you commit.

## Release checklist

1. Add a section to `CHANGELOG.md` with the release date. Set the same version in `package.json`, `.claude-plugin/plugin.json` (the installers print this one) and the `metadata` block of `skills/rental-finder/SKILL.md`.
2. If you checked the facts in `skills/rental-finder/references/` again, update the date at the top of each file you checked.
3. Run `npm test`.
4. Run `npm run sample` and `npm run viewer`. Commit what changed.
5. Run `npm run screenshots`. Open the six images in `docs/images/` and look at them. Read what the script prints as well: it says when the three phone images could not share one height.
6. Copy `docs/demo/index.html` to `docs/builds/vX.Y.Z/index.html`. Capture `screenshot-desktop.png` (1440 px wide at 2x) and `screenshot-mobile.png` (a 390 x 844 screen at 2x), both of the full page in dark mode, into the same folder, and link both from the changelog entry.
7. Run `npm run package`. Check that `dist/` holds `rental-finder-skill.zip` and `rental-finder-claude.zip`. Read the file list it prints and count the files besides `SKILL.md`: Microsoft's Cowork allows 20.
8. Commit, push, and wait for CI to pass.
9. Tag `vX.Y.Z` and create a GitHub release named `rental-finder X.Y.Z`. Paste the changelog section and attach both zips. Keep the version out of the zip names: the guides link to them by name.
10. Open the release page signed out and check that both zips download.
