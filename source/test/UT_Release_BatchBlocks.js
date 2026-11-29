// Inside a ( ... ) block, cmd ends the block at the first ")" that is neither quoted nor escaped
// as ^), even in the middle of an echo. Text after it stops the whole script with
// ". was unexpected at this time." build-and-sign-picker.cmd stopped that way before signing.
// The first test runs cmd itself on both forms; the second reads every batch file we ship or run
// the way cmd reads blocks, and lists each line where a block ends early.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');

const REPO = path.resolve(__dirname, '..', '..');
const SKIP = /^source[\\/](plugins[\\/](codex|rtl-terminal)|test[\\/]launcher[\\/]baseline-v3\.2\.2)[\\/]/;

function batchFiles(rel = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(REPO, rel), { withFileTypes: true })) {
    const r = path.join(rel, e.name);
    if (e.isDirectory()) { if (!/^(\.git|node_modules|\.test-run|bin|obj)$/.test(e.name)) out.push(...batchFiles(r)); }
    else if (/\.(cmd|bat)$/i.test(e.name) && !SKIP.test(r)) out.push(r);
  }
  return out;
}

// Reads a batch file the way cmd finds blocks: a "(" where a command starts (line start, after
// & or |, after an if condition, else or do) opens one; inside one, the first unquoted, unescaped
// ")" closes it. After a ")" only else, &, |, a redirection or another ")" may follow.
// Returns the lines where something else follows, and the depth left open at the end.
function blocks(text) {
  const bad = [];
  let depth = 0;
  text.split(/\r?\n/).forEach((line, n) => {
    if (/^\s*(@?rem(\s|$)|:)/i.test(line)) return;   // comments and labels
    let i = 0, state = 'cmd';
    const ws = () => { while (i < line.length && /[\s@]/.test(line[i])) i++; };
    const word = () => {
      const s = i; let q = false;
      while (i < line.length) {
        const c = line[i];
        if (c === '^' && !q) { i += 2; continue; }
        if (c === '"') q = !q;
        else if (!q && /[\s&|()<>]/.test(c)) break;
        i++;
      }
      return line.slice(s, i);
    };
    const skipTo = ch => {   // past the next unquoted, unescaped ch
      let q = false;
      while (i < line.length) {
        const c = line[i++];
        if (c === '^' && !q) { i++; continue; }
        if (c === '"') q = !q;
        else if (!q && c === ch) return true;
      }
      return false;
    };
    while (i < line.length) {
      if (state === 'cmd') {
        ws();
        if (i >= line.length) break;
        if (/^\d?[<>]/.test(line.slice(i))) { i = i + line.slice(i).match(/^\d?[<>]+&?/)[0].length; ws(); word(); continue; }   // > "file" ( ... )
        if (line[i] === '(') { depth++; i++; continue; }
        if (line[i] === ')') { if (depth === 0) { bad.push(n + 1); break; } depth--; i++; state = 'after'; continue; }
        const w = word().toLowerCase();
        if (w === 'if') {
          ws(); let t = word();
          if (/^\/i$/i.test(t)) { ws(); t = word(); }
          if (/^not$/i.test(t)) { ws(); t = word(); }
          if (/^(exist|defined|errorlevel|cmdextversion)$/i.test(t)) { ws(); word(); }
          else if (!t.includes('==')) {
            ws(); const op = word();
            if (op === '==' || /^(equ|neq|lss|leq|gtr|geq)$/i.test(op)) { ws(); word(); }
          }
          continue;
        }
        if (w === 'for') { skipTo('('); skipTo(')'); ws(); word(); continue; }   // the set, then "do"
        if (w === 'else') continue;
        if (w === 'rem') break;
        state = 'args';
        continue;
      }
      if (state === 'args') {
        let q = false;
        while (i < line.length) {
          const c = line[i];
          if (c === '^' && !q) { i += 2; continue; }
          if (c === '"') { q = !q; i++; continue; }
          if (!q && (c === '&' || c === '|') && !/[<>]$/.test(line.slice(0, i))) { i++; if (line[i] === c) i++; state = 'cmd'; break; }
          if (!q && c === ')' && depth > 0) { depth--; i++; state = 'after'; break; }
          i++;
        }
        if (state === 'args') break;
        continue;
      }
      // state === 'after': just past a ")" that closed a block
      const rest = line.slice(i);
      const m = /^\s*(else\b|&&?|\|\|?)/i.exec(rest);
      if (m) { i += m[0].length; state = 'cmd'; continue; }
      if (/^\s*\)/.test(rest) && depth > 0) { i += rest.indexOf(')') + 1; depth--; continue; }
      if (!/^\s*($|\d?[<>])/.test(rest)) bad.push(n + 1);
      break;
    }
  });
  return { bad, depth };
}

test('UT_Release_BatchBlocks_CmdRule: cmd stops at an unescaped ")" in a block and runs the ^) form; the reader agrees', { skip: process.platform !== 'win32' }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'batch-blocks-'));
  const run = body => {
    const f = path.join(dir, 'b.cmd');
    fs.writeFileSync(f, '@echo off\r\n' + body + '\r\necho reached\r\n');
    return spawnSync('cmd.exe', ['/d', '/c', f], { encoding: 'utf8' });
  };
  const badLine = 'if 1==2 (echo FAILED (step). & goto :eof)';
  const goodLine = 'if 1==2 (echo FAILED ^(step^). & goto :eof)';
  const bad = run(badLine);
  assert.doesNotMatch(bad.stdout, /reached/);
  assert.match(bad.stdout + bad.stderr, /was unexpected at this time/);
  assert.match(run(goodLine).stdout, /reached/);
  assert.deepStrictEqual(blocks(badLine), { bad: [1], depth: 0 });
  assert.deepStrictEqual(blocks(goodLine), { bad: [], depth: 0 });
  assert.deepStrictEqual(blocks('if errorlevel 1 (\r\n  echo copied (2 files)\r\n  goto :fail\r\n)'), { bad: [4], depth: 0 });   // the block ended on line 2; line 4 closes nothing
});

test('UT_Release_BatchBlocks_AllFiles: no block in our batch files ends before its last ")"', () => {
  const files = batchFiles();
  assert.ok(files.includes('build-and-sign-picker.cmd') && files.includes('sign-and-release.cmd'));
  const found = [];
  for (const f of files) {
    const r = blocks(fs.readFileSync(path.join(REPO, f), 'utf8'));
    for (const n of r.bad) found.push(f + ':' + n);
    if (r.depth !== 0) found.push(f + ': ' + r.depth + ' block(s) left open');
  }
  assert.deepStrictEqual(found, []);
});
