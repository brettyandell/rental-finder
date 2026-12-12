#!/usr/bin/env node
// Builds the two upload zips in dist/ (see docs/platforms.md):
//   rental-finder-skill.zip   SKILL.md at the top level: Gemini, Perplexity, Microsoft Copilot
//   rental-finder-claude.zip  the rental-finder folder at the top level: the Claude apps
//   npm run package
// Everything in the skill folder goes in, so assets/report-viewer.html is included once
// "npm run viewer" has written it. The build stops if SKILL.md's name or description would be
// refused by an upload dialog.
// No dependencies: the zip is written by hand with Node's zlib.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skill = path.join(root, 'skills', 'rental-finder');
const outDir = path.join(root, 'dist');
const ZIPS = [
  { file: 'rental-finder-skill.zip', prefix: '' },
  { file: 'rental-finder-claude.zip', prefix: 'rental-finder/' },
];

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// Entries are ordered by UTF-16 code unit, not by locale, so every machine writes the same zip.
function byName(a, b) {
  return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
}

// A report built in place lands in assets/. Those working copies never go into a zip.
const WORKING_FILES = ['assets/index.html', 'assets/widget.html', 'assets/summary.html', 'assets/report.json', 'assets/report.html'];

// Editor and OS leftovers that .gitignore also names.
const LEFTOVER = /^(?:Thumbs\.db|desktop\.ini)$|(?:\.bak|\.orig|\.swp|\.py[cod]|~)$/i;

function listFiles(dir, prefix = '') {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort(byName)) {
    if (entry.name.startsWith('.') || entry.name === '__pycache__' || entry.name === 'node_modules' || LEFTOVER.test(entry.name)) continue;
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (WORKING_FILES.includes(rel)) continue;
    if (entry.isDirectory()) found.push(...listFiles(path.join(dir, entry.name), rel));
    else found.push(rel);
  }
  return found;
}

// Reads the top-level fields of SKILL.md's frontmatter. A value may sit on the key's line (plain
// or quoted), continue on indented lines, or be a block (> or |).
function frontmatter(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (lines[0].trim() !== '---') return null;
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === '---');
  if (end < 0) return null;
  const fields = {};
  let key = null;
  let glue = ' ';
  for (const line of lines.slice(1, end)) {
    const field = /^([A-Za-z_][\w-]*):(?:[ \t]+(.*))?$/.exec(line);
    if (field) {
      key = field[1];
      const value = (field[2] || '').trim();
      const block = /^[>|][+-]?$/.test(value);
      glue = value.startsWith('|') && block ? '\n' : ' ';
      fields[key] = block ? '' : value;
    } else if (key && /^[ \t]+\S/.test(line)) {
      fields[key] += (fields[key] ? glue : '') + line.trim();
    }
  }
  for (const name of Object.keys(fields)) {
    const value = fields[name];
    if (/^"[\s\S]*"$/.test(value)) fields[name] = value.slice(1, -1).replace(/\\(["\\])/g, '$1');
    else if (/^'[\s\S]*'$/.test(value)) fields[name] = value.slice(1, -1).replace(/''/g, "'");
  }
  return fields;
}

// The limits the upload-based assistants share (docs/platforms.md): a fixed lowercase name and
// a description of at most 1,024 characters.
const SKILL_NAME = 'rental-finder';
const MAX_DESCRIPTION = 1024;
function checkSkill(text) {
  const fields = frontmatter(text);
  if (!fields) return ['SKILL.md must start with a frontmatter block between two --- lines.'];
  const problems = [];
  if (fields.name !== SKILL_NAME) problems.push(`SKILL.md frontmatter name must be "${SKILL_NAME}" but is ${fields.name === undefined ? 'missing' : '"' + fields.name + '"'}.`);
  const length = [...(fields.description || '')].length;
  if (!length) problems.push('SKILL.md frontmatter has no description.');
  else if (length > MAX_DESCRIPTION) problems.push(`SKILL.md frontmatter description is ${length} characters; the upload dialogs allow at most ${MAX_DESCRIPTION}.`);
  return problems;
}

// A fixed timestamp keeps the archive identical from one build to the next.
const DOS_TIME = 0;
const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

const files = listFiles(skill);
if (!files.includes('SKILL.md')) { console.error('SKILL.md not found in ' + skill); process.exit(1); }
const problems = checkSkill(fs.readFileSync(path.join(skill, 'SKILL.md'), 'utf8'));
if (problems.length) {
  for (const problem of problems) console.error(problem);
  console.error('No zip was written.');
  process.exit(1);
}

function buildZip(prefix) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const rel of files) {
    const data = fs.readFileSync(path.join(skill, rel));
    const packed = zlib.deflateRawSync(data, { level: 9 });
    const name = Buffer.from(prefix + rel, 'utf8');
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    parts.push(local, name, packed);

    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    entry.writeUInt16LE(20, 6);
    entry.writeUInt16LE(0x0800, 8);
    entry.writeUInt16LE(8, 10);
    entry.writeUInt16LE(DOS_TIME, 12);
    entry.writeUInt16LE(DOS_DATE, 14);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(packed.length, 20);
    entry.writeUInt32LE(data.length, 24);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(0, 30);
    entry.writeUInt32LE(0, 34);
    entry.writeUInt32LE(0, 38);
    entry.writeUInt32LE(offset, 42);
    central.push(entry, name);

    offset += local.length + name.length + packed.length;
  }

  const centralSize = central.reduce((total, part) => total + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, ...central, end]);
}

fs.mkdirSync(outDir, { recursive: true });
const total = files.reduce((sum, rel) => sum + fs.statSync(path.join(skill, rel)).size, 0);
for (const zip of ZIPS) {
  const outFile = path.join(outDir, zip.file);
  fs.writeFileSync(outFile, buildZip(zip.prefix));
  console.log(`${path.relative(root, outFile)}  ${fs.statSync(outFile).size} bytes, ${files.length} files (${total} bytes unpacked)`);
}
for (const rel of files) console.log('  ' + rel);
if (!files.includes('assets/report-viewer.html')) console.log('Note: assets/report-viewer.html is not in the zip because it does not exist yet. Run "npm run viewer", then package again.');
