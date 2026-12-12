#!/usr/bin/env node
// build-report.mjs — turn a rental-finder report.json into a phone-first visual report.
// Node 18+, no dependencies.
//
//   node build-report.mjs <report.json> [--out <folder>]
//   node build-report.mjs --viewer <output file> [--data <report.json>]
//
// The first form writes three files into the output folder (default: the JSON file's folder):
//   index.html    a complete, self-contained page (images embedded) for an artifact,
//                 a browser, or any tool that renders an HTML file
//   widget.html   the same report as an interactive HTML fragment for inline chat widgets
//                 (no <html>/<head>, fixed height, host theme variables, tiny logos only)
//   summary.html  a small static summary card for showing inline in a chat by default
// and prints the fuel plan and any warnings. The JSON format is described in
// references/visual-report.md; assets/report-sample.json is a working example.
//
// The second form writes the no-code viewer (assets/report-viewer.html): the same page as
// index.html, but it reads its report from the rf-data element inside the file, or from JSON
// pasted into it, and checks it in the browser with the same rules as this script. With
// --data, the report is checked here first and stored in rf-data with every < escaped, so text
// such as </script> in the report cannot end the data element early.
//
// The functions from esc() to rfViewer() are also written into the generated pages with
// toString(). Keep them free of comments, Node APIs and module-scope helpers that are not
// injected alongside them (see viewerBundle() for the list that travels together).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const INLINE_LOGO_MAX_BYTES = 2048;
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml' };
const USAGE = 'Usage: node build-report.mjs <report.json> [--out <folder>]\n       node build-report.mjs --viewer <output file> [--data <report.json>]';

function fail(message) {
  console.error('build-report: ' + message);
  process.exit(1);
}

