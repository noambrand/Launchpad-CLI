// "Read last conversation": the page that shows a folder's newest Claude Code conversation.
// Written from docs/REQUIREMENTS-conversation-page.md (CP1-CP8); the picker button (CP9) has its own file.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const ROOT = process.env.KIVUN_TEST_ROOT || path.join(SOURCE, '..', '.test-run');
const SCRIPT = path.join(SOURCE, 'conversation-page.js');
const WIN = process.platform === 'win32';

// A sealed home: its own Claude config folder, its own state folder, its own work folders.
function home(name) {
  const root = path.join(ROOT, 'cp', name);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const config = path.join(root, 'claude'), lad = path.join(root, 'LAD'), work = path.join(root, 'work');
  fs.mkdirSync(path.join(config, 'projects'), { recursive: true });
  fs.mkdirSync(lad, { recursive: true });
  fs.mkdirSync(work, { recursive: true });
  const env = Object.assign({}, process.env, {
    CLAUDE_CONFIG_DIR: config, LOCALAPPDATA: lad, HOME: root, USERPROFILE: root, LAUNCHPAD_NO_OPEN: '1',
  });
  const pages = WIN ? path.join(lad, 'LaunchpadAI', 'conversation-pages')
    : path.join(root, 'Library', 'Application Support', 'ClaudeCode-Launchpad', 'conversation-pages');
  return { root, config, work, env, pages };
}

// Claude Code's own name for a folder's projects folder: every character other than A-Z a-z 0-9 becomes "-".
const encode = folder => folder.replace(/[^A-Za-z0-9]/g, '-');

function folder(h, name) { const f = path.join(h.work, name); fs.mkdirSync(f, { recursive: true }); return f; }

let seq = 0;
const user = (cwd, text, extra) => Object.assign({ type: 'user', cwd, sessionId: 's', uuid: 'u' + (++seq), timestamp: '2026-12-01T10:00:00Z', message: { role: 'user', content: text } }, extra);
const reply = (cwd, id, parts, extra) => Object.assign({ type: 'assistant', cwd, sessionId: 's', uuid: 'a' + (++seq), timestamp: '2026-12-01T10:00:01Z', message: { id, role: 'assistant', content: parts } }, extra);
const text = t => ({ type: 'text', text: t });

// Writes a transcript file; mtimeAgo in seconds makes it older than "now". A conversation counts only when
// Claude replied in it (CP2), so one closing reply is added when the lines have none, unless noReply is set.
function transcript(h, projectsName, sessionId, lines, mtimeAgo, noReply) {
  if (!noReply && !lines.some(l => l.type === 'assistant')) {
    const cwd = (lines.find(l => l.cwd) || {}).cwd;
    lines = lines.concat([reply(cwd, 'closing-' + sessionId, [text('closing reply')])]);
  }
  const dir = path.join(h.config, 'projects', projectsName);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, sessionId + '.jsonl');
  fs.writeFileSync(file, lines.map(l => JSON.stringify(l)).join('\n') + '\n');
  if (mtimeAgo) { const t = new Date(Date.now() - mtimeAgo * 1000); fs.utimesSync(file, t, t); }
  return file;
}

