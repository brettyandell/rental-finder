# Visual report

`scripts/build-report.mjs` turns one `report.json` into three views of the same findings. Write the JSON; never hand-write the HTML. The views supplement the text report; they do not replace it.

## Contents
- The three views
- Choosing what to show
- Build them
- Without Node: the report viewer
- report.json
- Limits of the chat widget
- What stops a build
- Logos and car pictures
- Check them
- Deliver them
- Layout rules the generator follows

## The three views

| File | What it is | Size | Scrolls |
|---|---|---|---|
| `summary.html` | A static card for the chat: the recommended deal, the trip estimate (only when there is a fuel estimate), up to three other listed options sorted by price (at most one marked caution, shown last), a count of what is still unchecked, and two buttons, "Explore in chat" and "Open as a page" | About 4 to 5.5 KB | No |
| `widget.html` | The interactive report as a fragment for the chat: one section at a time with a bottom tab bar (Deal, Dates, Options, Fuel, Notes). Dates is left out when there is no grid, and Fuel when there is no fuel estimate. Tap or swipe to change section | About 28 to 36 KB | No, fixed height |
| `index.html` | The interactive report as a complete page: every section the report has (Dates needs a grid, Fuel needs a fuel estimate) in one page that scrolls up and down, with a pinned bottom bar that jumps to a section | Larger, images embedded | Yes |

In the two interactive views, picking a date or an option updates the deal, the logo and the trip total straight away, and the fuel plan follows the mpg choice. The Options list shows the recommended option first, then the rest by price, with options marked caution last. When two options share a grid cell, the grid shows the cheapest one that is not marked caution.

The card's buttons ask for the other views in the chat ("Show the interactive rental-finder report here in the chat" and "Publish the rental-finder report as a page I can open on my phone"). They are removed when the host has no `sendPrompt` helper. The unchecked items themselves are not on the card; list them in the text report.

## Choosing what to show

Decide by what the user asked for and what the tool you are running in can do.

| Situation | Show |
|---|---|
| A search finished with two or more priced options, and the tool can show pasted HTML inside the chat | The summary card, next to the text report. This is the default |
| The user asks to see or explore the report in the chat | The interactive fragment |
| The tool renders an HTML *file* inline (it takes a path, not pasted HTML) | The full page, since no text has to pass through you. This replaces the card as the default |
| The user wants it on their phone, as a link, or to share | The full page, published or sent |
| A quick answer, a text-only request, or only one priced option | Nothing visual |
| Nothing can display HTML | The path to `index.html`, mentioned once |

Show one view at a time and mention the others in a line. An inline fragment has to be passed through you as text, so prefer the small card unless the user asks for more.

## Build them

1. Make a new empty working folder outside the user's project (a scratch or temp folder).
2. Copy `assets/report-sample.json` there as `report.json` and replace its contents with the trip's facts. Leave out the sample's `logos` and `images` unless you have real ones.
3. Run:

   ```
   node <skill folder>/scripts/build-report.mjs <working folder>/report.json --out <working folder>/out
   ```

   It writes `index.html`, `widget.html` and `summary.html` into the `--out` folder (`--out=<folder>` also works; without `--out` they go beside `report.json`), then prints the recommended option, the fuel plan, the trip estimate and any warnings. Fix the warnings that matter and rebuild.

If the report has a problem that would break a view, the script prints every problem, writes nothing and exits with an error; see "What stops a build". An unknown command-line option also stops it.

## Without Node: the report viewer

`assets/report-viewer.html` is the full page (`index.html`) without a report in it. It draws the report in the browser from JSON, and checks it with the same rules as the build. It makes only the full page; the summary card and the chat widget need Node.