function esc(value) {
  return String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function money(n) {
  return '$' + Math.round(n).toLocaleString('en-US');
}

function rfPlan(F, mpg) {
  const S = F.stops, one = F.oneWayMiles, loc = F.localMiles || 0, round = F.roundTrip !== false;
  const R = F.usableGallons * mpg, pen = F.stopPenalty == null ? 2 : F.stopPenalty, N = [];
  S.forEach((s, i) => N.push({ s: s, pos: s.mile, dir: 'out', where: i === S.length - 1 ? (round ? 'On arrival' : 'Before drop-off') : 'Mile ' + Math.round(s.mile) }));
  if (round) {
    if (loc > 0) {
      const k = Math.max(1, Math.ceil(loc / R - 1e-9));
      for (let m = 1; m <= k; m++) N.push({ s: S[S.length - 1], pos: one + loc * m / k, dir: 'back', local: true, where: m === k ? 'Before heading back' : 'While there' });
    }
    for (let i = S.length - 2; i >= 0; i--) N.push({ s: S[i], pos: one + loc + one - S[i].mile, dir: 'back', where: i === 0 ? 'Before drop-off' : 'Mile ' + Math.round(one - S[i].mile) + ' back' });
  }
  const n = N.length;
  const solve = (minLeg) => {
    const cost = [0], prev = [-1];
    for (let j = 1; j < n; j++) {
      cost[j] = Infinity; prev[j] = -1;
      for (let i = 0; i < j; i++) {
        const d = N[j].pos - N[i].pos;
        if (d > R + 1e-9 || cost[i] === Infinity) continue;
        if (d < minLeg && j < n - 1 && !N[j].local) continue;
        const c = cost[i] + d / mpg * N[j].s.price + pen;
        if (c < cost[j]) { cost[j] = c; prev[j] = i; }
      }
    }
    if (cost[n - 1] === Infinity) return null;
    const fills = [];
    for (let j = n - 1; j > 0; j = prev[j]) {
      const d = N[j].pos - N[prev[j]].pos;
      fills.unshift({ name: N[j].s.name, zip: N[j].s.zip, price: N[j].s.price, dir: N[j].dir, where: N[j].where, miles: d, gallons: d / mpg, cost: d / mpg * N[j].s.price });
    }
    return { cost: fills.reduce((t, f) => t + f.cost, 0), miles: N[n - 1].pos, gallons: N[n - 1].pos / mpg, range: R, fills: fills };
  };
  return solve(F.minLegMiles == null ? 100 : F.minLegMiles) || solve(0);
}

function rfBest(D) {
  if (D.best) return D.best;
  const clean = D.options.filter((o) => !o.caution);
  return (clean.length ? clean : D.options).slice().sort((a, b) => a.total - b.total)[0].id;
}

function rfImage(def) {
  const d = def && def.data;
  return typeof d === 'string' && /^data:image\/(png|jpeg|gif|webp|svg\+xml);base64,[A-Za-z0-9+\/]+=*$/.test(d) ? d : '';
}

function rfCheck(D) {
  const errors = [], warnings = [], out = { errors: errors, warnings: warnings };
  const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const str = (v) => typeof v === 'string' && v.trim() !== '';
  const num = (v) => typeof v === 'number' && isFinite(v);
  const text = (v) => v == null || typeof v === 'string';
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  if (!obj(D)) { errors.push('The report must be one JSON object: it starts with { and ends with }.'); return out; }
  const proto = (v) => !!v && typeof v === 'object' && (own(v, '__proto__') || Object.keys(v).some((k) => proto(v[k])));
  if (proto(D)) { errors.push('"__proto__" cannot be used as a name anywhere in the report.'); return out; }
  if (!str(D.title)) errors.push('"title" is required.');
  ['priceNote', 'footer', 'notesTitle', 'description', 'baselineLabel'].forEach((k) => { if (!text(D[k])) errors.push('"' + k + '" must be text in quotes.'); });
  if (D.source != null && !(obj(D.source) && str(D.source.name) && text(D.source.logo))) errors.push('"source" must look like { "name": "Site name" }.');
  if (D.notChecked != null && !(Array.isArray(D.notChecked) && D.notChecked.every((t) => typeof t === 'string'))) errors.push('"notChecked" must be a list of sentences, each in quotes.');
  let gridOk = false;
  if (D.grid != null) {
    const labels = (a) => Array.isArray(a) && a.length > 0 && a.every((t) => str(t) || num(t));
    if (!obj(D.grid) || !labels(D.grid.rows) || !labels(D.grid.cols)) errors.push('"grid" needs "rows" and "cols", each a list with at least one label.');
    else {
      gridOk = true;
      ['corner', 'across', 'caption', 'note'].forEach((k) => { if (!text(D.grid[k])) errors.push('grid.' + k + ' must be text in quotes.'); });
    }
  }
  ['logos', 'images'].forEach((group) => {
    if (D[group] == null) return;
    if (!obj(D[group])) { errors.push('"' + group + '" must be an object of named entries.'); return; }
    Object.keys(D[group]).forEach((key) => {
      const def = D[group][key], at = group + '["' + key + '"]';
      if (!obj(def)) { errors.push(at + ' must be an object such as { "file": "name.png" }.'); return; }
      ['file', 'inlineFile', 'data'].forEach((k) => { if (!text(def[k])) errors.push(at + '.' + k + ' must be text in quotes.'); });
      if (typeof def.data === 'string' && !rfImage(def)) errors.push(at + '.data must be a base64 image data: URI, such as data:image/png;base64,...');
    });
  });
  const ids = new Set(), taken = new Map();
  let optsOk = Array.isArray(D.options) && D.options.length > 0;
  if (!optsOk) errors.push('"options" must list at least one option.');
  else D.options.forEach((o, i) => {
    const at = 'options[' + i + ']';
    if (!obj(o)) { errors.push(at + ' must be an object.'); optsOk = false; return; }
    ['id', 'label', 'company', 'car', 'where', 'when', 'terms'].forEach((k) => {
      if (o[k] == null || (typeof o[k] === 'string' && !o[k].trim())) errors.push(at + ' is missing "' + k + '".');
      else if (typeof o[k] !== 'string') errors.push(at + '.' + k + ' must be text in quotes' + (k === 'id' ? ', such as "' + o[k] + '".' : '.'));
    });
    if (!(num(o.total) && o.total > 0 && o.total < 1e6)) errors.push(at + '.total must be a positive number under 1,000,000.');
    ['short', 'carClass', 'url', 'urlLabel', 'logo', 'carImage', 'flag'].forEach((k) => { if (!text(o[k])) errors.push(at + '.' + k + ' must be text in quotes.'); });
    ['caution', 'list'].forEach((k) => { if (o[k] != null && typeof o[k] !== 'boolean') errors.push(at + '.' + k + ' must be true or false, without quotes.'); });
    if (typeof o.url === 'string' && o.url && !/^https?:\/\//i.test(o.url)) errors.push(at + '.url must start with http:// or https://.');
    if (typeof o.id === 'string' && o.id) {
      if (ids.has(o.id)) errors.push('duplicate option id: ' + o.id);
      ids.add(o.id);
    }
    if (o.cell != null) {
      if (D.grid == null) errors.push(at + ' has "cell" but there is no "grid".');
      else if (gridOk) {
        const c = o.cell;
        if (!(Array.isArray(c) && c.length === 2 && Number.isInteger(c[0]) && Number.isInteger(c[1]) && c[0] >= 0 && c[1] >= 0 && c[0] < D.grid.rows.length && c[1] < D.grid.cols.length)) errors.push(at + '.cell must be [row, column] counted from 0 and inside the grid: the first row and the first column are 0.');
      }
    }
  });
  ['best', 'baseline'].forEach((k) => {
    if (D[k] == null || D[k] === '') return;
    if (typeof D[k] !== 'string') errors.push('"' + k + '" must be an option id in quotes.');
    else if (optsOk && !ids.has(D[k])) errors.push('"' + k + '" does not match any option id.');
  });
  if (D.fuel != null) {
    const F = D.fuel;
    if (!obj(F)) errors.push('"fuel" must be an object.');
    else {
      ['oneWayMiles', 'usableGallons', 'mpgDefault'].forEach((k) => { if (!(num(F[k]) && F[k] > 0)) errors.push('fuel.' + k + ' must be a positive number.'); });
      ['localMiles', 'minLegMiles', 'stopPenalty'].forEach((k) => { if (F[k] != null && !(num(F[k]) && F[k] >= 0)) errors.push('fuel.' + k + ' must be a number, 0 or more.'); });
      if (!(Array.isArray(F.mpgChoices) && F.mpgChoices.length > 0 && F.mpgChoices.every((m) => num(m) && m > 0))) errors.push('fuel.mpgChoices must be a list of positive numbers.');
      else {
        if (new Set(F.mpgChoices).size !== F.mpgChoices.length) errors.push('fuel.mpgChoices lists the same mpg twice.');
        if (F.mpgChoices.indexOf(F.mpgDefault) < 0) errors.push('fuel.mpgChoices must include fuel.mpgDefault.');
        if (num(F.usableGallons) && F.usableGallons > 0 && num(F.localMiles) && F.localMiles / (F.usableGallons * Math.min.apply(null, F.mpgChoices)) > 20) errors.push('fuel.localMiles is more than 20 tanks of driving at the lowest mpg; check the number (it is the miles driven around the destination).');
      }
      if (F.roundTrip != null && typeof F.roundTrip !== 'boolean') errors.push('fuel.roundTrip must be true or false, without quotes.');
      ['note', 'source', 'logo', 'outLabel', 'backLabel'].forEach((k) => { if (!text(F[k])) errors.push('fuel.' + k + ' must be text in quotes.'); });
      if (!(Array.isArray(F.stops) && F.stops.length >= 2)) errors.push('fuel.stops needs at least the start and the destination.');
      else if (F.stops.length > 200) errors.push('fuel.stops has more than 200 towns; keep the likely fuel towns only.');
      else {
        let shape = true;
        F.stops.forEach((s, i) => {
          if (!(obj(s) && str(s.name) && (str(s.zip) || num(s.zip)) && num(s.mile) && num(s.price))) { errors.push('fuel.stops[' + i + '] needs name, zip, mile and price.'); shape = false; return; }
          if (!(s.price > 0)) errors.push('fuel.stops[' + i + '].price must be more than 0.');
          if (shape && i > 0 && s.mile <= F.stops[i - 1].mile) errors.push('fuel.stops must be in order of increasing mile.');
        });
        if (shape) {
          if (F.stops[0].mile !== 0) errors.push('The first fuel stop must be the start, at mile 0.');
          if (num(F.oneWayMiles) && Math.abs(F.stops[F.stops.length - 1].mile - F.oneWayMiles) > 0.5) errors.push('The last fuel stop must be the destination, at oneWayMiles.');
        }
      }
    }
  }
  if (errors.length) return out;

  const best = rfBest(D), lead = D.options.filter((o) => o.id === best)[0];
  const listed = D.options.filter((o) => o.list !== false);
  if (listed.length > 6) warnings.push(listed.length + ' options are listed; more than 6 may not fit the inline widget. Set "list": false on the weaker ones.');
  if (lead.caution) warnings.push('The recommended option ("' + lead.id + '") is marked caution. Check that is intended.');
  const names = new Map();
  listed.forEach((o) => names.set(o.label, (names.get(o.label) || 0) + 1));
  names.forEach((count, label) => { if (count > 1) warnings.push(count + ' listed options share the label "' + label + '"; give each its own label so they can be told apart.'); });
  if (D.options.some((o) => o.maker != null)) warnings.push('"maker" is no longer used and was ignored.');
  const shown = new Map();
  if (D.grid) {
    const rows = D.grid.rows.length, cols = D.grid.cols.length;
    if (rows > 4) warnings.push('The date grid has ' + rows + ' rows; more than 4 do not fit the inline widget. Drop the dearest rows.');
    if (cols > 5) warnings.push('The date grid has ' + cols + ' columns; more than 5 may not fit the inline widget.');
    const around = [D.grid.caption || 'Tap a price to pick those dates.', D.grid.note || ''].reduce((t, s) => t + Math.ceil(s.length / 50), 0);
    if (rows === 4 && around > 4) warnings.push('The date grid has 4 rows, and its caption and note come to about ' + around + ' lines; with 4 rows keep them to 4 lines in total, or the Dates section is cut in the inline widget.');
    D.options.forEach((o) => {
      if (!o.cell) return;
      const key = o.cell[0] + ',' + o.cell[1], cur = shown.get(key);
      if (!cur) { shown.set(key, o); return; }
      const better = (cur.caution ? 1 : 0) - (o.caution ? 1 : 0) || cur.total - o.total;
      warnings.push('Options "' + cur.id + '" and "' + o.id + '" share grid cell [' + key + ']; the grid shows the cheaper one without caution.');
      if (better > 0) shown.set(key, o);
    });
    if (!shown.size) warnings.push('The date grid shows no prices: no option has a "cell". Give each option its "cell": [row, column], or leave "grid" out.');
  }
  D.options.forEach((o, i) => {
    const at = 'options[' + i + '] ("' + o.id + '")';
    if (o.list === false && !o.cell) warnings.push(at + ' cannot be reached in the report: it has "list": false and no grid cell.');
    else if (o.list === false && shown.get(o.cell[0] + ',' + o.cell[1]) !== o) warnings.push(at + ' cannot be reached in the report: it has "list": false and another option is shown in its grid cell.');
    const sentences = o.terms.trim().replace(/\.\s+/g, '.\n').split(/\s*\n\s*/);
    const lines = [o.where, o.when].concat(sentences).reduce((t, s) => t + Math.max(1, Math.ceil(s.length / 42)), 0);
    if (lines <= 6 && sentences.length > 3) warnings.push(at + ': "terms" has ' + sentences.length + ' sentences; the inline widget shows the first 2 and says "' + (sentences.length - 2) + ' more on the full page". Keep the terms to 3 sentences to show them all in the chat.');
    if (lines > 6) warnings.push(at + ': "where", "when" and "terms" come to about ' + lines + ' lines; the inline widget has room for about 6, so it shows the first terms and says how many more are on the full page. Shorten the terms to show them all in the chat.');
    const tile = !(o.logo && obj(D.logos) && own(D.logos, o.logo));
    if (tile && o.company.length > 16) warnings.push(at + ': the company name "' + o.company + '" is too long for the logo tile and will be cut. Shorten it or supply a logo.');
    if (o.list !== false && (o.company + (o.short || o.when)).length > (o.id === best ? 21 : o.caution ? 25 : 28)) warnings.push(at + ': "' + o.company + '" with "' + (o.short || o.when) + '" is too long for one line of the Options list. ' + (o.short ? 'Shorten "short".' : 'Add a shorter "short".'));
  });
  const notes = (D.notChecked || []).reduce((t, s) => t + Math.max(1, Math.ceil(s.length / 42)) * 20 + 6, 0) + [D.priceNote, D.footer].reduce((t, s) => t + (s ? Math.ceil(s.length / 46) * 18 + 10 : 0), 0);
  if (notes > 330) warnings.push('The "notChecked" list, with the price note and the footer, may not fit the inline widget. Shorten or merge some items.');
  if (D.fuel) {
    const F = D.fuel;
    if (F.mpgChoices.length > 3) warnings.push('fuel.mpgChoices has ' + F.mpgChoices.length + ' choices; more than 3 may not fit the inline widget.');
    if ((F.note || '').length > (F.logo ? 110 : 140)) warnings.push('fuel.note is long and may be cut in the inline widget. Keep it under about ' + (F.logo ? 110 : 140) + ' characters.');
    if (F.roundTrip === false && F.localMiles > 0) warnings.push('fuel.localMiles is ignored when "roundTrip" is false: a one-way plan covers the drive out only.');
    F.mpgChoices.forEach((m) => {
      if (rfPlan(F, m)) return;
      const R = F.usableGallons * m;
      let gap = '';
      F.stops.forEach((s, i) => { if (!gap && i > 0 && s.mile - F.stops[i - 1].mile > R + 1e-9) gap = F.stops[i - 1].name + ' and ' + s.name + ' are ' + Math.round(s.mile - F.stops[i - 1].mile) + ' miles apart, more than the ' + Math.round(R) + '-mile range (usableGallons x mpg). Add a fuel town between them.'; });
      warnings.push('No fuel plan at ' + m + ' mpg' + (m === F.mpgDefault ? ', the default' : '; that choice will show "n/a"') + '. ' + (gap || 'The fuel stops are too far apart for the range.'));
    });
  }
  return out;
}

function rfTabs(D) {
  return [['deal', 'Deal'], ['dates', 'Dates'], ['opts', 'Options'], ['fuel', 'Fuel'], ['notes', 'Notes']].filter((t) => (t[0] !== 'dates' || !!D.grid) && (t[0] !== 'fuel' || !!D.fuel));
}

function rfData(D, inline) {
  return { title: D.title, source: D.source || null, defaults: {}, options: D.options, best: D.best, grid: D.grid || null, fuel: D.fuel || null, notChecked: D.notChecked || [], notesTitle: D.notesTitle || '', footer: D.footer || '', baseline: D.baseline || '', baselineLabel: D.baselineLabel || '', viewLabel: 'View on ' + (D.source ? D.source.name : 'source'), priceNote: D.priceNote || '', inline: inline };
}

function client(D, L) {
  const cs = document.currentScript, before = cs && cs.previousElementSibling;
  const root = before && before.classList && before.classList.contains('rf') ? before : document.getElementById('rf');
  if (!root) return;
  const q = (s) => root.querySelector(s);
  const all = (s) => root.querySelectorAll(s);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const btn = (cls, txt) => { const e = el('div', cls, txt); e.setAttribute('role', 'button'); e.tabIndex = 0; return e; };
  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const cents = (n) => '$' + n.toFixed(2);
  const whole = (n) => Math.round(n);
  const has = (k) => !!k && Object.prototype.hasOwnProperty.call(L, k);
  const bare = (c) => c.replace(/ or similar$/i, '');
  const sub = (o) => o.company + (o.carClass && bare(o.car).toLowerCase() !== o.carClass.toLowerCase() ? ' · ' + o.carClass : '');
  const press = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); };
  D.options = D.options.map((o) => Object.assign({}, D.defaults, o));
  const st = { opt: D.best, mpg: D.fuel ? D.fuel.mpgDefault : 0, dir: 'out' };
  const opt = (id) => D.options.find((o) => o.id === id) || D.options[0];
  const cache = {};
  const order = Array.prototype.map.call(all('.rf-nav [role=button]'), (b) => b.dataset.t);
  const calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const pane = q('.rf-body');
  let cur = 'deal', sx = 0, sy = 0, lock = 0;
  function saveText(o, base) {
    const d = whole(base.total) - whole(o.total), what = D.baselineLabel || 'the original dates';
    if (o.id === base.id) return what.charAt(0).toUpperCase() + what.slice(1);
    return d > 0 ? money(d) + ' less than ' + what : d < 0 ? money(-d) + ' more than ' + what : 'Same price as ' + what;
  }
  function setLogo(tile, key, name, slot) {
    if (!tile) return;
    tile.dataset.k = key || '';
    tile.textContent = '';
    if (name) tile.appendChild(el('span', 'rf-ln', name));
    if (!has(key)) return;
    const k = slot + '|' + key;
    let im = cache[k];
    if (im) { if (im.ok) { tile.textContent = ''; tile.appendChild(im); } return; }
    im = cache[k] = new Image();
    im.alt = name || '';
    im.onload = () => { im.ok = true; if (tile.dataset.k === key) { tile.textContent = ''; tile.appendChild(im); } };
    im.src = L[key];
  }
  function renderDeal() {
    const o = opt(st.opt);
    q('#rf-d-lab').textContent = o.label;
    const f = q('#rf-d-flag');
    f.textContent = o.flag || '';
    f.className = 'rf-flag' + (o.caution ? ' warn' : '');
    f.style.visibility = o.flag ? 'visible' : 'hidden';
    setLogo(q('#rf-d-logo'), o.logo, o.company, 'd');
    q('#rf-d-car').textContent = o.car;
    q('#rf-d-class').textContent = sub(o);
    q('#rf-d-total').textContent = money(o.total);
    const sv = q('#rf-d-save'), base = D.baseline ? opt(D.baseline) : null;
    sv.textContent = base ? saveText(o, base) : '';
    sv.className = 'rf-save' + (base && whole(base.total) > whole(o.total) && !o.caution ? ' good' : '');
    q('#rf-d-where').textContent = o.where;
    q('#rf-d-when').textContent = o.when;
    const tm = q('#rf-d-terms'), dl = tm.parentNode, parts = o.terms.trim().replace(/\.\s+/g, '.\n').split(/\s*\n\s*/);
    let n = D.inline && parts.length > 3 ? 2 : parts.length;
    const draw = (tight) => {
      dl.classList.toggle('rf-tight', tight);
      tm.textContent = '';
      parts.slice(0, n).forEach((t) => tm.appendChild(el('span', '', t)));
      if (n < parts.length) tm.appendChild(el('small', '', (parts.length - n) + ' more on the full page'));
      else if (tight) tm.appendChild(el('small', '', 'More on the full page'));
    };
    const over = () => dl.clientHeight > 0 && dl.scrollHeight > dl.clientHeight;
    draw(false);
    if (D.inline) {
      while (n > 1 && over()) { n--; draw(false); }
      if (over()) draw(true);
    }
    const a = q('#rf-d-url'), link = /^https?:\/\//i.test(o.url || '');
    a.href = link ? o.url : '#';
    a.textContent = o.urlLabel || D.viewLabel;
    a.style.visibility = link ? 'visible' : 'hidden';
    const pic = q('#rf-d-pic');
    pic.textContent = '';
    const ck = o.carImage ? 'car:' + o.carImage : '';
    if (has(ck)) { const im = new Image(); im.alt = ''; im.src = L[ck]; pic.appendChild(im); }
  }
  function renderSum() {
    const o = opt(st.opt);
    setLogo(q('#rf-s-logo'), o.logo, o.company, 's');
    q('#rf-s-what').textContent = (o.short || o.when) + ' · ' + o.company;
    const p = D.fuel ? rfPlan(D.fuel, st.mpg) : null;
    q('#rf-s-math').textContent = p ? money(o.total) + ' rental + ' + money(p.cost) + ' fuel' : 'Rental total';
    q('#rf-s-tot').textContent = money(whole(o.total) + (p ? whole(p.cost) : 0));
    q('#rf-s-lab').textContent = p ? 'trip estimate' : 'rental total';
  }
  function mark() {
    all('[data-o]').forEach((b) => { const on = b.dataset.o === st.opt; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function renderPick() {
    const w = q('#rf-p-what');
    if (!w) return;
    const o = opt(st.opt);
    q('#rf-p-lab').textContent = 'Selected';
    w.textContent = o.when;
    q('#rf-p-sub').textContent = o.company + ' · ' + money(o.total) + (o.cell ? ' · ' + bare(o.car) : ' · not in this grid');
  }
  function buildDates() {
    const p = q('#rf-dates'), g = D.grid;
    if (!p || !g) return;
    p.appendChild(el('h2', 'rf-h', 'Dates'));
    p.appendChild(el('p', 'rf-cap', g.caption || 'Tap a price to pick those dates.'));
    const grid = el('div', 'rf-grid' + (g.cols.length > 4 ? ' rf-g5' : '') + (g.rows.length < 3 ? ' rf-g2' : ''));
    grid.style.gridTemplateColumns = 'auto repeat(' + g.cols.length + ',minmax(0,1fr))';
    grid.appendChild(el('span', 'rf-ga rf-gl', g.corner || 'Leave'));
    grid.appendChild(el('span', 'rf-ga', g.across || 'Back'));
    grid.appendChild(el('span'));
    g.cols.forEach((c) => grid.appendChild(el('span', 'rf-gh', c)));
    const at = (ri, ci) => D.options.filter((x) => x.cell && x.cell[0] === ri && x.cell[1] === ci).sort((a, b) => (a.caution ? 1 : 0) - (b.caution ? 1 : 0) || a.total - b.total)[0];
    const cells = [];
    g.rows.forEach((r, ri) => g.cols.forEach((c, ci) => { const o = at(ri, ci); if (o) cells.push(o); }));
    const min = Math.min.apply(null, cells.filter((o) => !o.caution).map((o) => whole(o.total)));
    g.rows.forEach((r, ri) => {
      grid.appendChild(el('span', 'rf-gr', r));
      g.cols.forEach((c, ci) => {
        const o = at(ri, ci);
        if (!o) { grid.appendChild(el('span', 'rf-cell na', 'n/a')); return; }
        const lo = !o.caution && whole(o.total) === min;
        const b = btn('rf-cell' + (lo ? ' lo' : ''), money(o.total));
        b.appendChild(el('small', o.caution ? 'w' : '', o.caution ? (g.cols.length > 4 ? 'terms' : 'read terms') : lo ? 'lowest' : '+' + money(whole(o.total) - min)));
        b.dataset.o = o.id;
        b.setAttribute('aria-label', r + ', ' + c + ', ' + money(o.total) + ', ' + o.company + (lo ? ', lowest price' : '') + (o.caution ? ', read the terms first' : ''));
        grid.appendChild(b);
      });
    });
    p.appendChild(grid);
    const pk = el('dl', 'rf-dl rf-pick');
    const lab = el('dt'); lab.id = 'rf-p-lab'; pk.appendChild(lab);
    const t = el('dd');
    const b1 = el('span'); b1.id = 'rf-p-what'; t.appendChild(b1);
    const s1 = el('small'); s1.id = 'rf-p-sub'; t.appendChild(s1);
    pk.appendChild(t);
    p.appendChild(pk);
    if (g.note) p.appendChild(el('p', 'rf-cap', g.note));
  }
  function buildOpts() {
    const p = q('#rf-opts');
    p.appendChild(el('h2', 'rf-h', 'Options'));
    const lead = opt(D.best), rank = (o) => (o.id === D.best ? 0 : o.caution ? 2 : 1);
    D.options.filter((o) => o.list !== false).sort((a, b) => rank(a) - rank(b) || a.total - b.total).forEach((o) => {
      const b = btn('rf-opt');
      b.dataset.o = o.id;
      const lg = el('span', 'rf-logo sm');
      b.appendChild(lg);
      setLogo(lg, o.logo, o.company, 'o' + o.id);
      const t = el('span', 'rf-ot', o.label);
      t.appendChild(el('small', '', (o.short || o.when) + ' · ' + o.company));
      t.appendChild(el('small', 'rf-oc', bare(o.car)));
      b.appendChild(t);
      const pr = el('span', 'rf-op', money(o.total)), d = whole(o.total) - whole(lead.total);
      pr.appendChild(el('small', o.caution ? 'w' : '', o.caution ? 'read terms' : o.id === D.best ? 'recommended' : d ? (d > 0 ? '+' : '−') + money(Math.abs(d)) : 'same price'));
      b.appendChild(pr);
      p.appendChild(b);
    });
  }
  function buildFuel() {
    const p = q('#rf-fuel'), F = D.fuel;
    if (!p || !F) return;
    p.appendChild(el('h2', 'rf-h', 'Fuel'));
    const h = el('div', 'rf-fh');
    const l = el('div');
    const big = el('div', 'rf-fbig'); big.id = 'rf-f-cost'; l.appendChild(big);
    const sm = el('small'); sm.id = 'rf-f-sub'; l.appendChild(sm);
    h.appendChild(l);
    const seg = el('div', 'rf-seg'); seg.id = 'rf-f-mpg';
    F.mpgChoices.forEach((m) => { const b = btn('', m + ' mpg'); b.dataset.m = m; seg.appendChild(b); });
    h.appendChild(seg);
    p.appendChild(h);
    if (F.roundTrip !== false) {
      const d = el('div', 'rf-seg'); d.id = 'rf-f-dir';
      [['out', F.outLabel || 'Drive out'], ['back', F.backLabel || 'Drive back']].forEach((x) => { const b = btn('', x[1]); b.dataset.d = x[0]; d.appendChild(b); });
      p.appendChild(d);
    }
    const list = el('div'); list.id = 'rf-f-list'; p.appendChild(list);
    const note = el('p', 'rf-cap rf-fnote');
    if (has(F.logo)) { const tile = el('span', 'rf-logo sm'); note.appendChild(tile); setLogo(tile, F.logo, F.source || '', 'f'); }
    note.appendChild(el('span', '', F.note || ''));
    p.appendChild(note);
  }
  function renderFuel() {
    const F = D.fuel;
    if (!F) return;
    const p = rfPlan(F, st.mpg);
    all('#rf-f-mpg [role=button]').forEach((b) => press(b, +b.dataset.m === st.mpg));
    all('#rf-f-dir [role=button]').forEach((b) => {
      press(b, b.dataset.d === st.dir);
      const label = b.dataset.d === 'out' ? F.outLabel || 'Drive out' : F.backLabel || 'Drive back';
      const k = p ? p.fills.filter((f) => f.dir === b.dataset.d).length : 0;
      b.textContent = p ? label + ' · ' + k + (k === 1 ? ' stop' : ' stops') : label;
    });
    const list = q('#rf-f-list');
    list.textContent = '';
    if (!p) { q('#rf-f-cost').textContent = 'n/a'; q('#rf-f-sub').textContent = 'Fuel towns are too far apart for this range'; return; }
    q('#rf-f-cost').textContent = money(p.cost);
    q('#rf-f-sub').textContent = p.gallons.toFixed(1) + ' gal · ' + Math.round(p.miles).toLocaleString('en-US') + ' mi';
    const rows = p.fills.filter((f) => f.dir === st.dir), cap = D.inline ? 5 : 99;
    const more = rows.length > cap ? rows.splice(cap - 1) : [];
    rows.forEach((f) => {
      const r = el('div', 'rf-stop');
      const a = el('div');
      a.appendChild(el('b', '', f.name));
      a.appendChild(el('small', '', f.where + ' · ZIP ' + f.zip));
      const b = el('div', 'r');
      b.appendChild(el('b', '', cents(f.cost)));
      b.appendChild(el('small', '', f.gallons.toFixed(1) + ' gal at ' + cents(f.price)));
      r.appendChild(a);
      r.appendChild(b);
      list.appendChild(r);
    });
    if (more.length) {
      const r = el('div', 'rf-stop');
      const a = el('div');
      a.appendChild(el('b', '', more.length + ' more fill-ups'));
      a.appendChild(el('small', '', more.map((f) => f.name.split(',')[0]).join(', ')));
      const b = el('div', 'r');
      b.appendChild(el('b', '', cents(more.reduce((t, f) => t + f.cost, 0))));
      b.appendChild(el('small', '', more.reduce((t, f) => t + f.gallons, 0).toFixed(1) + ' gal'));
      r.appendChild(a);
      r.appendChild(b);
      list.appendChild(r);
    }
  }
  function buildNotes() {
    const p = q('#rf-notes');
    p.appendChild(el('h2', 'rf-nt', D.notesTitle || 'Not checked yet'));
    const ul = el('ul', 'rf-notes');
    (D.notChecked || []).forEach((t) => ul.appendChild(el('li', '', t)));
    p.appendChild(ul.firstChild ? ul : el('p', 'rf-cap rf-none', 'No open items were recorded for this report.'));
    if (D.inline && D.priceNote) p.appendChild(el('p', 'rf-cap', D.priceNote));
    if (D.footer) p.appendChild(el('p', 'rf-cap', D.footer));
  }
  function setNav(t) {
    cur = t;
    all('.rf-nav [role=button]').forEach((b) => { const on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
  }
  function tab(t) {
    setNav(t);
    if (D.inline) { all('.rf-p').forEach((s) => s.classList.toggle('on', s.id === 'rf-' + t)); pane.scrollTop = 0; if (t === 'deal') renderDeal(); return; }
    lock = Date.now() + 800;
    q('#rf-' + t).scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  }
  function pick(id) {
    st.opt = id;
    renderDeal(); renderSum(); mark(); renderPick();
  }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[role=button]');
    if (!b || !root.contains(b)) return;
    if (b.dataset.t) tab(b.dataset.t);
    else if (b.dataset.go) { tab(b.dataset.go); if (D.inline) q('.rf-nav [data-t="' + b.dataset.go + '"]').focus(); }
    else if (b.dataset.o) pick(b.dataset.o);
    else if (b.dataset.m) { st.mpg = +b.dataset.m; renderFuel(); renderSum(); }
    else if (b.dataset.d) { st.dir = b.dataset.d; renderFuel(); }
  });
  root.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.getAttribute && e.target.getAttribute('role') === 'button') { e.preventDefault(); e.target.click(); }
  });
  if (D.inline) {
    pane.addEventListener('scroll', () => { if (pane.scrollTop) pane.scrollTop = 0; if (pane.scrollLeft) pane.scrollLeft = 0; });
    if ('ResizeObserver' in window) new ResizeObserver(() => { if (cur === 'deal') renderDeal(); }).observe(pane);
    pane.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; sx = t.clientX; sy = t.clientY; }, { passive: true });
    pane.addEventListener('touchend', (e) => {
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy)) return;
      const i = order.indexOf(cur) + (dx < 0 ? 1 : -1);
      if (i >= 0 && i < order.length) tab(order[i]);
    }, { passive: true });
  } else {
    const h = document.documentElement, tp = q('.rf-top'), ft = q('.rf-foot');
    const pad = () => { h.style.scrollPaddingTop = tp.offsetHeight + 6 + 'px'; h.style.scrollPaddingBottom = ft.offsetHeight + 6 + 'px'; };
    pad();
    if ('ResizeObserver' in window) { const ro = new ResizeObserver(pad); ro.observe(tp); ro.observe(ft); }
    const spy = () => {
      if (Date.now() < lock) return;
      let t = cur;
      if (window.innerHeight + window.scrollY >= h.scrollHeight - 2) t = order[order.length - 1];
      else if (window.scrollY < 4) t = order[0];
      else {
        const y = window.innerHeight * 0.45;
        all('.rf-p').forEach((s) => { const r = s.getBoundingClientRect(); if (r.top <= y && r.bottom > y) t = s.id.slice(3); });
      }
      if (t !== cur) setNav(t);
    };
    window.addEventListener('scroll', spy, { passive: true });
  }
  buildDates(); buildOpts(); buildFuel(); buildNotes();
  renderDeal(); renderSum(); mark(); renderPick(); renderFuel();
}

