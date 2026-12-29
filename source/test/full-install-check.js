// A whole silent install and uninstall of the built Windows installer, next to a program with 110 windows that doesn't respond
// (docs/REQUIREMENTS-installer-no-wait.md, IW1 to IW4). Only for GitHub's throwaway Windows machine: it really installs.
//   node source/test/full-install-check.js <the built Setup.exe>
'use strict';
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
if (!process.env.GITHUB_ACTIONS) { console.error('This check installs Launchpad for real. It runs on GitHub only.'); process.exit(2); }

const REPO = path.resolve(__dirname, '..', '..'), SETUP = path.resolve(process.argv[2]);
const DIR = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'full-install-'));
const APP = path.join(process.env.LOCALAPPDATA, 'LaunchpadAI');
const WINDOWS = 110;
const version = /!define PRODUCT_VERSION "([^"]+)"/.exec(fs.readFileSync(path.join(REPO, 'ClaudeCode_Launchpad_CLI_Setup.nsi'), 'utf8'))[1];
const seconds = t => Math.round((Date.now() - t) / 100) / 10;
const log = () => { try { return fs.readFileSync(path.join(APP, 'install-log.txt'), 'utf8').slice(-3000); } catch (e) { return '(no install log)'; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function run(what, exe, args, limit) {
  const t = Date.now(), p = cp.spawn(exe, args, { stdio: 'ignore', windowsVerbatimArguments: true });
  let code;
  p.on('exit', c => { code = c; });
  p.on('error', e => { code = String(e); });
  while (code === undefined && Date.now() - t < limit) await sleep(200);
  if (code === undefined) { cp.spawnSync('taskkill', ['/T', '/F', '/PID', String(p.pid)]); throw new Error(what + ' was not done after ' + limit / 1000 + ' seconds. Its log:\n' + log()); }
  console.log(what + ': exit ' + code + ', ' + seconds(t) + ' seconds');
  assert.strictEqual(code, 0, what + '\n' + log());
}

(async () => {
  // The same stand-in program as UT_Installer_NoWait.js, staying longer.
  const cs = /const STANDIN = `([\s\S]*?)`;/.exec(fs.readFileSync(path.join(__dirname, 'UT_Installer_NoWait.js'), 'utf8'))[1].replace(/\\\\/g, '\\').replace(/90000/g, '1500000');
  const src = path.join(DIR, 'standin.cs'), exe = path.join(DIR, 'standin.exe'), busy = path.join(DIR, 'busy');
  fs.writeFileSync(src, cs);
  const c = cp.spawnSync(path.join(process.env.WINDIR, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'), ['/nologo', '/target:winexe', '/out:' + exe, src], { encoding: 'utf8' });
  assert.strictEqual(c.status, 0, c.stdout + c.stderr);
  const standin = cp.spawn(exe, ['busy', busy, String(WINDOWS)], { stdio: 'ignore' });
  try {
    for (const t = Date.now(); !fs.existsSync(busy + '.ready');) { assert.ok(Date.now() - t < 30000, 'the stand-in program started'); await sleep(100); }
    await run('install', SETUP, ['/S'], 480000);
    console.log(log());
    assert.strictEqual(fs.readFileSync(path.join(APP, 'VERSION'), 'utf8').trim(), version, 'the installed version');
    for (const f of ['LaunchpadPicker.exe', 'claudecode-launchpad.bat', 'Uninstall.exe']) assert.ok(fs.existsSync(path.join(APP, f)), f);
    // Written by the steps after the announcement that stood still.
    const settings = path.join(os.homedir(), '.claude', 'settings.json');
    assert.ok(fs.readFileSync(settings, 'utf8').includes('statusline.mjs'), 'the status bar is set up in Claude Code');
    const un = path.join(DIR, 'Uninstall.exe');   // a copy, run in place, so this script can wait for it
    fs.copyFileSync(path.join(APP, 'Uninstall.exe'), un);
    await run('uninstall', un, ['/S', '_?=' + APP], 120000);
    assert.ok(!fs.existsSync(path.join(APP, 'LaunchpadPicker.exe')), 'the program is removed');
    assert.strictEqual(standin.exitCode, null, 'the busy program is still open');
    console.log('PASS: ' + version + ' installs and uninstalls next to a program with ' + WINDOWS + ' windows that does not respond');
  } finally { standin.kill(); }
})().catch(e => { console.error('FAIL: ' + e.message); process.exit(1); });