function run(h, args) {
  return cp.spawnSync(process.execPath, [SCRIPT].concat(args), { env: h.env, encoding: 'utf8', windowsHide: true });
}
// Runs the script for a folder and returns the one page it wrote.
function page(h, f) {
  const r = run(h, [f]);
  assert.strictEqual(r.status, 0, r.stderr);
  const files = fs.readdirSync(h.pages).filter(n => n.endsWith('.html'));
  assert.ok(files.length >= 1, 'no page written');
  const newest = files.map(n => path.join(h.pages, n)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
  return { html: fs.readFileSync(newest, 'utf8'), file: newest, stdout: r.stdout };
}
const visible = html => html.replace(/<style[\s\S]*?<\/style>/g, '');

test('UT_ConversationPage_FindsByFolderName (CP1, CP2): the folder\'s conversation is found under Claude Code\'s folder name', () => {
  const h = home('find');
  const f = folder(h, 'My Project_1');
  transcript(h, encode(f), 'aaaaaaaa-1111', [user(f, 'hello from my project'), reply(f, 'm1', [text('answer one')])]);
  const p = page(h, f);
  assert.match(p.html, /hello from my project/);
  assert.match(p.html, /answer one/);
  assert.strictEqual(path.basename(p.file), 'conversation-aaaaaaaa.html');
});

test('UT_ConversationPage_NewestOfTheFolder (CP2): the newest file of the folder wins', () => {
  const h = home('newest');
  const f = folder(h, 'proj');
  transcript(h, encode(f), 'old00000-x', [user(f, 'OLD conversation text')], 3600);
  transcript(h, encode(f), 'new00000-x', [user(f, 'NEW conversation text')]);
  const html = page(h, f).html;
  assert.match(html, /NEW conversation text/);
  assert.doesNotMatch(html, /OLD conversation text/);
});

test('UT_ConversationPage_SameNameOtherFolder (CP2): a folder that maps to the same name never shows the other\'s conversation', () => {
  const h = home('collide');
  const a = folder(h, 'אבג'), b = folder(h, 'דהו');
  assert.strictEqual(encode(a), encode(b));
  transcript(h, encode(a), 'aaaa0000-a', [user(a, 'TEXT OF FOLDER A')], 3600);
  transcript(h, encode(b), 'bbbb0000-b', [user(b, 'TEXT OF FOLDER B')]);
  const html = page(h, a).html;
  assert.match(html, /TEXT OF FOLDER A/);
  assert.doesNotMatch(html, /TEXT OF FOLDER B/);
});

test('UT_ConversationPage_ScanAllProjects (CP2): a conversation filed under another name is still found by its folder', () => {
  const h = home('scan');
  const f = folder(h, 'scanme');
  transcript(h, 'some-other-shortened-name-1234', 'cccc0000-c', [user(f, 'found by scanning')]);
  transcript(h, 'unrelated', 'dddd0000-d', [user(path.join(h.work, 'elsewhere'), 'not this one')]);
  const html = page(h, f).html;
  assert.match(html, /found by scanning/);
  assert.doesNotMatch(html, /not this one/);
});

test('UT_ConversationPage_TrailingSeparatorAndCase (CP2): a trailing separator, and on Windows letter case, do not matter', () => {
  const h = home('sep');
  const f = folder(h, 'Sep');
  transcript(h, encode(f), 'eeee0000-e', [user(f, 'separator ok')]);
  assert.match(page(h, f + path.sep).html, /separator ok/);
  if (WIN) assert.match(page(h, f.toUpperCase()).html, /separator ok/);
});

test('UT_ConversationPage_WhatIsShown (CP3): messages and replies in two styles; hidden parts stay hidden', () => {
  const h = home('shown');
  const f = folder(h, 'shown');
  transcript(h, encode(f), 'ffff0000-f', [
    { type: 'ai-title', aiTitle: 'Budget questions', sessionId: 'ffff0000-f' },
    user(f, 'שלום, מה המצב?'),
    reply(f, 'm1', [{ type: 'thinking', thinking: 'SECRET REASONING' }]),
    reply(f, 'm1', [text('הכול טוב.\n\nSecond paragraph in English.\n\n- פריט ראשון\n- second item\n\n```\nconst x = 1;\n```')]),
    reply(f, 'm1', [{ type: 'tool_use', id: 't1', name: 'Read', input: { file_path: 'C:\\a\\budget.xlsx' } }]),
    user(f, [{ type: 'tool_result', tool_use_id: 't1', content: 'TOOL RESULT BODY' }]),
    user(f, 'META LINE TEXT', { isMeta: true }),
    user(f, 'SIDE CHAIN TEXT', { isSidechain: true }),
    reply(f, 'm9', [text('SIDE CHAIN REPLY')], { isSidechain: true }),
    { type: 'system', cwd: f, content: 'SYSTEM LINE TEXT', timestamp: '2026-12-01T10:00:02Z' },
  ]);
  const html = page(h, f).html;
  const v = visible(html);
  assert.match(html, /<title>[^<]*Budget questions[^<]*<\/title>/);
  assert.match(v, /class="msg user"[\s\S]*שלום, מה המצב\?/);
  assert.match(v, /class="msg claude"[\s\S]*הכול טוב\./);
  assert.match(v, /<p dir="auto">הכול טוב\.<\/p>/);
  assert.match(v, /<p dir="auto">Second paragraph in English\.<\/p>/);
  assert.match(v, /<li dir="auto">פריט ראשון<\/li>/);
  assert.match(v, /<pre dir="ltr"><code>const x = 1;<\/code><\/pre>/);
  assert.match(v, /<details[^>]*>\s*<summary[^>]*>[^<]*Read[\s\S]*budget\.xlsx[\s\S]*<\/details>/);
  for (const hidden of ['SECRET REASONING', 'TOOL RESULT BODY', 'META LINE TEXT', 'SIDE CHAIN TEXT', 'SIDE CHAIN REPLY', 'SYSTEM LINE TEXT'])
    assert.ok(!v.includes(hidden), 'shown but should be hidden: ' + hidden);
  // The parts of one reply (same message id) form one reply, not three.
  assert.strictEqual((v.match(/class="msg claude"/g) || []).length, 1);
});

test('UT_ConversationPage_TextNeverMarkup (CP4): text is escaped, no script runs, nothing loads', () => {
  const h = home('escape');
  const f = folder(h, 'esc');
  transcript(h, encode(f), 'gggg0000-g', [
    user(f, '<script>alert(1)</script> & "quoted" \'single\''),
    reply(f, 'm1', [text('<img src=x onerror=alert(2)> **bold**')]),
  ]);
  const html = page(h, f).html;
  assert.ok(!/<script/i.test(html), 'a <script> tag is in the page');
  assert.ok(!/<img/i.test(html), 'an <img> tag is in the page');
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; &quot;quoted&quot; &#39;single&#39;/);
  assert.match(html, /<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">/);
});

test('UT_ConversationPage_ReadLimit (CP5): reading stops after 16 MiB, and the page says earlier messages are left out', () => {
  const h = home('tail');
  const f = folder(h, 'big');
  const filler = 'x'.repeat(4000);
  const lines = [user(f, 'MARKER AT THE START'), reply(f, 'm0', [text('first reply')])];
  for (let i = 0; i < 4400; i++) lines.push(user(f, 'filler ' + i + ' ' + filler, { isMeta: true }));
  lines.push(user(f, 'LAST REAL MESSAGE'), reply(f, 'm1', [text('last reply')]));
  const file = transcript(h, encode(f), 'hhhh0000-h', lines);
  assert.ok(fs.statSync(file).size > 17 * 1024 * 1024);
  const v = visible(page(h, f).html);
  assert.match(v, /LAST REAL MESSAGE/);
  assert.match(v, /last reply/);
  assert.doesNotMatch(v, /MARKER AT THE START/);
  assert.match(v, /class="note"[^>]*>[^<]*[Ee]arlier/);
});

test('UT_ConversationPage_ReadsBackPastToolOutput (CP5): messages before 2 MiB of tool output are still found', () => {
  const h = home('backwards');
  const f = folder(h, 'agentic');
  const blob = 'y'.repeat(50000);
  const lines = [user(f, 'THE QUESTION ASKED'), reply(f, 'm0', [text('THE FIRST ANSWER')])];
  for (let i = 0; i < 120; i++) lines.push(user(f, [{ type: 'tool_result', tool_use_id: 't' + i, content: blob }]));
  lines.push(reply(f, 'm1', [text('done with the tools')]));
  const file = transcript(h, encode(f), 'kkkk0000-k', lines);
  assert.ok(fs.statSync(file).size > 5 * 1024 * 1024);
  const v = visible(page(h, f).html);
  assert.match(v, /THE QUESTION ASKED/);
  assert.match(v, /THE FIRST ANSWER/);
  assert.match(v, /done with the tools/);
  assert.doesNotMatch(v, /class="note"/);
});

test('UT_ConversationPage_SkipsCommandOnly (CP2, CP3): a newer file with only commands is skipped for the real conversation', () => {
  const h = home('commands');
  const f = folder(h, 'billing');
  transcript(h, encode(f), 'real0000-r', [user(f, 'the real question'), reply(f, 'm1', [text('the real answer')])], 3600);
  transcript(h, encode(f), 'cmds0000-c', [
    user(f, '<local-command-caveat>Caveat: ignore</local-command-caveat>', { isMeta: true }),
    user(f, '<command-name>/clear</command-name>\n<command-message>clear</command-message>\n<command-args></command-args>'),
    user(f, '<command-name>/login</command-name>\n<command-message>login</command-message>\n<command-args></command-args>'),
    user(f, '<local-command-stdout>Login successful</local-command-stdout>'),
  ], 0, true);
  const p = page(h, f);
  assert.match(p.html, /the real answer/);
  assert.doesNotMatch(visible(p.html), /\/login|Login successful|\/clear/);
  assert.strictEqual(path.basename(p.file), 'conversation-real0000.html');
});

test('UT_ConversationPage_OnlyCommandsAnywhere (CP2, CP7): when Claude never replied, the folder has no conversation', () => {
  const h = home('onlycmds');
  const f = folder(h, 'nothing');
  transcript(h, encode(f), 'cmds0000-c', [user(f, '<command-name>/login</command-name>')], 0, true);
  assert.match(page(h, f).html, /No Claude Code conversation/);
});

test('UT_ConversationPage_LastMessagesOnly (CP5): more than 300 messages shows the last 300 and says some are left out', () => {
  const h = home('trim');
  const f = folder(h, 'many');
  const lines = [];
  for (let i = 1; i <= 350; i++) lines.push(user(f, 'message number ' + i + ' end'));
  transcript(h, encode(f), 'iiii0000-i', lines);
  const v = visible(page(h, f).html);
  assert.strictEqual((v.match(/class="msg user"/g) || []).length, 299);
  assert.strictEqual((v.match(/class="msg claude"/g) || []).length, 1);
  assert.match(v, /message number 350 end/);
  assert.match(v, /message number 52 end/);
  assert.doesNotMatch(v, /message number 51 end/);
  assert.match(v, /class="note"[^>]*>[^<]*51[^<]*earlier/);
});

test('UT_ConversationPage_OldPagesPruned (CP6): pages older than 7 days are deleted, newer ones kept', () => {
  const h = home('prune');
  const f = folder(h, 'p');
  transcript(h, encode(f), 'jjjj0000-j', [user(f, 'prune test')]);
  fs.mkdirSync(h.pages, { recursive: true });
  const old = path.join(h.pages, 'conversation-old00000.html'), recent = path.join(h.pages, 'conversation-new00000.html');
  fs.writeFileSync(old, 'old'); fs.writeFileSync(recent, 'recent');
  const day = 24 * 3600 * 1000;
  fs.utimesSync(old, new Date(Date.now() - 8 * day), new Date(Date.now() - 8 * day));
  fs.utimesSync(recent, new Date(Date.now() - 6 * day), new Date(Date.now() - 6 * day));
  page(h, f);
  assert.ok(!fs.existsSync(old), 'the 8-day-old page is still there');
  assert.ok(fs.existsSync(recent), 'the 6-day-old page was deleted');
  assert.ok(fs.existsSync(path.join(h.pages, 'conversation-jjjj0000.html')));
});

test('UT_ConversationPage_NoConversation (CP7): a folder with no conversation gets a page that says so, exit 0', () => {
  const h = home('none');
  const f = folder(h, 'empty');
  const r = run(h, [f]);
  assert.strictEqual(r.status, 0, r.stderr);
  const files = fs.readdirSync(h.pages);
  assert.strictEqual(files.length, 1);
  assert.match(fs.readFileSync(path.join(h.pages, files[0]), 'utf8'), /No Claude Code conversation/);
});

test('UT_ConversationPage_NoArgument (CP7): no folder argument exits 2', () => {
  const h = home('noarg');
  const r = run(h, []);
  assert.strictEqual(r.status, 2);
});

test('UT_ConversationPage_OpenCommand (CP8): opens with explorer.exe or open, the path as one argument', () => {
  const { openCommand } = require(SCRIPT);
  const file = 'C:\\Users\\A & B\\conversation-x.html';
  assert.deepStrictEqual(openCommand(file, 'win32'), ['explorer.exe', [file]]);
  assert.deepStrictEqual(openCommand('/Users/a b/x.html', 'darwin'), ['open', ['/Users/a b/x.html']]);
});