const ICONS = {
  deal: '<path d="M3.5 4.5v7l9 9 7-7-9-9zM7.5 8.5h.01"/>',
  dates: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  opts: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  fuel: '<path d="M12 3c-3 4-6 7-6 11a6 6 0 0012 0c0-4-3-7-6-11z"/>',
  notes: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
};

function shell(D, mode, plan) {
  const o = D.options.find((x) => x.id === D.best);
  const tabs = rfTabs(D);
  const nav = tabs.map((t, i) => `<div role="button" tabindex="0" data-t="${t[0]}"${i === 0 ? ' class="on" aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[t[0]]}</svg><span>${t[1]}</span></div>`).join('');
  const total = Math.round(o.total) + (plan ? Math.round(plan.cost) : 0);
  const base = D.baseline ? D.options.find((x) => x.id === D.baseline) : null;
  const what = D.baselineLabel || 'the original dates';
  const diff = base ? Math.round(base.total) - Math.round(o.total) : 0;
  const saveLine = !base ? '' : base.id === o.id ? what.charAt(0).toUpperCase() + what.slice(1) : diff > 0 ? money(diff) + ' less than ' + what : diff < 0 ? money(-diff) + ' more than ' + what : 'Same price as ' + what;
  const saveGood = !!base && diff > 0 && !o.caution;
  const bare = o.car.replace(/ or similar$/i, '');
  const sub = o.company + (o.carClass && bare.toLowerCase() !== o.carClass.toLowerCase() ? ' · ' + o.carClass : '');
  const open = (D.notChecked || []).length;
  const parts = o.terms.trim().replace(/\.\s+/g, '.\n').split(/\s*\n\s*/), keep = mode === 'frag' && parts.length > 3 ? 2 : parts.length;
  const terms = parts.slice(0, keep).map((t) => `<span>${esc(t)}</span>`).join('') + (keep < parts.length ? `<small>${parts.length - keep} more on the full page</small>` : '');
  const via = D.source ? `<span class="rf-via">${D.priceNote ? ' · ' : ''}via ${esc(D.source.name)}</span>` : '';
  const rest = tabs.slice(1).map((t) => `<section class="rf-p" id="rf-${t[0]}"></section>`).join('\n');
  const url = /^https?:\/\//i.test(o.url || '') ? o.url : '';
  return `<div class="rf rf-${mode}" id="rf">
<div class="rf-top"><div class="rf-t">${esc(D.title)}</div><div class="rf-s">${esc(D.priceNote || '')}${via}</div></div>
<div class="rf-body">
<section class="rf-p on" id="rf-deal">
<h2 class="sr-only">Deal</h2>
<div class="rf-row1"><span class="rf-lab" id="rf-d-lab">${esc(o.label)}</span><span class="rf-flag${o.caution ? ' warn' : ''}" id="rf-d-flag"${o.flag ? '' : ' style="visibility:hidden"'}>${esc(o.flag || '')}</span></div>
<div class="rf-pic" id="rf-d-pic"></div>
<div class="rf-co"><span class="rf-logo" id="rf-d-logo">${esc(o.company)}</span><div class="rf-car"><span id="rf-d-car">${esc(o.car)}</span><small id="rf-d-class">${esc(sub)}</small></div></div>
<div class="rf-price"><span id="rf-d-total">${money(o.total)}</span><small>rental total</small></div>
<div class="rf-save${saveGood ? ' good' : ''}" id="rf-d-save">${esc(saveLine)}</div>
<dl class="rf-dl"><dt>Where</dt><dd id="rf-d-where">${esc(o.where)}</dd><dt>When</dt><dd id="rf-d-when">${esc(o.when)}</dd><dt>Terms</dt><dd id="rf-d-terms">${terms}</dd></dl>
<div class="rf-act">${open ? `<div class="rf-chk" role="button" tabindex="0" data-go="notes">${open} thing${open === 1 ? '' : 's'} not checked yet</div>` : ''}<a class="rf-btn" id="rf-d-url" href="${esc(url || '#')}" target="_blank" rel="noopener"${url ? '' : ' style="visibility:hidden"'}>${esc(o.urlLabel || 'View on ' + (D.source ? D.source.name : 'source'))}</a></div>
</section>
${rest}
</div>
<div class="rf-foot">
<div class="rf-sum" role="status" aria-atomic="true"><span class="rf-logo sm" id="rf-s-logo" aria-hidden="true">${esc(o.company)}</span><span class="rf-st"><b id="rf-s-what">${esc((o.short || o.when) + ' · ' + o.company)}</b><small id="rf-s-math">${plan ? money(o.total) + ' rental + ' + money(plan.cost) + ' fuel' : 'Rental total'}</small></span><span class="rf-stot"><span id="rf-s-tot">${money(total)}</span><small id="rf-s-lab">${plan ? 'trip estimate' : 'rental total'}</small></span></div>
<nav class="rf-nav" aria-label="Report sections">${nav}</nav>
</div>
</div>`;
}

