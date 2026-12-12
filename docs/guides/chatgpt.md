# rental-finder in ChatGPT

- **Best route:** the ChatGPT desktop app. It reads the skill from a folder, has its own browser and runs the scripts on your computer.
- **Status:** Untested. Written from OpenAI's documentation on 2026-12-11; not yet run in ChatGPT.

## What you need

- The ChatGPT desktop app (Windows or macOS), signed in.
- [Node.js](https://nodejs.org) 18 or later, for the date helper and the report.

## Install

1. Get the project folder and open a terminal in it.

   On the [rental-finder page](https://github.com/brettyandell/rental-finder), choose the green **Code** button, then **Download ZIP**, and unzip the file. With Git, run this instead:

   ```bash
   git clone https://github.com/brettyandell/rental-finder.git
   ```

   Then, in the folder that contains `install.ps1`:

   - **Windows**: click File Explorer's address bar, type `powershell` and press Enter.
   - **macOS**: type `cd` and a space in Terminal, drag the folder in and press Return.

2. Run the installer with the `agents` target.

   **Windows**

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\install.ps1 -Target agents
   ```

   **macOS**

   ```bash
   bash ./install.sh agents
   ```

   This copies the skill to `~/.agents/skills/rental-finder`.

3. Restart the ChatGPT app. `rental-finder` should now be in its Skills list.

## Run a search

In **Work** mode, describe the trip:

> Use rental-finder to find the cheapest rental car from Denver to Phoenix, picking up Saturday March 13 and returning Sunday March 21, 2027. One driver, over 25. I have AAA and Costco. Either date can move by a day. Add the fuel estimate and build the visual report.

Allow the browser when asked. Do any sign-in or robot check (CAPTCHA) yourself, then tell ChatGPT to continue.

## See the report

Ask ChatGPT to open `index.html`. If the app does not preview it, open the file in your browser.

## Other routes

- **ChatGPT on the web, Work.** Skills arrive inside a plugin. Open **Plugins** and add the skill from the **Skills** tab, or start a chat with `@plugin-creator`, attach the files from `rental-finder-skill.zip` (in the [latest release](https://github.com/brettyandell/rental-finder/releases/latest)) and ask it to make a plugin. OpenAI's pages disagree about which personal plans have this. Only Python is documented there, so the report comes from the [report viewer](../platforms.md#the-report-without-nodejs).
- **Codex CLI.** Reads the same `~/.agents/skills` folder and runs the scripts, but has no browser, so it cannot read live prices by itself.

## What will not work

- Ordinary chat. It cannot operate a website, so it cannot read prices. Use Work.
- A custom GPT. Custom GPTs, Canvas, agent mode and the Atlas browser have been retired.
- Booking. The skill never books, reserves or pays.

## Update or remove

- To update, get the latest project folder and run the installer again.
- To remove, delete the `rental-finder` folder inside `~/.agents/skills`.
