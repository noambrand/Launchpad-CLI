// docs/REQUIREMENTS-picker-window-fit.md (PW1-PW11): where the Saved projects row's tags and buttons stand, and whether the Launch
// button is in view. The real page (folder-picker.html with its shim) runs in a hidden Chrome, one frame per case; a stand-in
// for the picker program gives it files and sizes the frame the way the program sizes its window: the size the page asks for, never more than the screen's free area. With "scale" it does what the program does at 125%: the first size comes out
// smaller by the scale, until the shim notices.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { spawn } = require('child_process');
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const BROWSER = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean)
  .map(p => path.join(p, 'Google/Chrome/Application/chrome.exe')).find(p => fs.existsSync(p));
const skip = BROWSER || process.env.GITHUB_ACTIONS ? false : 'no Chrome on this PC';
const FRAME = 40;   // what the window's title bar and edges add to the page's height

// Nine tags of everyday lengths (7 to 27 letters), as in the report of 2026-12-27.
const NINE = ['Default', 'Monthly reports for 26', 'recipes', 'garden-planner-spring-26-27', 'family_photos_sorted1', 'English_homework', 'Newsletter-Texts', 'Budgets', 'chess'];
const PC = { w: 1536, h: 816 }, LAPTOP = { w: 1280, h: 672 };   // the free area of a 1536x864 and of a 1280x720 screen
const CASES = {
  nine: { screen: PC, names: NINE, agents: true },
  scaled: { screen: PC, names: NINE, agents: true, scale: 1.25 },
  fourScaled: { screen: PC, names: NINE.slice(0, 4), agents: false, scale: 1.25 },
  four: { screen: PC, names: NINE.slice(0, 4), agents: false },
  update: { screen: PC, names: NINE, agents: true, update: true },
  one: { screen: PC, names: ['Default', 'recipes'], agents: false },
  first: { screen: PC, names: ['Default'], agents: false },
  added: { screen: PC, names: NINE, agents: true, steps: ['for (var i = 0; i < 4; i++) w.profilesState.profiles.push({ name: "one more project " + i, folder: "C:\\\\Work" }); w.populateProfileChips()'] },
  status: { screen: PC, names: NINE, agents: true, steps: ['w.flashStatus("loaded")', 'w.setText("profile-status", "Opening 2 of 5: garden-planner-spring-26-27")'] },
  several: { screen: PC, names: NINE, agents: true, steps: ['w.toggleMultiMode()', 'w.onChipTick(1)'] },
  severalFew: { screen: PC, names: NINE.slice(0, 4), agents: false, steps: ['w.toggleMultiMode()', 'w.onChipTick(1)'] },
  small: { screen: LAPTOP, names: NINE, agents: true, steps: ['w.showError("This folder does not exist: C:\\\\Nowhere")', 'w.clearError(); w.toggleAdvanced()'] },
  moved: { screen: LAPTOP, names: NINE, agents: true, steps: ['for (var i = 0; i < 12; i++) w.addMovedLine("C:\\\\Old\\\\place" + i, "project " + i, "profile"); w.renderMoved()'] },
  longName: { screen: PC, names: ['Default', 'a very long name '.repeat(12).trim()], agents: false },
};

// Runs inside the frame, before the page's own scripts: the picker program and the update check's answer.
function standIn(c, frame) {
  Object.defineProperty(window, 'screen', { value: { availWidth: c.screen.w, availHeight: c.screen.h, width: c.screen.w, height: c.screen.h } });
  const dir = 'C:\\L\\LaunchpadAI', files = {};
  files[dir + '\\VERSION'] = '3.0.0';
  files[dir + '\\config.txt'] = 'CLAUDE_FLAGS=\r\n';
  files[dir + '\\profiles.json'] = JSON.stringify({ version: 1, active: c.names[c.names.length - 1], profiles: c.names.map((name, i) => ({ name, folder: 'C:\\Work\\p' + i, model: 'opus', conv: '--continue', customFlags: '', startupCmds: '' })) });
  if (c.agents) for (const a of ['codex', 'copilot', 'antigravity']) files[dir + '\\kivun-' + a + '-path.txt'] = 'C:\\Tools\\' + a + '.exe';
  const scale = c.scale || 1;
  if (scale !== 1) Object.defineProperty(window, 'devicePixelRatio', { value: scale });
  const has = p => Object.prototype.hasOwnProperty.call(files, p);
  window.__APP_DIR__ = dir;
  const host = {
    ExpandEnv: s => s.replace(/%LOCALAPPDATA%/gi, 'C:\\L').replace(/%USERPROFILE%/gi, 'C:\\U').replace(/%[^%]+%/g, ''),
    FileExists: p => has(p) || /^C:\\Tools\\/.test(p), FolderExists: () => true, CreateFolder() {}, CopyFile() {},
    DeleteFile: p => { delete files[p]; }, ReadFile: p => has(p) ? files[p] : '', WriteFile: (p, t) => { files[p] = t; },
    BrowseForFolder: () => null, Run: () => 0,
    SizeAndCenter: (w, h) => { frame.style.width = Math.min(w / scale, c.screen.w) + 'px'; frame.style.height = Math.min(h / scale, c.screen.h) + 'px'; },
  };
  Object.defineProperty(window, 'chrome', { value: { webview: { hostObjects: { sync: { host } } } }, configurable: true });
  window.XMLHttpRequest = function () {
    this.open = this.setRequestHeader = () => {};
    this.send = () => { this.status = 200; this.responseText = JSON.stringify(c.update
      ? { tag_name: 'v9.9.9', assets: [{ name: 'ClaudeCode_Launchpad_CLI_Setup.exe', browser_download_url: 'https://github.com/x' }] } : { tag_name: 'v3.0.0', assets: [] }); };
  };
}

