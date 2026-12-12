---
name: rental-finder
description: rental-finder. Find the cheapest US rental car for a trip by pricing every company, branch, date and membership rate on live booking pages, including one-way rentals and the round-trip alternative, with an optional fuel estimate and a phone-first visual report. Use when the user asks to find, compare or research rental car prices, "cheapest car rental", a one-way rental between two cities, whether AAA, Costco or Sam's Club is cheaper for a rental, what a road trip in a rental car will cost in gas, or says "rental-finder" or /rental-finder.
license: MIT
metadata:
  author: Brett Yandell
  version: "2.1.0"
---

# rental-finder

Find the lowest all-in price for a rental car and tell the traveller exactly where to book it. The answer is a verified total from a booking page, never an estimate.

Rental prices differ by company, by branch, by day and by membership, and a one-way rental can cost several times a round trip. So the method is to price every sensible combination and compare totals.

## Step 1: Collect the trip details

Take what the user already gave. Ask only for what is missing and would change the search, in one message:

- Pickup place and return place (city, ZIP or airport). Different places mean a one-way rental.
- Pickup and return dates, and how many days either can move.
- Driver age if it could be under 25 (it adds a daily fee).
- Memberships: AAA, Costco, Sam's Club, USAA, AARP, and any loyalty numbers.
- Car size. Default to the cheapest class available.
- Whether they need the car at the destination, or only for the drive.

If the trip goes out and comes back (two one-way rentals), treat it as three things to price: each one-way leg, and one round trip covering the whole period.

## Step 2: Check the dates

Run the helper once per rental:

```
node <skill folder>/scripts/trip-check.mjs <pickup YYYY-MM-DD> <return YYYY-MM-DD> --flex <days>
```

It prints the weekday of each date, flags Sundays and holidays, and lists the alternative dates to price. Neighborhood branches often close on Sundays and holidays, so a flagged date means confirming branch hours in Step 4. If the helper says a date is in the past when it is not (the machine may be on UTC), add `--today <the traveller's date>`.

## Step 3: List what to price

- **Companies:** Enterprise, National, Alamo, Hertz, Dollar, Thrifty, Avis, Budget, Sixt, and any other that has branches at both ends.
- **Branches:** the neighborhood branches nearest each end, plus the nearest airport at each end. Airport and neighborhood pairings can differ sharply in drop fee and tax.
- **Rates:** the public rate, and each membership the traveller holds. Read `references/memberships.md` for which membership covers which company and how each is applied.
- **Dates:** the requested dates first, then a grid of the flexible dates from Step 2. Moving a trip by one day often changes the total more than changing company.

## Step 4: Get live prices

Read prices from booking pages in a browser. Work in this order and stop widening once extra searches stop changing the top results:

1. One comparison site (Kayak, Priceline or Expedia) to see which companies serve the route and roughly what they charge. Price the date grid here.
2. The rental companies' own sites for the leading options, taken to the page that shows the full total.
3. Membership portals. Some show prices without sign-in (see `references/memberships.md`); when one asks for sign-in, ask the traveller to sign in in the browser, then continue. Costco Travel cannot book neighborhood branch to neighborhood branch online; use an airport at one end.
4. A rental connector, if one is already connected in the session (see `references/tools.md`), as one more price.

For every option record: company, pickup and return branch, dates and times, car class, total including taxes and fees, drop fee if listed, mileage policy, pay-now or pay-later, the branch's opening hours on any date flagged in Step 2 (a closed branch rules the option out), and the page it came from.

Rules while searching:
- A price counts as verified only when read from the rental company's or membership portal's own page showing the full total, with taxes and fees, for the exact dates and places. Comparison-site totals, including the date grid, are leads: unverified until confirmed on the company's own site (item 2).
- Require unlimited mileage for long trips, and confirm it on the one-way rate specifically. It can differ from the round-trip rate.
- Prefer pay-later rates with free cancellation, so the booking can be replaced if the price drops.
- Skip opaque deals that hide the company until after booking, and peer-to-peer rentals for one-way trips. `references/tools.md` explains why. The cheapest comparison-site result is often one, so open its details and confirm the company is named.
- Treat an unusually cheap result from an off-airport or little-known company as a caution, not the recommendation, until its deposit, cancellation and out-of-state rules have been read.
- If a site shows a CAPTCHA, blocks the session or asks for a login, stop on that site and tell the user. Do not work around it.
- Search by hand at a normal pace. Do not run scrapers.

