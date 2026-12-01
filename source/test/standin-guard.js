// Some tests build small stand-in programs (claude.exe, wt.exe, codex.exe, copilot.exe and agy.exe with the
// Windows csc.exe, and test installers with makensis) and run them. On a PC where Windows' Smart App Control
// is on, Windows blocks each of those unsigned programs and shows a Windows Security pop-up for every one.
//
// There, a test that reaches a stand-in build is reported as SKIPPED instead, with the reason. Every other
// test runs as before. GitHub's runners have no Smart App Control (and set CI), so CI runs all of them.
// LAUNCHPAD_RUN_STANDINS=1 runs them anyway.
//
// Use: `const test = require('./standin-guard').test;` in place of `require('node:test')`, and call
// `check()` first thing in a function that builds a stand-in program.
'use strict';
const cp = require('child_process');
const nodeTest = require('node:test');

// Smart App Control's state: HKLM\SYSTEM\CurrentControlSet\Control\CI\Policy, VerifiedAndReputablePolicyState
// 0 = off, 1 = on (blocking), 2 = evaluation (not blocking).
function smartAppControlOn() {
  if (process.platform !== 'win32') return false;
  try {
    const r = cp.spawnSync('reg.exe', ['query', 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\CI\\Policy', '/v', 'VerifiedAndReputablePolicyState'],
      { encoding: 'utf8', windowsHide: true });
    const m = /VerifiedAndReputablePolicyState\s+REG_DWORD\s+0x([0-9a-f]+)/i.exec(r.stdout || '');
    return !!m && parseInt(m[1], 16) === 1;
  } catch (e) {
    return false;
  }
}

let state;
// Why stand-ins can't run here, or false when they can.
function reason() {
  if (process.env.LAUNCHPAD_RUN_STANDINS === '1' || process.env.CI) return false;
  if (state === undefined) {
    state = smartAppControlOn()
      ? 'Smart App Control is on: Windows blocks the unsigned test programs this test builds (CI runs it; LAUNCHPAD_RUN_STANDINS=1 runs it here)'
      : false;
  }
  return state;
}

// Called by every stand-in builder: stops the test, which the wrapped test reports as skipped.
function check() {
  const why = reason();
  if (!why) return;
  const e = new Error(why);
  e.standInsBlocked = true;
  throw e;
}

function wrap(fn) {
  if (typeof fn !== 'function' || fn.length >= 2) return fn;   // a callback-style test is left as it is
  return async function (t) {
    try {
      return await fn.call(this, t);
    } catch (e) {
      if (e && e.standInsBlocked) { t.skip(e.message); return; }
      throw e;
    }
  };
}

// node:test's test(), with the skip above.
function test(name, opts, fn) {
  if (typeof opts === 'function') return nodeTest(name, wrap(opts));
  return nodeTest(name, opts, wrap(fn));
}
for (const k of Object.keys(nodeTest)) if (!(k in test)) test[k] = nodeTest[k];
test.test = test;

module.exports = { test, check, reason, smartAppControlOn };