function rfViewer() {
  const byId = (id) => document.getElementById(id);
  const load = byId('rf-load'), mount = byId('rf-mount'), err = byId('rf-err'), box = byId('rf-in'), stored = byId('rf-data');
  const say = (lines) => { err.textContent = ''; lines.forEach((t) => { const s = document.createElement('span'); s.textContent = t; err.appendChild(s); }); };
  function show(raw, where) {
    let D = null;
    try { D = JSON.parse(String(raw).replace(/^\uFEFF/, '')); } catch (e) {
      say([where + ' is not valid JSON, so it cannot be shown. Check that the whole report was copied, from the first { to the last }.', 'Detail: ' + e.message]);
      return false;
    }
    const res = rfCheck(D);
    if (res.errors.length) { say([where + ' cannot be shown yet. Fix the following, then try again:'].concat(res.errors)); return false; }
    try {
      D.best = rfBest(D);
      const plan = D.fuel ? rfPlan(D.fuel, D.fuel.mpgDefault) : null;
      const L = Object.create(null);
      Object.keys(D.logos || {}).forEach((k) => { const u = rfImage(D.logos[k]); if (u) L[k] = u; });
      Object.keys(D.images || {}).forEach((k) => { const u = rfImage(D.images[k]); if (u) L['car:' + k] = u; });
      mount.innerHTML = shell(D, 'page', plan);
      client(rfData(D, false), L);
      document.title = D.title;
      byId('rf-h1').textContent = D.title;
      load.hidden = true;
      say([]);
    } catch (e) {
      mount.textContent = '';
      load.hidden = false;
      say([where + ' could not be drawn.', 'Detail: ' + e.message]);
      return false;
    }
    return true;
  }
  function read(file) {
    const r = new FileReader();
    r.onload = () => { box.value = String(r.result); show(box.value, 'That file'); };
    r.onerror = () => say(['That file could not be read.']);
    r.readAsText(file);
  }
  byId('rf-go').addEventListener('click', () => {
    if (!box.value.trim()) { say(['Paste the report data into the box first, or choose a report.json file.']); return; }
    show(box.value, 'The pasted text');
  });
  byId('rf-file').addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; if (f) read(f); });
  load.addEventListener('dragover', (e) => e.preventDefault());
  load.addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) read(f); });
  const raw = stored ? stored.textContent : '';
  if (!raw.trim()) return;
  let first = null;
  try { first = JSON.parse(raw.replace(/^\uFEFF/, '')); } catch (e) { first = null; }
  if (first && first.placeholder === true && !first.options) return;
  show(raw, 'The report stored in this file');
}