- **Paste or pick.** Opened as it ships, it shows a box: paste the contents of `report.json` and press "Show report", or choose or drop the file, which shows at once. A report it cannot use gets a plain-language list of what to fix. Warnings are not shown.
- **Keep the report in the file.** The page then opens straight to the report. Where Node is available, build it with `node <skill folder>/scripts/build-report.mjs --viewer <working folder>/report.html --data <working folder>/report.json`: it checks the report with the same rules as the build, writes nothing if there are errors, prints the warnings (including images given only as `file`), and stores the report so that no text in it can break the page. By hand, copy the viewer, for example as `report.html`, and replace `{"placeholder": true}` inside `<script type="application/json" id="rf-data">...</script>` with the whole report. Before pasting, replace every `<` in the report with `\u003c` (JSON reads it as the same character); otherwise text such as `</script>` in the report breaks the page.
- **Images** must be inside the JSON as `data` (see "Logos and car pictures"). The viewer ignores `file`, and shows company names instead.

When it is published or opened in a browser it behaves exactly like `index.html`, including the fuel plan at each mpg choice.

To rebuild the empty viewer after changing the generator: `node <skill folder>/scripts/build-report.mjs --viewer <output file>`. `--data` goes only with `--viewer`.

## report.json

Only facts from the search go in. Where a term was not read, write "Not read yet." No names, emails, membership numbers or home addresses.

| Field | Meaning |
|---|---|
| `title` (required), `priceNote` | Heading, and one line saying where and when prices were read |
| `description` | Optional. One sentence summing up the report, used as the hidden heading of the chat widget and the search text of the page. A sentence is made from the title and the recommended option when it is left out |
| `source` | `{ "name": "Kayak" }`; `name` is required, names the "View on ..." button and is shown as "via Kayak" in the page header. A `logo` here is accepted but no longer shown |
| `options[]` | Every priced option. Required: `id`, `label`, `company`, `car`, `where`, `when`, `terms` (all text) and `total` (a number above 0 and under 1,000,000). Optional: `short` (short date text), `carClass`, `url` (starting `http://` or `https://`), `urlLabel` (button text when the option comes from a different site than `source`, such as "Open Costco Travel"), `logo` (logo key), `carImage` (image key), `flag` (a short badge), `caution: true` (cheap but with strings; not the default recommendation unless every option has it), `cell: [row, column]` (its place in the date grid, counted from 0: the first row and the first column are 0), `list: false` (grid only, hidden from the Options list and the card) |
| `best` | Id of the recommended option. Default: the cheapest not marked caution |
| `baseline`, `baselineLabel` | Id of the option the user first asked for, and how to name it (default "the original dates"); each deal then shows how much more or less it costs |
| `grid` | `rows` and `cols` (the date labels, at least one each), `corner` (label over the row labels, default "Leave"), `across` (label over the columns, default "Back"), `caption` (default "Tap a price to pick those dates."), `note`. Leave it out when only one date pair was priced |
| `fuel` | See `fuel.md`. Leave it out when no fuel estimate was made |
| `notChecked[]`, `notesTitle`, `footer` | Everything unverified; the heading of the Notes section (default "Not checked yet"); credits or caveats |
| `logos`, `images` | Image files or data, see below |

Give each listed option its own `label`, so options can be told apart; the build warns about repeats. The summary card shows up to three listed options besides the recommended one, sorted by price, so use `list: false` for options that only belong in the grid.

## Limits of the chat widget

The widget has a fixed height and cannot scroll, so each section must fit its panel. The build warns when a report goes past these limits; fix every such warning before showing the widget:

- At most 6 listed options.
- A date grid of at most 4 rows and 5 columns. With 4 rows, keep the caption and the note to about 4 lines between them (about 50 characters a line). Put the shorter list of dates in the rows, and drop the dearest rows.
- For each option, `where`, `when` and `terms` together come to about 6 lines (about 42 characters a line; each sentence of `terms` starts a new line), and `terms` has at most 3 sentences. With more, the widget shows the first 2 and "N more on the full page"; terms that still do not fit are dropped and counted the same way. The page shows them all. Every period followed by a space starts a new sentence, so write terms without abbreviations that end in a period: "9 am", "Saint Louis".
- A company name of at most 16 characters when it has no logo.
- In the Options list, `company` plus `short` (or `when`) fits one line at 340 px: at most 28 characters, 21 for the recommended option and 25 for one marked caution. Longer, and the end of the company name is cut (the line reads dates, then company).
- `notChecked`, `priceNote` and `footer` together stay short: a handful of one-line items.
- `fuel`: at most 3 mpg choices, and a `note` under about 140 characters (110 with a fuel logo).
- An inline logo of at most 2048 bytes (see below).

