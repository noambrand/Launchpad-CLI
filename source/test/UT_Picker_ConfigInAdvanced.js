// The picker's layout (Noam, 2026-12-01): "Open config.txt" sits under Advanced options, not beside Launch;
// the bottom row holds only Cancel and Launch.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');

const SOURCE = process.env.KIVUN_SOURCE || path.resolve(__dirname, '..');

for (const f of ['folder-picker.hta', 'folder-picker.html']) {
  test('UT_Picker_ConfigInAdvanced (' + f + '): the config.txt button is inside Advanced options, the bottom row only Save as a project, Cancel and Launch', () => {
    const t = fs.readFileSync(path.join(SOURCE, f), 'utf8');
    const adv = t.indexOf('<div id="advanced-body"'), advEnd = t.indexOf('<!-- /advanced-body -->'), actions = t.indexOf('<div class="actions">');
    assert.ok(adv > 0 && advEnd > adv && actions > advEnd, 'page layout');
    const btns = [...t.matchAll(/<button[^>]*onclick="editConfig\(\)"/g)].map(m => m.index);
    assert.strictEqual(btns.length, 1, 'one config.txt button');
    assert.ok(btns[0] > adv && btns[0] < advEnd, 'the config.txt button is under Advanced options');
    const row = t.slice(actions, t.indexOf('<!-- /launch-dock -->', actions));   // docs/REQUIREMENTS-picker-order.md, PO7
    assert.deepStrictEqual([...row.matchAll(/onclick="([a-zA-Z]+)\(\)"/g)].map(m => m[1]), ['saveProfileAs', 'cancel', 'ok']);
  });
}
