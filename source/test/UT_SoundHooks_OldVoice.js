// No old voice after an update (docs/REQUIREMENTS-old-voice-hooks.md, OV1-OV3). Runs configure-sound-hooks.js from a copy
// of the sounds bundle against a sealed home folder whose settings hold the hooks of the voice set before Launchpad's.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const SOUNDS = path.join(SOURCE, 'sounds');
const ROOT = path.join(os.tmpdir(), 'launchpad-oldvoice-ut');

function copyDir(a, b) {
  fs.mkdirSync(b, { recursive: true });
  for (const n of fs.readdirSync(a)) {
    if (n === 'alerts.log' || n === '.nag.lock') continue;
    const s = path.join(a, n), t = path.join(b, n);
    if (fs.statSync(s).isDirectory()) copyDir(s, t); else fs.copyFileSync(s, t);
  }
}
function run(name, settings) {
  const root = path.join(ROOT, name), bundle = path.join(root, 'bundle'), home = path.join(root, 'home');
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  copyDir(SOUNDS, bundle);
  fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
  fs.writeFileSync(path.join(home, '.claude', 'settings.json'), JSON.stringify(settings(home), null, 2));
  const r = cp.spawnSync(process.execPath, [path.join(bundle, 'configure-sound-hooks.js')], {
    env: Object.assign({}, process.env, { HOME: home, USERPROFILE: home }), encoding: 'utf8', windowsHide: true, timeout: 60000,
  });
  assert.strictEqual(r.status, 0, r.stderr);
  return { home, s: JSON.parse(fs.readFileSync(path.join(home, '.claude', 'settings.json'), 'utf8')) };
}
const cmds = (s, ev) => ((s.hooks || {})[ev] || []).flatMap(g => (g.hooks || []).map(h => h.command));
const all = s => Object.keys(s.hooks || {}).flatMap(ev => cmds(s, ev));
// The hooks found on Noam's PC on 2026-12-15, with the home folder of the test.
const OLD = home => {
  const w = path.join(home, '.claude', 'sounds');
  return {
    hooks: {
      SessionStart: [{ matcher: '', hooks: [{ type: 'command', command: 'python "' + path.join(w, 'reminder.py') + '" disarm', async: true }] }],
      PreToolUse: [
        { matcher: 'AskUserQuestion', hooks: [
          { type: 'command', command: 'python "' + path.join(w, 'notify.py') + '" decision', async: true },
          { type: 'command', command: 'python "' + path.join(w, 'reminder.py') + '" arm decision', async: true }] },
        { matcher: 'Bash', hooks: [{ type: 'command', command: 'node "C:/elsewhere/guard.js"' }] }],
      Elicitation: [{ hooks: [{ type: 'command', command: 'python3 "' + path.join(w, 'notify.py').replace(/\\/g, '/') + '" decision' }] }],
    },
    model: 'opus',
  };
};

test('UT_SoundHooks_OldVoice_Removed (OV1): the old voice hooks are gone from every event', () => {
  const { s } = run('removed', OLD);
  for (const c of all(s)) assert.doesNotMatch(c, /notify\.py|reminder\.py/i, 'still there: ' + c);
});

test('UT_SoundHooks_OldVoice_OthersStay (OV3): other hooks keep their place and matcher; emptied groups and events go', () => {
  const { s } = run('others', OLD);
  assert.strictEqual(s.model, 'opus');
  assert.deepStrictEqual(s.hooks.PreToolUse, [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'node "C:/elsewhere/guard.js"' }] }]);
  assert.ok(!('SessionStart' in s.hooks), 'an event left empty is removed');
  assert.ok(!('Elicitation' in s.hooks), 'an event left empty is removed');
});

test('UT_SoundHooks_OldVoice_OwnOnce (OV2): Launchpad\'s own sound hooks are there once each', () => {
  const { s } = run('once', OLD);
  const own = all(s).filter(c => /[\\/]sounds[\\/](play|reminder)\.js"/.test(c));
  assert.strictEqual(own.filter(c => /play\.js" permission$/.test(c)).length, 1);
  assert.strictEqual(own.filter(c => /play\.js" waiting$/.test(c)).length, 1);
  assert.strictEqual(new Set(own).size + own.filter(c => /reminder\.js" disarm$/.test(c)).length - 1, own.length, 'no other duplicates');
});