## What stops a build

These are errors, not warnings: the script writes nothing until they are fixed.

- `title` missing; `options` missing or empty; an option without `id`, `label`, `company`, `car`, `where`, `when` or `terms`, or with any of them not text; a `total` that is not a number above 0 and under 1,000,000; a repeated `id`.
- `best` or `baseline` that is not text or matches no option id.
- A `url` that does not start with `http://` or `https://`.
- `caution` or `list` that is not `true` or `false`.
- `source` without a `name`; `notChecked` that is not a list of text; text fields given as numbers or lists.
- A `grid` without `rows` and `cols`; a `cell` when there is no grid, or a `cell` outside the grid.
- `logos` or `images` entries that are not objects, or a `data` value that is not a base64 image `data:` URI.
- Any of the fuel problems listed in `fuel.md`, including an mpg listed twice in `mpgChoices`, `localMiles` of more than 20 tanks at the lowest mpg, and more than 200 `stops`.

A report that still has the old `maker` field builds, with a warning that it was ignored.

## Logos and car pictures

Images are optional. Without them the views show company names in the logo tiles.

- The comparison site's result cards carry a logo for each company and a picture for each car. Note the image addresses while reading prices.
- **Ask before downloading.** Say how many files, from which site, and roughly how large, and wait for a yes. Download only those files. Never substitute images from another source.
- Declare them in `report.json`, with paths relative to it:

  ```json
  "logos":  { "avis": { "file": "logos/avis.png", "inlineFile": "logos-small/avis.png" } },
  "images": { "soul": { "file": "img/soul.png" } }
  ```

- Files must be inside the report's folder. One that is outside it, missing, or not PNG, JPEG, WebP, GIF or SVG is skipped with a warning.
- Instead of `file`, an entry can carry the image itself as `"data": "data:image/png;base64,..."` (PNG, JPEG, GIF, WebP or SVG). The build uses `data` when there is no `file` or the file cannot be used, and the report viewer reads only `data`.
- The page embeds the full image. The two chat views embed a logo only when it is at most 2048 bytes, because they are passed through you as text. Make small copies with `python <skill folder>/scripts/shrink-logos.py logos logos-small` (needs Pillow; the output folder must differ from the source) and point `inlineFile` at them. Car pictures never go in the chat views.
- Car pictures from comparison sites are usually drawings of the car type. Say so in `footer`, and credit the logo owners.
- Logos belong to their companies. Use them only in the user's own report, never in material that could suggest the companies endorse it.

## Check them

`summary.html` needs no check beyond the build's warnings.

Before sharing the page, open `out/index.html` at phone width (about 390 px) and confirm:
- the page scrolls up and down through every section the report has, with the header and the bottom bar staying in place;
- each bottom-bar button jumps to its section, and the highlighted button follows the section being read;
- tapping a date or an option changes the deal and the trip total;
- logos load, nothing scrolls sideways, and it reads well in light and dark.

Reload with a fresh address (add `?v=2`) after rebuilding, or the browser may show the old copy.

Before showing `widget.html`, test that every section fits at 380 px and at 340 px. Make a test file in the working folder (not in `out`) that contains, in order: the line `<!DOCTYPE html><meta charset="utf-8"><div style="width:380px">`, the whole of `out/widget.html`, the line `</div>`, and the script below. Make a second one with `340px`. Open each from disk in a browser. The script tries every listed option, every mpg choice and both directions, then prints one line per section under the report: "fits", or "cut by N px".

