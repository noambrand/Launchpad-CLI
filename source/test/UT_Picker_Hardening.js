// The picker window loads only its own pages, and its page code escapes text and update links.
// - Program.cs: NavigationStarting and FrameNavigationStarting cancel any address outside
//   https://appassets.local/; a new window goes to the browser only for an https address.
// - folder-picker.html (built from the .hta): escapeHtml escapes & < > " and '; openUpdateUrl
//   opens only a trusted URL with no quote or white space in it.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), vm = require('vm');

const REPO = path.resolve(__dirname, '..', '..');
const html = fs.readFileSync(path.join(REPO, 'source', 'folder-picker.html'), 'utf8');
const cs = fs.readFileSync(path.join(REPO, 'picker-app', 'Program.cs'), 'utf8');

// The source of one top-level function of the page script, by name.
function fn(name) {
  const i = html.indexOf('function ' + name + '(');
  assert.ok(i >= 0, name + ' found');
  let depth = 0, j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) {
    if (html[k] === '{') depth++;
    else if (html[k] === '}' && --depth === 0) return html.slice(i, k + 1);
  }
  throw new Error('unterminated ' + name);
}

function pageContext() {
  const repo = html.match(/var GITHUB_REPO = "([^"]+)";/)[1];
  const runs = [];
  const ctx = vm.createContext({ GITHUB_REPO: repo, wshShell: { Run: (cmd) => runs.push(cmd) } });
  vm.runInContext([fn('escapeHtml'), fn('isTrustedUpdateUrl'), fn('openUpdateUrl')].join('\n'), ctx);
  return { ctx, runs, repo };
}

test('UT_Picker_EscapeHtml: & < > " and \' are escaped', () => {
  const { ctx } = pageContext();
  assert.strictEqual(ctx.escapeHtml(`a&b<c>d"e'f`), 'a&amp;b&lt;c&gt;d&quot;e&#39;f');
  assert.strictEqual(ctx.escapeHtml(null), '');
});

test('UT_Picker_OpenUpdateUrl: a trusted URL opens; one with a quote or white space does not', () => {
  const { ctx, runs } = pageContext();
  const good = 'https://github.com/noambrand/Launchpad-CLI/releases/tag/v3.8.3';
  ctx.openUpdateUrl(good);
  assert.deepStrictEqual(runs, ['"' + good + '"']);
  for (const bad of [good + '" & calc', good + ' x', good + '\tx', 'https://example.com/']) {
    runs.length = 0;
    ctx.openUpdateUrl(bad);
    assert.deepStrictEqual(runs, [], JSON.stringify(bad));
  }
});

test('UT_Picker_NavigationGuard: Program.cs cancels navigation outside its own host and opens only https in the browser', () => {
  assert.match(cs, /c\.NavigationStarting \+= \(s2, e2\) =>\s*\{\s*if \(!IsOwnPage\(e2\.Uri\)\) e2\.Cancel = true;/);
  assert.match(cs, /c\.FrameNavigationStarting \+= \(s2, e2\) =>\s*\{\s*if \(!IsOwnPage\(e2\.Uri\)\) e2\.Cancel = true;/);
  assert.match(cs, /c\.NewWindowRequested \+= \(s2, e2\) =>\s*\{\s*e2\.Handled = true;\s*if \(!IsHttps\(e2\.Uri\)\) return;/);
  assert.match(cs, /internal static bool IsOwnPage\(string uri\)[\s\S]*?u\.Scheme == Uri\.UriSchemeHttps[\s\S]*?string\.Equals\(u\.Host, VirtualHost, StringComparison\.OrdinalIgnoreCase\)/);
  assert.match(cs, /private const string VirtualHost = "appassets\.local";/);
});
