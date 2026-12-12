# Fuel estimate

Adds the cost of fuel to a driving trip in the rental, with planned fill-up stops chosen by price. It is an estimate: the car, the driver and the prices on the day all move it.

Fuel costs nearly the same whichever rental is chosen, so present it as an add-on to the trip total, not as a reason to pick one car over another.

## Contents
- What to collect
- The fuel block in report.json
- Get the numbers
- How the planner chooses stops
- What to tell the user

## What to collect

1. **Distance and route.** Read the driving distance and the main roads from a maps or routing service, using city names, not the user's home address. Do not quote a drive time unless the source is one a driver would trust.
2. **Fuel towns.** Pick a town with plenty of stations every 60 to 150 miles along the route, plus the start and the destination. Note each town's distance from the start. If the town distances come from a different lookup than the total, scale them so the last one equals the total.
3. **Price by ZIP.** For each town, look up regular gas near one of its ZIP codes on a fuel price site (GasBuddy's search by ZIP works). Average only the station prices listed for that ZIP, not the state figure shown beside them, and note how many stations had a price. With fewer than three, try a neighbouring ZIP or use the state average and say so.
4. **Start and end.** Use a ZIP near where the car is picked up and returned, since the last fill-up happens there.

Read these pages at a normal pace in a browser. Do not send the user's home address or ZIP to these services; the pickup branch's ZIP is enough.

## The fuel block in report.json

This is the block from `assets/report-sample.json` (invented prices). It plans at every mpg choice:

```json
"fuel": {
  "source": "Example fuel prices",
  "note": "Sample fuel prices by ZIP. Assumes 8 usable gallons a tank.",
  "oneWayMiles": 820,
  "localMiles": 60,
  "usableGallons": 8,
  "mpgChoices": [30, 35, 40],
  "mpgDefault": 35,
  "stops": [
    { "name": "Denver, CO", "zip": "80249", "mile": 0, "price": 3.10 },
    { "name": "Pueblo, CO", "zip": "81008", "mile": 115, "price": 2.95 },
    { "name": "Raton, NM", "zip": "87740", "mile": 220, "price": 3.05 },
    { "name": "Santa Fe, NM", "zip": "87507", "mile": 390, "price": 2.89 },
    { "name": "Gallup, NM", "zip": "87301", "mile": 590, "price": 3.02 },
    { "name": "Flagstaff, AZ", "zip": "86001", "mile": 675, "price": 3.40 },
    { "name": "Phoenix, AZ", "zip": "85034", "mile": 820, "price": 3.25 }
  ]
}
```

- `stops` run from the start (mile 0) to the destination (mile = `oneWayMiles`), in order of increasing mile. List at most 200 towns: the likely fuel towns only.
- **No gap between neighbouring stops may be longer than `usableGallons` x the lowest mpg choice**, or that choice has no plan and shows "n/a". Here the longest gap is 200 miles and the shortest range is 8 x 30 = 240.
- `mpgChoices` are the buttons the user can tap, at most three. Do not look up a figure for the exact model: rentals are "or similar", so offer a low, middle and high choice for the car class. Economy and compact cars run roughly 30 to 40 mpg on the highway. `mpgDefault` must be one of them.
- `usableGallons` is how much the plan lets the tank drop between fill-ups. Keep it conservative (about 8 for small cars) so no leg runs the tank near empty.
- `localMiles` is driving around the destination on a round trip. Ask, or assume about 100 for a week's visit and say so. When it is longer than one tank's range, the planner adds "While there" fill-ups at the destination's price. It may be at most 20 tanks of driving (20 x `usableGallons` x the lowest mpg choice).
- `roundTrip: false` plans the outbound drive only, for a single one-way rental. `localMiles` is then ignored, and the build warns if it is set. If the traveller will drive at the destination, add `localMiles` / mpg x the destination price to the fuel total yourself and say so in `note`.
- `note` is shown under the stop list. Keep it under about 140 characters (110 with a `logo`), or it is cut in the chat widget. Name the price source here.
- Optional:
  - `minLegMiles` (default 100): the preferred shortest gap between fill-ups. Local fill-ups are exempt, and the whole limit is dropped only when no plan fits with it.
  - `stopPenalty` (default 2): dollars of "bother" per stop, used only to prefer fewer stops.
  - `outLabel` and `backLabel`: text of the direction buttons, default "Drive out" and "Drive back".
  - `logo`: a logo key for the price source. `source` is shown only as the label of that logo, so it appears nowhere without one.

The build fails, with a message naming the field, when: `oneWayMiles`, `usableGallons` or `mpgDefault` is not a positive number; `localMiles`, `minLegMiles` or `stopPenalty` is negative or not a number; `mpgChoices` is not a list of positive numbers that includes `mpgDefault`, or lists the same mpg twice; `localMiles` is more than 20 tanks at the lowest mpg; there are more than 200 stops; `roundTrip` is not `true` or `false`; a stop lacks `name`, `zip`, `mile` or `price`, or has a price of 0 or less; the stops are out of order; or the first stop is not at mile 0 or the last not at `oneWayMiles`.

## Get the numbers

The planner is part of `scripts/build-report.mjs`, so the fuel block goes into a `report.json` with the rest of the findings. It needs `title` and at least one priced option as well as `fuel` (see `visual-report.md`). Then run:

```
node <skill folder>/scripts/build-report.mjs <working folder>/report.json --out <working folder>/out
```

The lines after `Fuel at` give the total, gallons, miles and each fill-up for `mpgDefault`, then the trip estimate. Use them in the Step 6 text report whether or not a visual is shown. For the other mpg choices, open the Fuel section of `out/index.html` and tap them. If it prints "No fuel plan", the message names the two towns that are too far apart: add a town between them or raise `usableGallons`.

Without Node, put the `report.json` into the report viewer (`visual-report.md`, "Without Node") and read the total and the stops from its Fuel section. With no way to run either, estimate by hand: total miles (2 x `oneWayMiles` + `localMiles` for a round trip) divided by the middle mpg, times the average of the town prices. Say it is a rough figure with no stop plan.

## How the planner chooses stops

It plans the whole drive, out and back, as one path:

- The car starts full and is returned full, so the gallons bought always equal the miles driven divided by mpg.
- Every stop is a fill-up to full. The planner picks which towns to stop in so that the total cost is lowest, no leg is longer than `usableGallons` times mpg, and stops are at least `minLegMiles` apart where the route allows.
- It prefers cheap towns after long legs and skips expensive ones where the range allows.

## What to tell the user

- The fuel total for the default mpg, the number of fill-ups, and the cheapest and dearest towns on the route.
- That it is an estimate, what mpg and tank size it assumes, and when the prices were read.
- The trip estimate: rental total plus fuel.
