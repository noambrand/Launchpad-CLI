// The macOS package's postinstall runs as root. Its own files go to folders that belong to root:
// the log to /Library/Logs/ClaudeCodeLaunchpad/install.log, the status line to /usr/local/share/kivun.
// Files in the user's home are written by the user (as_user / run_as_user), and Anthropic's
// installer is downloaded and run by the user from a mktemp -d folder. The one file in /tmp is the
// flag that softwareupdate needs, created new. One cleanup function runs on every exit. Node.js
// comes from nodejs.org's package, the version install.cmd pins, checked by SHA-256 before root
// installs it; Homebrew installs Node.js and Git only when the user has Homebrew.
// Checked in the script, not by running it: a real run installs software on the machine. The
// macOS CI job (build-and-test-mac.yml) runs the script on a runner.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');

const SCRIPT_PATH = path.resolve(__dirname, '..', '..', 'mac', 'scripts', 'postinstall');
const SCRIPT = fs.readFileSync(SCRIPT_PATH, 'utf8').replace(/\r\n/g, '\n');
const LINES = SCRIPT.split('\n');

// The script's own lines: heredoc bodies (the shortcut, the Quick Action, the config file, the
// command the user's shell runs) and comments left out.
function ownLines() {
  const out = [];
  let end = null;
  LINES.forEach((line, i) => {
    if (end !== null) { if (line === end) end = null; return; }
    const t = line.trim();
    if (t === '' || t.startsWith('#')) return;
    out.push({ n: i + 1, t });
    const h = /<<\s*'?(\w+)'?/.exec(t);
    if (h) end = h[1];
  });
  return out;
}
const OWN = ownLines();
// A line without the text that run_as_user hands to the user's shell.
const rootPart = t => t.replace(/run_as_user\s+("(?:[^"\\]|\\.)*"|'[^']*')/g, 'run_as_user ARG');
function heredoc(name) {
  const i = LINES.findIndex(l => new RegExp(`<<\\s*'${name}'`).test(l));
  assert.ok(i >= 0, 'no heredoc ' + name);
  const j = LINES.indexOf(name, i + 1);
  assert.ok(j > i, 'heredoc ' + name + ' is not closed');
  return LINES.slice(i + 1, j);
}

test('UT_MacPostinstall_LogFolder: the log is /Library/Logs/ClaudeCodeLaunchpad/install.log, opened once on fd 3', () => {
  assert.match(SCRIPT, /^LOG_DIR="\/Library\/Logs\/ClaudeCodeLaunchpad"$/m);
  assert.match(SCRIPT, /^LOG_FILE="\$LOG_DIR\/install\.log"$/m);
  assert.match(SCRIPT, /^if enter_root_dir "\$LOG_DIR" && \{ exec 3>>install\.log; \} 2>\/dev\/null; then$/m);
  assert.match(SCRIPT, /^log\(\) \{ .*printf '%s\\n' "\$line" >&3; \}$/m);
  assert.doesNotMatch(SCRIPT, /kivun_install\.log/);
  assert.doesNotMatch(SCRIPT, /tee -a/);
  assert.doesNotMatch(SCRIPT, />>?\s*"\$LOG_FILE"/);
});

test('UT_MacPostinstall_RootDir: a root folder is checked by owner, mode and real path before files go in', () => {
  const fn = SCRIPT.slice(SCRIPT.indexOf('enter_root_dir() {'), SCRIPT.indexOf('\n}\n', SCRIPT.indexOf('enter_root_dir() {')));
  assert.ok(fn.length > 0, 'enter_root_dir is missing');
  assert.match(fn, /\[ -L "\$dir" \] \|\| \{ \[ -e "\$dir" \] && \[ "\$\(stat -f '%u:%Lp' "\$dir"\)" != "0:755" \]; \}/);
  assert.match(fn, /rm -rf "\$dir"/);
  assert.match(fn, /cd "\$dir" && \[ "\$\(pwd -P\)" = "\$parent\/\$\(basename "\$dir"\)" \] && \[ "\$\(stat -f '%u:%Lp' \.\)" = "0:755" \]/);
  // A mode given to mkdir is set with a second call by path; the umask gives 755.
  assert.doesNotMatch(fn, /mkdir -m/);
  assert.match(SCRIPT, /^umask 022$/m);
  // The status line goes in the same way, written by name inside the folder.
  assert.match(SCRIPT, /enter_root_dir "\$STATUSLINE_DIR" && rm -f statusline\.mjs statusline-usage\.cjs && cp "\$STATUSLINE_SRC" statusline\.mjs && cp "\$STATUSLINE_USAGE_SRC" statusline-usage\.cjs && chmod 644 statusline\.mjs statusline-usage\.cjs/);
});

