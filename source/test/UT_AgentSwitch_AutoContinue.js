// Auto-continue types nothing while Codex carries on in the folder (docs/REQUIREMENTS-agent-switch.md, AS14).
// Runs auto-continue.js itself in Node with stand-ins for the Windows objects it uses; nothing is typed anywhere.
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const { hashCwd } = require(path.join(SOURCE, 'keep-awake.js'));

function watch(name, mark) {
  const lad = path.join(ROOT, 'as-auto', name), lp = path.join(lad, 'LaunchpadAI'), work = 'C:\\proj\\' + name, hash = hashCwd(work);
  fs.rmSync(lad, { recursive: true, force: true }); fs.mkdirSync(lp, { recursive: true });
  let clock = 1700000000; const reset = clock + 100, typed = [];
  fs.writeFileSync(path.join(lp, 'ratelimit-' + hash + '.json'), JSON.stringify({ five_hour: { pct: 100, resets_at: reset }, ts: clock }));
  if (mark != null) { const f = path.join(lp, 'switched-' + hash + '.txt'); fs.writeFileSync(f, String(clock - mark)); fs.utimesSync(f, clock - mark, clock - mark); }
  class D extends Date { constructor(...a) { if (a.length) super(...a); else super(clock * 1000); } static now() { return clock * 1000; } }
  const objects = {
    'WScript.Shell': () => ({ ExpandEnvironmentStrings: s => s.replace('%LOCALAPPDATA%', lad), AppActivate: () => true, SendKeys: k => typed.push(k) }),
    'Scripting.FileSystemObject': () => ({ FileExists: p => fs.existsSync(p), GetParentFolderName: p => path.dirname(p), DeleteFile: p => fs.unlinkSync(p),
      GetFile: p => ({ DateLastModified: new Date(fs.statSync(p).mtimeMs) }),
      OpenTextFile: p => { const t = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : ''; return { ReadAll: () => t, ReadLine: () => t.split(/\r?\n/)[0], AtEndOfStream: !t, Close() {}, Write: x => fs.writeFileSync(p, x), WriteLine: x => fs.writeFileSync(p, x) }; },
      CreateTextFile: p => ({ Write: x => fs.writeFileSync(p, String(x)), WriteLine: x => fs.writeFileSync(p, String(x)), Close() {} }) }),
    'ADODB.Stream': () => { let t = ''; return { Open() {}, Close() {}, LoadFromFile: p => { t = fs.readFileSync(p, 'utf8'); }, ReadText: () => t }; },
  };
  let polls = 0; const args = ['proj', work];
  const ctx = { ActiveXObject: function (n) { return objects[n](); }, Date: D,
    WScript: { Arguments: Object.defineProperty(i => args[i], "length", { value: 2 }), ScriptFullName: path.join(lp, 'auto-continue.js'), Sleep: ms => { clock += ms / 1000; if (ms >= 60000 && ++polls > 8) throw new Error('enough polls'); } } };
  try { vm.runInNewContext(fs.readFileSync(path.join(SOURCE, 'auto-continue.js'), 'utf8'), ctx); } catch (e) { if (!/enough polls/.test(e.message)) throw e; }
  return typed;
}

test('UT_AgentSwitch_AutoContinue_Types: without a switch it goes on after the reset, as before', () => { assert.ok(watch('plain', null).length >= 2); });
test('UT_AgentSwitch_AutoContinue_Quiet (AS14): while Codex carries on it types nothing', () => { assert.deepStrictEqual(watch('switched', 60), []); });
test('UT_AgentSwitch_AutoContinue_Old (AS14): a mark older than 24 hours no longer counts', () => { assert.ok(watch('old', 25 * 3600).length >= 2); });