const LIGHT = '--fb:#fff;--fc:#eff1f3;--fi:#15171a;--fm:#555b63;--fl:#dcdfe3;--fs:#848a92;--fa:#0a5bd3;--fg:#0b7a3b;--fw:#8a5a00;--fab:#e3edfb;--fwb:#faeeda;--ft:#fff';
const DARK = '--fb:#15181b;--fc:#22262b;--fi:#f1f2f4;--fm:#a9afb7;--fl:#2c3036;--fs:#6b727c;--fa:#7fb0ff;--fg:#5fd48f;--fw:#e8b54a;--fab:#1d3557;--fwb:#4a3608;--ft:#dfe2e6';
const FONT = 'var(--font-sans,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif)';
const HIDE = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap';
const CLAMP = 'display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden';
const CSS = [
  '.rf{' + LIGHT + '}',
  '@media (prefers-color-scheme:dark){.rf{' + DARK + '}}',
  '.rf{--b:var(--surface-2,var(--fb));--c:var(--bg-neutral,var(--fc));--i:var(--text-primary,var(--fi));--m:var(--text-secondary,var(--fm));--l:var(--border,var(--fl));--a:var(--text-accent,var(--fa));--g:var(--text-success,var(--fg));--w:var(--text-warning,var(--fw));display:flex;flex-direction:column;background:var(--b);color:var(--i);font:14px/1.4 ' + FONT + ';overflow:hidden;box-sizing:border-box;overflow-wrap:anywhere;-webkit-text-size-adjust:100%}',
  '.rf *{box-sizing:border-box;min-width:0}',
  '.rf-frag{height:590px;border:0.5px solid var(--l);border-radius:12px}',
  '.rf-page{min-height:100vh;min-height:100dvh;max-width:480px;margin:0 auto;overflow:visible}',
  '@media (min-width:520px){.rf-page{border-left:0.5px solid var(--l);border-right:0.5px solid var(--l)}}',
  '.rf-top{padding:12px 16px 10px;border-bottom:0.5px solid var(--l)}',
  '.rf-frag .rf-via{display:none}',
  '.rf-frag .rf-s{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.rf-page .rf-top{position:sticky;top:0;z-index:2;background:var(--b);padding-top:max(12px,env(safe-area-inset-top,0px))}',
  '.rf-page .rf-foot{position:sticky;bottom:0;z-index:2;background:var(--b)}',
  '.rf-t{font-size:15px;font-weight:500;line-height:1.3}',
  '.rf-s{font-size:12px;color:var(--m);line-height:1.35}',
  '.rf-body{flex:1;overflow:hidden}',
  '.rf-frag .rf-body{display:flex}',
  '.rf-frag .rf-p.on{flex:1}',
  '.rf-frag #rf-deal.on{display:flex;flex-direction:column}',
  '.rf-frag #rf-deal .rf-dl{flex:1;min-height:0;overflow:hidden;align-content:start}',
  '.rf-page .rf-body{overflow:visible}',
  '.rf-p{display:none;padding:12px 16px}',
  '.rf-p.on{display:block}',
  '.rf-h{margin:0}',
  '.rf-frag .rf-h{' + HIDE + '}',
  '.rf-page .rf-h,.rf-page .rf-nt{display:block;font-size:20px;font-weight:500;line-height:1.25;margin:0 0 12px}',
  '.rf-page .rf-p{display:block;padding:20px 16px;border-bottom:0.5px solid var(--l)}',
  '.rf-page .rf-p:last-child{border-bottom:0}',
  '.rf [role=button]{cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;user-select:none;-webkit-user-select:none}',
  '.rf [role=button]:active{opacity:.6}',
  '.rf [role=button]:focus-visible{outline:2px solid var(--a);outline-offset:2px}',
  '.rf-logo{flex:none;display:grid;place-items:center;width:76px;height:36px;padding:4px 6px;background:var(--ft);color:#15171a;border-radius:8px;border:0.5px solid rgba(0,0,0,.12);font-size:12px;font-weight:500;line-height:1.1;text-align:center;overflow:hidden}',
  '.rf-logo img{display:block;max-width:100%;max-height:100%;object-fit:contain}',
  '.rf-logo.sm{width:60px;height:30px;padding:3px 5px;font-size:11px}',
  '.rf-ln{' + CLAMP + ';overflow-wrap:normal}',
  '.rf-row1{display:flex;justify-content:space-between;align-items:center;gap:8px;min-height:26px}',
  '.rf-lab{font-size:12px;color:var(--m)}',
  '.rf-flag{font-size:12px;padding:3px 10px;border-radius:999px;background:var(--bg-accent,var(--fab));color:var(--a);white-space:nowrap}',
  '.rf-flag.warn{background:var(--bg-warning,var(--fwb));color:var(--w)}',
  '.rf-pic{display:none}',
  '.rf-page .rf-pic{display:block;width:200px;max-width:60%;aspect-ratio:3/2;margin:4px auto 0}',
  '.rf-pic img{display:block;width:100%;height:100%;object-fit:contain}',
  '.rf-page .rf-pic:empty{display:none}',
  '.rf-co{display:flex;align-items:center;gap:10px;margin-top:8px}',
  '.rf-car{font-size:17px;font-weight:500;line-height:1.25}',
  '.rf-car small{display:block;font-weight:400;font-size:12px;color:var(--m)}',
  '.rf-frag #rf-d-car{' + CLAMP + '}',
  '.rf-frag #rf-d-class{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.rf-price{font-size:40px;font-weight:500;line-height:1.1;margin:10px 0 4px;letter-spacing:-0.01em}',
  '.rf-save{font-size:14px;color:var(--m);margin:-2px 0 10px;min-height:20px}',
  '.rf-save.good{color:var(--g)}',
  '.rf-price small{font-size:12px;font-weight:400;color:var(--m);margin-left:6px;letter-spacing:0}',
  '.rf-dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;margin:0 0 12px;font-size:14px}',
  '.rf-dl dt{color:var(--m);font-size:12px;line-height:19.6px}',
  '.rf-dl dd{margin:0}',
  '.rf-dl dd span,.rf-dl dd small{display:block}',
  '.rf-dl dd small{font-size:12px;color:var(--m)}',
  '.rf-tight dd,.rf-tight dd span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.rf-chk{display:flex;align-items:center;justify-content:space-between;min-height:44px;font-size:12px;color:var(--m);border-top:0.5px solid var(--l)}',
  '.rf-chk::after{content:"\\203A";font-size:17px;line-height:1}',
  '.rf-btn{display:flex;align-items:center;justify-content:center;min-height:44px;border-radius:12px;border:0.5px solid var(--border-strong,var(--fs));color:var(--i);text-decoration:none;font-weight:500}',
  '.rf-btn:focus-visible{outline:2px solid var(--a);outline-offset:2px}',
  '.rf-cap{font-size:12px;color:var(--m);margin:0 0 10px;line-height:1.4}',
  '.rf-none{font-size:14px}',
  '.rf-grid{display:grid;gap:6px;align-items:stretch}',
  '.rf-ga{grid-column:2/-1;font-size:11px;color:var(--m);text-align:center;margin-bottom:-4px}',
  '.rf-gl{grid-column:1;text-align:left}',
  '.rf-gh{font-size:12px;color:var(--m);text-align:center;align-self:center}',
  '.rf-gr{font-size:12px;color:var(--m);align-self:center;padding-right:4px;white-space:nowrap}',
  '.rf .rf-cell{min-height:48px;border-radius:12px;background:var(--c);text-align:center;font-size:17px;line-height:1.2;display:flex;flex-direction:column;align-items:center;justify-content:center;border:2px solid transparent}',
  '.rf .rf-g5 .rf-cell{font-size:14px}',
  '.rf .rf-g2 .rf-cell{min-height:60px}',
  '.rf .rf-cell small,.rf-op small{display:block;font-size:11px;font-weight:400;color:var(--m)}',
  '.rf .rf-cell.lo small{color:var(--g)}',
  '.rf .w{color:var(--w)}',
  '.rf .rf-cell.na{color:var(--m);font-size:12px;background:none}',
  '.rf .rf-cell.lo{color:var(--g);font-weight:500}',
  '.rf .rf-cell.sel,.rf .rf-opt.sel{border-color:var(--a);background:var(--bg-accent,var(--fab))}',
  '.rf-pick{margin:10px 0 8px}',
  '.rf-frag #rf-p-sub{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.rf .rf-opt{display:flex;align-items:center;gap:10px;width:100%;min-height:54px;padding:6px 10px;margin-bottom:8px;border-radius:12px;background:var(--c);border:2px solid transparent;text-align:left}',
  '.rf-ot,.rf-st{flex:1;line-height:1.25;font-size:14px;font-weight:500}',
  '.rf-ot small,.rf-st small,.rf-st b{display:block}',
  '.rf-ot small,.rf-st small{font-weight:400;font-size:12px;color:var(--m)}',
  '.rf-st b{font-weight:500}',
  '.rf-ot{overflow:hidden}',
  '.rf-ot small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.rf-frag .rf-oc{display:none}',
  '.rf-page .rf-ot small{white-space:normal;overflow-wrap:anywhere}',
  '.rf-op{font-size:17px;font-weight:500;line-height:1.2;text-align:right;white-space:nowrap}',
  '.rf-fh{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px}',
  '.rf-fh>div:first-child{flex:1}',
  '#rf-f-mpg{flex:none}',
  '.rf-fbig{font-size:28px;font-weight:500;line-height:1.1}',
  '.rf-fh small{font-size:12px;color:var(--m)}',
  '.rf-seg{display:flex;background:var(--c);border-radius:10px;padding:3px;gap:3px}',
  '#rf-f-dir{margin-bottom:4px}',
  '.rf-seg [role=button]{flex:1;min-height:44px;padding:0 6px;border-radius:8px;border:0.5px solid transparent;font-size:12px;color:var(--m);text-align:center;white-space:nowrap;display:grid;place-items:center}',
  '.rf-seg [role=button].on{background:var(--bg-accent,var(--fab));color:var(--i);font-weight:500;border-color:var(--a)}',
  '.rf-seg [role=button]:focus-visible{outline-offset:-2px}',
  '.rf-stop{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 0;border-bottom:0.5px solid var(--l);line-height:1.2}',
  '.rf-stop b{font-weight:500;font-size:14px}',
  '.rf-stop small{display:block;font-size:12px;color:var(--m)}',
  '.rf-stop .r{text-align:right;white-space:nowrap}',
  '.rf-fnote{display:flex;align-items:center;gap:8px;margin:8px 0 0}',
  '.rf-sum{display:flex;align-items:center;gap:10px;padding:8px 16px;border-top:0.5px solid var(--l);min-height:52px}',
  '.rf-sum .rf-st b,.rf-sum .rf-st small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.rf-stot{font-size:20px;font-weight:500;text-align:right;line-height:1.1}',
  '.rf-stot small{display:block;font-size:11px;font-weight:400;color:var(--m)}',
  '.rf-nav{display:flex;border-top:0.5px solid var(--l);padding-bottom:env(safe-area-inset-bottom,0px)}',
  '.rf-nav [role=button]{flex:1;min-height:54px;border-top:2px solid transparent;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:11px;color:var(--m);text-align:center}',
  '.rf-nav [role=button].on{color:var(--a);font-weight:500;border-top-color:var(--a)}',
  '.rf-nav [role=button]:focus-visible{outline-offset:-3px}',
  '.rf-nav svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}',
  '.rf-nt{font-size:15px;font-weight:500;line-height:1.4;margin:0 0 8px}',
  '.rf-notes{margin:0 0 12px;padding-left:20px;font-size:14px}',
  '.rf-notes li{margin-bottom:6px}',
  '.sr-only{' + HIDE + '}',
].join('\n');

