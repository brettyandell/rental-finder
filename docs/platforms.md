# Using rental-finder in your assistant

rental-finder is written in the open Agent Skills format: a folder with a `SKILL.md`, some reference files and a few scripts. Most assistants now load that format, from a folder on your computer or as an uploaded zip.

> [!NOTE]
> Only Claude Code has been used for real searches. Antigravity has found and read the skill. For GitHub Copilot the files were installed and nothing more. Every other guide was written from the vendor's documentation and has not been run. These products change often, so treat the steps as a starting point and [open an issue](https://github.com/brettyandell/rental-finder/issues) with what you find.

## Pick your assistant

Choose a name to open its step-by-step guide. The status says how far that route has been tried.

| Assistant | Status | Install with | Best route |
|---|---|---|---|
| [Claude](guides/claude-code-and-apps.md) | Tested | Target `claude` | Claude Code, in the terminal or the desktop app's Code tab |
| [ChatGPT](guides/chatgpt.md) | Untested (docs read 2026-12-11) | Target `agents` | ChatGPT desktop app, in Work mode |
| [Google Gemini](guides/gemini.md) | Untested (docs read 2026-12-11) | `rental-finder-skill.zip` | Gemini app, in a Task |
| [Google Antigravity](guides/antigravity.md) | Loads | Target `antigravity` | Antigravity app |
| [Microsoft Copilot](guides/microsoft-copilot.md) | Untested (docs read 2026-12-11) | `rental-finder-skill.zip` | Copilot Cowork, on a paid Microsoft 365 plan |
| [GitHub Copilot](guides/github-copilot.md) | Installed only | Target `copilot` | Agent mode in VS Code |
| [Grok](guides/grok.md) | Untested (docs read 2026-12-12) | Target `agents` | Grok Build desktop app |
| [Perplexity](guides/perplexity.md) | Untested (docs read 2026-12-12) | `rental-finder-skill.zip` | Perplexity Computer |

What each status means:

- **Tested.** A full search and report have been run there.
- **Loads.** Installed, and the assistant found and read the skill. No full search has been run.
- **Installed only.** The installer copied the files. Nothing has been run there.
- **Untested.** Written from the vendor's documentation on the date shown. Not run.

Each guide also covers the vendor's other products and gives each its own status. The Claude apps (claude.ai, the desktop app's chat, Cowork) are one of these: they take `rental-finder-claude.zip`, and that route is Untested (docs read 2026-12-12). See the [Claude guide](guides/claude-code-and-apps.md#other-routes).

### No route yet

- **grok.com chat and the Grok phone apps.** No route. No way to operate a website is documented there. Grok Build can; see the [Grok guide](guides/grok.md).
- **Free Microsoft Copilot chat** (copilot.com, the Copilot app, Copilot in Windows). No route. It cannot load a skill or operate a website. Copilot Cowork can; see the [Microsoft Copilot guide](guides/microsoft-copilot.md).
- **Meta AI.** No route found. A search on 2026-12-12 turned up no documented way to add your own skill.
- **Mistral (Le Chat, Vibe Work).** No route found. Mistral's skill quickstart, read on 2026-12-12, has you type a skill into a form. It describes no zip or folder upload and no browser the assistant can operate.

## What the skill needs

The skill needs three things. Each has a fallback.

| Need | Why | Without it |
|---|---|---|
| A browser the assistant can operate (click, type, read the page) | To read live prices for exact dates | No price search. It can still build a report from prices you collect |
| Node.js 18 or later | To run the date helper and the report generator | Use the [report viewer](#the-report-without-nodejs) |
| A way to show or hand over an HTML file | To show the visual report | You still get the text report |

## Two ways to install

### A folder on your computer

For assistants that run on your machine. Run the installer from the project folder, with a target name. Every guide that uses the installer starts with how to get the project folder and open a terminal in it.

**Windows**

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1 -Target <target>
```

**macOS or Linux**

```bash
bash ./install.sh <target>
```

Replace `<target>` with one of these names:

| Target | Skills folder | Read by |
|---|---|---|
| `claude` | `~/.claude/skills` | Claude Code, in the terminal or the desktop app's Code tab |
| `agents` | `~/.agents/skills` | ChatGPT desktop app, Codex; also Gemini CLI and GitHub Copilot CLI |
| `gemini` | `~/.gemini/skills` | Gemini CLI |
| `antigravity` | `~/.gemini/config/skills` | Google Antigravity (app, CLI, IDE) |
| `copilot` | `~/.copilot/skills` | GitHub Copilot in VS Code, the Copilot app and Copilot CLI |
| `all` | Every folder above | All of them |

`~` is your home folder. The installer replaces any older copy of the skill in that folder. The `antigravity` and `copilot` folders are the ones found on the author's machine; yours may differ. To use a skills folder that is not in the table, give its path. On Windows, write `-Destination "<skills folder>"` in place of `-Target <target>`. On macOS or Linux, write the path, in quotes, in place of the target.

xAI's documentation says Grok Build also reads `~/.agents/skills`; that has not been run. See the [Grok guide](guides/grok.md).

### An uploaded zip

For assistants that run in the cloud. Download the zip from the [latest release](https://github.com/brettyandell/rental-finder/releases/latest), or build both with `npm run package`, which writes them to `dist/`.

| Zip | At the top of the zip | For |
|---|---|---|
| `rental-finder-skill.zip` | `SKILL.md` | Gemini, Perplexity, Microsoft Copilot |
| `rental-finder-claude.zip` | The `rental-finder` folder | The Claude apps |

> [!IMPORTANT]
> Pick the zip named for your assistant. The Claude apps refuse `rental-finder-skill.zip`, and Microsoft Copilot and Perplexity ask for `SKILL.md` at the top of the zip.

Both zips keep to the limits the upload dialogs share: the skill's name is `rental-finder` (lowercase letters and a hyphen) and its description is at most 1,024 characters. `npm run package` refuses to build a zip that breaks either rule.

The "Source code" downloads on the release page are the whole repository, not skill uploads.

## The report without Node.js

`report-viewer.html` is a copy of the full page that draws itself in the browser. It is in the skill's `assets` folder, wherever the skill is installed or unzipped. It makes the full page only: the summary card and the interactive report come only from the Node.js generator.

To show a report with it, open `report-viewer.html` in any browser. Paste the contents of `report.json` into the box and choose **Show report**, or choose or drop the file. A report it cannot use gets a list of what to fix.

To keep the report inside the file, so that it opens straight to the report, build a copy on any computer that has Node.js:

```bash
node skills/rental-finder/scripts/build-report.mjs --viewer report.html --data report.json
```

Run it from the project folder, or give the path to `build-report.mjs` in the installed skill. It checks the report first, stops if the report has errors, and stores it safely.

Pictures must be inside `report.json` as `data` (a base64 `data:` URI) under `logos` or `images`. The viewer does not read `file`, and shows company names instead.

Avoid pasting `report.json` into the file by hand. Text read from booking pages, such as `</script>`, can break the page or run as script. If you must, replace the `{"placeholder": true}` inside `<script type="application/json" id="rf-data">` with the report, and first replace every `<` in the report with `\u003c`. JSON reads it as the same character.

[How rental-finder shows results](report-views.md) describes all the ways a report can be shown.
