// Each agent choice shows its maker's mark (docs/REQUIREMENTS-agent-logos.md, AL1-AL6). Reads the picker's page and runs
// it in the simulator; nothing starts.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');
const REPO = path.resolve(SOURCE, '..');
const PAGES = { hta: fs.readFileSync(path.join(SOURCE, 'folder-picker.hta'), 'utf8'), html: fs.readFileSync(path.join(SOURCE, 'folder-picker.html'), 'utf8') };
const AGENTS = [
  { id: 'agent-opt-claude', value: 'claude', name: 'Claude Code', note: null },
  { id: 'agent-opt-codex', value: 'codex', name: 'Codex', note: '(OpenAI)' },
  { id: 'agent-opt-copilot', value: 'copilot', name: 'Copilot', note: '(GitHub)' },
  { id: 'agent-opt-antigravity', value: 'antigravity', name: 'Antigravity', note: '(Google)' },
];
const label = (page, id) => (new RegExp('<label id="' + id + '">([\\s\\S]*?)</label>').exec(page) || [])[1] || '';

for (const [kind, page] of Object.entries(PAGES)) {
  test('UT_AgentLogos_Before (AL1, AL5) ' + kind + ': each choice has one mark before its name, and keeps its radio, name and note', () => {
    for (const a of AGENTS) {
      const l = label(page, a.id);
      assert.ok(l, a.id + ' found');
      const svgs = l.match(/<svg\b/g) || [];
      assert.strictEqual(svgs.length, 1, a.id + ': one mark');
      assert.match(l, new RegExp('<input type="radio" name="agent" value="' + a.value + '" onclick="onAgentChange\\(\'' + a.value + '\'\\)" />'), a.id + ': the radio as before');
      const svgAt = l.indexOf('<svg'), nameAt = l.indexOf(' ' + a.name, l.indexOf('</svg>'));
      assert.ok(svgAt > l.indexOf('<input') && nameAt > svgAt, a.id + ': the mark sits between the radio and the name');
      if (a.note) assert.ok(l.indexOf(a.note) > nameAt, a.id + ': the maker note stays');
    }
  });

  test('UT_AgentLogos_Shapes (AL2, AL3, AL4) ' + kind + ': marks are 16 px, keep their viewBox, are shapes only and hidden from screen readers', () => {
    for (const a of AGENTS) {
      const svg = (/<svg\b[\s\S]*?<\/svg>/.exec(label(page, a.id)) || [''])[0];
      const open = (/<svg\b[^>]*>/.exec(svg) || [''])[0];
      assert.match(open, /\bheight="16"/, a.id + ': 16 px high');
      assert.match(open, /\bviewBox="[\d. -]+"/, a.id + ': its own viewBox');
      assert.doesNotMatch(open, /preserveAspectRatio="none"/, a.id + ': never stretched');
      assert.match(open, /\baria-hidden="true"/, a.id);
      assert.match(open, /\bfocusable="false"/, a.id);
      const tags = (svg.match(/<\/?([a-zA-Z]+)/g) || []).map(t => t.replace(/[<\/]/g, '').toLowerCase());
      for (const t of tags) assert.ok(['svg', 'path', 'g'].includes(t), a.id + ': only shapes, found <' + t + '>');
      assert.doesNotMatch(svg, /\son[a-z]+=|href=|url\(|style=|<script|<image|<use|<foreignobject/i, a.id + ': nothing that runs or loads');
    }
  });
}

test('UT_AgentLogos_Notice (AL6): the notices name each mark\'s source and licence, and whose marks they are', () => {
  const n = fs.readFileSync(path.join(REPO, 'THIRD-PARTY-NOTICES.md'), 'utf8');
  for (const w of ['Claude', 'OpenAI', 'Copilot', 'Antigravity', 'MIT', 'trademark']) assert.ok(n.includes(w), w);
  assert.doesNotMatch(n, /endorse(s|d) Launchpad|official partner/i);
});
