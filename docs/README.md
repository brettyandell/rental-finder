# rental-finder documentation

These pages explain how to install rental-finder, how it shows its results, and how the project is built.

| Page | What it is for |
|---|---|
| [Using rental-finder in your assistant](platforms.md) | Start here. What the skill needs, the two ways to install it, and which assistants it has been run in. Links to a guide for each one |
| [How rental-finder shows results](report-views.md) | The text report, the summary card, the interactive report and the full page, and when each is shown |
| [Install with a prompt](install-prompt.md) | Prompts to paste into an assistant so that it installs, checks, updates or removes the skill for you |
| [Development](development.md) | How the project is laid out, the commands, and the release checklist |

## Folders

| Folder | What is in it |
|---|---|
| [`guides/`](guides) | One page per assistant: Claude, ChatGPT, Google Gemini, Google Antigravity, Microsoft Copilot, GitHub Copilot, Grok and Perplexity. Each page says at the top how far that route has been tried |
| [`demo/`](demo) | The sample report, already built. Download `index.html` and open it in a browser. Made by `npm run sample` |
| [`images/`](images) | The screenshots in the README. Made by `npm run screenshots`; do not edit them by hand |
| [`builds/`](builds) | One folder per release: a copy of the sample full page with a desktop and a phone screenshot, so that releases can be compared by eye |

Everything in the demo, the images and the builds comes from the invented Denver to Phoenix sample. The companies, prices and logos are not real.
