// configure-agent-switch.js install|uninstall
// Adds Launchpad's three hooks for carrying a conversation on in Codex and back to ~/.claude/settings.json (install), or
// removes only them (uninstall). They run agent-switch.js from this same folder and finish before Claude goes on: one hands
// Claude the note, one stops the typed phrase, one sees Claude's usage limit. Requirements: docs/REQUIREMENTS-agent-switch.md, AS17, AS20.
// On a PC where Codex isn't set up, install adds nothing and takes out hooks an earlier setup added.
//
// Exit codes: 0 = done (or nothing to do), 1 = settings.json can't be read as a JSON object (never written), 2 = usage.
'use strict';
const fs = require('fs');
const path = require('path');

const EVENTS = ['SessionStart', 'UserPromptSubmit', 'StopFailure'];

const home = process.env.HOME || process.env.USERPROFILE;
const settingsFile = path.join(home, '.claude', 'settings.json');
const command = 'node "' + path.join(__dirname, 'agent-switch.js').replace(/\\/g, '/') + '" hook';
const isOurs = c => typeof c === 'string' && /[\\/]agent-switch\.js" hook$/.test(c);
const codexSetUp = () => fs.existsSync(path.join(process.env.KIVUN_DIR || __dirname, 'kivun-codex-path.txt'));

// The settings as an object; {} when the file is missing; null when it exists but isn't a JSON object.
function readSettings() {
  let text;
  try { text = fs.readFileSync(settingsFile, 'utf8'); } catch (e) { return e.code === 'ENOENT' ? {} : null; }
  try {
    const s = JSON.parse(text.replace(/^\uFEFF/, ''));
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

// Takes our hook out of every group on an event; a group left with no hook goes too, and so does an empty event.
function strip(s, ev) {
  const list = s.hooks && s.hooks[ev];
  if (!Array.isArray(list)) return;
  const keep = [];
  for (const g of list) {
    if (!g || !Array.isArray(g.hooks)) { keep.push(g); continue; }
    const rest = g.hooks.filter(h => !(h && isOurs(h.command)));
    if (rest.length === g.hooks.length) keep.push(g);
    else if (rest.length) keep.push(Object.assign({}, g, { hooks: rest }));
  }
  if (keep.length) s.hooks[ev] = keep; else delete s.hooks[ev];
}

function main(mode) {
  if (mode !== 'install' && mode !== 'uninstall') {
    process.stderr.write('usage: node configure-agent-switch.js install|uninstall\n');
    return 2;
  }
  const s = readSettings();
  if (s === null) return 1;
  if (s.hooks != null && (typeof s.hooks !== 'object' || Array.isArray(s.hooks))) return 1;
  const before = JSON.stringify(s);
  s.hooks = s.hooks || {};
  for (const ev of EVENTS) {
    if (s.hooks[ev] != null && !Array.isArray(s.hooks[ev])) return 1;
    strip(s, ev);
    if (mode === 'install' && codexSetUp()) s.hooks[ev] = (s.hooks[ev] || []).concat([{ hooks: [{ type: 'command', command, timeout: 20 }] }]);
  }
  if (!Object.keys(s.hooks).length) delete s.hooks;
  if (JSON.stringify(s) !== before) writeSettings(s);
  return 0;
}

let code = 1;
try { code = main(String(process.argv[2] || '').toLowerCase()); } catch (e) { code = 1; }
process.exitCode = code;
