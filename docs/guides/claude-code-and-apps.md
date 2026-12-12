# rental-finder in Claude

- **Best route:** Claude Code, in the terminal or in the Code tab of the Claude desktop app.
- **Status:** Tested. A full search and report have been run in Claude Code.

The Claude apps (claude.ai, the desktop app's chat, Cowork) take an uploaded zip instead. See [Other routes](#other-routes).

## What you need

- Claude Code, or the Claude desktop app.
- [Node.js](https://nodejs.org) 18 or later, for the date helper and the report.
- A browser Claude can operate: the desktop app's built-in browser, or the Claude in Chrome extension.

## Install

1. Get the project folder and open a terminal in it.

   On the [rental-finder page](https://github.com/brettyandell/rental-finder), choose the green **Code** button, then **Download ZIP**, and unzip the file. With Git, run this instead:

   ```bash
   git clone https://github.com/brettyandell/rental-finder.git
   ```

   Then, in the folder that contains `install.ps1`:

   - **Windows**: click File Explorer's address bar, type `powershell` and press Enter.
   - **macOS or Linux**: type `cd` and a space in Terminal, drag the folder in and press Return.

2. Run the installer.

   **Windows**

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\install.ps1 -Target claude
   ```

   **macOS or Linux**

   ```bash
   bash ./install.sh claude
   ```

   This copies the skill to `~/.claude/skills/rental-finder`.

3. Start a new session.

### Or install it as a plugin

**Status:** Untested. The plugin files were checked against the Claude Code plugin documentation; installing through `/plugin` has not been tested yet.

Inside Claude Code, type these one at a time:

```text
/plugin marketplace add brettyandell/rental-finder
```

```text
/plugin install rental-finder@rental-finder
```

Installed this way, the skill may appear as `/rental-finder:rental-finder`. Asking for a rental search in plain words works either way.

## Run a search

Type `/rental-finder` and the trip:

> /rental-finder Find the cheapest rental car from Denver to Phoenix, picking up Saturday March 13 and returning Sunday March 21, 2027. One driver, over 25. I have AAA and Costco. Either date can move by a day. Add the fuel estimate.

Do any sign-in or robot check (CAPTCHA) yourself, then tell Claude to continue.

## See the report

Claude gives the text report and, where the chat can show HTML, a summary card inside the conversation. Ask for "the interactive report" to explore it in the chat, or "the full page" for a file to open on your phone.

## Other routes

### Claude apps (claude.ai, the desktop app's chat, Cowork)

**Status:** Untested. Written from Anthropic's documentation on 2026-12-12; not yet run in the Claude apps.

These load skills from your account, not from a folder on your computer.

1. Turn on **Settings > Capabilities > Code execution and file creation**.
2. Download `rental-finder-claude.zip` from the [latest release](https://github.com/brettyandell/rental-finder/releases/latest). Claude wants the skill folder at the top of the zip, which is how this file is built. The other zip in the release, `rental-finder-skill.zip`, will be refused.
3. Open **Customize > Skills**, choose **Add**, then **Upload skill**, and pick the zip.
4. Ask for a search, as above.

To read live prices Claude needs a browser it can operate: the built-in browser in the desktop app, or Claude in Chrome (paid plans). In a chat without one, it can only compare prices you give it.

Once added, the skill is also there in the phone apps. No way to operate a website from the phone apps is documented, so use the phone to view a report, not to run the search.

## What will not work

- Cowork does not read `~/.claude/skills`. Use the upload route above.
- Booking. The skill never books, reserves or pays.

## Update or remove

- **Folder install.** To update, get the latest project folder and run the installer again. To remove, delete the `rental-finder` folder inside `~/.claude/skills`.
- **Plugin.** Open `/plugin` in Claude Code and choose **Update** or **Uninstall**.
- **Claude apps.** Remove the skill under **Customize > Skills**, then upload the new zip.
