// Run with: npm test   (or: node --test tests/rental-finder.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { rfPlan, rfBest, rfCheck, rfImage, viewerBundle, viewerPage } from '../skills/rental-finder/scripts/build-report.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skill = path.join(root, 'skills', 'rental-finder');
const scripts = path.join(skill, 'scripts');
const sample = path.join(skill, 'assets', 'report-sample.json');
const sampleReport = () => JSON.parse(fs.readFileSync(sample, 'utf8'));
const sampleFuel = () => sampleReport().fuel;
const run = (script, args, env) => spawnSync(process.execPath, [path.join(scripts, script), ...args], { encoding: 'utf8', env: env ? { ...process.env, ...env } : process.env });
const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'rental-finder-'));
const unix = (text) => text.replace(/\r\n/g, '\n');

// The smallest report the generator accepts. Tests change one thing in it at a time.
const option = (id, extra) => ({ id, label: 'Option ' + id, company: 'Northstar', car: 'Small car or similar', total: 300, where: 'Denver airport', when: 'Mar 14 to 21', terms: 'Unlimited miles.', ...extra });
const mini = (extra) => ({ title: 'Test report', options: [option('a'), option('b', { total: 350 })], ...extra });
const shortFuel = (extra) => ({
  oneWayMiles: 200, usableGallons: 8, mpgChoices: [30], mpgDefault: 30,
  stops: [{ name: 'Start', zip: '00001', mile: 0, price: 3 }, { name: 'Middle', zip: '00002', mile: 100, price: 3.2 }, { name: 'End', zip: '00003', mile: 200, price: 3.4 }],
  ...extra,
});
const errorsOf = (report) => rfCheck(report).errors.join('\n');
const warningsOf = (report) => rfCheck(report).warnings.join('\n');