```html
<pre id="fit"></pre>
<script>
setTimeout(function () {
  var r = document.querySelector('.rf'), b = r.querySelector('.rf-body'), worst = {};
  var all = function (s) { return [].slice.call(r.querySelectorAll(s)); };
  var opts = all('.rf-opt'), mpgs = all('#rf-f-mpg [role=button]'), dirs = all('#rf-f-dir [role=button]');
  function measure() {
    all('.rf-p').forEach(function (p) {
      all('.rf-p').forEach(function (x) { x.classList.toggle('on', x === p); });
      var cut = b.scrollHeight - b.clientHeight, k = p.id.slice(3);
      p.querySelectorAll('.rf-dl').forEach(function (d) { cut = Math.max(cut, d.scrollHeight - d.clientHeight); });
      worst[k] = Math.max(worst[k] || 0, cut);
    });
  }
  opts.forEach(function (o) {
    o.click();
    (mpgs.length ? mpgs : [o]).forEach(function (m) { m.click(); (dirs.length ? dirs : [m]).forEach(function (d) { d.click(); measure(); }); });
  });
  document.getElementById('fit').textContent = Object.keys(worst).map(function (k) { return k + ': ' + (worst[k] > 0 ? 'cut by ' + worst[k] + ' px' : 'fits'); }).join('\n');
}, 300);
</script>
```

A headless browser works too: Chrome with `--headless=new --virtual-time-budget=5000 --dump-dom <file URL>` prints the page with the result in the `fit` block. Every section should fit at 380 px; at 340 px a section cut by a few pixels is acceptable for a long report, but shorten the text named in the warnings if you can.

If you cannot open a page in a browser, rely on the build: fix every warning it prints, keep to the limits above, and tell the user the layout was not checked in a browser.

## Deliver them

Choose by what the tool can do, and say which one you used:

| The tool can... | Do this |
|---|---|
| Render an HTML fragment inside the chat (an inline widget tool) | Pass the contents of `out/summary.html`, or `out/widget.html` on request, unchanged. Say that you cannot see how it rendered |
| Render an HTML file inside the chat (it takes a path) | Give it the path to `out/index.html` |
| Publish files as a private page (for example Claude artifacts) | Publish `out/index.html`. It is self-contained, so no other files are needed. Leave it private. This is the dependable way to view it on a phone |
| Open a browser or preview pane | Open `out/index.html` there |
| Deploy to a free static host the user has an account with (for example Cloudflare Pages) | Only when the user asks for a public link. Put `index.html` alone in a clean folder and deploy that. Ask what the address should be called, and remind them that anyone with the link can see the trip dates and route |
| None of these | Copy `out/index.html` to a folder the user can open and give the full path |

When the user wants it on their phone, prefer the published page over anything inline. Without Node, deliver the filled-in viewer the same way as `index.html`.

## Layout rules the generator follows

Keep these if you change the generator:
- The full page is one ordinary scrolling document with every section visible, and the header and bottom bar pinned by `position: sticky`. Do not hide sections behind tabs there, lock the page to the screen height, or put content in its own scrolling box: people expect a page to scroll, and a nested scroller can fail to scroll at all in embedded viewers.
- The chat fragment has a fixed height and no scrolling, so it shows one section at a time and every section must fit its panel.
- Controls inside the report are `role="button"` elements, not `<button>`. Chat hosts restyle real buttons, which breaks the layout. Only the summary card's two follow-up buttons are real buttons, so that they take the host's own style; they are removed when the host has no `sendPrompt` helper.
- All panels are built once and only shown or hidden, and every image sits in a fixed-size tile, so nothing flickers or jumps.
- Tap targets are at least 44 px tall. No animation except the smooth jump between sections, which is turned off for people who ask for reduced motion.
- Text shows first; a logo replaces its company name only after it has loaded, so a missing image never leaves a gap.
- Colours come from the host's theme variables when present, with built-in light and dark fallbacks set by a `prefers-color-scheme` media query, which older phone browsers understand.
- Fragments carry no HTML comments, no external images, fonts or scripts, use font weights 400 and 500 only, and never go below 11 px text.
