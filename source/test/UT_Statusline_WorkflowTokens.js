// agent tokens also counts the helpers of workflows, with the number Claude Code shows for each workflow run
// (Noam, 2026-12-02: "even after the agents finishes it does not sum the same as what the runtime showed").
// Rules AT4 and AT7-AT9: docs/REQUIREMENTS-statusline-agent-tokens.md.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const fx = require('./codex-fixture');

const RESET = Date.UTC(2099, 0, 6, 23, 5) / 1000;   // far ahead, so the dates never pass
const LIMITS = { five_hour: { used_percentage: 10, resets_at: RESET - 3600 }, seven_day: { used_percentage: 20, resets_at: RESET } };

// One reply as Claude Code writes it in a helper's transcript: a JSON line with the API's usage counts.
function call(id, input, cacheWrite, cacheRead, output, opts) {
  opts = opts || {};
  return JSON.stringify({
    type: 'assistant', isSidechain: true,
    message: {
      id, model: opts.model || 'claude-opus-5-5', role: 'assistant', content: [{ type: 'text', text: opts.text || 'ok' }],
      usage: { input_tokens: input, cache_creation_input_tokens: cacheWrite, cache_read_input_tokens: cacheRead, output_tokens: output },
    },
  });
}
const userLine = text => JSON.stringify({ type: 'user', isSidechain: true, message: { role: 'user', content: text } });
const saved = totalTokens => JSON.stringify({ runId: 'x', status: 'completed', agentCount: 1, totalTokens, totalToolCalls: 3 });
const FOLDER = { folder: true };

// Writes a tree of files: { name: text } for a file, { name: FOLDER } for an empty folder, { name: { ... } } for a
// folder with files in it.
function writeTree(dir, tree) {
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, body] of Object.entries(tree)) {
    const p = path.join(dir, name);
    if (body === FOLDER) fs.mkdirSync(p, { recursive: true });
    else if (body && typeof body === 'object') writeTree(p, body);
    else fs.writeFileSync(p, body);
  }
}