// Runs in the page that holds the frames: what a person would see in one of them.
function look(w) {
  const d = w.document, box = e => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height }; };
  const seen = e => { if (!e) return false; const r = e.getBoundingClientRect(), hit = d.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
    return r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= w.innerHeight && !!hit && (hit === e || e.contains(hit)); };
  const bar = d.getElementById('saved-row'), tags = [...d.querySelectorAll('.profile-chip')].map(box);
  const buttons = [...bar.querySelectorAll('button')].filter(b => !b.classList.contains('profile-chip')).map(b => ({ text: b.innerText, ...box(b) }));
  const lines = a => a.map(x => Math.round(x.top)).filter((t, i, all) => all.indexOf(t) === i).length;
  return { height: w.innerHeight, page: d.documentElement.scrollHeight, bar: box(bar), innerRight: box(bar).right - parseFloat(w.getComputedStyle(bar).paddingRight) - 1,
    tags, buttons, tagLines: lines(tags), buttonLines: lines(buttons), launchBottom: box(d.getElementById('launch-btn')).bottom, launchSeen: seen(d.getElementById('launch-btn')), cancelSeen: seen(d.querySelector('button.cancel')),
    error: d.getElementById('err').innerText, errorSeen: seen(d.getElementById('err')), update: d.getElementById('update-banner').offsetHeight,
    movedSeen: d.getElementById('moved-panel').offsetHeight > 0 && box(d.getElementById('moved-panel')).bottom <= w.innerHeight && box(d.getElementById('moved-panel')).top >= 0,
    advanced: d.getElementById('advanced-body').offsetHeight > 0,
    arrow: d.querySelector('#advanced-toggle .arrow').innerText + ' ' + w.getComputedStyle(d.querySelector('#advanced-toggle .arrow')).transform, status: d.getElementById('profile-status').innerText };
}