// Builds a report in a fresh folder and returns the run plus a reader for the output files.
function buildIn(report, args = []) {
  const dir = tempDir();
  const file = path.join(dir, 'report.json');
  fs.writeFileSync(file, typeof report === 'string' ? report : JSON.stringify(report));
  const result = run('build-report.mjs', [file, ...args]);
  return { dir, file, result, read: (name) => fs.readFileSync(path.join(dir, name), 'utf8'), done: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

test('fuel plan buys exactly the fuel the trip burns', () => {
  const fuel = sampleFuel();
  for (const mpg of fuel.mpgChoices) {
    const plan = rfPlan(fuel, mpg);
    assert.ok(plan, `a plan exists at ${mpg} mpg`);
    assert.equal(plan.miles, fuel.oneWayMiles * 2 + fuel.localMiles);
    const gallons = plan.fills.reduce((total, fill) => total + fill.gallons, 0);
    assert.ok(Math.abs(gallons - plan.miles / mpg) < 1e-6, 'gallons bought equal miles divided by mpg');
    const cost = plan.fills.reduce((total, fill) => total + fill.cost, 0);
    assert.ok(Math.abs(cost - plan.cost) < 1e-6, 'the total is the sum of the fill-ups');
  }
});

test('no leg is longer than the tank range', () => {
  const fuel = sampleFuel();
  for (const mpg of fuel.mpgChoices) {
    const plan = rfPlan(fuel, mpg);
    for (const fill of plan.fills) assert.ok(fill.miles <= fuel.usableGallons * mpg + 1e-6, `${fill.name}: ${fill.miles} miles`);
  }
});

test('the sample fuel plan costs what it did before the planner changed', () => {
  const fuel = sampleFuel();
  assert.deepEqual(fuel.mpgChoices.map((mpg) => rfPlan(fuel, mpg).cost.toFixed(2)), ['172.73', '146.31', '127.68']);
});

test('the plan ends with a fill-up at the drop-off point', () => {
  const plan = rfPlan(sampleFuel(), 35);
  const last = plan.fills[plan.fills.length - 1];
  assert.equal(last.where, 'Before drop-off');
  assert.equal(last.name, sampleFuel().stops[0].name);
});

test('a one-way plan stops at the destination', () => {
  const fuel = { ...sampleFuel(), roundTrip: false };
  const plan = rfPlan(fuel, 35);
  assert.equal(plan.miles, fuel.oneWayMiles);
  assert.equal(plan.fills[plan.fills.length - 1].name, fuel.stops[fuel.stops.length - 1].name);
  assert.ok(plan.fills.every((fill) => fill.dir === 'out'));
});

test('a cheap town on the way is used', () => {
  const fuel = {
    oneWayMiles: 200, roundTrip: false, usableGallons: 10, stopPenalty: 0, minLegMiles: 0,
    stops: [
      { name: 'Start', zip: '00001', mile: 0, price: 5 },
      { name: 'Cheap', zip: '00002', mile: 100, price: 2 },
      { name: 'End', zip: '00003', mile: 200, price: 5 },
    ],
  };
  const plan = rfPlan(fuel, 30);
  assert.deepEqual(plan.fills.map((fill) => fill.name), ['Cheap', 'End']);
});

test('there is no plan when towns are further apart than the range', () => {
  const fuel = { ...sampleFuel(), usableGallons: 2 };
  assert.equal(rfPlan(fuel, 30), null);
});

test('local miles longer than a tank are split into fill-ups, not dropped', () => {
  for (const localMiles of [281, 300, 600, 900]) {
    const fuel = { ...sampleFuel(), localMiles };
    for (const mpg of fuel.mpgChoices) {
      const plan = rfPlan(fuel, mpg);
      assert.ok(plan, `a plan exists with ${localMiles} local miles at ${mpg} mpg`);
      assert.equal(plan.miles, fuel.oneWayMiles * 2 + localMiles);
      const gallons = plan.fills.reduce((total, fill) => total + fill.gallons, 0);
      assert.ok(Math.abs(gallons - plan.miles / mpg) < 1e-6, 'gallons bought equal miles divided by mpg');
      for (const fill of plan.fills) assert.ok(fill.miles <= fuel.usableGallons * mpg + 1e-6, `${fill.where}: ${fill.miles} miles`);
    }
  }
  const plan = rfPlan({ ...sampleFuel(), localMiles: 600 }, 35);
  assert.ok(plan.fills.some((fill) => fill.where === 'While there'));
  assert.equal(plan.fills.filter((fill) => fill.where === 'Before heading back').length, 1);
});

test('a short local leg does not drop the minimum leg for the rest of the route', () => {
  const fuel = {
    oneWayMiles: 460, localMiles: 60, usableGallons: 8,
    stops: [
      { name: 'A', zip: '1', mile: 0, price: 3.4 },
      { name: 'T', zip: '2', mile: 200, price: 2.6 },
      { name: 'G', zip: '3', mile: 230, price: 3.4 },
      { name: 'E', zip: '4', mile: 460, price: 3.4 },
    ],
  };
  const plan = rfPlan(fuel, 30);
  assert.deepEqual(plan.fills.map((fill) => `${fill.name}:${Math.round(fill.miles)}`), ['G:230', 'E:230', 'E:60', 'G:230', 'A:230']);
});

test('the sample builds a page, a widget and a summary card', () => {
  const out = tempDir();
  const result = run('build-report.mjs', [sample, '--out', out]);
  assert.equal(result.status, 0, result.stderr);
  const read = (name) => fs.readFileSync(path.join(out, name), 'utf8');
  const page = read('index.html'), widget = read('widget.html'), card = read('summary.html');

  assert.ok(page.startsWith('<!DOCTYPE html>'));
  assert.equal((page.match(/<div role="button" tabindex="0" data-t="/g) || []).length, 5, 'five navigation buttons');
  for (const [name, html] of [['widget.html', widget], ['summary.html', card]]) {
    assert.ok(!html.includes('<!DOCTYPE'), `${name} is a fragment`);
    assert.ok(!html.includes('<!--'), `${name} has no comments`);
  }
  for (const [name, html] of [['index.html', page], ['widget.html', widget], ['summary.html', card]]) {
    assert.ok(!html.includes('{{'), `${name} has no unfilled placeholders`);
    const script = html.match(/<script>\n?([\s\S]*?)\n?<\/script>/);
    assert.ok(script, `${name} has a script`);
    assert.doesNotThrow(() => new Function(script[1]), `${name} script parses`);
    assert.ok(!/\/\*|^\s*\/\/|;\s*\/\/ /m.test(script[1]), `${name} script carries no code comments`);
  }
  assert.ok(Buffer.byteLength(card) < 6144, 'the summary card stays under about 6 KB for the sample');
  assert.match(result.stdout, /Cheapest lead: Northstar, \$312/);
  assert.match(result.stdout, /Trip estimate with the cheapest lead: \$458/);
  assert.ok(!result.stdout.includes('Warnings:'), 'the sample builds without warnings: ' + result.stdout);
  fs.rmSync(out, { recursive: true, force: true });
});

test('the chat fragments keep to the host rules', () => {
  const out = tempDir();
  assert.equal(run('build-report.mjs', [sample, '--out', out]).status, 0);
  const widget = fs.readFileSync(path.join(out, 'widget.html'), 'utf8'), card = fs.readFileSync(path.join(out, 'summary.html'), 'utf8');
  for (const [name, html] of [['widget.html', widget], ['summary.html', card]]) {
    assert.ok(!/gradient|box-shadow|text-shadow|backdrop-filter|filter:/.test(html), `${name} is flat`);
    for (const m of html.matchAll(/font-weight:(\d+)/g)) assert.ok(['400', '500'].includes(m[1]), `${name} uses weight ${m[1]}`);
    for (const m of html.matchAll(/font(?:-size)?:(\d+)px/g)) assert.ok(+m[1] >= 11, `${name} has ${m[1]}px text`);
    assert.ok(!/https?:\/\/(?!example\.com)/.test(html), `${name} loads nothing from outside`);
    assert.ok(!/jsdelivr|simple-icons|rf-mk/.test(html), `${name} has no car-maker icon`);
  }
  assert.ok(!widget.includes('<button'), 'the widget uses role="button" elements');
  assert.equal((card.match(/<button/g) || []).length, 2, 'the card has its two follow-up buttons');
  assert.match(widget, /\.rf-frag\{height:590px/);
  assert.ok(!/overflow(-y)?:(auto|scroll)/.test(widget), 'the widget has no inner scrolling');
  assert.match(widget, /\.rf-seg \[role=button\]\{flex:1;min-height:44px/);
  assert.match(card, /\.rfs-a button\{flex:1;min-height:44px/);
  assert.match(widget, /aria-pressed/);
  assert.match(widget, /role="status"/);
  fs.rmSync(out, { recursive: true, force: true });
});

// What a built view shows before its script runs: the navigation buttons, the sections and the deal's terms.
const navOf = (html) => [...html.matchAll(/<div role="button" tabindex="0" data-t="(\w+)"/g)].map((m) => m[1]);
const sectionsOf = (html) => [...html.matchAll(/<section class="rf-p[^"]*" id="rf-(\w+)"/g)].map((m) => m[1]);
const termsOf = (html) => html.match(/<dd id="rf-d-terms">(.*?)<\/dd>/)[1];

test('the widget shows a fixed number of terms and counts the rest; the page shows them all', () => {
  const five = buildIn(mini({ options: [option('a', { terms: 'One. Two. Three. Four. Five.' }), option('b', { total: 350 })] }));
  assert.equal(five.result.status, 0, five.result.stderr);
  assert.equal(termsOf(five.read('widget.html')), '<span>One.</span><span>Two.</span><small>3 more on the full page</small>');
  assert.equal(termsOf(five.read('index.html')), '<span>One.</span><span>Two.</span><span>Three.</span><span>Four.</span><span>Five.</span>');
  five.done();

  const three = buildIn(mini({ options: [option('a', { terms: 'One. Two. Three.' }), option('b', { total: 350 })] }));
  assert.equal(termsOf(three.read('widget.html')), '<span>One.</span><span>Two.</span><span>Three.</span>', 'three terms are shown whole');
  assert.equal(termsOf(three.read('index.html')), termsOf(three.read('widget.html')));
  const widget = three.read('widget.html');
  assert.ok(widget.includes("let n = D.inline && parts.length > 3 ? 2 : parts.length;"), 'picking another option applies the same count, in the chat only');
  assert.ok(widget.includes("(parts.length - n) + ' more on the full page'"));
  assert.ok(widget.includes('while (n > 1 && over()) { n--; draw(false); }'), 'terms that wrap past the space are dropped and counted, not clipped');
  assert.match(widget, /\.rf-tight dd,\.rf-tight dd span\{white-space:nowrap;overflow:hidden;text-overflow:ellipsis\}/);
  three.done();

  const four = mini({ options: [option('a', { terms: 'One. Two. Three. Four.' }), option('b', { total: 350 })] });
  const api = vm.runInNewContext(`${viewerBundle()}\n({ shell })`, {});
  four.best = 'a';
  assert.equal(termsOf(api.shell(four, 'page', null)), '<span>One.</span><span>Two.</span><span>Three.</span><span>Four.</span>', 'the viewer shows every term');
  assert.equal(termsOf(api.shell(four, 'frag', null)), '<span>One.</span><span>Two.</span><small>2 more on the full page</small>');
  assert.match(warningsOf(mini({ options: [option('a', { terms: 'One. Two. Three. Four. Five. Six.' })] })), /says how many more are on the full page/);
  assert.match(warningsOf(four), /options\[0\] \("a"\): "terms" has 4 sentences; the inline widget shows the first 2 and says "2 more on the full page"/);
  assert.equal(warningsOf(mini({ options: [option('a', { terms: 'One. Two. Three.' })] })), '', 'three short terms need no advice');
});

test('a trailing space or a blank line in the terms is not a sentence', () => {
  const spaced = buildIn(mini({ options: [option('a', { terms: 'One. Two. Three. ' }), option('b', { total: 350 })] }));
  assert.equal(spaced.result.status, 0, spaced.result.stderr);
  assert.equal(termsOf(spaced.read('widget.html')), '<span>One.</span><span>Two.</span><span>Three.</span>', 'a trailing space adds no empty sentence');
  assert.equal(termsOf(spaced.read('index.html')), termsOf(spaced.read('widget.html')));
  assert.ok(!spaced.result.stdout.includes('Warnings:'), spaced.result.stdout);
  spaced.done();
  assert.equal(warningsOf(mini({ options: [option('a', { terms: 'Line one\n\nLine two\r\nLine three' })] })), '', 'blank lines are not sentences');
});

test('long unbroken text wraps, and names the page would read differently are rejected', () => {
  const built = buildIn(mini());
  assert.match(built.read('widget.html'), /\.rf\{[^}]*overflow-wrap:anywhere/);
  assert.match(built.read('index.html'), /\.rf\{[^}]*overflow-wrap:anywhere/);
  assert.match(built.read('summary.html'), /\.rfs\{[^}]*overflow-wrap:anywhere/);
  built.done();
  const hidden = JSON.parse(JSON.stringify(mini({ fuel: shortFuel() })).replace('"oneWayMiles"', '"__proto__":{"roundTrip":false},"oneWayMiles"'));
  assert.match(errorsOf(hidden), /"__proto__" cannot be used as a name/);
  assert.match(warningsOf(mini({ grid: { rows: ['Sat 13'], cols: ['Sun 21'] } })), /The date grid shows no prices/);
  assert.match(errorsOf(mini({ options: [option('a', { terms: '   ' })] })), /options\[0\] is missing "terms"/);
});

test('sections with nothing to show get no tab and no place in the keyboard order', () => {
  const grid = { rows: ['Sat 13'], cols: ['Sun 21', 'Mon 22'] };
  const cells = [option('a', { cell: [0, 0] }), option('b', { total: 350, cell: [0, 1] })];
  const cases = [
    [mini(), ['deal', 'opts', 'notes'], 'three sections: the selected deal, all options, and what has not been checked'],
    [mini({ fuel: shortFuel() }), ['deal', 'opts', 'fuel', 'notes'], 'four sections: the selected deal, all options, a fuel estimate with fill-up stops, and what has not been checked'],
    [mini({ grid, options: cells }), ['deal', 'dates', 'opts', 'notes'], 'four sections: the selected deal, a date grid, all options, and what has not been checked'],
    [mini({ grid, options: cells, fuel: shortFuel() }), ['deal', 'dates', 'opts', 'fuel', 'notes'], 'five sections'],
  ];
  for (const [report, tabs, sentence] of cases) {
    const built = buildIn(report);
    assert.equal(built.result.status, 0, built.result.stderr);
    for (const name of ['widget.html', 'index.html']) {
      const html = built.read(name);
      assert.deepEqual(navOf(html), tabs, `${name}: the bar has one button for each section, in order`);
      assert.deepEqual(sectionsOf(html), tabs, `${name}: only those sections are drawn`);
      assert.equal((html.match(/aria-current="page"/g) || []).length, 1);
      assert.ok(html.includes(sentence), `${name}: the hidden summary names the sections that exist`);
    }
    built.done();
  }
  const widget = buildIn(mini());
  const html = widget.read('widget.html');
  assert.ok(html.includes("const order = Array.prototype.map.call(all('.rf-nav [role=button]'), (b) => b.dataset.t);"), 'swiping follows the buttons that were drawn');
  assert.ok(!html.includes('Only one set of dates was priced') && !html.includes('No fuel estimate was made'), 'no placeholder panes are left');
  assert.match(html, /id="rf-s-lab">rental total</);
  widget.done();
  const api = vm.runInNewContext(`${viewerBundle()}\n({ shell, rfTabs })`, {});
  const plain = mini();
  plain.best = 'a';
  assert.deepEqual(navOf(api.shell(plain, 'page', null)), ['deal', 'opts', 'notes'], 'the viewer hides the same tabs');
  assert.deepEqual(JSON.parse(JSON.stringify(api.rfTabs(sampleReport()))).map((t) => t[0]), ['deal', 'dates', 'opts', 'fuel', 'notes']);
});

test('dates lead the option lines, the car is for the page, and an empty notes list says so', () => {
  const out = tempDir();
  assert.equal(run('build-report.mjs', [sample, '--out', out]).status, 0);
  const read = (name) => fs.readFileSync(path.join(out, name), 'utf8');
  const page = read('index.html'), widget = read('widget.html'), card = read('summary.html');
  for (const html of [page, widget]) {
    assert.match(html, /id="rf-s-what">Mar 14 to 21 · Northstar<\/b>/);
    assert.ok(html.includes("t.appendChild(el('small', '', (o.short || o.when) + ' · ' + o.company));"));
    assert.ok(html.includes("t.appendChild(el('small', 'rf-oc', bare(o.car)));"));
    assert.ok(html.includes("el('p', 'rf-cap rf-none', 'No open items were recorded for this report.')"));
    assert.match(html, /\.rf-frag \.rf-oc\{display:none\}/);
    assert.match(html, /\.rf \.rf-cell\.sel,\.rf \.rf-opt\.sel\{border-color:var\(--a\);background:var\(--bg-accent,var\(--fab\)\)\}/, 'selected is a fill, focus stays a ring');
  }
  assert.match(card, /<div class="rfs-r"><div>Round trip, 8 days<small>Mar 14 to 22 · Blue Mesa<\/small>/);
  assert.equal((card.match(/class="rfs-r"/g) || []).length, 3, 'the card lists three other options');
  assert.match(page, /<div class="rf-s">Sample data with made-up companies, not real prices<span class="rf-via"> · via Example Cars<\/span><\/div>/);
  assert.match(widget, /\.rf-frag \.rf-via\{display:none\}/);
  assert.ok(!page.includes('rf-src') && !widget.includes('rf-src'), 'the source is named in text, not on a tile');
  fs.rmSync(out, { recursive: true, force: true });
});

test('the sample keeps its made-up figures and its small, plain logos', () => {
  const report = sampleReport();
  const total = (id) => report.options.find((o) => o.id === id).total;
  assert.equal(total(report.best), 312);
  assert.equal(total(report.baseline), 364);
  const out = tempDir();
  assert.equal(run('build-report.mjs', [sample, '--out', out]).status, 0);
  const card = fs.readFileSync(path.join(out, 'summary.html'), 'utf8'), page = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  assert.match(page, /id="rf-d-save">\$52 less than the original dates</);
  assert.match(card, /\$52 less than the original dates/);
  assert.match(card, /\$364<small>\+\$52<\/small>/);
  fs.rmSync(out, { recursive: true, force: true });
  for (const name of ['northstar', 'bluemesa', 'lot9', 'examplecars']) {
    const svg = fs.readFileSync(path.join(skill, 'assets', 'sample', name + '.svg'), 'utf8');
    assert.ok(Buffer.byteLength(svg) < 2048, `${name}.svg fits the inline logo limit`);
    assert.match(svg, /font-family="Arial,Helvetica,sans-serif"/, `${name}.svg names a font every system draws at a normal bold`);
    assert.ok(!/Segoe|letter-spacing|font-weight="[89]00"/.test(svg), `${name}.svg`);
  }
  assert.ok(Object.values(report.logos).every((def) => fs.existsSync(path.join(skill, 'assets', def.file))));
});

test('a report without options is rejected', () => {
  const out = tempDir();
  const bad = path.join(out, 'report.json');
  fs.writeFileSync(bad, JSON.stringify({ title: 'Empty', options: [] }));
  const result = run('build-report.mjs', [bad]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /options/);
  assert.ok(!fs.existsSync(path.join(out, 'index.html')), 'nothing is written for a bad report');
  fs.rmSync(out, { recursive: true, force: true });
});

test('the report check accepts the sample and a minimal report', () => {
  assert.deepEqual(rfCheck(sampleReport()), { errors: [], warnings: [] });
  assert.deepEqual(rfCheck(mini()).errors, []);
});

test('the report check rejects wrong shapes with a message, never a crash', () => {
  for (const bad of [null, 5, 'text', []]) assert.match(errorsOf(bad), /JSON object/);
  assert.match(errorsOf({ options: [option('a')] }), /"title" is required/);
  assert.match(errorsOf(mini({ options: [null] })), /options\[0\] must be an object/);
  assert.match(errorsOf(mini({ options: 'none' })), /"options" must list at least one option/);
  assert.match(errorsOf(mini({ notChecked: 'Deposit not read' })), /"notChecked" must be a list/);
  assert.match(errorsOf(mini({ source: 'Example Cars' })), /"source" must look like/);
  assert.match(errorsOf(mini({ logos: { k: null } })), /logos\["k"\] must be an object/);
  assert.match(errorsOf(mini({ images: [] })), /"images" must be an object/);
  assert.match(errorsOf(mini({ fuel: shortFuel({ stops: [null, null] }) })), /fuel\.stops\[0\] needs name, zip, mile and price/);
  assert.match(errorsOf(mini({ fuel: 'yes' })), /"fuel" must be an object/);
  assert.match(errorsOf(mini({ options: [option('a', { total: '300' })] })), /total must be a positive number/);
  assert.match(errorsOf(mini({ options: [option('a', { car: 7 })] })), /options\[0\]\.car must be text/);
  assert.match(errorsOf(mini({ options: [option('a', { list: 'false' })] })), /options\[0\]\.list must be true or false/);
});

test('option ids, best and baseline must be text', () => {
  assert.match(errorsOf(mini({ options: [option(1), option(2)] })), /options\[0\]\.id must be text in quotes, such as "1"/);
  assert.match(errorsOf(mini({ best: 2 })), /"best" must be an option id in quotes/);
  assert.match(errorsOf(mini({ baseline: 1 })), /"baseline" must be an option id in quotes/);
  assert.match(errorsOf(mini({ best: 'zzz' })), /"best" does not match any option id/);
  assert.match(errorsOf(mini({ options: [option('a'), option('a')] })), /duplicate option id: a/);
});

test('the grid and its cells are checked', () => {
  const grid = { rows: ['Sat 13', 'Sun 14'], cols: ['Sun 21', 'Mon 22'] };
  const withCells = (...cells) => mini({ grid, options: cells.map((cell, i) => option('o' + i, cell === undefined ? {} : { cell })) });
  assert.deepEqual(rfCheck(withCells([0, 0], [1, 1])).errors, []);
  assert.match(errorsOf(mini({ grid: {} })), /"grid" needs "rows" and "cols"/);
  assert.match(errorsOf(mini({ grid: { rows: ['a'] } })), /"grid" needs "rows" and "cols"/);
  assert.match(errorsOf(mini({ grid: { rows: [], cols: ['a'] } })), /"grid" needs "rows" and "cols"/);
  assert.match(errorsOf(mini({ options: [option('a', { cell: [0, 0] })] })), /has "cell" but there is no "grid"/);
  assert.match(errorsOf(withCells([2, 2])), /options\[0\]\.cell must be \[row, column\] counted from 0/, 'a 1-based cell is outside a 2 x 2 grid');
  assert.match(errorsOf(withCells([5, 5])), /counted from 0/);
  assert.match(errorsOf(withCells([-1, 0])), /counted from 0/);
  assert.match(errorsOf(withCells('0,0')), /counted from 0/);
  assert.match(errorsOf(withCells([0.5, 0])), /counted from 0/);
  assert.match(errorsOf(withCells([0])), /counted from 0/);

  const shared = withCells([0, 0], [0, 0]);
  assert.deepEqual(rfCheck(shared).errors, [], 'two options for the same dates are allowed');
  assert.match(warningsOf(shared), /share grid cell \[0,0\]/);
  const hidden = mini({ grid, options: [option('a', { cell: [0, 0], total: 400 }), option('b', { cell: [0, 0], total: 200, list: false }), option('c', { cell: [0, 0], total: 300, list: false }), option('d', { list: false })] });
  assert.doesNotMatch(warningsOf(hidden), /options\[1\] \("b"\) cannot be reached/, 'the cheapest option of a cell is the one shown');
  assert.match(warningsOf(hidden), /options\[2\] \("c"\) cannot be reached.*another option is shown in its grid cell/);
  assert.match(warningsOf(hidden), /options\[3\] \("d"\) cannot be reached.*no grid cell/);

  const tall = { rows: ['1', '2', '3', '4', '5'], cols: ['1', '2', '3', '4', '5', '6'] };
  assert.match(warningsOf(mini({ grid: tall })), /5 rows; more than 4 do not fit/);
  assert.match(warningsOf(mini({ grid: tall })), /6 columns; more than 5 may not fit/);
});

test('only http and https links are accepted', () => {
  for (const url of ['javascript:alert(document.domain)', 'data:text/html,<script>alert(1)</script>', ' javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'vbscript:x', 'file:///etc/passwd', '//example.com/x', 'example.com/x']) {
    assert.match(errorsOf(mini({ options: [option('a', { url })] })), /options\[0\]\.url must start with http:\/\/ or https:\/\//, url);
  }
  for (const url of ['https://example.com/cars', 'http://example.com/cars', 'HTTPS://EXAMPLE.COM', '']) {
    assert.deepEqual(rfCheck(mini({ options: [option('a', { url })] })).errors, [], url);
  }
  const built = buildIn(mini({ options: [option('a', { url: 'javascript:alert(1)' })] }));
  assert.equal(built.result.status, 1);
  assert.match(built.result.stderr, /build-report: options\[0\]\.url must start with/);
  assert.ok(!fs.existsSync(path.join(built.dir, 'index.html')));
  built.done();
});

test('fuel numbers are checked', () => {
  const bad = (extra, pattern) => assert.match(errorsOf(mini({ fuel: shortFuel(extra) })), pattern);
  assert.deepEqual(rfCheck(mini({ fuel: shortFuel() })).errors, []);
  bad({ localMiles: '60' }, /fuel\.localMiles must be a number, 0 or more/);
  bad({ localMiles: -50 }, /fuel\.localMiles must be a number, 0 or more/);
  bad({ usableGallons: 0 }, /fuel\.usableGallons must be a positive number/);
  bad({ oneWayMiles: -200 }, /fuel\.oneWayMiles must be a positive number/);
  bad({ mpgChoices: ['30', 35, 0, -5] }, /fuel\.mpgChoices must be a list of positive numbers/);
  bad({ mpgChoices: 30 }, /fuel\.mpgChoices must be a list of positive numbers/);
  bad({ mpgChoices: [35] }, /fuel\.mpgChoices must include fuel\.mpgDefault/);
  bad({ minLegMiles: -1 }, /fuel\.minLegMiles must be a number, 0 or more/);
  bad({ stopPenalty: 'two' }, /fuel\.stopPenalty must be a number, 0 or more/);
  bad({ roundTrip: 'no' }, /fuel\.roundTrip must be true or false/);
  bad({ stops: [{ name: 'Start', zip: '1', mile: 0, price: 0 }, { name: 'End', zip: '2', mile: 200, price: -3 }] }, /fuel\.stops\[0\]\.price must be more than 0[\s\S]*fuel\.stops\[1\]\.price must be more than 0/);
  bad({ stops: [{ name: 'Start', zip: '1', mile: 0, price: 3 }] }, /fuel\.stops needs at least the start and the destination/);
  bad({ stops: [{ name: 'Start', zip: '1', mile: 5, price: 3 }, { name: 'End', zip: '2', mile: 200, price: 3 }] }, /first fuel stop must be the start, at mile 0/);
  bad({ stops: [{ name: 'Start', zip: '1', mile: 0, price: 3 }, { name: 'End', zip: '2', mile: 150, price: 3 }] }, /last fuel stop must be the destination/);
  bad({ stops: [{ name: 'Start', zip: '1', mile: 0, price: 3 }, { name: 'Far', zip: '2', mile: 250, price: 3 }, { name: 'End', zip: '3', mile: 200, price: 3 }] }, /fuel\.stops must be in order of increasing mile/);

  assert.match(warningsOf(mini({ fuel: shortFuel({ usableGallons: 2 }) })), /No fuel plan at 30 mpg, the default\. Start and Middle are 100 miles apart, more than the 60-mile range/);
  assert.match(warningsOf(mini({ fuel: shortFuel({ roundTrip: false, localMiles: 40 }) })), /fuel\.localMiles is ignored when "roundTrip" is false/);
  assert.equal(warningsOf(mini({ fuel: shortFuel({ localMiles: 700 }) })), '', 'local miles longer than a tank still plan');
});

test('the default recommendation is the cheapest option without a caution', () => {
  assert.equal(rfBest(mini({ options: [option('a', { total: 500 }), option('b', { total: 100, caution: true }), option('c', { total: 300 })] })), 'c');
  assert.equal(rfBest(mini({ options: [option('a', { total: 500, caution: true }), option('b', { total: 100, caution: true })] })), 'b', 'when every option has a caution, the cheapest of them');
  assert.equal(rfBest(mini({ best: 'a' })), 'a');
  assert.match(warningsOf(mini({ best: 'a', options: [option('a', { caution: true }), option('b')] })), /recommended option \("a"\) is marked caution/);

  const dearer = buildIn(mini({ best: 'b', fuel: shortFuel() }));
  assert.equal(dearer.result.status, 0, dearer.result.stderr);
  assert.match(dearer.result.stdout, /^Recommended: Northstar, \$350/m, 'a dearer pick is not called the cheapest lead');
  assert.match(dearer.result.stdout, /Trip estimate with the recommended option: \$/);
  assert.match(dearer.read('summary.html'), /<h2 class="sr-only">Test report\. Recommended: Northstar, \$350, Mar 14 to 21\. 1 other option listed\.<\/h2>/);
  assert.ok(!dearer.read('summary.html').includes('five sections'), 'the card is not described as an app');
  dearer.done();

  const risky = buildIn(mini({ best: 'a', options: [option('a', { total: 100, caution: true }), option('b')] }));
  assert.match(risky.result.stdout, /Recommended: Northstar, \$100.*marked caution/);
  assert.match(risky.read('summary.html'), /<p class="rfs-t">.*<span class="w">read the terms first<\/span><\/p>/);
  assert.match(risky.read('summary.html'), /\.rfs \.w\{color:var\(--w\)\}/);
  risky.done();
});

test('advice is given for content that will not fit or cannot be told apart', () => {
  assert.match(warningsOf(mini({ options: 'abcdefg'.split('').map((id) => option(id)) })), /7 options are listed; more than 6 may not fit/);
  assert.match(warningsOf(mini({ options: [option('a', { label: 'Round trip' }), option('b', { label: 'Round trip' })] })), /2 listed options share the label "Round trip"/);
  assert.match(warningsOf(mini({ options: [option('a', { company: 'Northstar and Blue Mesa' })] })), /company name "Northstar and Blue Mesa" is too long for the logo tile/);
  assert.match(warningsOf(mini({ options: [option('a', { when: 'Sun Mar 14 to Sun Mar 21' })] })), /too long for one line of the Options list\. Add a shorter "short"/);
  assert.match(warningsOf(mini({ options: [option('a', { terms: 'One. Two. Three. Four. Five. Six.' })] })), /"where", "when" and "terms" come to about 8 lines/);
  assert.match(warningsOf(mini({ options: [option('a', { maker: 'example' })] })), /"maker" is no longer used/);
  assert.match(warningsOf(mini({ notChecked: Array.from({ length: 14 }, (_, i) => `Thing number ${i} that nobody has opened yet.`) })), /"notChecked" list.*may not fit/);
});

test('totals with cents add up to the figures shown beside them', () => {
  const report = sampleReport();
  report.options[0].total = 312.47;
  delete report.logos;
  delete report.images;
  const built = buildIn(report);
  assert.equal(built.result.status, 0, built.result.stderr);
  assert.match(built.result.stdout, /Trip estimate with the cheapest lead: \$458/, '$312 + $146, not the rounded sum $459');
  assert.match(built.read('summary.html'), /\$312 rental \+ \$146 fuel[^<]*<\/div><div class="d"><b>\$458<\/b>/);
  for (const name of ['index.html', 'widget.html']) {
    assert.match(built.read(name), /id="rf-s-math">\$312 rental \+ \$146 fuel<\/small>/);
    assert.match(built.read(name), /id="rf-s-tot">\$458<\/span>/);
  }
  built.done();
});

test('counts of one are singular', () => {
  const built = buildIn(mini({ fuel: shortFuel({ oneWayMiles: 100, stops: [{ name: 'Start', zip: '00001', mile: 0, price: 3 }, { name: 'End', zip: '00003', mile: 100, price: 3.4 }] }), notChecked: ['Member rates.'] }));
  assert.equal(built.result.status, 0, built.result.stderr);
  assert.match(built.result.stdout, /, 1 fill-up\n/);
  assert.match(built.read('summary.html'), /1 thing not checked yet\./);
  assert.match(built.read('widget.html'), /1 thing not checked yet</);
  assert.ok(built.read('widget.html').includes("(k === 1 ? ' stop' : ' stops')"), 'the direction switch says "1 stop"');
  assert.match(built.read('widget.html'), /id="rf-s-lab">trip estimate</);
  assert.ok(built.read('widget.html').includes("q('#rf-s-lab').textContent = p ? 'trip estimate' : 'rental total'"), 'the total label follows the mpg choice');
  built.done();
});

test('a report saved with a byte order mark still builds', () => {
  const built = buildIn('\uFEFF' + JSON.stringify(mini()));
  assert.equal(built.result.status, 0, built.result.stderr);
  assert.ok(fs.existsSync(path.join(built.dir, 'index.html')));
  built.done();
});

test('unknown or malformed command-line options stop the build', () => {
  const dir = tempDir();
  const file = path.join(dir, 'report.json');
  fs.writeFileSync(file, JSON.stringify(mini()));
  const wrote = () => fs.existsSync(path.join(dir, 'index.html'));

  let result = run('build-report.mjs', [file, '--outt', path.join(dir, 'o3')]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /unknown option: --outt/);
  result = run('build-report.mjs', [file, '--out']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /--out needs a folder/);
  result = run('build-report.mjs', [file, '--out=']);
  assert.equal(result.status, 1);
  result = run('build-report.mjs', [file, file]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /only one report\.json/);
  result = run('build-report.mjs', ['--viewer', path.join(dir, 'v.html'), file]);
  assert.equal(result.status, 1);
  assert.ok(!wrote(), 'none of the rejected commands wrote beside the JSON');

  result = run('build-report.mjs', [file, '--out=' + path.join(dir, 'o2')]);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(fs.existsSync(path.join(dir, 'o2', 'widget.html')), '--out=<folder> is accepted');
  result = run('build-report.mjs', ['--out', path.join(dir, 'o1'), file]);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(fs.existsSync(path.join(dir, 'o1', 'summary.html')), 'the option may come before the file');
  assert.ok(!wrote());
  assert.equal(run('build-report.mjs', ['--help']).status, 0);
  assert.equal(run('build-report.mjs', []).status, 1);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the generator runs through a symlink or junction', (t) => {
  const dir = tempDir();
  const link = path.join(dir, 'linked-skill');
  try { fs.symlinkSync(skill, link, 'junction'); } catch (error) { fs.rmSync(dir, { recursive: true, force: true }); t.skip('cannot create a link here: ' + error.code); return; }
  const out = path.join(dir, 'out');
  const result = spawnSync(process.execPath, [path.join(link, 'scripts', 'build-report.mjs'), sample, '--out', out], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /index\.html/);
  for (const name of ['index.html', 'widget.html', 'summary.html']) assert.ok(fs.existsSync(path.join(out, name)), name + ' was written');
  fs.unlinkSync(link);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('logo and image keys cannot break out of the script', () => {
  const dir = tempDir();
  fs.writeFileSync(path.join(dir, 'tiny.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><rect width="4" height="4"/></svg>');
  const evil = 'x</script><img src=x onerror=document.title=1>';
  const report = mini({ logos: { [evil]: { file: 'tiny.svg' } }, images: { [evil]: { file: 'tiny.svg' } }, options: [option('a', { logo: evil, carImage: evil }), option('b', { logo: 'constructor' })], best: 'b' });
  fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(report));
  const result = run('build-report.mjs', [path.join(dir, 'report.json')]);
  assert.equal(result.status, 0, result.stderr);
  for (const name of ['index.html', 'widget.html', 'summary.html']) {
    const html = fs.readFileSync(path.join(dir, name), 'utf8');
    assert.ok(!html.includes('</script><img'), `${name} keeps the key inside the script`);
    assert.equal((html.match(/<\/script>/g) || []).length, 1, `${name} has one script end tag`);
    assert.ok(!html.includes('native code'), `${name} does not read inherited properties as logos`);
  }
  assert.ok(fs.readFileSync(path.join(dir, 'index.html'), 'utf8').includes('x\\u003c/script>\\u003cimg'));
  fs.rmSync(dir, { recursive: true, force: true });
});

test('image files are read once, from the report folder only', () => {
  const dir = tempDir();
  const inner = path.join(dir, 'report');
  fs.mkdirSync(path.join(inner, '..sub'), { recursive: true });
  const svg = (marker) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><title>${marker}</title></svg>`;
  fs.writeFileSync(path.join(dir, 'secret.svg'), svg('OUTSIDE'));
  fs.writeFileSync(path.join(inner, '..sub', 'ok.svg'), svg('INSIDE'));
  const report = mini({
    logos: { gone: { file: 'nope.png' }, up: { file: '../secret.svg' }, abs: { file: path.join(dir, 'secret.svg') }, ok: { file: '..sub/ok.svg' } },
    options: [option('a', { logo: 'ok' }), option('b', { logo: 'gone' })],
  });
  fs.writeFileSync(path.join(inner, 'report.json'), JSON.stringify(report));
  const result = run('build-report.mjs', [path.join(inner, 'report.json')]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal((result.stdout.match(/image not found, skipped: nope\.png/g) || []).length, 1, 'a missing file warns once');
  assert.equal((result.stdout.match(/image outside the report folder, skipped/g) || []).length, 2);
  const page = fs.readFileSync(path.join(inner, 'index.html'), 'utf8');
  assert.ok(page.includes(Buffer.from(svg('INSIDE')).toString('base64')), 'a folder whose name starts with two dots is still inside');
  assert.ok(!page.includes(Buffer.from(svg('OUTSIDE')).toString('base64')), 'a file outside the report folder is not embedded');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('images can be given as data: URIs instead of files', () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  assert.equal(rfImage({ data: png }), png);
  for (const data of ['https://example.com/logo.png', 'javascript:alert(1)', 'data:text/html;base64,PGI+', 'data:image/svg+xml;utf8,<svg onload=alert(1)>', 'data:image/png;base64,AAAA" onerror="alert(1)', png + '\n<script>']) {
    assert.equal(rfImage({ data }), '', data);
    assert.match(errorsOf(mini({ logos: { k: { data } } })), /logos\["k"\]\.data must be a base64 image data: URI/);
  }
  const built = buildIn(mini({ logos: { star: { data: png } }, images: { car: { data: png } }, options: [option('a', { logo: 'star', carImage: 'car' }), option('b')] }));
  assert.equal(built.result.status, 0, built.result.stderr);
  assert.match(built.result.stdout, /index\.html\s+\d+ bytes\s+\(2 images embedded\)/);
  assert.match(built.result.stdout, /widget\.html\s+\d+ bytes\s+\(1 logos embedded\)/);
  assert.ok(built.read('index.html').includes(`"car:car":"${png}"`));
  assert.ok(built.read('summary.html').includes(`<img src="${png}" alt="Northstar"`));
  built.done();
});

test('the no-code viewer is up to date and ships with the placeholder', () => {
  const shipped = path.join(skill, 'assets', 'report-viewer.html');
  assert.ok(fs.existsSync(shipped), 'assets/report-viewer.html exists (make it with: npm run viewer)');
  const dir = tempDir();
  const fresh = path.join(dir, 'viewer.html');
  const result = run('build-report.mjs', ['--viewer', fresh]);
  assert.equal(result.status, 0, result.stderr);
  const html = fs.readFileSync(fresh, 'utf8');
  assert.equal(html, viewerPage());
  assert.equal(unix(fs.readFileSync(shipped, 'utf8')), html, 'assets/report-viewer.html is out of date: run npm run viewer');

  const marker = '<script type="application/json" id="rf-data">{"placeholder": true}</script>';
  assert.equal(html.split(marker).length - 1, 1, 'the data element appears once, holding the placeholder');
  assert.ok(html.indexOf(marker) < html.indexOf('<script>'), 'the data element comes before the page script');
  assert.equal((html.match(/<script/g) || []).length, 2);
  assert.equal((html.match(/<\/script>/g) || []).length, 2);
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(!html.includes('<!--'));
  assert.ok(!/(src|href)="https?:/.test(html), 'the viewer loads nothing from outside');
  for (const id of ['rf-mount', 'rf-load', 'rf-in', 'rf-file', 'rf-go', 'rf-err']) assert.ok(html.includes(`id="${id}"`), `the viewer has #${id}`);
  assert.match(html, /<textarea id="rf-in"/);
  assert.match(html, /<input type="file" id="rf-file"/);
  assert.match(html, /<button type="button" id="rf-go">Show report<\/button>/);
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  assert.doesNotThrow(() => new Function(script), 'the viewer script parses');
  assert.ok(!/\/\*|^\s*\/\/ /m.test(script), 'the viewer script carries no code comments');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the viewer runs the same checks and draws the same page as the generator', () => {
  // A bare context has no Node APIs and none of the generator's module scope, so a function that
  // leaned on either would throw here instead of in somebody's browser.
  const api = vm.runInNewContext(`${viewerBundle()}\n({ rfCheck, rfBest, rfPlan, rfData, rfImage, shell, esc, money })`, {});
  const copy = (value) => JSON.parse(JSON.stringify(value));
  assert.deepEqual(copy(api.rfCheck(sampleReport())), { errors: [], warnings: [] });
  for (const bad of [mini({ options: [option(1)] }), mini({ grid: {} }), mini({ options: [option('a', { url: 'javascript:alert(1)' })] }), mini({ fuel: shortFuel({ usableGallons: 0 }) }), mini({ notChecked: 'x' }), { placeholder: true }]) {
    assert.deepEqual(copy(api.rfCheck(bad)), rfCheck(bad), 'the browser copy of the check agrees with the Node one');
    assert.ok(api.rfCheck(bad).errors.length > 0);
  }
  const report = sampleReport();
  report.best = api.rfBest(report);
  const plan = api.rfPlan(report.fuel, report.fuel.mpgDefault);
  const drawn = api.shell(report, 'page', plan);
  const out = tempDir();
  assert.equal(run('build-report.mjs', [sample, '--out', out]).status, 0);
  assert.ok(fs.readFileSync(path.join(out, 'index.html'), 'utf8').includes(drawn), 'the viewer draws the markup index.html carries');
  assert.equal(api.rfData(report, false).options.length, report.options.length);
  fs.rmSync(out, { recursive: true, force: true });
});

test('--viewer --data stores a checked report that cannot end its data element', () => {
  const dir = tempDir();
  const file = path.join(dir, 'report.json');
  const out = path.join(dir, 'viewer.html');
  const evil = '</script><script>window.__x=9</script>';
  const report = mini({ title: 'Test ' + evil, footer: 'a <!--<script> b', notChecked: [evil, '</SCRIPT >'], options: [option('a', { terms: evil + ' $& $$ $1' }), option('b')] });
  report.logos = { [evil]: { data: 'data:image/png;base64,iVBORw0KGgo=' }, file: { file: 'x.png' } };
  report.options[0].logo = evil;
  fs.writeFileSync(file, '\uFEFF' + JSON.stringify(report));
  const result = run('build-report.mjs', ['--viewer', out, '--data', file]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /logos\["file"\] is given only as a file/, 'pictures the viewer cannot read are named');
  const html = fs.readFileSync(out, 'utf8');
  const open = '<script type="application/json" id="rf-data">';
  const body = html.slice(html.indexOf(open) + open.length, html.indexOf('</script>', html.indexOf(open)));
  assert.ok(!body.includes('<'), 'the stored report has no raw <');
  assert.deepEqual(JSON.parse(body), report, 'the stored report reads back unchanged');
  assert.ok(!/<\/script/i.test(body));
  assert.equal((html.match(/<script/gi) || []).length, 2, 'no script element was added');
  assert.equal((html.match(/<\/script/gi) || []).length, 2);
  assert.ok(!html.includes('<!--'));
  assert.equal(html, viewerPage(report), 'the same page as viewerPage(report)');

  fs.writeFileSync(file, JSON.stringify(mini({ options: [option('a', { url: 'javascript:alert(1)' })] })));
  const bad = run('build-report.mjs', ['--viewer', path.join(dir, 'bad.html'), '--data', file]);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /url must start with/);
  assert.ok(!fs.existsSync(path.join(dir, 'bad.html')), 'a report with errors writes no viewer');
  assert.equal(run('build-report.mjs', ['--data', file]).status, 1, '--data needs --viewer');
  assert.equal(run('build-report.mjs', ['--viewer', path.join(dir, 'v.html'), '--data']).status, 1);
  assert.ok(viewerPage().includes(open + '{"placeholder": true}</script>'), 'without data the viewer keeps the placeholder');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the viewer help tells people to escape < when they paste by hand', () => {
  const html = viewerPage();
  assert.match(html, /--viewer report\.html --data report\.json/);
  assert.ok(html.includes('replace every &lt; in the report with \\u003c'), 'the help shows the escape, not a raw <');
  assert.ok(html.includes('&lt;/script&gt;'));
});

test('local miles and fuel towns are capped so the planner stays quick', () => {
  const started = Date.now();
  assert.match(errorsOf(mini({ fuel: shortFuel({ localMiles: 5e7 }) })), /fuel\.localMiles is more than 20 tanks of driving at the lowest mpg/);
  assert.match(errorsOf(mini({ fuel: shortFuel({ localMiles: 4900, mpgChoices: [30, 35], mpgDefault: 30 }) })), /more than 20 tanks/, '8 gal x 30 mpg x 20 = 4,800 miles');
  assert.deepEqual(rfCheck(mini({ fuel: shortFuel({ localMiles: 4700 }) })).errors, []);
  assert.ok(Date.now() - started < 2000, 'the check returns quickly');
  const stops = Array.from({ length: 201 }, (_, i) => ({ name: 'T' + i, zip: String(i), mile: i, price: 3 }));
  assert.match(errorsOf(mini({ fuel: shortFuel({ oneWayMiles: 200, stops }) })), /fuel\.stops has more than 200 towns/);
  const built = buildIn(mini({ fuel: shortFuel({ localMiles: 5e6 }) }));
  assert.equal(built.result.status, 1);
  assert.match(built.result.stderr, /more than 20 tanks/);
  built.done();
});

test('repeated mpg choices and absurd totals are rejected', () => {
  assert.match(errorsOf(mini({ fuel: shortFuel({ mpgChoices: [30, 30] }) })), /fuel\.mpgChoices lists the same mpg twice/);
  assert.deepEqual(rfCheck(mini({ fuel: shortFuel({ mpgChoices: [30, 35] }) })).errors, []);
  for (const total of [1e308, 1e6, 2500000]) assert.match(errorsOf(mini({ options: [option('a', { total })] })), /options\[0\]\.total must be a positive number under 1,000,000/, String(total));
  assert.deepEqual(rfCheck(mini({ options: [option('a', { total: 999999.99 })] })).errors, []);
});

test('the byte order mark is written as an escape, never as the raw character', () => {
  const source = fs.readFileSync(path.join(scripts, 'build-report.mjs'), 'utf8');
  for (const [name, text] of [['build-report.mjs', source], ['the viewer', viewerPage()], ['report-viewer.html', fs.readFileSync(path.join(skill, 'assets', 'report-viewer.html'), 'utf8')]]) {
    assert.ok(!text.includes('\uFEFF'), `${name} holds no invisible U+FEFF`);
    assert.ok(text.includes('/^\\uFEFF/'), `${name} strips the mark with the \\uFEFF escape`);
  }
  const api = vm.runInNewContext(`${viewerBundle()}\n({ strip: (t) => JSON.parse(String(t).replace(/^\\uFEFF/, '')) })`, {});
  assert.equal(api.strip('\uFEFF{"a":1}').a, 1);
});

test('the reports and the viewer call the skill rental-finder', () => {
  const out = tempDir();
  assert.equal(run('build-report.mjs', [sample, '--out', out]).status, 0);
  const card = fs.readFileSync(path.join(out, 'summary.html'), 'utf8');
  assert.ok(card.includes("sendPrompt('Show the interactive rental-finder report here in the chat')"));
  assert.ok(card.includes("sendPrompt('Publish the rental-finder report as a page I can open on my phone')"));
  for (const name of ['index.html', 'widget.html', 'summary.html']) assert.ok(!/Rental[F]inder/.test(fs.readFileSync(path.join(out, name), 'utf8')), name);
  assert.match(viewerPage(), /<title>rental-finder report<\/title>/);
  assert.ok(!/Rental[F]inder/.test(viewerPage()));
  fs.rmSync(out, { recursive: true, force: true });
});

test('trip-check flags Sundays and holidays', () => {
  const result = run('trip-check.mjs', ['2026-12-20', '2026-12-25', '--today', '2026-12-01']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /2026-12-20 Sunday.*SUNDAY/);
  assert.match(result.stdout, /HOLIDAY \(Christmas Day\)/);
  assert.match(result.stdout, /5 rental days/);
});

test('trip-check rejects impossible and backwards dates', () => {
  assert.equal(run('trip-check.mjs', ['2026-02-31', '2026-03-02', '--today', '2026-01-01']).status, 1);
  assert.equal(run('trip-check.mjs', ['2026-11-26', '2026-11-24', '--today', '2026-11-01']).status, 1);
});

test('trip-check takes "today" from the local calendar, not from UTC', (t) => {
  // Honolulu and Kiritimati are always one calendar day apart, so at any moment one of them is on a
  // different date from UTC. A pickup "today" must be accepted in both, with no days of lead.
  const localDate = (timeZone) => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map((part) => [part.type, part.value]));
    return `${parts.year}-${parts.month}-${parts.day}`;
  };
  const attempt = (timeZone) => {
    const today = localDate(timeZone);
    return { today, result: run('trip-check.mjs', [today, today, '--flex', '0'], { TZ: timeZone }) };
  };
  // The check needs a child process that follows the TZ variable. Skip where it does not.
  const childDate = (timeZone) => spawnSync(process.execPath, ['-e', 'const d = new Date(); console.log(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"))'], { encoding: 'utf8', env: { ...process.env, TZ: timeZone } }).stdout.trim();
  const zones = ['Pacific/Honolulu', 'Pacific/Kiritimati'];
  if (zones.some((timeZone) => childDate(timeZone) !== localDate(timeZone))) { t.skip('this Node does not follow the TZ variable'); return; }
  for (const timeZone of zones) {
    let { today, result } = attempt(timeZone);
    if (today !== localDate(timeZone)) ({ today, result } = attempt(timeZone));
    assert.equal(result.status, 0, `${timeZone} ${today}: ${result.stderr}`);
    assert.match(result.stdout, /Lead: {4}0 days until pickup/, `${timeZone} ${today}`);
  }
});