const SUMMARY_CSS = [
  '.rfs{' + LIGHT + '}',
  '@media (prefers-color-scheme:dark){.rfs{' + DARK + '}}',
  '.rfs{--b:var(--surface-2,var(--fb));--c:var(--bg-neutral,var(--fc));--i:var(--text-primary,var(--fi));--m:var(--text-secondary,var(--fm));--l:var(--border,var(--fl));--a:var(--text-accent,var(--fa));--g:var(--text-success,var(--fg));--w:var(--text-warning,var(--fw));background:var(--b);color:var(--i);border:0.5px solid var(--l);border-radius:12px;padding:14px 16px;font:14px/1.4 ' + FONT + ';max-width:520px;box-sizing:border-box;overflow-wrap:anywhere}',
  '.rfs *{box-sizing:border-box;min-width:0}',
  '.rfs-h{font-size:12px;color:var(--m);line-height:1.35}',
  '.rfs-h b{display:block;font-size:15px;font-weight:500;color:var(--i)}',
  '.rfs-top{display:flex;align-items:center;gap:12px;margin:12px 0 10px}',
  '.rfs-logo{flex:none;display:grid;place-items:center;width:76px;height:36px;padding:4px 6px;background:var(--ft);color:#15171a;border:0.5px solid rgba(0,0,0,.12);border-radius:8px;font-size:11px;font-weight:500;line-height:1.1;text-align:center;overflow:hidden}',
  '.rfs-logo img{display:block;max-width:100%;max-height:100%;object-fit:contain}',
  '.rfs-logo span{' + CLAMP + ';overflow-wrap:normal}',
  '.rfs-n{flex:1;font-weight:500;line-height:1.25}',
  '.rfs-n small{display:block;font-weight:400;font-size:12px;color:var(--m)}',
  '.rfs-p{font-size:28px;font-weight:500;line-height:1;text-align:right}',
  '.rfs-p small{display:block;font-size:11px;font-weight:400;color:var(--m);margin-top:3px}',
  '.rfs-flag{font-size:12px;padding:3px 10px;border-radius:999px;background:var(--bg-accent,var(--fab));color:var(--a);margin-right:8px}',
  '.rfs-t{font-size:14px;color:var(--m);margin:0 0 10px}',
  '.rfs-t .g{color:var(--g)}',
  '.rfs-t span{display:inline-block;vertical-align:middle}',
  '.rfs-k{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:0 0 6px;background:var(--c);border-radius:12px;padding:10px 12px;font-size:12px;color:var(--m);line-height:1.3}',
  '.rfs-k b{display:block;font-size:14px;font-weight:500;color:var(--i)}',
  '.rfs-k .d b{font-size:20px}',
  '.rfs-r{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:7px 0;border-top:0.5px solid var(--l);font-size:14px;line-height:1.25}',
  '.rfs-r small{display:block;font-size:12px;color:var(--m)}',
  '.rfs-r .d{text-align:right;white-space:nowrap}',
  '.rfs .w{color:var(--w)}',
  '.rfs-f{font-size:12px;color:var(--m);margin:10px 0 0;padding-top:10px;border-top:0.5px solid var(--l)}',
  '.rfs-a{display:flex;gap:8px;margin-top:12px}',
  '.rfs-a button{flex:1;min-height:44px;font-size:14px}',
  '.sr-only{' + HIDE + '}',
].join('\n');

