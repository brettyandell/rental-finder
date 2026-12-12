# rental-finder in Grok

- **Best route:** the Grok Build desktop app. It reads the skill from a folder, has its own browser and runs the scripts on your computer.
- **Status:** Untested. Written from xAI's documentation on 2026-12-12; not yet run in Grok.

## Which Grok do you have?

| You have | Can it run the skill? |
|---|---|
| Grok Build desktop app | Per xAI's documentation, yes. This guide. |
| Grok Build in the terminal (`grok`) | Documented to load the skill, but no browser tool is documented, so it cannot read live prices by itself. |
| Grok Bot | No import of a skill file is documented. See [Other routes](#other-routes). |
| grok.com or the Grok phone apps | Not for searching. No way to operate a website is documented. |

## What you need

- The Grok Build desktop app from [grok.com/product/download](https://grok.com/product/download), signed in.
- [Node.js](https://nodejs.org) 18 or later, for the date helper and the report.

## Install

Already installed the skill for Claude Code or Cursor? Grok Build also reads `~/.claude/skills` and `~/.cursor/skills`, so there is nothing more to install.

1. Get the project folder and open a terminal in it.

   On the [rental-finder page](https://github.com/brettyandell/rental-finder), choose the green **Code** button, then **Download ZIP**, and unzip the file. With Git, run this instead:

   ```bash
   git clone https://github.com/brettyandell/rental-finder.git
   ```

   Then, in the folder that contains `install.ps1`:

   - **Windows**: click File Explorer's address bar, type `powershell` and press Enter.
   - **macOS or Linux**: type `cd` and a space in Terminal, drag the folder in and press Return.

2. Run the installer with the `agents` target.

   **Windows**

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\install.ps1 -Target agents
   ```

   **macOS or Linux**

   ```bash
   bash ./install.sh agents
   ```

   This copies the skill to `~/.agents/skills/rental-finder`, one of the folders Grok Build reads. xAI's page gives the path in macOS and Linux form only; on Windows the installer uses the same folder under your user profile, which has not been confirmed.

3. Restart Grok Build.

## Run a search

Open an empty folder, start an agent chat, and type `/rental-finder` followed by the trip:

> /rental-finder Find the cheapest rental car from Denver to Phoenix, picking up Saturday March 13 and returning Sunday March 21, 2027. One driver, over 25. I have AAA and Costco. Either date can move by a day. Add the fuel estimate and build the visual report.

Grok Build asks before it uses the browser or the terminal. Approve those steps. Do any sign-in or robot check (CAPTCHA) yourself.

## See the report

Open the generated `index.html` in your browser.

## Other routes

### Grok Bot

xAI documents Grok Bot skills as something you create by asking the Bot to save a process, not by importing a file. Grok Bot does have a cloud computer with a browser, so this may work, but it is undocumented and untested. To try it, attach the files from `rental-finder-skill.zip` (in the [latest release](https://github.com/brettyandell/rental-finder/releases/latest)), ask the Bot to save them as a skill called `rental-finder`, then ask for a search.

## What will not work

- Uploading the zip. No Grok surface documents a zip import for skills.
- grok.com chat, for live prices.
- Booking. The skill never books, reserves or pays.

## Update or remove

- To update, get the latest project folder and run the installer again.
- To remove, delete the `rental-finder` folder inside `~/.agents/skills`.
