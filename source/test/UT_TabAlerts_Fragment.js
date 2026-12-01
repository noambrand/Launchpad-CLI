// Launchpad's Windows Terminal profile rings silently: bellStyle "taskbar" (docs/REQUIREMENTS-tab-alerts.md, TA4).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));

function sandbox(name, color) {
  const root = path.join(ROOT, 'tabbell', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const d = { lad: path.join(root, 'LAD') };
  d.kivun = path.join(d.lad, 'LaunchpadAI');
  d.settings = path.join(d.lad, 'Packages', 'Microsoft.WindowsTerminal_8wekyb3d8bbwe', 'LocalState', 'settings.json');
  d.fragment = path.join(d.lad, 'Microsoft', 'Windows Terminal', 'Fragments', 'ClaudeCodeLaunchpad', 'claudecode-launchpad-wt-fragment.json');
  for (const f of [d.kivun, path.dirname(d.settings)]) fs.mkdirSync(f, { recursive: true });
  fs.copyFileSync(path.join(SOURCE, 'apply-terminal-color.js'), path.join(d.kivun, 'apply-terminal-color.js'));
  fs.writeFileSync(path.join(d.kivun, 'config.txt'), 'TERMINAL_COLOR=' + color + '\r\n');
  fs.writeFileSync(d.settings, JSON.stringify({ profiles: { defaults: {}, list: [
    { name: 'ClaudeCode Launchpad CLI', source: 'ClaudeCodeLaunchpad', guid: '{63d87c58-23d5-5232-962b-e7938d455cf6}' }] }, schemes: [] }, null, 4));
  const r = cp.spawnSync(process.execPath, [path.join(d.kivun, 'apply-terminal-color.js')],
    { env: Object.assign({}, process.env, { LOCALAPPDATA: d.lad }), encoding: 'utf8', windowsHide: true, timeout: 15000 });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  return d;
}

test('UT_TabAlerts_ShippedFragments (TA4): both fragments the installer ships set bellStyle taskbar', () => {
  for (const f of ['claudecode-launchpad-wt-fragment.json', 'claudecode-launchpad-wt-fragment-nocolor.json'])
    assert.strictEqual(readJson(path.join(SOURCE, f)).profiles[0].bellStyle, 'taskbar', f);
});

test('UT_TabAlerts_WrittenFragment (TA4): the fragment apply-terminal-color.js writes sets it too, for a color and for none', () => {
  for (const color of ['kivun', 'default', '#336699']) {
    const d = sandbox('w-' + color.replace('#', 'x'), color);
    assert.strictEqual(readJson(d.fragment).profiles[0].bellStyle, 'taskbar', color);
  }
});

test('UT_TabAlerts_NeverInTerminalSettings (TA4): Windows Terminal\'s own settings.json never gets a bellStyle from Launchpad', () => {
  for (const color of ['kivun', 'default']) {
    const d = sandbox('s-' + color, color);
    const s = readJson(d.settings);
    assert.ok(!('bellStyle' in s.profiles.list[0]), color + ': ' + JSON.stringify(s.profiles.list[0]));
    assert.ok(!('bellStyle' in s.profiles.defaults), color);
  }
});