const LOADER_CSS = [
  '.rfl{' + LIGHT + '}',
  '@media (prefers-color-scheme:dark){.rfl{' + DARK + '}}',
  ':root[data-theme=light] .rfl{' + LIGHT + '}',
  ':root[data-theme=dark] .rfl{' + DARK + '}',
  '.rfl{max-width:480px;margin:0 auto;padding:24px 16px;color:var(--fi);font:14px/1.4 ' + FONT + ';box-sizing:border-box}',
  '.rfl[hidden]{display:none}',
  '.rfl *{box-sizing:border-box}',
  '.rfl h2{font-size:20px;font-weight:500;line-height:1.25;margin:0 0 8px}',
  '.rfl p{font-size:13px;color:var(--fm);margin:0 0 14px}',
  '.rfl label{display:block;font-size:13px;color:var(--fm);margin:0 0 6px}',
  '.rfl textarea{display:block;width:100%;min-height:180px;margin:0 0 14px;padding:10px;border:1px solid var(--fs);border-radius:12px;background:var(--fb);color:var(--fi);font:13px/1.4 ui-monospace,Consolas,Menlo,monospace;resize:vertical}',
  '.rfl input{display:block;width:100%;min-height:44px;margin:0 0 14px;font:inherit;color:var(--fi)}',
  '.rfl button{display:block;width:100%;min-height:44px;margin:0 0 14px;border:1px solid var(--fs);border-radius:12px;background:var(--fb);color:var(--fi);font:inherit;font-weight:500;cursor:pointer}',
  '.rfl textarea:focus-visible,.rfl input:focus-visible,.rfl button:focus-visible{outline:2px solid var(--fa);outline-offset:2px}',
  '.rfl .rfl-e{color:var(--fw);font-size:14px}',
  '.rfl .rfl-e:empty{display:none}',
  '.rfl .rfl-e span{display:block;margin:0 0 4px}',
].join('\n');

const PAGE_CSS = `:root{color-scheme:light dark}
:root[data-theme=light]{color-scheme:light}
:root[data-theme=dark]{color-scheme:dark}
html,body{margin:0;background:#fff}
html{scroll-padding:64px 0 116px}
@media (prefers-color-scheme:dark){html,body{background:#15181b}}
:root[data-theme=light],:root[data-theme=light] body{background:#fff}
:root[data-theme=dark],:root[data-theme=dark] body{background:#15181b}
:root[data-theme=light] .rf{${LIGHT}}
:root[data-theme=dark] .rf{${DARK}}
${CSS}`;

function rfLead(D, o) {
  return !o.caution && D.options.every((x) => x.caution || x.total >= o.total) ? 'Cheapest lead' : 'Recommended';
}

function summaryCard(D, plan, logos, lead) {
  const o = D.options.find((x) => x.id === D.best);
  const base = D.baseline ? D.options.find((x) => x.id === D.baseline) : null;
  const what = D.baselineLabel || 'the original dates';
  const diff = base && base.id !== o.id ? Math.round(base.total) - Math.round(o.total) : 0;
  const versus = diff > 0 ? money(diff) + ' less than ' + what : diff < 0 ? money(-diff) + ' more than ' + what : '';
  const logo = o.logo && logos[o.logo]
    ? `<img src="${esc(logos[o.logo])}" alt="${esc(o.company)}" onerror="this.replaceWith(document.createTextNode(this.alt))">`
    : `<span>${esc(o.company)}</span>`;
  const tiles = plan
    ? `<div class="rfs-k"><div><b>Trip estimate</b>${money(o.total)} rental + ${money(plan.cost)} fuel (${plan.gallons.toFixed(1)} gal at ${D.fuel.mpgDefault} mpg)</div><div class="d"><b>${money(Math.round(o.total) + Math.round(plan.cost))}</b></div></div>`
    : '';
  const rest = D.options.filter((x) => x.id !== o.id && x.list !== false).sort((a, b) => a.total - b.total);
  const risky = rest.filter((x) => x.caution).slice(0, 1);
  const rows = rest.filter((x) => !x.caution).slice(0, 3 - risky.length).concat(risky);
  const others = rows.map((x) => {
    const d = Math.round(x.total) - Math.round(o.total);
    const delta = d === 0 ? 'same price' : (d > 0 ? '+' : '−') + money(Math.abs(d));
    return `<div class="rfs-r"><div>${esc(x.label)}<small>${esc(x.short || x.when)} · ${esc(x.company)}${x.caution ? ' · <span class="w">read the terms first</span>' : ''}</small></div><div class="d">${money(x.total)}<small>${delta}</small></div></div>`;
  }).join('\n');
  const open = (D.notChecked || []).length;
  const foot = (open ? `${open} thing${open === 1 ? '' : 's'} not checked yet. ` : '') + 'Prices are leads until confirmed at checkout.';
  const cardSummary = `${D.title}. ${lead}: ${o.company}, ${money(o.total)}, ${o.when}.` + (rows.length ? ` ${rows.length} other option${rows.length === 1 ? '' : 's'} listed.` : '');
  const flags = (o.flag ? `<span class="rfs-flag">${esc(o.flag)}</span>` : '')
    + (versus ? `<span${diff > 0 && !o.caution ? ' class="g"' : ''}>${esc(versus)}</span>` : '')
    + (o.caution ? `${versus ? ' · ' : ''}<span class="w">read the terms first</span>` : '');
  return `<style>
${SUMMARY_CSS}
</style>
<h2 class="sr-only">${esc(cardSummary)}</h2>
<div class="rfs">
<div class="rfs-h"><b>${esc(D.title)}</b><span>${esc(D.priceNote || '')}</span></div>
<div class="rfs-top"><span class="rfs-logo">${logo}</span><div class="rfs-n">${esc(o.car)}<small>${esc(o.short || o.when)} · ${esc(o.company)}</small></div><div class="rfs-p">${money(o.total)}<small>rental total</small></div></div>
${flags ? `<p class="rfs-t">${flags}</p>\n` : ''}<p class="rfs-t">${esc(o.terms)}</p>
${tiles}
${others}
<p class="rfs-f">${esc(foot)}</p>
<div class="rfs-a" id="rfs-a"><button type="button" onclick="sendPrompt('Show the interactive rental-finder report here in the chat')">Explore in chat</button><button type="button" onclick="sendPrompt('Publish the rental-finder report as a page I can open on my phone')">Open as a page</button></div>
</div>
<script>
if(typeof sendPrompt!=='function'){var rfsA=document.getElementById('rfs-a');if(rfsA)rfsA.remove();}
</script>
`;
}

const tight = (fn) => fn.toString().replace(/\n\s+/g, '\n');
const inScript = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

// Everything the viewer runs in the browser. The same functions run in Node for the normal build.
function viewerBundle() {
  return [
    `const ICONS=${JSON.stringify(ICONS)};`,
    ...[esc, money, rfPlan, rfBest, rfImage, rfCheck, rfTabs, rfData, shell, client, rfViewer].map(tight),
  ].join('\n');
}

