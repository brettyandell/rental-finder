# Tools for finding rental car prices

Researched 2026-12-11 from public pages. Nothing here was installed or run during that research, and tools change, so treat every entry as a lead to confirm, not a guarantee. Much of it comes from search summaries and reviews, not from the tools' own pages; entries marked *unverified* are the least certain.

## Contents
- Sources, by how far to trust the total
- Price trackers
- Comparison sites
- Options that rarely fit
- AI connectors and MCP servers (candidates)
- Scrapers and APIs
- Known closures

## Sources, by how far to trust the total

This ranks sources by reliability, not by the order to search. Search in the order in SKILL.md Step 4: one comparison site first, then the companies' own sites, then membership portals.

1. **The rental companies' own sites**, with the traveller's member code applied. With the membership portals below, the only places where the final total, drop fee and mileage terms are certain.
2. **Membership portals** the traveller belongs to (Costco Travel, AAA, Sam's Club). See `memberships.md`.
3. **Comparison sites.** One is enough to start; add a second only from a different corporate family: Kayak (also runs Momondo), Priceline (also runs Rentalcars.com), Expedia (also runs Hotwire and Carrentals.com). Checking more than one site in a family mostly repeats the same stock.
4. **AutoSlash**, run by the traveller, for a coupon-applied quote and for tracking the booking afterwards.

## Price trackers

**AutoSlash** (autoslash.com), free.
- Request a quote by form; it arrives by email in about 15 minutes with coupons and membership codes applied (AAA, AARP, BJ's, Costco, Sam's Club, USAA and others).
- The form accepts a different return location, and AutoSlash says its one-way quotes include taxes and fees, so the drop fee shows in the price.
- "Track a Rental" watches an existing reservation, booked anywhere, and emails when a lower rate appears. It only helps on bookings that can be cancelled free.
- Limits: it needs a name and email, so the traveller must submit it; it is not always the cheapest; its results are bounded by what its booking partners carry, so still check Costco Travel and the companies directly.
- Most detail on its mechanics comes from reviews that appear to date from 2020 to 2022. Confirm on the live site.

**Kayak price alerts**: a "Track prices" toggle on a car search, account required. It tracks a search, not a reservation, and applies no member codes.

**Capital One Travel**: price-drop protection covers flights only. For cars it offers a price match within 24 hours of booking, for eligible cardholders.

## Comparison sites

- They show public rates. Member rates appear only through the membership portal, AutoSlash, or the company's site with the code entered.
- No source confirmed which sites include the one-way drop fee in the first price shown, and Kayak's own help pages disagree with each other on whether listed rates include taxes and fees. Treat every comparison-site price as a lead, unverified until the company's own site or a membership portal shows the full total for the exact dates and places (SKILL.md Step 4).
- Use them to find which companies serve the route and roughly what they charge, then verify on the company's site.
- The cheapest result is often a hidden-company, pay-now offer (Kayak labels it "Provider's pick"). Open the result's details to see the company, mileage and payment terms before counting it.

Kayak search links that worked on 2026-12-11, using airport codes and 24-hour pickup and return hours:

```
One-way:    https://www.kayak.com/cars/<PICKUP>/<RETURN>/<YYYY-MM-DD>-<HH>h/<YYYY-MM-DD>-<HH>h?sort=price_a
Round trip: https://www.kayak.com/cars/<PICKUP>/<YYYY-MM-DD>-<HH>h/<YYYY-MM-DD>-<HH>h?sort=price_a
```

Results show a "Total" per car. The company appears as a logo, so read it from the result's details or the logo's alt text. If the link format stops working, use the search form.

## Options that rarely fit

- **Opaque deals** (Priceline Express Deals, Hotwire Hot Rate): the company is hidden until after booking and, per a 2022 source, the booking cannot be changed. That hides the drop fee and mileage terms and prevents rebooking, so avoid them for one-way trips. Whether they are even offered on one-way rentals is unconfirmed.
- **Turo**: cannot be booked with different pickup and return locations; any change needs host approval inside the host's delivery area. Mileage is capped per listing, with a per-mile charge plus a 3% fee beyond it. Usable only for a round trip on a listing with enough miles included.
- **Relocation deals** (Transfercar, imoova): from $1 a day with no drop fee, but US stock is limited, tied to set routes and dates, and mostly RVs. Worth one look, not a plan.
- **A single round trip instead of two one-ways**: always price it. It pays for more rental days but no drop fees. Never return a round-trip rental to a different branch without changing the reservation first; the penalty can be hundreds of dollars.

## AI connectors and MCP servers (candidates)

Use one only if it is already connected in the session. Do not install or connect anything without the user asking. A connector gives one more price to compare; it does not replace checking the checkout page.

| Tool | What it is | One-way | Notes |
|---|---|---|---|
| Hertz connector for Claude | Official, published by Hertz, added November 2026 | Yes, per its listing | Hertz prices only; no loyalty or member-rate sign-in; returns a hertz.com checkout link. Listing: claude.com/connectors/hertz-car-rental |
| OctoTrip rental-cars MCP | Community, free, no key | Has a drop-off parameter | US coverage unconfirmed: examples are European and the default currency is EUR. Small project. github.com/octotrip/rental-cars |
| Kayak AI Mode, Priceline Penny | Assistants on those companies' own sites | Not verified | Run on live stock, but no independent accuracy review for cars was found |
| Expedia and Booking.com connectors | Official | No car tools | Hotels and flights only when checked |
| Unofficial Playwright servers for single brands | Community, *unverified* | Unknown | One Hertz example says in its own listing that it returns placeholder data when blocked. Do not trust for prices |

A trade article (Auto Rental News, 2026-09-14) reported an AI answer that quoted rental rates for the wrong month. Any price from an assistant or connector must be re-read on the booking page for the exact dates.

## Scrapers and APIs

- Paid scraping actors exist for Kayak (for example Apify `solidcode/kayak-scraper`, from about $1.30 per 1,000 results, with a drop-off location field) and for Turo. They put compliance with the target site's terms on the user, their success figures are run-status numbers and not price accuracy, and they miss member rates. This skill does not use them.
- No scraper was found for Costco Travel, and none was verified for Enterprise, National, Avis or Budget.
- First-party car APIs are not open to individuals: Booking.com requires an affiliate partnership, and Expedia's Rapid Car API is early access for partners.

## Known closures

- Amadeus Self-Service APIs shut down on 2026-07-17; community tools built on them likely no longer work.
- Getaround left the US in February 2025. Kyte closed in August 2025.
