# rental-finder in Google Gemini

- **Best route:** the Gemini app, with the skill uploaded and the search run in a **Task**.
- **Status:** Untested. Written from Google's documentation on 2026-12-11; not yet run in the Gemini app or Gemini CLI.

Using Antigravity? See the [Antigravity guide](antigravity.md).

## What you need

- A personal Google account, age 18 or over. Tasks are not offered in the EEA, the UK, Switzerland or Nigeria.
- `rental-finder-skill.zip` from the [latest release](https://github.com/brettyandell/rental-finder/releases/latest).

## Install

1. On [gemini.google.com](https://gemini.google.com), open the **Skills** page.
2. Choose **Create**, then **Upload**, and pick `rental-finder-skill.zip`.

If the upload refuses the `.mjs` or `.svg` files (Google's list of accepted types does not mention them), remove the `scripts` folder and `assets/sample` from the zip and upload again. The search steps and the report viewer still work.

## Run a search

1. Start a **Task**. Ordinary chat has no documented browser, so it cannot read prices.
2. Type `@`, choose `rental-finder`, and describe the trip:

   > Find the cheapest rental car from Denver to Phoenix, picking up Saturday March 13 and returning Sunday March 21, 2027. One driver, over 25. I have AAA and Costco. Either date can move by a day. Add the fuel estimate.

3. Allow browser use when asked. Do any sign-in or robot check (CAPTCHA) yourself.

## See the report

Ask for the report as a single `.html` file and open it from the Files list. Google does not say that Gemini runs a skill's scripts, so expect it to fill in the [report viewer](../platforms.md#the-report-without-nodejs) instead.

## Other routes

### Gemini CLI

This route installs from a folder, with the `gemini` target, and needs [Node.js](https://nodejs.org) 18 or later.

1. Get the project folder and open a terminal in it.

   On the [rental-finder page](https://github.com/brettyandell/rental-finder), choose the green **Code** button, then **Download ZIP**, and unzip the file. With Git, run this instead:

   ```bash
   git clone https://github.com/brettyandell/rental-finder.git
   ```

   Then, in the folder that contains `install.ps1`:

   - **Windows**: click File Explorer's address bar, type `powershell` and press Enter.
   - **macOS or Linux**: type `cd` and a space in Terminal, drag the folder in and press Return.

2. Run the installer with the `gemini` target.

   **Windows**

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\install.ps1 -Target gemini
   ```

   **macOS or Linux**

   ```bash
   bash ./install.sh gemini
   ```

3. Start `gemini` and ask for a rental search. It runs the scripts with your Node.js.

For live prices Gemini CLI needs its optional browser agent set up. Without it, it can only search and fetch pages.

## What will not work

- Canvas and Deep Research do not work with skills yet.
- Driving your own Chrome from a Task needs a paid Google AI plan and is limited to some countries. Otherwise the Task uses a cloud browser.
- Booking. The skill never books, reserves or pays.

## Update or remove

- **Gemini app.** Delete the skill on the **Skills** page, then upload the new zip.
- **Gemini CLI.** To update, get the latest project folder and run the installer again. To remove, delete the `rental-finder` folder inside `~/.gemini/skills`.