function viewerPage(report) {
  const data = report === undefined ? '{"placeholder": true}' : inScript(report);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>rental-finder report</title>
<script type="application/json" id="rf-data">${data}</script>
<style>
${PAGE_CSS}
${LOADER_CSS}
</style>
</head>
<body>
<h1 class="sr-only" id="rf-h1">rental-finder report</h1>
<div id="rf-mount"></div>
<div class="rfl" id="rf-load">
<h2>Show a rental-finder report</h2>
<p>This page draws a report from its data. Paste the contents of a report.json file below, or choose the file, then press Show report. Nothing is sent anywhere: the report is drawn inside this page.</p>
<label for="rf-in">Report data (the contents of report.json)</label>
<textarea id="rf-in" spellcheck="false" autocomplete="off"></textarea>
<label for="rf-file">Or choose a report.json file</label>
<input type="file" id="rf-file" accept=".json,application/json">
<p class="rfl-e" id="rf-err" role="alert"></p>
<button type="button" id="rf-go">Show report</button>
<p>To keep a report in this file, build it with Node.js: node build-report.mjs --viewer report.html --data report.json. To do it by hand instead, open the file in a text editor and put the report data in place of the placeholder in the element with the id rf-data, near the top. Before pasting, replace every &lt; in the report with \\u003c (JSON reads it as the same character); otherwise text such as &lt;/script&gt; in the report breaks the page.</p>
</div>
<script>
(function(){
${viewerBundle()}
rfViewer();
})();
</script>
</body>
</html>
`;
}

function parseArgs(args) {
  const opts = { json: null, out: null, viewer: null, data: null, help: false };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const eq = a.startsWith('--') ? a.indexOf('=') : -1;
    const name = eq > 0 ? a.slice(0, eq) : a;
    if (a === '--help' || a === '-h') opts.help = true;
    else if (name === '--out' || name === '--viewer' || name === '--data') {
      const value = eq > 0 ? a.slice(eq + 1) : args[++i];
      if (value == null || value === '' || value.startsWith('--')) fail(`${name} needs a ${name === '--out' ? 'folder' : name === '--data' ? 'report.json' : 'file name'} after it\n${USAGE}`);
      opts[name.slice(2)] = value;
    } else if (a.startsWith('-')) fail(`unknown option: ${a}\n${USAGE}`);
    else if (opts.json == null) opts.json = a;
    else fail(`only one report.json can be given, but got "${opts.json}" and "${a}"\n${USAGE}`);
  }
  return opts;
}

function loadReport(file) {
  const jsonPath = path.resolve(file);
  if (!fs.existsSync(jsonPath) || !fs.statSync(jsonPath).isFile()) fail('file not found: ' + jsonPath);
  let D;
  try { D = JSON.parse(fs.readFileSync(jsonPath, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { fail('report.json is not valid JSON: ' + e.message); }
  const checked = rfCheck(D);
  if (checked.errors.length) {
    for (const e of checked.errors) console.error('build-report: ' + e);
    process.exit(1);
  }
  return { D, warnings: checked.warnings.slice() };
}

function main() {
  const args = process.argv.slice(2);
  const opts = parseArgs(args);
  if (!args.length || opts.help) {
    console.log(USAGE);
    process.exit(opts.help ? 0 : 1);
  }
  if (opts.data != null && opts.viewer == null) fail('--data goes with --viewer <output file>\n' + USAGE);
  if (opts.viewer != null) {
    if (opts.json != null || opts.out != null) fail('--viewer takes no positional report.json or --out; give the report with --data <report.json>\n' + USAGE);
    const file = path.resolve(opts.viewer);
    let report, warnings = [];
    if (opts.data != null) {
      const loaded = loadReport(opts.data);
      report = loaded.D;
      warnings = loaded.warnings;
      for (const group of ['logos', 'images']) {
        for (const [key, def] of Object.entries(report[group] || {})) if (!rfImage(def) && (def.file || def.inlineFile)) warnings.push(`${group}["${key}"] is given only as a file, which the viewer cannot read, so it is not shown there${group === 'logos' ? ' (the company name is shown instead)' : ''}. Give it as "data": a base64 data: URI.`);
      }
    }
    const html = viewerPage(report);
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, html);
    } catch (e) { fail('cannot write ' + file + ': ' + e.message); }
    console.log(`${path.basename(file)}  ${Buffer.byteLength(html)} bytes  ` + (report ? `(viewer holding "${report.title}")` : '(no-code viewer: build it with --data <report.json>, or paste a report into the page)'));
    if (warnings.length) { console.log('\nWarnings:'); for (const w of warnings) console.log('  - ' + w); }
    return;
  }
  if (opts.json == null) fail('no report.json given\n' + USAGE);
  const jsonPath = path.resolve(opts.json);
  const outDir = opts.out != null ? path.resolve(opts.out) : path.dirname(jsonPath);
  const base = path.dirname(jsonPath);
  const { D, warnings } = loadReport(jsonPath);
  D.best = rfBest(D);
  const plan = D.fuel ? rfPlan(D.fuel, D.fuel.mpgDefault) : null;

  const pageL = Object.create(null), fragL = Object.create(null);
  const read = new Map();
  const dataUri = (file) => {
    if (read.has(file)) return read.get(file);
    let found = null;
    const abs = path.resolve(base, file);
    const rel = path.relative(base, abs);
    const mime = MIME[path.extname(abs).toLowerCase()];
    if (rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) warnings.push('image outside the report folder, skipped: ' + file);
    else if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) warnings.push('image not found, skipped: ' + file);
    else if (!mime) warnings.push('unsupported image type, skipped: ' + file);
    else {
      const bytes = fs.readFileSync(abs);
      found = { uri: `data:${mime};base64,${bytes.toString('base64')}`, bytes: bytes.length };
    }
    read.set(file, found);
    return found;
  };
  const embedded = (def) => {
    const uri = rfImage(def);
    return uri ? { uri, bytes: Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64').length } : null;
  };
  for (const [key, def] of Object.entries(D.logos || {})) {
    const full = (def.file ? dataUri(def.file) : null) || embedded(def);
    if (full) pageL[key] = full.uri;
    const small = def.inlineFile ? dataUri(def.inlineFile) : full;
    if (small && small.bytes <= INLINE_LOGO_MAX_BYTES) fragL[key] = small.uri;
    else if (small) warnings.push(`logo "${key}" is ${small.bytes} bytes; the inline widget shows its name instead. Give a smaller "inlineFile" (under ${INLINE_LOGO_MAX_BYTES} bytes).`);
  }
  for (const [key, def] of Object.entries(D.images || {})) {
    const full = (def.file ? dataUri(def.file) : null) || embedded(def);
    if (full) pageL['car:' + key] = full.uri;
  }

  const defaults = {};
  for (const k of ['where', 'terms', 'car', 'carClass', 'carImage', 'company', 'logo', 'label']) {
    const counts = new Map();
    for (const o of D.options) if (typeof o[k] === 'string') counts.set(o[k], (counts.get(o[k]) || 0) + 1);
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] >= 3) defaults[k] = top[0];
  }
  const slim = D.options.map((o) => { const c = { ...o }; delete c.maker; for (const k in defaults) { if (c[k] === defaults[k]) delete c[k]; else if (c[k] === undefined) c[k] = ''; } return c; });
  const clientData = (inline) => ({ ...rfData(D, inline), defaults, options: slim });
  const js = (data, logos) => `(function(){${tight(rfPlan)}\n(${tight(client)})(${inScript(data)},${inScript(logos)});})();`;
  const o = D.options.find((x) => x.id === D.best);
  const lead = rfLead(D, o);
  const parts = { deal: 'the selected deal', dates: 'a date grid', opts: 'all options', fuel: 'a fuel estimate with fill-up stops', notes: 'what has not been checked' };
  const secs = rfTabs(D).map((t) => parts[t[0]]);
  const summary = D.description || `${D.title}. Rental car price options shown as an app with ${['', 'one', 'two', 'three', 'four', 'five'][secs.length]} sections: ${secs.slice(0, -1).join(', ')}, and ${secs[secs.length - 1]}. ${lead}: ${o.company}, ${money(o.total)}, ${o.when}.`;

  const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(D.title)}</title>
<meta name="claude:search" content="${esc(summary)}">
<style>
${PAGE_CSS}
</style>
</head>
<body>
<h1 class="sr-only">${esc(D.title)}</h1>
${shell(D, 'page', plan)}
<script>
${js(clientData(false), pageL)}
</script>
</body>
</html>
`;
  const fragment = `<style>
${CSS}
</style>
<h2 class="sr-only">${esc(summary)}</h2>
${shell(D, 'frag', plan)}
<script>
${js(clientData(true), fragL)}
</script>
`;

  const card = summaryCard(D, plan, fragL, lead);

  try {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'index.html'), page);
    fs.writeFileSync(path.join(outDir, 'widget.html'), fragment);
    fs.writeFileSync(path.join(outDir, 'summary.html'), card);
  } catch (e) { fail('cannot write to ' + outDir + ': ' + e.message); }

  console.log(`index.html   ${Buffer.byteLength(page)} bytes  (${Object.keys(pageL).length} images embedded)`);
  console.log(`widget.html  ${Buffer.byteLength(fragment)} bytes  (${Object.keys(fragL).length} logos embedded)`);
  console.log(`summary.html ${Buffer.byteLength(card)} bytes  (static card for inline chat)`);
  console.log(`${lead}: ${o.company}, ${money(o.total)}, ${o.when}${o.caution ? '  (marked caution: read the terms first)' : ''}`);
  if (plan) {
    const F = D.fuel;
    console.log(`\nFuel at ${F.mpgDefault} mpg, ${F.usableGallons} usable gallons (${Math.round(plan.range)} mile range): $${plan.cost.toFixed(2)} for ${plan.gallons.toFixed(1)} gal over ${Math.round(plan.miles)} miles, ${plan.fills.length} fill-up${plan.fills.length === 1 ? '' : 's'}`);
    for (const f of plan.fills) console.log(`  ${f.dir.padEnd(4)} ${f.name.padEnd(24)} ${String(f.zip).padEnd(5)}  ${f.where.padEnd(20)} $${f.price.toFixed(2)}/gal  ${f.gallons.toFixed(1).padStart(4)} gal  $${f.cost.toFixed(2)}`);
    console.log(`Trip estimate with the ${lead === 'Cheapest lead' ? 'cheapest lead' : 'recommended option'}: ${money(Math.round(o.total) + Math.round(plan.cost))}`);
  }
  if (warnings.length) { console.log('\nWarnings:'); for (const w of warnings) console.log('  - ' + w); }
}

export { rfPlan, rfBest, rfCheck, rfImage, viewerBundle, viewerPage };

// Node resolves the main module to its real path, so compare real paths: the script must also
// run when the skill folder is reached through a symlink or a Windows junction.
const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) main();