test('UT_MacPostinstall_RootWrites: root redirects output only to the log, /dev/null and its own temporary files', () => {
  const allowed = new Set(['&3', '&1', '&2', '/dev/null', 'install.log', '"$CLT_FLAG"']);
  const bad = [];
  for (const { n, t } of OWN) {
    const s = rootPart(t);
    for (const m of s.matchAll(/(?:^|[^<>=&-])(?:\d|&)?>>?\s*([^\s;)|]+)/g)) {
      if (!allowed.has(m[1])) bad.push(n + ': ' + t);
    }
  }
  assert.deepStrictEqual(bad, []);
});

test('UT_MacPostinstall_UserHome: every write in the user\'s home is done by the user', () => {
  const home = /\$(?:REAL_HOME|CONFIG_DIR|CONFIG_FILE|SHORTCUT_PATH|WORKFLOW_DIR|WORKFLOW_PATH|SHELL_RC)\b/;
  const write = /(?:^|[\s;&|(!])(tee|rm|mkdir|chmod|chown|cp|mv|touch|cat|ln)\s/g;
  const bad = [];
  for (const { n, t } of OWN) {
    if (!home.test(t) || /^log /.test(t) || /^[A-Z_]+=/.test(t)) continue;
    const s = rootPart(t).replace(/as_user (tee|rm|mkdir|chmod|grep)\b/g, 'as_user USER_$1');
    for (const m of s.matchAll(write)) bad.push(n + ' (' + m[1] + '): ' + t);
  }
  assert.deepStrictEqual(bad, []);
  for (const want of [
    `as_user tee "$CONFIG_FILE" > /dev/null << 'CONFIG'`,
    'as_user rm -f "$SHORTCUT_PATH"',
    `as_user tee "$SHORTCUT_PATH" > /dev/null << 'SCRIPT'`,
    `as_user tee "$WORKFLOW_PATH/Contents/Info.plist" > /dev/null << 'PLIST'`,
    `as_user tee "$WORKFLOW_PATH/Contents/document.wflow" > /dev/null << 'WFLOW'`,
  ]) assert.ok(OWN.some(({ t }) => t === want), 'missing: ' + want);
  assert.ok(SCRIPT.includes('as_user() {\n    sudo -u "$REAL_USER" "$@"\n}\n'), 'as_user must run sudo -u "$REAL_USER" "$@"');
});

test('UT_MacPostinstall_ClaudeInstaller: the user downloads and runs install.sh from a mktemp -d folder', () => {
  assert.deepStrictEqual(heredoc('CLAUDE_INSTALL'), [
    't=$(mktemp -d) || exit 1',
    'trap \'rm -rf "$t"\' EXIT',
    'curl -fsSL -o "$t/install.sh" https://claude.ai/install.sh || { echo "Could not download https://claude.ai/install.sh"; exit 1; }',
    'bash "$t/install.sh" latest',
  ]);
  assert.match(SCRIPT, /^ {4}run_as_user "\$CLAUDE_INSTALL_CMD" 2>&1 \| tee_log$/m);
  assert.doesNotMatch(SCRIPT, /claude-install\.sh/);
  // Root's one download is the Node.js package, into root's own mktemp -d folder.
  const rootCurl = OWN.filter(({ t }) => /\bcurl\b/.test(rootPart(t)) && !/^log /.test(t)).map(({ t }) => t);
  assert.deepStrictEqual(rootCurl, ['curl -fsSL --retry 2 -o "$pkg" "$NODE_PKG_URL" 2>&1 | tee_log']);
});

test('UT_MacPostinstall_NodePkg: Node.js comes from nodejs.org\'s package, pinned like the Windows installer, hash checked before install', () => {
  const version = /^NODE_VERSION="([0-9.]+)"$/m.exec(SCRIPT);
  assert.ok(version, 'NODE_VERSION is missing');
  const windows = /^set "NODE_VERSION=([0-9.]+)"\r?$/m.exec(fs.readFileSync(path.resolve(__dirname, '..', 'install.cmd'), 'utf8'));
  assert.ok(windows, 'install.cmd has no NODE_VERSION');
  assert.strictEqual(version[1], windows[1], 'the Mac and Windows installers pin the same Node.js version');
  assert.match(SCRIPT, /^NODE_PKG_SHA256="[0-9a-f]{64}"$/m);
  assert.match(SCRIPT, /^NODE_PKG_URL="https:\/\/nodejs\.org\/dist\/v\$NODE_VERSION\/node-v\$NODE_VERSION\.pkg"$/m);
  // The comment names the page the hash is copied from, for this version.
  assert.ok(SCRIPT.includes(`https://nodejs.org/dist/v${version[1]}/SHASUMS256.txt`), 'the SHASUMS256.txt link must name v' + version[1]);
  const start = SCRIPT.indexOf('install_node_pkg() {');
  const fn = SCRIPT.slice(start, SCRIPT.indexOf('\n}\n', start));
  assert.ok(start > 0, 'install_node_pkg is missing');
  const steps = ['NODE_TMP=$(mktemp -d) || return 1', 'pkg="$NODE_TMP/node-v$NODE_VERSION.pkg"', 'curl -fsSL --retry 2 -o "$pkg" "$NODE_PKG_URL"',
    'sum=$(sha256_of "$pkg")', 'if [ "$sum" != "$NODE_PKG_SHA256" ]; then', 'return 1', 'installer -pkg "$pkg" -target / 2>&1 | tee_log'];
  let at = -1;
  for (const s of steps) {
    const i = fn.indexOf(s, at + 1);
    assert.ok(i > at, 'install_node_pkg: missing or out of order: ' + s);
    at = i;
  }
  const clean = SCRIPT.slice(SCRIPT.indexOf('cleanup() {'), SCRIPT.indexOf('\n}\n', SCRIPT.indexOf('cleanup() {')));
  assert.match(clean, /rm -rf "\$NODE_TMP"/);
});

test('UT_MacPostinstall_NoHomebrewInstall: no Homebrew install, no sudoers file; Homebrew is used only when the user has it', () => {
  for (const gone of [/Homebrew\/install/, /sudoers/, /NOPASSWD/, /\bchown\b/, /brew shellenv/]) assert.doesNotMatch(SCRIPT, gone);
  assert.deepStrictEqual(OWN.filter(({ t }) => /\bbrew install\b/.test(t)), []);
  const brew = OWN.filter(({ t }) => /\binstall (node|git)\b/.test(t)).map(({ t }) => t);
  assert.deepStrictEqual(brew, [`run_as_user "'$BREW' install node" 2>&1 | tee_log`, `run_as_user "'$BREW' install git" 2>&1 | tee_log`]);
  // Each one sits right under the check that the user has Homebrew.
  for (const b of brew) {
    const i = OWN.findIndex(({ t }) => t === b);
    assert.match(OWN[i - 2].t, /^(if|elif) \[ -n "\$BREW" \]; then$/, 'not under a Homebrew check: ' + b);
  }
  assert.ok(OWN.some(({ t }) => t === 'BREW=$(run_as_user "command -v brew" 2>/dev/null)'), "BREW is found in the user's login PATH");
});

test('UT_MacPostinstall_CltFlag: the softwareupdate flag is removed first, then created only if nothing is there', () => {
  assert.match(SCRIPT, /^CLT_FLAG="\/tmp\/\.com\.apple\.dt\.CommandLineTools\.installondemand\.in-progress"$/m);
  const rm = SCRIPT.indexOf('    rm -f "$CLT_FLAG"\n');
  const make = SCRIPT.indexOf('    if ( set -C; : > "$CLT_FLAG" ) 2>/dev/null; then\n');
  assert.ok(rm > 0 && make > rm, 'rm -f "$CLT_FLAG" must come right before the noclobber create');
  assert.doesNotMatch(SCRIPT, /touch[^\n]*installondemand/);
  // The only /tmp path in the script's own lines is the flag.
  const tmp = OWN.filter(({ t }) => /\/tmp\//.test(t) && !/^CLT_FLAG=/.test(t));
  assert.deepStrictEqual(tmp, []);
});

test('UT_MacPostinstall_OneCleanup: one cleanup function, set once for every exit', () => {
  const traps = OWN.filter(({ t }) => /^trap\b/.test(t)).map(({ t }) => t);
  assert.deepStrictEqual(traps, ['trap cleanup EXIT', 'trap \'exit 1\' HUP INT TERM']);
  assert.strictEqual((SCRIPT.match(/^cleanup\(\) \{$/gm) || []).length, 1);
  const fn = SCRIPT.slice(SCRIPT.indexOf('cleanup() {'), SCRIPT.indexOf('\n}\n', SCRIPT.indexOf('cleanup() {')));
  assert.match(fn, /rm -f "\$CLT_FLAG"/);
  // Nothing removes the flag except cleanup.
  assert.strictEqual(OWN.filter(({ t }) => t === 'rm -f "$CLT_FLAG"').length, 2, 'one rm before the create, one in cleanup');
});
