'use strict';
const test = require('node:test');
const assert = require('node:assert');
const cc = require('../configure-codex');

test('UT_CodexStatus_ProfileProvider_Default: fresh setup includes Codex profile and provider status items', () => {
  assert.match(cc.STATUS_LINE, /"profile","provider"/);
  assert.strictEqual(cc.ensureStatusLine(null).text, '[tui]\n' + cc.STATUS_LINE + '\n');
});

test('UT_CodexStatus_ProfileProvider_MigratesOnlyExactManagedDefault: upgrade adds labels but leaves custom lines alone', () => {
  const previous = '[tui]\r\n' + cc.LEGACY_STATUS_LINE + '\r\ntheme = "dark"\r\n';
  const migrated = cc.ensureStatusLine(previous);
  assert.strictEqual(migrated.text, '[tui]\r\n' + cc.STATUS_LINE + '\r\ntheme = "dark"\r\n');
  assert.strictEqual(migrated.added.line, cc.STATUS_LINE);
  const customized = '[tui]\r\n' + cc.LEGACY_STATUS_LINE.replace('"current-dir"', '"current-dir","git-branch"') + '\r\n';
  const kept = cc.ensureStatusLine(customized);
  assert.strictEqual(kept.text, customized);
  assert.strictEqual(kept.added, null);
});
