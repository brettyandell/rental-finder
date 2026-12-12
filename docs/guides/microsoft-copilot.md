# rental-finder in Microsoft Copilot

- **Best route:** Copilot Cowork, which needs a paid Microsoft 365 plan.
- **Status:** Untested. Written from Microsoft's documentation on 2026-12-11; not yet run in Copilot.

> [!IMPORTANT]
> The free Copilot chat cannot use this skill.

Looking for GitHub Copilot in VS Code? See the [GitHub Copilot guide](github-copilot.md).

## Which Copilot do you have?

| You have | Can it run the skill? |
|---|---|
| Free Copilot (copilot.com, the Copilot app, Copilot in Windows) | No. It cannot load a skill or operate a website. |
| A personal Microsoft 365 Premium or Pro plan | Through Cowork (preview). Uploading a skill is documented for work accounts only. |
| A work or school account with a Copilot license | Per Microsoft's documentation, yes, in Cowork. Copilot Chat can load the skill, but no browser is documented for it. |

## What you need

- A paid account from the table above.
- `rental-finder-skill.zip` from the [latest release](https://github.com/brettyandell/rental-finder/releases/latest).

## Install

### Work or school account

1. Open Cowork, then **Plugins**, **Add**, **Upload**, and pick `rental-finder-skill.zip`. Or unzip it, create the folder `Documents/Cowork/skills/rental-finder/` in OneDrive, and put the unzipped files (`SKILL.md` and the `assets`, `references` and `scripts` folders) in it.
2. Ask your Microsoft 365 admin whether browser use is turned on for Cowork. The price search needs it.

The zip is within Cowork's limits (at most 20 files besides `SKILL.md`, and 10 MB per skill).

### Personal account

1. Sign in at [m365.cloud.microsoft](https://m365.cloud.microsoft) in Edge and open **Cowork**.
2. In Edge, turn on the setting that lets Copilot use your browser.
3. Look for **Plugins**, **Add**, **Upload** and pick `rental-finder-skill.zip`. If that option is missing, unzip `rental-finder-skill.zip`, open `SKILL.md` in a text editor, and paste its contents into the conversation as instructions.

## Run a search

> Use rental-finder to find the cheapest rental car from Denver to Phoenix, picking up Saturday March 13 and returning Sunday March 21, 2027. One driver, over 25. I have AAA and Costco. Either date can move by a day. Add the fuel estimate.

Cowork pauses at CAPTCHAs, passwords and payment details. Do those steps yourself.

## See the report

Ask for the report as an `.html` file. Cowork previews HTML files. If the preview looks static, download the file and open it in Edge.

## Other routes

### Copilot Chat (work or school account)

1. Open **Agents**, **More agents**, **Add**, **Upload skill**, and pick `rental-finder-skill.zip`.
2. Describe the trip. Microsoft does not document a browser for Copilot Chat, so it may not be able to read live prices. Use Cowork for the search.

## What will not work

- The free Copilot chat, for searching. You can still paste prices you collected and ask for a comparison, but it will not have the skill.
- Microsoft does not say outright that Node.js runs in its sandbox. If the scripts do not run, the report comes from the [report viewer](../platforms.md#the-report-without-nodejs).
- Booking. The skill never books, reserves or pays.

## Update or remove

- Remove the skill where you added it (**Plugins**, or the **Agents** list), then upload the new zip.
