#!/usr/bin/env node
// trip-check.mjs — date sanity checks for a rental car search (Node 18+, no dependencies).
//
//   node trip-check.mjs <pickup YYYY-MM-DD> <return YYYY-MM-DD> [--flex N] [--today YYYY-MM-DD]
//
// Prints the weekday of each date, flags Sundays and US holidays (when neighborhood
// branches are often closed or on short hours), the rental length in days, and the
// list of nearby dates to price when the traveller is flexible by N days (default 1).
// For a trip made of two one-way rentals, run it once per leg.

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_MS = 86400000;

function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  // Reject rollovers such as 2026-02-31.
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
  return d;
}

const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (d, n) => new Date(d.getTime() + n * DAY_MS);

// nth (1-based) given weekday of a month; n = -1 means the last one.
function nthWeekday(year, month, weekday, n) {
  if (n > 0) {
    const first = new Date(Date.UTC(year, month, 1));
    const offset = (weekday - first.getUTCDay() + 7) % 7;
    return new Date(Date.UTC(year, month, 1 + offset + (n - 1) * 7));
  }
  const last = new Date(Date.UTC(year, month + 1, 0));
  const offset = (last.getUTCDay() - weekday + 7) % 7;
  return new Date(Date.UTC(year, month, last.getUTCDate() - offset));
}

function holidays(year) {
  const fixed = (m, d) => new Date(Date.UTC(year, m, d));
  const thanksgiving = nthWeekday(year, 10, 4, 4);
  return new Map([
    [iso(fixed(0, 1)), "New Year's Day"],
    [iso(nthWeekday(year, 0, 1, 3)), 'Martin Luther King Jr. Day'],
    [iso(nthWeekday(year, 1, 1, 3)), "Presidents' Day"],
    [iso(nthWeekday(year, 4, 1, -1)), 'Memorial Day'],
    [iso(fixed(5, 19)), 'Juneteenth'],
    [iso(fixed(6, 4)), 'Independence Day'],
    [iso(nthWeekday(year, 8, 1, 1)), 'Labor Day'],
    [iso(thanksgiving), 'Thanksgiving'],
    [iso(addDays(thanksgiving, 1)), 'Day after Thanksgiving'],
    [iso(fixed(11, 24)), 'Christmas Eve'],
    [iso(fixed(11, 25)), 'Christmas Day'],
    [iso(fixed(11, 31)), "New Year's Eve"],
  ]);
}

function describe(d) {
  const flags = [];
  if (d.getUTCDay() === 0) flags.push('SUNDAY: many neighborhood branches are closed or on short hours');
  const h = holidays(d.getUTCFullYear()).get(iso(d));
  if (h) flags.push(`HOLIDAY (${h}): confirm the branch is open`);
  return { date: iso(d), weekday: DAYS[d.getUTCDay()], flags };
}

function line(label, info) {
  const flagText = info.flags.length ? `  <-- ${info.flags.join('; ')}` : '';
  return `${label.padEnd(8)} ${info.date} ${info.weekday}${flagText}`;
}

function main(argv) {
  const args = argv.slice(2);
  if (args.length < 2 || args.includes('--help') || args.includes('-h')) {
    console.log('Usage: node trip-check.mjs <pickup YYYY-MM-DD> <return YYYY-MM-DD> [--flex N] [--today YYYY-MM-DD]');
    return args.includes('--help') || args.includes('-h') ? 0 : 1;
  }
  const pickup = parseDate(args[0]);
  const ret = parseDate(args[1]);
  if (!pickup || !ret) { console.error('Dates must be real calendar dates in YYYY-MM-DD form.'); return 1; }

  let flex = 1;
  // "Today" is the calendar date on this machine's clock, held as UTC midnight like every other date here.
  // toISOString() would give the UTC date, which is already tomorrow during US evenings.
  const now = new Date();
  let today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  for (let i = 2; i < args.length; i++) {
    if (args[i] === '--flex') {
      const raw = args[++i];
      flex = /^\d+$/.test(raw || '') ? Number(raw) : NaN;
      if (!Number.isInteger(flex) || flex < 0 || flex > 7) { console.error('--flex must be a whole number from 0 to 7.'); return 1; }
    } else if (args[i] === '--today') {
      today = parseDate(args[++i]);
      if (!today) { console.error('--today must be YYYY-MM-DD.'); return 1; }
    } else { console.error(`Unknown option: ${args[i]}`); return 1; }
  }

  if (ret < pickup) { console.error('The return date is before the pickup date.'); return 1; }
  if (pickup < today) { console.error(`The pickup date ${iso(pickup)} is in the past (today is ${iso(today)}).`); return 1; }

  const days = Math.max(1, Math.round((ret - pickup) / DAY_MS));
  const lead = Math.round((pickup - today) / DAY_MS);

  console.log(line('Pickup:', describe(pickup)));
  console.log(line('Return:', describe(ret)));
  console.log(`Length:  ${days} rental day${days === 1 ? '' : 's'}${days >= 5 && days <= 7 ? ' (5-7 days: also price a full week, weekly rates can be cheaper)' : ''}`);
  console.log(`Lead:    ${lead} day${lead === 1 ? '' : 's'} until pickup${lead <= 14 ? ' (short notice: holiday and one-way stock may be thin, check several companies)' : ''}`);

  if (flex > 0) {
    console.log(`\nDates to price with ${flex} day${flex === 1 ? '' : 's'} of flexibility:`);
    for (const [label, base] of [['Pickup', pickup], ['Return', ret]]) {
      for (let n = -flex; n <= flex; n++) {
        const d = addDays(base, n);
        if (d < today) continue;
        if (label === 'Return' && d < pickup) continue;
        console.log('  ' + line(label + ':', describe(d)));
      }
    }
  }
  return 0;
}

process.exitCode = main(process.argv);