let running = null;
const measure = () => running || (running = run());
async function run() {
  assert.ok(BROWSER, 'no Chrome on this PC');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lp-view-'));
  let server = null, browser = null;
  try {
    const read = f => fs.readFileSync(path.join(SOURCE, f), 'utf8');
    const inline = js => '<script>' + js.replace(/<\/script/gi, '<\\/script') + '</script>';
    const page = read('folder-picker.html').replace(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/gi, (m, f) => (f === 'webview-shim.js' ? '<script>/*STAND-IN*/</script>' : '') + inline(read(f)));
    assert.ok(page.includes('/*STAND-IN*/'), 'the page loads the shim');
    const main = `
      const CASES = ${JSON.stringify(CASES)}, PAGE = ${JSON.stringify(page).replace(/</g, '\\u003c')};
      const standIn = ${JSON.stringify(standIn.toString())}, look = ${look.toString()}, out = {};
      // Time for the page's own timers, then a few drawn frames: a new window size reaches the page with a frame.
      const settle = async ms => { await new Promise(r => setTimeout(r, ms)); for (let i = 0; i < 5; i++) await new Promise(r => requestAnimationFrame(r)); };
      async function one(name) {
        const c = CASES[name], f = document.createElement('iframe'); f.id = 'f-' + name; f.style.cssText = 'border:0;position:absolute;left:0;top:0;width:1040px;height:690px';
        const loaded = new Promise(r => f.onload = r);
        f.srcdoc = PAGE.replace('/*STAND-IN*/', () => '(' + standIn + ')(' + JSON.stringify(c) + ', parent.document.getElementById("f-' + name + '"))');
        document.body.appendChild(f); await loaded; await settle(1500);
        const w = f.contentWindow, seen = out[name] = [look(w)];
        for (const s of c.steps || []) { new w.Function('w', s)(w); await settle(200); seen.push(look(w)); }
      }
      Promise.all(Object.keys(CASES).map(n => one(n).catch(e => { out[n] = [{ failed: String(e && e.stack || e) }]; }))).then(() => fetch('/out', { method: 'POST', body: JSON.stringify(out) }));`;
    const html = '<!DOCTYPE html><meta charset="utf-8"><body style="margin:0"><script>' + main.replace(/<\/script/gi, '<\\/script') + '</script>';
    const all = await new Promise((resolve, reject) => {
      const late = setTimeout(() => reject(new Error('no measurements from Chrome after 60 seconds')), 60000);
      server = http.createServer((req, res) => {
        if (req.method !== 'POST') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.end(html); }
        const parts = []; req.on('data', d => parts.push(d)).on('end', () => { res.end(); clearTimeout(late); resolve(JSON.parse(Buffer.concat(parts).toString('utf8'))); });
      }).listen(0, '127.0.0.1', () => {
        browser = spawn(BROWSER, ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--force-device-scale-factor=1', '--window-size=1700,1100',
          '--user-data-dir=' + path.join(dir, 'user'), 'http://127.0.0.1:' + server.address().port + '/'], { stdio: 'ignore', windowsHide: true });
        browser.on('error', reject);
      });
    });
    for (const [n, a] of Object.entries(all)) for (const s of a) assert.ok(!s.failed, n + ': ' + s.failed);
    return all;
  } finally {
    if (browser) { const gone = new Promise(r => browser.on('exit', r)); browser.kill(); await gone; }
    if (server) { server.closeAllConnections(); server.close(); }
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch (_) { /* Chrome's helpers may hold the folder for a moment */ }
  }
}
const places = s => JSON.stringify([s.tags, s.buttons].map(a => a.map(x => [Math.round(x.left), Math.round(x.top)])));

test('UT_Picker_LaunchInView_ButtonsRight (PW1): the buttons end at the right edge of the Saved projects row', { skip }, async () => {
  for (const n of ['nine', 'one', 'severalFew', 'longName']) {
    const s = (await measure())[n][0];
    assert.deepStrictEqual(s.buttons.map(b => b.text), ['Rename', 'Remove', 'Open several...'], n);
    assert.ok(Math.abs(Math.max(...s.buttons.map(b => b.right)) - s.innerRight) <= 2, n + ': ' + Math.round(s.innerRight - Math.max(...s.buttons.map(b => b.right))) + ' px are left empty after the buttons');
  }
});

test('UT_Picker_LaunchInView_RoomForTags (PW2): nine tags take two lines, and the buttons stand in two lines beside them', { skip }, async () => {
  const s = (await measure()).nine[0];
  assert.strictEqual(s.tags.length, 9);
  assert.strictEqual(s.tagLines, 2);
  assert.strictEqual(s.buttonLines, 2);
  assert.ok(Math.max(...s.tags.map(t => t.right)) <= Math.min(...s.buttons.map(b => b.left)), 'tags and buttons do not touch');
});

test('UT_Picker_LaunchInView_OneLine (PW2): with two tags the row is one line high', { skip }, async () => {
  const s = (await measure()).one[0];
  assert.strictEqual(s.buttonLines, 1);
  assert.strictEqual(s.tagLines, 1);
  assert.ok(s.bar.h < 56, 'the row is ' + s.bar.h + ' px high');
});

test('UT_Picker_LaunchInView_StatusMovesNothing (PW3): "loaded" and "Opening 2 of 5" leave every tag and button in place', { skip }, async () => {
  const [before, loaded, opening] = (await measure()).status;
  assert.match(loaded.status, /loaded/);
  assert.match(opening.status, /Opening 2 of 5/);
  assert.strictEqual(places(loaded), places(before));
  assert.strictEqual(places(opening), places(before));
});

test('UT_Picker_LaunchInView_SeveralKeepsLines (PW4): "Open several..." and a tick leave the buttons on their lines', { skip }, async () => {
  for (const n of ['several', 'severalFew']) {
    const tops = s => s.buttons.map(b => Math.round(b.top - s.bar.top - s.bar.h / 2));
    const [before, on, ticked] = (await measure())[n];
    assert.strictEqual(on.buttons[2].text, 'Back to one project');
    assert.strictEqual(on.buttonLines, before.buttonLines, n);
    assert.deepStrictEqual(tops(on), tops(before), n);
    assert.deepStrictEqual(tops(ticked), tops(before), n);
  }
});

