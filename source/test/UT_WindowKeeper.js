// Keep the 5-hour windows running in the hours the person picks (docs/REQUIREMENTS-window-keeper.md, WK1-WK7, WK9).
// Runs window-keeper.js in a sealed folder with a fixed local clock; the "hi" is a stand-in function, nothing is sent.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./codex-fixture');

const MODULE = path.join(fx.SOURCE, 'window-keeper.js');
const wk = require(MODULE);
const H = 3600 * 1000;
const at = (h, m, day) => new Date(2100, 0, 1 + (day || 0), h, m || 0).getTime();   // local time
const sec = ms => Math.floor(ms / 1000);

function sandbox(name, config) {
  const d = fx.makeEnv('wk-' + name, { fakeCodex: false });
  d.lp = path.join(d.env.LOCALAPPDATA, 'LaunchpadAI');
  fs.mkdirSync(d.lp, { recursive: true });
  fs.writeFileSync(path.join(d.lp, 'config.txt'), config != null ? config : 'RESPONSE_LANGUAGE=english\r\nWINDOW_KEEPER=true\r\nWINDOW_KEEPER_HOURS=00:00-08:00\r\n');
  d.pings = [];
  d.result = { ok: true };
  d.check = (now, extra) => wk.check(Object.assign({ now, launchpadDir: d.lp, uptimeSec: 3600,
    runPing: () => { d.pings.push(now); return d.result; } }, extra || {}));
  d.reading = (resetsAtMs, tsMs, folder) => fs.writeFileSync(path.join(d.lp, 'ratelimit-' + (folder || 'aaaaaaaa') + '.json'),
    JSON.stringify({ five_hour: { pct: 3, resets_at: sec(resetsAtMs) }, blocked: null, cwd: 'C:\\w', ts: sec(tsMs) }));
  d.log = () => { const f = path.join(d.lp, 'window-keeper.log'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; };
  return d;
}

test('UT_WindowKeeper_Switch (WK1, WK2): off by default and when off; no line = off', () => {
  const none = sandbox('none', 'RESPONSE_LANGUAGE=english\r\n');
  none.check(at(3, 0));
  const off = sandbox('off', 'WINDOW_KEEPER=false\r\nWINDOW_KEEPER_HOURS=00:00-08:00\r\n');
  off.check(at(3, 0));
  assert.deepStrictEqual(none.pings.concat(off.pings), []);
  const on = sandbox('on', 'WINDOW_KEEPER= TRUE \r\n');
  on.check(at(3, 0));
  assert.strictEqual(on.pings.length, 1, 'on; no hours line = 00:00 to 08:00');
});

test('UT_WindowKeeper_Hours (WK1, WK2): only inside the hours; from included, to excluded; across midnight; same = all day', () => {
  const d = sandbox('hours');
  d.check(at(8, 0)); d.check(at(23, 59));
  assert.strictEqual(d.pings.length, 0, 'outside 00:00-08:00');
  d.check(at(0, 0));
  assert.strictEqual(d.pings.length, 1, '00:00 is inside');
  const night = sandbox('night', 'WINDOW_KEEPER=true\r\nWINDOW_KEEPER_HOURS=22:00-06:00\r\n');
  night.check(at(21, 59)); night.check(at(6, 0, 1));
  assert.strictEqual(night.pings.length, 0);
  night.check(at(23, 0));
  assert.strictEqual(night.pings.length, 1, '23:00 is inside 22:00-06:00');
  const all = sandbox('all', 'WINDOW_KEEPER=true\r\nWINDOW_KEEPER_HOURS=09:00-09:00\r\n');
  all.check(at(14, 0));
  assert.strictEqual(all.pings.length, 1, 'same hour on both sides = all day');
  const bad = sandbox('bad', 'WINDOW_KEEPER=true\r\nWINDOW_KEEPER_HOURS=soon\r\n');
  bad.check(at(12, 0)); bad.check(at(2, 0));
  assert.strictEqual(bad.pings.length, 1, 'an unreadable value counts as 00:00-08:00');
});

test('UT_WindowKeeper_Window (WK3): follows Claude\'s reset; after a "hi", 5 hours; Claude\'s newer reading wins', () => {
  const d = sandbox('window', 'WINDOW_KEEPER=true\r\nWINDOW_KEEPER_HOURS=00:00-00:00\r\n');
  d.reading(at(2, 30), at(1, 0));
  d.check(at(2, 0));
  assert.strictEqual(d.pings.length, 0, 'a window runs until 02:30');
  d.check(at(2, 31));
  assert.strictEqual(d.pings.length, 1, 'it ended: a "hi"');
  d.check(at(7, 0));
  assert.strictEqual(d.pings.length, 1, 'the old reading is older than the "hi": 02:31 + 5 h = 07:31');
  d.check(at(7, 32));
  assert.strictEqual(d.pings.length, 2, 'the estimate passed');
  d.reading(at(11, 0), at(8, 0), 'bbbbbbbb');   // Claude's reading after that "hi": resets 11:00, before 12:32
  d.check(at(11, 1));
  assert.strictEqual(d.pings.length, 3, 'Claude\'s newer reset time is used');
});

test('UT_WindowKeeper_Once (WK4): one "hi" after a long sleep; none while one runs; 30 minutes after a failure', () => {
  const d = sandbox('once', 'WINDOW_KEEPER=true\r\nWINDOW_KEEPER_HOURS=00:00-00:00\r\n');
  d.check(at(1, 0));
  d.check(at(23, 0, 3));                          // slept through many windows
  d.check(at(23, 1, 3));
  assert.strictEqual(d.pings.length, 2, 'one catch-up, then nothing until its window ends');
  const f = sandbox('fail', 'WINDOW_KEEPER=true\r\nWINDOW_KEEPER_HOURS=00:00-00:00\r\n');
  f.result = { ok: false, error: 'no network' };
  f.check(at(1, 0));
  f.check(at(1, 10)); f.check(at(1, 29));
  assert.strictEqual(f.pings.length, 1, 'no retry within 30 minutes');
  f.result = { ok: true };
  f.check(at(1, 31));
  assert.strictEqual(f.pings.length, 2, 'retried after 30 minutes');
  const l = sandbox('lock', 'WINDOW_KEEPER=true\r\nWINDOW_KEEPER_HOURS=00:00-00:00\r\n');
  const lock = path.join(l.lp, 'window-keeper.lock');
  fs.writeFileSync(lock, String(process.pid));
  l.check(Date.now());
  assert.strictEqual(l.pings.length, 0, 'a "hi" is already running');
  const old = new Date(Date.now() - 11 * 60 * 1000);
  fs.utimesSync(lock, old, old);
  l.check(Date.now());
  assert.strictEqual(l.pings.length, 1, 'a lock older than 10 minutes is gone');
  assert.ok(!fs.existsSync(lock), 'the lock is removed after the "hi"');
});

test('UT_WindowKeeper_Hi (WK5): claude -p "hi" with Haiku, from an empty folder, normal permissions, hooks off, 2 minutes', () => {
  const d = sandbox('hi');
  const c = wk.pingCommand(d.lp);
  assert.match(path.basename(c.file).toLowerCase(), /^claude(\.exe|\.cmd)?$/);
  const a = c.args;
  assert.strictEqual(a[a.indexOf('-p') + 1], 'hi');
  assert.strictEqual(a[a.indexOf('--model') + 1], 'haiku');
  assert.deepStrictEqual(JSON.parse(a[a.indexOf('--settings') + 1]), { disableAllHooks: true });
  for (const flag of ['--dangerously-skip-permissions', '--permission-mode', '--allowedTools', '--bare']) assert.ok(!a.includes(flag), flag);
  assert.ok(c.cwd.startsWith(d.lp), 'Launchpad\'s own folder');
  assert.ok(fs.existsSync(c.cwd) && fs.readdirSync(c.cwd).length === 0, 'empty');
  assert.strictEqual(c.timeoutMs, 2 * 60 * 1000);
});

test('UT_WindowKeeper_StartUp (WK6): nothing in the first 90 seconds after Windows starts', () => {
  const d = sandbox('boot');
  d.check(at(3, 0), { uptimeSec: 60 });
  assert.strictEqual(d.pings.length, 0);
  d.check(at(3, 1), { uptimeSec: 90 });
  assert.strictEqual(d.pings.length, 1);
});

test('UT_WindowKeeper_Saved (WK7): the state survives a restart; one log line per "hi"', () => {
  const d = sandbox('saved', 'WINDOW_KEEPER=true\r\nWINDOW_KEEPER_HOURS=00:00-00:00\r\n');
  d.check(at(1, 0));
  const state = JSON.parse(fs.readFileSync(path.join(d.lp, 'window-keeper.json'), 'utf8'));
  assert.ok(state && typeof state === 'object');
  assert.ok(!fs.readdirSync(d.lp).some(n => /window-keeper\.json\..+/.test(n)), 'no half-written file left');
  delete require.cache[require.resolve(MODULE)];
  const again = require(MODULE);                   // a fresh start reads the saved state
  again.check({ now: at(3, 0), launchpadDir: d.lp, uptimeSec: 3600, runPing: () => { d.pings.push('x'); return { ok: true }; } });
  assert.strictEqual(d.pings.length, 1, 'still inside the window from 01:00');
  d.result = { ok: false, error: 'not signed in' };
  d.check(at(6, 1));
  const lines = d.log().trim().split(/\r?\n/);
  assert.strictEqual(lines.length, 2);
  assert.match(lines[0], /ok/i);
  assert.match(lines[0], /06:00/, 'when the next window is expected');
  assert.match(lines[1], /fail.*not signed in/i);
});

test('UT_WindowKeeper_Silent (WK9): broken files never throw; the command prints nothing', () => {
  const d = sandbox('silent', 'WINDOW_KEEPER=true\r\nWINDOW_KEEPER_HOURS=00:00-00:00\r\n');
  fs.writeFileSync(path.join(d.lp, 'window-keeper.json'), '{oops');
  fs.writeFileSync(path.join(d.lp, 'ratelimit-cccccccc.json'), 'garbage');
  assert.doesNotThrow(() => d.check(at(3, 0)));
  assert.strictEqual(d.pings.length, 1, 'a broken state is no state');
  assert.doesNotThrow(() => wk.check({ now: at(3, 0), launchpadDir: d.lp, uptimeSec: 3600, runPing: () => { throw new Error('boom'); } }));
  const off = sandbox('silent-off', 'WINDOW_KEEPER=false\r\n');
  const r = cp.spawnSync(process.execPath, [MODULE, 'tick'], { env: off.env, encoding: 'utf8', windowsHide: true });
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout + r.stderr, '');
});
