// configure-tab-alerts.js install|on|off|uninstall|status
// Lets Claude Code ring the terminal bell when it needs you and you are away from its tab, so Windows
// Terminal puts a bell on that tab (Launchpad's profile rings silently: bellStyle "taskbar").
// It sets one key in ~/.claude/settings.json: "preferredNotifChannel": "terminal_bell".
// Requirements: docs/REQUIREMENTS-tab-alerts.md, TA1-TA3.
//
//   install    the installer: sets the key only when it is absent, and records that it did
//   on         the picker's tick: sets the key, recording the value it had (or that it had none)
//   off        the picker's untick: puts back what the record says, while the key still reads terminal_bell
//   uninstall  the uninstaller: the same as off
//   status     prints "on" or "off"
//
// Exit codes: 0 = done (or nothing to do), 1 = settings.json can't be read as a JSON object (never written).
'use strict';
const fs = require('fs');
const path = require('path');

const KEY = 'preferredNotifChannel';
const BELL = 'terminal_bell';

const home = process.env.HOME || process.env.USERPROFILE;
const settingsFile = path.join(home, '.claude', 'settings.json');
const recordFile = path.join(process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), 'LaunchpadAI', 'kivun-claude-bell.json');

// The settings as an object; {} when the file is missing; null when it exists but isn't a JSON object.
function readSettings() {
  let text;
  try { text = fs.readFileSync(settingsFile, 'utf8'); } catch (e) { return e.code === 'ENOENT' ? {} : null; }
  try {
    const s = JSON.parse(text.replace(/^\uFEFF/, ''));   // a byte-order mark some editors add
    return s && typeof s === 'object' && !Array.isArray(s) ? s : null;
  } catch (e) {
    return null;
  }
}

// Written to a temporary file first, then renamed over settings.json, so a failed write leaves the old file.
function writeSettings(s) {
  fs.mkdirSync(path.dirname(settingsFile), { recursive: true });
  const tmp = settingsFile + '.launchpad-' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(s, null, 2) + '\n');
  try {
    fs.renameSync(tmp, settingsFile);
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch (_) { /* gone */ }
    throw e;
  }
}

function readRecord() {
  try { return JSON.parse(fs.readFileSync(recordFile, 'utf8')); } catch (e) { return null; }
}
function writeRecord(r) {
  fs.mkdirSync(path.dirname(recordFile), { recursive: true });
  fs.writeFileSync(recordFile, JSON.stringify(r, null, 2) + '\n');
}
function dropRecord() {
  try { fs.unlinkSync(recordFile); } catch (e) { /* none */ }
}

// Sets the key; the record keeps what was there before, written before settings.json is.
function turnOn(s) {
  if (s[KEY] === BELL) return 0;
  writeRecord(KEY in s ? { had: true, previous: s[KEY] } : { had: false });
  s[KEY] = BELL;
  writeSettings(s);
  return 0;
}

function turnOff() {
  const rec = readRecord();
  if (!rec) return 0;
  const s = readSettings();
  if (s === null) return 1;
  if (s[KEY] === BELL) {
    if (rec.had) s[KEY] = rec.previous;
    else delete s[KEY];
    writeSettings(s);
  }
  dropRecord();
  return 0;
}

function main(mode) {
  if (mode === 'status') {
    const s = readSettings();
    process.stdout.write((s && s[KEY] === BELL ? 'on' : 'off') + '\n');
    return 0;
  }
  if (mode === 'install' || mode === 'on') {
    const s = readSettings();
    if (s === null) return 1;
    if (mode === 'install' && KEY in s) return 0;   // the person's own value stays
    return turnOn(s);
  }
  if (mode === 'off' || mode === 'uninstall') return turnOff();
  process.stderr.write('usage: node configure-tab-alerts.js install|on|off|uninstall|status\n');
  return 2;
}

let code = 1;
try { code = main(String(process.argv[2] || '').toLowerCase()); } catch (e) { code = 1; }
process.exitCode = code;
