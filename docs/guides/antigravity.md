# rental-finder in Google Antigravity

- **Best route:** the Antigravity app, which reads prices with its built-in browser.
- **Status:** Loads. Installed in Antigravity, which found and read the skill. A full search has not been run there yet.

## What you need

- Google Antigravity, signed in.
- [Node.js](https://nodejs.org) 18 or later, for the date helper and the report.

## Install

1. Get the project folder and open a terminal in it.

   On the [rental-finder page](https://github.com/brettyandell/rental-finder), choose the green **Code** button, then **Download ZIP**, and unzip the file. With Git, run this instead:

   ```bash
   git clone https://github.com/brettyandell/rental-finder.git
   ```

   Then, in the folder that contains `install.ps1`:

   - **Windows**: click File Explorer's address bar, type `powershell` and press Enter.
   - **macOS or Linux**: type `cd` and a space in Terminal, drag the folder in and press Return.

2. Run the installer with the `antigravity` target.

   **Windows**

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\install.ps1 -Target antigravity
   ```

   **macOS or Linux**

   ```bash
   bash ./install.sh antigravity
   ```

   This copies the skill to `~/.gemini/config/skills/rental-finder`.

3. Start a new conversation in Antigravity.

## Run a search

> Use rental-finder to find the cheapest rental car from Denver to Phoenix, picking up Saturday March 13 and returning Sunday March 21, 2027. One driver, over 25. I have AAA and Costco. Either date can move by a day. Add the fuel estimate and build the visual report.

Antigravity uses its built-in browser to read the prices. Do any sign-in or robot check (CAPTCHA) yourself, then tell Antigravity to continue.

## See the report

Ask Antigravity to open `index.html` in its side panel, or open the file in your browser.

## What will not work

- Booking. The skill never books, reserves or pays.

## Update or remove

- To update, get the latest project folder and run the installer again.
- To remove, delete the `rental-finder` folder inside `~/.gemini/config/skills`.