## Step 5: Estimate fuel (optional)

When the user asks what the trip will cost in gas, or the drive is long enough for fuel to matter, follow `references/fuel.md`: get the route distance, price regular gas by ZIP in towns along the way, and let the report generator plan the cheapest fill-up stops. Do this before writing the Step 6 report, even when Step 7 is skipped. Present fuel as an add-on to the trip total.

## Step 6: Report

Lead with the recommendation, then the evidence:

1. **Recommendation:** the cheapest workable plan, its total, and where to book each part, including which membership to use.
2. **One table per rental**, sorted by total: company, branches, dates, car class, public total, member total and which membership, drop fee, mileage, branch hours on flagged dates, link.
3. **Round trip versus two one-ways**, when the trip returns to its start: both totals, and which wins.
4. **Savings from flexibility:** the date grid, and any date or branch change that saves a meaningful amount.
5. **Fuel**, if estimated: the total, the assumptions, and the trip estimate with fuel added.
6. **Unverified items:** every price not verified as Step 4 defines it, and every site that could not be checked.
7. **Next steps:** tell the traveller to book the pay-later rate themselves, then to track it with AutoSlash and rebook if the price falls.

## Step 7: Show the report visually

`scripts/build-report.mjs` turns the findings into three views from one `report.json`. Read `references/visual-report.md` first.

| View | File | Show it when |
|---|---|---|
| Summary card | `summary.html` | By default, next to the text report, when the chat can show pasted HTML and at least two options were priced. Its buttons read "Explore in chat" and "Open as a page" |
| Interactive report | `widget.html` | The user asks to see the report in the chat, or wants to explore dates, options or fuel stops there |
| Full page | `index.html` | The chat tool renders HTML files from a path (then this replaces the card as the default); the user wants it on their phone, as a link or to share; or the chat cannot show HTML |

- Show one view at a time, and say in a line that the others exist.
- Skip the visuals when the user asked for a quick answer or text only, or when only one option was priced.

## Working in different tools

The skill needs three things, each with a fallback:

| Need | Used for | Without it |
|---|---|---|
| A browser the agent can drive | Reading live prices and fuel prices | Ask the user to paste totals, and mark everything unverified |
| Node.js 18 or later | `trip-check.mjs`, `build-report.mjs` | Work dates out by hand; for the visual, fill in the report viewer `assets/report-viewer.html` (see `references/visual-report.md`) |
| A way to show HTML, in the chat or as a page | The summary card and reports | Save `index.html` and give its path |

Use whatever browser, file and display tools the current assistant provides; `references/visual-report.md` lists the delivery choices by capability. Assistants that take an upload use `rental-finder-skill.zip` (`SKILL.md` at the top) or, for the Claude apps, `rental-finder-claude.zip` (the folder at the top).

## Limits

- Never book, reserve or pay. Finding the price is the whole job; the traveller books.
- Never download images or other files without the user's go-ahead.
- Never enter the traveller's name, email, membership number or payment details into any form without asking first. That includes quote-request forms such as AutoSlash, which the traveller should submit themselves.
- Do not send the traveller's home address or ZIP to routing or fuel price services; use city names and the pickup branch's ZIP.
- Only use memberships and discount codes the traveller says they hold.
- Never advise returning a round-trip rental to a different branch without changing the reservation first; the penalty can be hundreds of dollars.
- Do not install or connect tools, connectors or MCP servers as part of a search unless the user asks.

## Reference files

- `references/memberships.md`: what each membership covers and how its codes apply, including on one-way rentals. Read it whenever the traveller holds a membership.
- `references/tools.md`: trackers, comparison sites, connectors and options that rarely fit. Read it when choosing where to search.
- `references/fuel.md`: gathering route and fuel prices, and the stop planner. Read it before Step 5.
- `references/visual-report.md`: `report.json`, the report viewer, and building, checking and delivering the views. Read it before Step 7.

The first two files are dated. If a detail matters to the recommendation, confirm it on the live page.
