# rental-finder in Perplexity

- **Best route:** Perplexity **Computer**, with the skill uploaded as a zip. It has a cloud browser and Node.js.
- **Status:** Untested. Written from Perplexity's documentation on 2026-12-12; not yet run in Perplexity.

## What you need

- A Perplexity plan that includes Computer. Perplexity's skills page does not name the plans.
- `rental-finder-skill.zip` from the [latest release](https://github.com/brettyandell/rental-finder/releases/latest).

## Install

1. Open Computer, then the **Plugins** page.
2. Choose **Add custom**, then **Upload plugin or skill**.
3. Drop in or browse for `rental-finder-skill.zip`.

The zip is within Perplexity's limits (`SKILL.md` at the top, at most 20 MB and 100 files).

## Run a search

> Use rental-finder to find the cheapest rental car from Denver to Phoenix, picking up Saturday March 13 and returning Sunday March 21, 2027. One driver, over 25. I have AAA and Costco. Either date can move by a day. Add the fuel estimate and build the visual report.

Computer works in its own cloud browser. Do any sign-in or robot check (CAPTCHA) yourself when it asks.

## See the report

Ask for the report as an `.html` file and download it.

## What will not work

- The Comet browser and ordinary Perplexity search. Neither loads skills.
- Booking. The skill never books, reserves or pays.

## Update or remove

- Remove the skill on the **Plugins** page, then upload the new zip.
