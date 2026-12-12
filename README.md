<p align="center">
  <img src=".github/assets/rental-finder-banner.svg" width="830" alt="rental-finder: cheapest rental car, found by your agent">
</p>

<p align="center">
  A skill for AI assistants that finds the cheapest US rental car for a trip<br>
  by reading live booking pages, then shows the answer as a report you can tap through.
</p>

<p align="center">
  <a href="https://github.com/brettyandell/rental-finder/actions/workflows/ci.yml"><img src="https://github.com/brettyandell/rental-finder/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-007A8F?labelColor=161B22" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/node.js-18%20or%20later-007A8F?labelColor=161B22" alt="Node.js 18 or later">
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#what-you-get">What you get</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#the-fuel-plan">Fuel plan</a> ·
  <a href="#privacy-and-limits">Privacy and limits</a> ·
  <a href="docs/platforms.md">All assistants</a>
</p>

<p align="center">
  <img src="docs/images/card.png" width="400" alt="The rental-finder summary card. It shows the pick (a compact hatchback from Northstar, $312), a trip estimate of $458 with fuel, three other options with their price differences, a note that three things were not checked, and two buttons: Explore in chat and Open as a page. Sample data: the companies and prices are invented.">
</p>

<p align="center"><sub>Every image here is the sample report that ships with the skill. Its companies, logos, car drawings and prices are invented.</sub></p>

## Why

Rental car prices are hard to compare by hand, and the cheapest option is rarely the first one you see:

- **One-way rentals** can carry a drop fee larger than the rental itself.
- **Out and back** is often cheaper as one round trip than as two one-way rentals.
- **Moving the trip by a day** can change the total more than changing company.
- **Member rates** differ by program: AAA and Costco cover different companies (Sam's Club's partners are less certain), and none of them show up on comparison sites.
- **The branch matters.** The same member rate can cost very different amounts at an airport counter and at a neighborhood branch.

rental-finder gives an assistant a method for working through all of that on live booking pages, and a way to show you what it found.

## Install