// Runs the bar the way Claude Code does. The session's transcript is <projects>/C--work/sess-1.jsonl; its folder
// sess-1 holds what `session` describes (for example subagents/workflows/<run>/ and workflows/<run>.json).
function render(name, session, input) {
  const d = fx.makeEnv('slwf-' + name, { fakeCodex: false });
  const env = Object.assign({}, d.env, { TZ: 'UTC' });
  const proj = path.join(d.root, 'projects', 'C--work');
  fs.mkdirSync(proj, { recursive: true });
  const transcript = path.join(proj, 'sess-1.jsonl');
  fs.writeFileSync(transcript, userLine('hello') + '\n');
  const base = path.join(proj, 'sess-1');
  if (session) writeTree(base, session);
  const data = Object.assign({ rate_limits: LIMITS, context_window: { total_input_tokens: 1000, total_output_tokens: 0 } }, input);
  data.transcript_path = transcript;
  const r = cp.spawnSync(process.execPath, [path.join(fx.SOURCE, 'statusline.mjs')],
    { input: JSON.stringify(data), env, encoding: 'utf8', windowsHide: true });
  assert.strictEqual(r.status, 0, r.stderr);
  const lines = r.stdout.replace(/\x1b\[\d+m/g, '').split('\n');
  assert.match(lines[0], /\S/);
  return { line2: lines[1], d, base };
}

test('UT_StatuslineWorkflow_SavedTotal: a finished run counts with the total Claude Code saved for it, not its helpers (AT7)', () => {
  const { line2 } = render('saved', {
    subagents: {
      'agent-top.jsonl': call('m1', 1, 2, 3, 94) + '\n',                     // 100, a helper outside workflows (AT3)
      workflows: { 'wf_aaaa1111-aaa': {
        'agent-w1.jsonl': call('w1', 2, 3000, 40000, 5000) + '\n',            // would be 43,002 or 48,002
        'agent-w2.jsonl': call('w2', 2, 1000, 20000, 2000) + '\n',
      } },
    },
    workflows: { 'wf_aaaa1111-aaa.json': saved(677) },
  });
  assert.match(line2, /agents: 777 tokens$/);   // 100 + 677
});

test('UT_StatuslineWorkflow_Running: a run with no saved total adds each helper\'s last reply without its output (AT7)', () => {
  const w1 = [call('a1', 5, 5000, 0, 900), userLine('tool result'), call('a2', 2, 100, 500, 300)].join('\n') + '\n';   // 602
  const w2 = [call('b1', 1, 10, 87, 999), call('s1', 0, 0, 0, 0, { model: '<synthetic>' })].join('\n') + '\n';       //  98
  const { line2 } = render('running', {
    subagents: {
      'agent-top.jsonl': call('m1', 1, 2, 3, 4) + '\n',                      // 10, with its output (AT3)
      workflows: { 'wf_bbbb2222-bbb': { 'agent-w1.jsonl': w1, 'agent-w2.jsonl': w2 } },
    },
  });
  assert.match(line2, /agents: 710 tokens$/);   // 10 + 602 + 98
});

test('UT_StatuslineWorkflow_ManyRuns: finished and running runs add up, each run once (AT7, AT8)', () => {
  const { line2 } = render('many', {
    subagents: { workflows: {
      'wf_one': { 'agent-1.jsonl': call('x', 1, 1, 1, 50000) + '\n' },          // saved: 300
      'wf_two': { 'agent-2.jsonl': call('y', 10, 20, 170, 7777) + '\n',         // running: 200
        'agent-3.jsonl': call('z', 0, 0, 100, 1) + '\n' },                       // running: 100
    } },
    workflows: {
      'wf_one.json': saved(300),
      'wf_three.json': saved(250),                                               // saved, no folder
    },
  });
  assert.match(line2, /agents: 850 tokens$/);   // 300 + 200 + 100 + 250
});

test('UT_StatuslineWorkflow_SkippedEntries: journals, meta files, loose files and the scripts folder never count (AT8)', () => {
  const { line2 } = render('skipped', {
    subagents: {
      'agent-top.jsonl': call('m1', 0, 0, 0, 5) + '\n',                                  // 5 (AT3)
      workflows: {
        'agent-loose.jsonl': call('l', 1, 1, 1, 90000) + '\n',                            // directly in workflows/
        'wf_cccc3333-ccc': {
          'agent-w1.jsonl': call('w1', 1, 2, 4, 30000) + '\n',                            // 7
          'agent-w1.meta.json': JSON.stringify({ agentType: 'workflow-subagent', totalTokens: 90000 }),
          'journal.jsonl': [JSON.stringify({ type: 'launched' }), call('j', 1, 1, 1, 90000)].join('\n') + '\n',
          'notes.jsonl': call('n', 1, 1, 1, 90000) + '\n',
        },
      },
    },
    workflows: {
      scripts: { 'wf_dddd.json': saved(90000), 'run.js': '// script' },                // folders in workflows/ are skipped
    },
  });
  assert.match(line2, /agents: 12 tokens$/);   // 5 + 7
});

test('UT_StatuslineWorkflow_DamagedSaved: a saved total that cannot be used counts as missing, and the run\'s helpers count (AT9)', () => {
  const bad = {
    notjson: 'not json at all',
    halfwritten: '{"totalTokens":12',
    absent: JSON.stringify({ runId: 'x', status: 'completed' }),
    negative: saved(-5),
    fraction: saved(1.5),
    text: saved('100'),
    nothing: saved(null),
    array: '[1,2,3]',
  };
  const subagents = { workflows: {} }, workflows = {};
  for (const k of Object.keys(bad)) {
    subagents.workflows['wf_' + k] = { 'agent-1.jsonl': call(k, 1, 2, 7, 4000) + '\n' };   // 10 each, without output
    workflows['wf_' + k + '.json'] = bad[k];
  }
  subagents.workflows.wf_unreadable = { 'agent-1.jsonl': call('u', 1, 2, 7, 4000) + '\n' };
  workflows['wf_unreadable.json'] = FOLDER;                                                  // a folder, not a file
  const { line2 } = render('damaged', { subagents, workflows });
  assert.match(line2, /agents: 90 tokens$/);   // 9 runs x 10
});

test('UT_StatuslineWorkflow_ZeroSaved: a saved total of 0 is used as it is (AT7, AT9)', () => {
  const { line2 } = render('zerosaved', {
    subagents: {
      'agent-top.jsonl': call('m1', 1, 1, 1, 1) + '\n',                                 // 4
      workflows: { 'wf_zero': { 'agent-1.jsonl': call('z', 1, 100, 1000, 10) + '\n' } },
    },
    workflows: { 'wf_zero.json': saved(0) },
  });
  assert.match(line2, /agents: 4 tokens$/);
});

test('UT_StatuslineWorkflow_OnlyWorkflows: workflows alone show agent tokens; nothing but zeros reads "agents: 0 tokens" (AT4)', () => {
  const savedOnly = render('savedonly', { workflows: { 'wf_x.json': saved(4321) } });      // no subagents folder at all
  assert.match(savedOnly.line2, /main: 1K tokens\s+\|\s+agents: 4K tokens$/);
  const runOnly = render('runonly', { subagents: { workflows: { 'wf_y': { 'agent-1.jsonl': call('r', 0, 0, 2500, 99) + '\n' } } } });
  assert.match(runOnly.line2, /agents: 3K tokens$/);                                           // 2,500 rounds to 3K
  for (const [k, session] of Object.entries({
    zeros: { workflows: { 'wf_x.json': saved(0) }, subagents: { workflows: { 'wf_y': { 'agent-1.jsonl': call('r', 0, 0, 0, 500) + '\n' } } } },
    emptyfolders: { workflows: FOLDER, subagents: { workflows: { 'wf_y': FOLDER } } },
  })) {
    const { line2 } = render('hidden-' + k, session);
    assert.match(line2, /main: 1K tokens\s+\|\s+agents: 0 tokens$/, k);
  }
});

test('UT_StatuslineWorkflow_FarFromEnd: a workflow helper whose last reply lies more than 64 KB from the end still counts (AT7, AT6)', () => {
  const big = userLine('x'.repeat(200 * 1024));
  const w1 = [call('m1', 1, 0, 0, 1), call('m2', 2, 1000, 3000, 995), big, big].join('\n') + '\n';   // 4,002
  const { line2 } = render('wffar', { subagents: { workflows: { 'wf_far': { 'agent-1.jsonl': w1 } } } });
  assert.match(line2, /agents: 4K tokens$/);
});

test('UT_StatuslineWorkflow_WritesNothing: the session folder stays exactly as it was (AT6)', () => {
  const session = {
    subagents: {
      'agent-top.jsonl': call('m1', 1, 2, 3, 4) + '\n',
      workflows: { 'wf_a': { 'agent-1.jsonl': call('w', 1, 2, 3, 4) + '\n', 'journal.jsonl': '{"type":"launched"}\n' } },
    },
    workflows: { 'wf_a.json': saved(20), 'wf_b.json': saved(30) },
  };
  const { line2, base } = render('wfnowrite', session);
  assert.match(line2, /agents: 60 tokens$/);   // 10 + 20 + 30
  const list = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? [e.name + '/'].concat(list(path.join(dir, e.name)).map(x => e.name + '/' + x)) : [e.name]).sort();
  assert.deepStrictEqual(list(base), [
    'subagents/', 'subagents/agent-top.jsonl', 'subagents/workflows/', 'subagents/workflows/wf_a/',
    'subagents/workflows/wf_a/agent-1.jsonl', 'subagents/workflows/wf_a/journal.jsonl',
    'workflows/', 'workflows/wf_a.json', 'workflows/wf_b.json',
  ].sort());
  assert.strictEqual(fs.readFileSync(path.join(base, 'workflows', 'wf_a.json'), 'utf8'), saved(20));
});