test('UT_Picker_LaunchInView_NoScrollBar (PW5): the whole page fits a 1536x864 screen, the update notice included', { skip }, async () => {
  assert.strictEqual((await measure()).nine[0].update, 0);
  assert.ok((await measure()).update[0].update > 20, 'the update notice shows');
  for (const n of ['nine', 'update', 'one', 'first']) {
    const s = (await measure())[n][0];
    assert.ok(s.launchSeen && s.cancelSeen, n + ': Launch and Cancel are in view');
    assert.ok(s.page <= s.height, n + ': the page needs ' + s.page + ' px and the window has ' + s.height);
  }
});

test('UT_Picker_LaunchInView_AddedProfiles (PW5): four more profiles take a third line, and the window grows with it', { skip }, async () => {
  const [before, after] = (await measure()).added;
  assert.strictEqual(before.tagLines, 2);
  assert.strictEqual(after.tagLines, 3);
  assert.ok(after.page <= after.height, 'the page needs ' + after.page + ' px and the window has ' + after.height);
  assert.ok(after.launchSeen);
});

test('UT_Picker_LaunchInView_DisplayScale (PW10): at 125% the window and the row come out as at 100%, with no empty strip under Launch', { skip }, async () => {
  for (const [at125, at100] of [['scaled', 'nine'], ['fourScaled', 'four']]) {
    const a = (await measure())[at125][0], b = (await measure())[at100][0];
    assert.strictEqual(a.height, b.height, at125 + ': window height');
    assert.strictEqual(places(a), places(b), at125 + ': tags and buttons');
    assert.ok(a.height - a.launchBottom <= 30, at125 + ': ' + Math.round(a.height - a.launchBottom) + ' px under Launch');
  }
});

test('UT_Picker_LaunchInView_FirstTime (PW12, PO6): a first-time user sees no Saved projects row, and a window as short as the page', { skip }, async () => {
  const s = (await measure()).first[0];
  assert.strictEqual(s.bar.h, 0, 'no row');
  assert.ok(s.launchSeen);
  assert.ok(s.height < 640, 'the window is ' + s.height + ' px high');
  assert.ok(s.height - s.launchBottom <= 30, Math.round(s.height - s.launchBottom) + ' px under Launch');
});

test('UT_Picker_LaunchInView_SmallScreen (PW6): on a 1280x720 screen Launch is in view, Advanced options closed or open', { skip }, async () => {
  const [closed, , open] = (await measure()).small;
  assert.ok(closed.launchSeen && closed.cancelSeen, 'closed');
  assert.strictEqual(open.advanced, true);
  assert.ok(open.launchSeen && open.cancelSeen, 'open');
});

test('UT_Picker_LaunchInView_Arrow (PW11): the Advanced options arrow points right while closed and down while open', { skip }, async () => {
  const [closed, , open] = (await measure()).small;
  assert.strictEqual(closed.arrow, '▶ none');
  assert.strictEqual(open.arrow, '▼ none');
});

test('UT_Picker_LaunchInView_InsideScreen (PW7): the window with its title bar stays inside the free area', { skip }, async () => {
  for (const [n, a] of Object.entries((await measure()))) for (const s of a) assert.ok(s.height + FRAME <= CASES[n].screen.h, n + ': ' + s.height + ' px in ' + CASES[n].screen.h);
});

test('UT_Picker_LaunchInView_ErrorInView (PW8): an error message is in view on a small screen, with Launch', { skip }, async () => {
  const s = (await measure()).small[1];
  assert.match(s.error, /does not exist/);
  assert.ok(s.errorSeen, 'the message is in view');
  assert.ok(s.launchSeen, 'Launch is in view');
});

test('UT_Picker_LaunchInView_MovedLines (PW8): twelve lines about moved folders never push Launch out', { skip }, async () => {
  const s = (await measure()).moved[1];
  assert.ok(s.movedSeen, 'the lines are in view');
  assert.ok(s.launchSeen, 'Launch is in view');
});

test('UT_Picker_LaunchInView_LongName (misuse): a very long name leaves the buttons in the row', { skip }, async () => {
  const s = (await measure()).longName[0];
  assert.ok(Math.max(...s.tags.map(t => t.right)) <= Math.min(...s.buttons.map(b => b.left)), 'the tag ends before the buttons');
  assert.ok(Math.max(...s.buttons.map(b => b.right)) <= s.bar.right, 'the buttons are inside the row');
});
