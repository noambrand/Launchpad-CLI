// The launcher's part of switching (docs/REQUIREMENTS-agent-switch.md, AS1, AS2, AS4, AS8, AS13, AS17, AS19).
// The first tests read the launcher; the rest run it in a sealed folder with a stand-in claude.exe and the fake Codex.
'use strict';
const nodeTest = require('node:test'), test = require('./standin-guard').test, assert = require('node:assert'), fs = require('fs'), path = require('path');
const h = require('./launcher/harness');
const LAUNCHER = fs.readFileSync(process.env.KIVUN_LAUNCHER_UNDER_TEST || path.join(h.SOURCE, 'claudecode-launchpad.bat'), 'utf8');
const code = LAUNCHER.split(/\r?\n/).filter(l => !/^\s*REM\b/i.test(l));

nodeTest('UT_AgentSwitch_Launcher_Offers (AS1): both agents\' prompts name the other one', () => {
  assert.ok(code.some(l => /echo\b.*Type\s+codex\b.*Codex/i.test(l) && /carry on|goes on|continue/i.test(l))); assert.ok(code.some(l => /echo\b.*Type\s+claude\b.*Claude/i.test(l) && /carry on|goes on|continue|back/i.test(l)));
});
nodeTest('UT_AgentSwitch_Launcher_SameTab (AS2): a switch opens no window or tab', () => {
  const tabs = code.filter(l => /wt\.exe\b.*new-tab/i.test(l)); assert.ok(!tabs.some(l => /switch/i.test(l)));
});
function run(id, o) {
  return h.runCase({ id, mode: 'fallback', input: o.input, env: o.env,
    setup: d => {
      fs.writeFileSync(path.join(d.kivun, 'config.txt'), 'RESPONSE_LANGUAGE=english\r\nCLAUDE_FLAGS=--model opus\r\nAGENT=claude\r\n'); fs.writeFileSync(path.join(d.kivun, 'kivun-workdir.txt'), d.work, 'utf8');
      if (o.script !== false) fs.writeFileSync(path.join(d.kivun, 'agent-switch.js'), o.script || "process.exit(1)\n"); if (o.codex !== false) fs.writeFileSync(path.join(d.kivun, 'kivun-codex-path.txt'), '{}');
      if (o.setup) o.setup(d);
    }, args: () => ['READFILE'] }, LAUNCHER);
}
const claudes = r => r.standIns.filter(x => x.name === 'claude');
test('UT_AgentSwitch_Launcher_Off (AS17): without the script or without Codex, Claude starts exactly as before', () => {
  const plain = run('as-plain', { script: false, codex: false }), a = claudes(plain)[0];
  for (const [n, o] of [['as-noscript', { script: false }], ['as-nocodex', { codex: false }]]) { const b = claudes(run(n, o))[0]; assert.deepStrictEqual(b.args, a.args); assert.strictEqual(b.env.LAUNCHPAD_SWITCH_TAB, undefined); }
});
test('UT_AgentSwitch_Launcher_Tab (Interfaces): with both, the tab\'s number is digits only', () => { assert.match(claudes(run('as-tab', {}))[0].env.LAUNCHPAD_SWITCH_TAB, /^\d+$/); });
// A stand-in agent-switch.js that answers like the real one and logs its calls.
const STAND = `const fs=require('fs'),p=require('path'),d=p.join(__dirname,'conversations','tabs');fs.mkdirSync(d,{recursive:true});const t=p.join(d,process.env.LAUNCHPAD_SWITCH_TAB),a=process.argv.slice(2);
fs.appendFileSync(p.join(__dirname,'calls.txt'),a.join(' ')+'\\n');if(a[0]==='begin'){try{fs.unlinkSync(t+'.request')}catch(e){}if(a[1]==='codex'){if(process.env.FAIL){fs.writeFileSync(t+'.next','s1');process.exit(Number(process.env.FAIL))}fs.writeFileSync(t+'.next','0123456789abcdef0123456789abcdef')}else fs.writeFileSync(t+'.next','s1')}`;
const FAKE_CC = `require('fs').appendFileSync(require('path').join(__dirname,'calls.txt'),'configure-codex '+process.argv.slice(2).join(' ')+' secret='+(process.env.MY_KEY||'')+'\\n')`;
const both = d => fs.writeFileSync(path.join(d.kivun, 'configure-codex.js'), FAKE_CC);
test('UT_AgentSwitch_Launcher_ThereAndBack (AS1, AS2, AS4): codex, then claude, typed at the prompt', () => {
  let calls = ''; const r = run('as-round', { script: STAND, setup: d => { both(d); calls = path.join(d.kivun, 'calls.txt'); }, input: 'exit 43\r\nexit 42\r\nexit\r\n\r\n' });
  assert.match(fs.readFileSync(calls, 'utf8'), /begin codex\r?\nconfigure-codex run 0123456789abcdef0123456789abcdef secret=\r?\nended codex\r?\nbegin claude/);
  const c = claudes(r); assert.strictEqual(c.length, 2); assert.strictEqual(c[1].args[c[1].args.indexOf('--resume') + 1], 's1'); assert.ok(c[1].args.includes('--model') && c[1].args.includes('opus'), 'the same options'); assert.ok(!c[1].args.includes('--continue'));
});
test('UT_AgentSwitch_Launcher_ProfileValues (AS8): a profile\'s environment values reach Claude, never Codex', () => {
  let calls = ''; const r = run('as-env', { script: STAND, setup: d => { both(d); calls = path.join(d.kivun, 'calls.txt'); fs.writeFileSync(path.join(d.kivun, 'kivun-env.txt'), 'MY_KEY=topsecret\r\n'); }, input: 'exit 43\r\nexit\r\n\r\n' });
  assert.strictEqual(claudes(r)[0].env.MY_KEY, 'topsecret'); assert.match(fs.readFileSync(calls, 'utf8'), /configure-codex run \w+ secret=\r?\n/);
});
test('UT_AgentSwitch_Launcher_Refused (AS13): refused at the prompt stays at the prompt; refused from inside Claude opens the same conversation', () => {
  assert.strictEqual(claudes(run('as-refuse1', { script: STAND, setup: both, env: { FAIL: '1' }, input: 'exit 43\r\nexit\r\n\r\n' })).length, 1);
  const c = claudes(run('as-refuse3', { script: STAND, setup: both, env: { FAIL: '3' }, input: 'exit 43\r\nexit\r\n\r\n' })); assert.strictEqual(c.length, 2); assert.strictEqual(c[1].args[c[1].args.indexOf('--resume') + 1], 's1');
});