You need an AI assistant that loads skills and can operate a browser. [Node.js 18 or later](https://nodejs.org) runs the two helper scripts. Assistants that only run in the cloud take an uploaded zip instead: see [Other ways to install](#other-ways-to-install).

### 1. Get the project

On this page, choose the green **Code** button, then **Download ZIP**, and unzip it. With Git, run these instead:

```bash
git clone https://github.com/brettyandell/rental-finder.git
```

```bash
cd rental-finder
```

### 2. Run the installer

Open a terminal in the project folder and run the installer with the target for your assistant, from the table below.

**Windows**

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1 -Target claude
```

**macOS or Linux**

```bash
bash ./install.sh claude
```

The target is `claude`, `agents`, `gemini`, `antigravity`, `copilot` or `all`. To install into any other skills folder, give its path instead of a target:

**Windows**

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1 -Destination "<skills folder>"
```

**macOS or Linux**

```bash
bash ./install.sh "<skills folder>"
```

### 3. Start a new session and ask

> Find the cheapest rental car from Denver to Phoenix, picking up Saturday March 13 and returning Sunday March 21, 2027. One driver, over 25. I have AAA and Costco. Either date can move by a day. Add the fuel estimate.

Or type `/rental-finder` followed by the trip.

### Pick your assistant

This table shows how far the skill has been taken in each assistant, and how to install it there. A single word in `code`, such as `claude`, is an installer target; a `.zip` name is a file to upload.

| Assistant | Status | How to install |
|---|---|---|
| [Claude](docs/guides/claude-code-and-apps.md) | Tested (Claude Code). Upload: Untested | `claude`, or upload `rental-finder-claude.zip` |
| [ChatGPT](docs/guides/chatgpt.md) | Untested (docs read 2026-12-11) | `agents` |
| [Google Gemini](docs/guides/gemini.md) | Untested (docs read 2026-12-11) | Upload `rental-finder-skill.zip`, or `gemini` for the CLI |
| [Google Antigravity](docs/guides/antigravity.md) | Loads | `antigravity` |
| [GitHub Copilot](docs/guides/github-copilot.md) | Installed only | `copilot` |
| [Microsoft Copilot](docs/guides/microsoft-copilot.md) | Untested (docs read 2026-12-11) | Upload `rental-finder-skill.zip` |
| [Grok](docs/guides/grok.md) | Untested (docs read 2026-12-12) | `agents` |
| [Perplexity](docs/guides/perplexity.md) | Untested (docs read 2026-12-12) | Upload `rental-finder-skill.zip` |

Each guide has the full steps for that assistant. [Using rental-finder in your assistant](docs/platforms.md) compares them and explains the four status labels.

> [!NOTE]
> Only Claude Code has been used for real searches. If you run the skill somewhere else, please [open an issue](https://github.com/brettyandell/rental-finder/issues/new/choose) with the **Report from an assistant** template and say what worked.

### Other ways to install

<details>
<summary><b>Upload a zip, the Claude Code plugin, the folders each target uses, or an install prompt</b></summary>

<br>

**Upload a zip.** Assistants that run in the cloud take the skill as a file. Download it from the [latest release](https://github.com/brettyandell/rental-finder/releases/latest), or build both zips into `dist/` with `npm run package`.

| File | For | Shape |
|---|---|---|
| `rental-finder-skill.zip` | Gemini, Microsoft Copilot, Perplexity | `SKILL.md` at the top of the zip |
| `rental-finder-claude.zip` | The Claude apps | The `rental-finder` folder at the top of the zip |

**Claude Code plugin.** This route is untested: the plugin files were checked against the Claude Code plugin documentation only. Inside Claude Code, run:

```text
/plugin marketplace add brettyandell/rental-finder
```

```text
/plugin install rental-finder@rental-finder
```

**The folders each target uses.** `~` is your home folder.

| Target | Folder |
|---|---|
| `claude` | `~/.claude/skills` |
| `agents` | `~/.agents/skills` |
| `gemini` | `~/.gemini/skills` |
| `antigravity` | `~/.gemini/config/skills` |
| `copilot` | `~/.copilot/skills` |

The `antigravity` and `copilot` folders are the ones found on the author's machine; yours may differ. See [Two ways to install](docs/platforms.md#two-ways-to-install).

The installers replace any older copy of the skill in the folder. They refuse to install into the project's own `skills` folder, inside the skill, or over a folder that holds the copy they are installing from, and they print the version when they finish.

**Let the assistant do it.** Paste the [install prompt](docs/install-prompt.md) into an assistant that works on your computer, and it copies the skill for you. The same page has prompts to check, update and remove it.

</details>

## What you get

Every search ends with a text report. When the assistant can show HTML, it also builds the same findings as a visual report, in the form that fits where you are:

| Form | When and what |
|---|---|
| **Text report** | Always. The pick, a price table per rental, the date comparison, fuel and what was not checked. |
| **Summary card** | In the chat, by default, where the chat can show it. It is the image at the top of this page. |
| **Interactive report** | In the chat, on request. Tap a price and the totals change. |
| **Full page** | One `.html` file: open it in a browser, a side panel, as a private Claude artifact or a link. |

More on each, and on asking for another, in [How rental-finder shows results](docs/report-views.md). The visual report follows the light or dark theme of the chat or browser it opens in.

The interactive report, with the Dates tab and the Options tab open:

<p align="center">
  <img src="docs/images/report-dates.png" width="400" alt="The interactive report with the Dates tab open: a grid of round-trip prices by pickup day and return day, with the lowest price, $312, selected, above a bar with the trip estimate and five tabs. Sample data.">
  <img src="docs/images/report-options.png" width="400" alt="The interactive report with the Options tab open: six rentals from $240 to $590, each with its dates, company and price, and the $312 round trip marked as recommended. Sample data.">
</p>

The full page on a phone, at the Deal, Dates and Fuel sections:

<p align="center">
  <img src="docs/images/page-deal.png" width="262" alt="The full-page report on a phone, Deal section: the car, the company, the rental total, where, when and the terms, with the trip estimate pinned at the bottom. Sample data.">
  <img src="docs/images/page-dates.png" width="262" alt="The full-page report on a phone, Dates section: the grid of round-trip prices by pickup and return day, with the start of the options list below it. Sample data.">
  <img src="docs/images/page-fuel.png" width="262" alt="The full-page report on a phone, Fuel section: the fuel cost, a miles-per-gallon choice and the fill-up stops with their prices. Sample data.">
</p>

### Try the report without an assistant

Open [`docs/demo/index.html`](docs/demo/index.html) from a download of this project in a browser. To rebuild it, run:

```bash
npm run sample
```

This builds `docs/demo/index.html`, `widget.html` and `summary.html` from [`report-sample.json`](skills/rental-finder/assets/report-sample.json). The generator needs nothing beyond Node.js.

## How it works

1. **Collects the trip**, asking only for what is missing.
2. **Checks the dates** for Sundays and holidays, when neighborhood branches are often closed.
3. **Lists what to price**: companies, airport and neighborhood branches, member rates, and a grid of nearby dates.
4. **Reads live totals** in a browser, by hand and at a normal pace. No scrapers.
5. **Estimates fuel** on request: route distance, regular gas prices by ZIP along the way, and the cheapest set of fill-up stops.
6. **Reports** a recommendation, a table per rental, the round-trip comparison, and everything it could not verify.
7. **Shows it visually**, choosing the view that fits where you are.

> [!IMPORTANT]
> It never books or pays, never downloads images or types your details into a form without asking, and stops at sign-ins and robot checks (CAPTCHAs).

The skill is a set of instructions in [`SKILL.md`](skills/rental-finder/SKILL.md), four reference files the assistant reads when it needs them, three small scripts and a report viewer:

| File | What it does |
|---|---|
| `trip-check.mjs` | Weekdays, Sunday and US holiday flags, rental length, and the nearby dates worth pricing |
| `build-report.mjs` | Turns `report.json` into the three views and plans the fuel stops |
| `shrink-logos.py` | Optional. Makes tiny logo copies for the chat views (needs Pillow) |
| `report-viewer.html` | Draws the full page from a `report.json` in the browser, for assistants that cannot run Node.js |

## The fuel plan

Give the generator the route length and a regular-gas price for a ZIP in each town along the way. It plans the whole drive, out and back, so that:

- the car starts full and is returned full, so the gallons bought equal the miles driven divided by mpg;
- every stop is a fill-up, and no leg is longer than the tank's usable range;
- the total cost is the lowest that fits those rules, with a small preference for fewer stops.

The mpg is a choice of three in the report, because a rental is always "or similar".

## Privacy and limits

- The skill sends the pickup and return places you give it (a city, an airport or a ZIP) and the dates to the booking sites it reads. It is told not to send your home address or ZIP to routing or fuel-price services, and to use the pickup branch's ZIP there instead.
- It only uses memberships and discount codes you say you hold.
- Prices are leads until you see them at checkout. Every report lists what was not verified.
- The notes on memberships and tools were last checked on 2026-12-11. Partners and discounts change; the skill confirms anything that matters on the live page.
- Fuel figures are estimates.
- It reads US sites and uses US holidays.

## Development

There are no dependencies to install. These commands run from the project folder:

| Command | What it does |
|---|---|
| `npm test` | Runs the tests: planner rules, generator output, date helper |
| `npm run sample` | Rebuilds `docs/demo` from the sample report |
| `npm run viewer` | Rebuilds `skills/rental-finder/assets/report-viewer.html` |
| `npm run package` | Builds `rental-finder-skill.zip` and `rental-finder-claude.zip` in `dist/` |
| `npm run screenshots` | Rebuilds the six images in `docs/images` (needs Chrome, Chromium or Edge) |

CI runs the tests on Node.js 18, 20 and 22, on Linux and Windows, and fails if the committed demo or report viewer is out of date. [docs/development.md](docs/development.md) describes the project layout and the tools.

See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request, and [CHANGELOG.md](CHANGELOG.md) for what changed.

## Disclaimer

rental-finder is an independent project. It is not affiliated with, endorsed by or sponsored by any rental company, comparison site, membership program, fuel-price service or AI provider named in it. Company names are used only to say what the skill searches. The skill reads public pages the way a person would; you are responsible for following each site's terms and for anything you book.

<br>

<p align="center"><sub>Created by <a href="https://github.com/brettyandell">Brett Yandell</a></sub></p>

<p align="center"><sub><a href="LICENSE">MIT</a> © 2026 Brett Yandell</sub></p>
