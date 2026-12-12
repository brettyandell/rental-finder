# rental-finder in GitHub Copilot

- **Best route:** agent mode in VS Code.
- **Status:** Installed only. The installer copied the skill to the Copilot skills folder. Nothing has been run there yet, so it is not known whether Copilot loads it.

Looking for Microsoft Copilot (copilot.com, Microsoft 365)? See the [Microsoft Copilot guide](microsoft-copilot.md).

## What you need

- VS Code with GitHub Copilot, signed in.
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

2. Run the installer with the `copilot` target.

   **Windows**

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\install.ps1 -Target copilot
   ```

   **macOS or Linux**

   ```bash
   bash ./install.sh copilot
   ```

   This copies the skill to `~/.copilot/skills/rental-finder`.

3. Close VS Code and open it again.

## Run a search

Open Copilot Chat, switch to **Agent** mode, and describe the trip:

> Use rental-finder to find the cheapest rental car from Denver to Phoenix, picking up Saturday March 13 and returning Sunday March 21, 2027. One driver, over 25. I have AAA and Costco. Either date can move by a day. Add the fuel estimate and build the visual report.

Agent mode uses VS Code's browser tools to read the prices and runs the scripts in your terminal. Approve the steps as it asks.

## See the report

Open the generated `index.html` in VS Code's integrated browser, or in your own.

## Other routes

- **Copilot CLI and the Copilot app.** Read the same folder. Browser control is in preview and needs GitHub's browser extension.

## What will not work

- Copilot Chat on github.com. It does not load skills.
- Booking. The skill never books, reserves or pays.

## Update or remove

- To update, get the latest project folder and run the installer again.
- To remove, delete the `rental-finder` folder inside `~/.copilot/skills`.
