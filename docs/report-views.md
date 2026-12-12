# How rental-finder shows results

Every search ends with a text report: the recommendation, a price table per rental, the date comparison, fuel if asked, what could not be checked, and the next steps. On top of that, one `report.json` builds the same findings in three visual forms. Your assistant shows one at a time, chosen by what it can display, and says in a line that the others exist. You can ask for another.

| Form | What you see | Where it appears | When it is shown |
|---|---|---|---|
| Text report | Recommendation, price tables, date comparison, unchecked items | Every assistant | Always |
| Summary card | The pick, the trip estimate when fuel was estimated, and up to three other options by price | Inside the chat, where the chat can show HTML | By default, when two or more options were priced |
| Interactive report | Up to five tabs: Deal, Dates, Options, Fuel, Notes. Dates appears when several dates were priced, Fuel when there is a fuel estimate | Inside the chat, where the card can appear | When you choose "Explore in chat" or ask to explore the report |
| Full page | Every section the report has on one scrolling page | A single `index.html` you can open anywhere | When you choose "Open as a page", or the chat cannot show HTML |

In the interactive report and the full page, tapping a date or an option changes the deal and the trip total, and the fuel plan follows the mpg you pick. The full page keeps the trip estimate and a bar of section buttons pinned at the bottom.

Where the assistant shows an HTML file from a path, the full page replaces the summary card as the default. When you ask for a quick answer or text only, or only one option was priced, there are no visuals.

## Ways to get the full page

The full page is one self-contained `index.html`, with its images built in, so it can reach you several ways:

- **As a file.** Your assistant saves it and gives you the path. Open it in any browser, or send it to your phone.
- **In a preview pane.** Assistants with a browser or preview pane, such as Antigravity or VS Code, can open it beside the chat.
- **As a private page.** Where the assistant can publish a private page, such as a Claude artifact, it publishes `index.html` and leaves it private. This is the dependable way to read it on a phone.
- **As a public link.** Only when you ask, it can be put on a free static host you have an account with, such as Cloudflare Pages.

> [!WARNING]
> Anyone with a public link can see your trip dates and route.

## Without Node.js

The three visual forms are built by a Node.js script. Where Node.js is not available, the assistant fills in the report viewer, `assets/report-viewer.html`, instead: the same full page, drawn from the report data in the browser. The summary card and the interactive report need Node.js. See [The report without Node.js](platforms.md#the-report-without-nodejs).

The visual forms follow the light or dark theme of the chat or browser they open in.
