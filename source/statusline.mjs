#!/usr/bin/env node

// Claude Code Status Line — 2-Line Layout with Usage Bars
// [UPDATED] v2.2 — effort level on line 1 (default); cost/cache/tpm opt-in via env vars

import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

const C = {
  g: '\x1b[32m',
  y: '\x1b[33m',
  r: '\x1b[31m',
  c: '\x1b[36m',
  d: '\x1b[90m',
  b: '\x1b[34m',
  m: '\x1b[35m',
  session: '\x1b[36m',
  weekly: '\x1b[35m',
  n: '\x1b[0m'
};

// ── Env-var opt-in flags (parsed once per invocation) ──
const truthy = v => /^(1|true|yes|on)$/i.test(String(v || ''));
const SHOW_COST  = truthy(process.env.KIVUN_SL_COST);
const SHOW_CACHE = truthy(process.env.KIVUN_SL_CACHE);
const SHOW_TPM   = truthy(process.env.KIVUN_SL_TPM);

// Detailed usage intelligence is an opt-in setting in Launchpad's Advanced options.
// Missing config preserves the original simple statusline.
const STATUSLINE_CONFIG = path.join(path.dirname(fileURLToPath(import.meta.url)), 'config.txt');
let ADVANCED_USAGE = false;
try {
  const config = fs.readFileSync(STATUSLINE_CONFIG, 'utf8');
  ADVANCED_USAGE = /^[ \t]*STATUSLINE_USAGE_DETAILS[ \t]*=\s*true\s*$/im.test(config);
} catch {}

// Risk is evaluated against the remaining allowance, never against a fixed consumption rate.
// Operators can tune the projected fraction of remaining allowance that triggers a warning.
function riskRatio(name, fallback) {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
const RISK_WARNING = riskRatio('KIVUN_SL_RISK_WARNING_RATIO', 0.8);
const RISK_CRITICAL = Math.max(RISK_WARNING, riskRatio('KIVUN_SL_RISK_CRITICAL_RATIO', 1));

// Account-wide percentages are sampled locally. The accumulated increase is an estimate of this
// PC's use: Claude Code does not identify which PC or session caused a change.
const USAGE_HISTORY_FILE = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'statusline-usage-history.json');
let usageHistory = {};
let usageStats = {};
try { usageHistory = JSON.parse(fs.readFileSync(USAGE_HISTORY_FILE, 'utf8')); } catch {}

function saveUsageHistory() {
  try {
    fs.mkdirSync(path.dirname(USAGE_HISTORY_FILE), { recursive: true });
    const tmp = USAGE_HISTORY_FILE + '.' + process.pid + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(usageHistory));
    fs.renameSync(tmp, USAGE_HISTORY_FILE);
  } catch {}
}

function regressionRate(samples) {
  if (samples.length < 3 || samples[samples.length - 1].ts - samples[0].ts < 600) return null;
  const start = samples[0].ts;
  const xs = samples.map(s => (s.ts - start) / 3600);
  const ys = samples.map(s => s.pct);
  const xm = xs.reduce((a, b) => a + b, 0) / xs.length;
  const ym = ys.reduce((a, b) => a + b, 0) / ys.length;
  let covariance = 0, variance = 0;
  for (let i = 0; i < xs.length; i++) { covariance += (xs[i] - xm) * (ys[i] - ym); variance += (xs[i] - xm) ** 2; }
  const rate = variance ? covariance / variance : 0;
  return Number.isFinite(rate) && rate > 0 ? rate : null;
}

function trackUsage(d) {
  const now = Math.floor(Date.now() / 1000);
  for (const [key, seconds, field] of [['five_hour', 5 * 3600, 'five_hour'], ['seven_day', 7 * 86400, 'seven_day']]) {
    const rl = d.rate_limits?.[field];
    if (!rl || !Number.isFinite(Number(rl.used_percentage))) continue;
    const pct = Math.max(0, Math.min(100, Number(rl.used_percentage)));
    const resetAt = Number.isFinite(Number(rl.resets_at)) ? Number(rl.resets_at) : null;
    let state = usageHistory[key];
    if (!state || state.resetAt !== resetAt || now < state.lastTs || pct < state.lastPct) {
      state = { resetAt, lastPct: pct, lastTs: now, pcUsed: 0, samples: [] };
    } else {
      state.pcUsed = Math.max(0, Number(state.pcUsed) || 0) + Math.max(0, pct - state.lastPct);
      state.lastPct = pct;
      state.lastTs = now;
    }
    const cutoff = now - seconds;
    state.samples = (Array.isArray(state.samples) ? state.samples : [])
      .filter(s => Number.isFinite(s.ts) && Number.isFinite(s.pct) && s.ts >= cutoff && s.ts <= now)
      .sort((a, b) => a.ts - b.ts);
    // One sample per minute is enough to smooth repeated statusline invocations.
    const lastSample = state.samples[state.samples.length - 1];
    if (!lastSample || now - lastSample.ts >= 60) state.samples.push({ ts: now, pct });
    if (state.samples.length > 500) state.samples = state.samples.slice(-500);
    usageHistory[key] = state;

    const rate = resetAt && resetAt > now ? regressionRate(state.samples) : null;
    let forecast = null;
    if (rate !== null && pct < 100) {
      const hours = (resetAt - now) / 3600;
      const projected = pct + rate * hours;
      const ratio = rate * hours / (100 - pct);
      forecast = {
        rate,
        etaHours: (100 - pct) / rate,
        projected,
        risk: ratio >= RISK_CRITICAL ? 'critical' : ratio >= RISK_WARNING ? 'warning' : 'normal'
      };
    }
    usageStats[key] = { pcUsed: Number(state.pcUsed) || 0, forecast };
  }
  saveUsageHistory();
}

function fmtPct(n) { return `${Number(n).toFixed(1).replace(/\.0$/, '')}%`; }
function fmtHours(hours) {
  const mins = Math.max(1, Math.round(hours * 60));
  const h = Math.floor(mins / 60), m = mins % 60;
  return h ? `~${h}h${String(m).padStart(2, '0')}m to limit` : `~${m}m to limit`;
}
function consumptionDetails(key) {
  const s = usageStats[key];
  if (!s) return '';
  const pc = `PC est. ${fmtPct(s.pcUsed)} tracked`;
  const f = s.forecast;
  if (!f) return `${pc}${C.d} | rate --${C.n}`;
  const color = f.risk === 'critical' ? C.r : f.risk === 'warning' ? C.y : C.g;
  const risk = f.risk.toUpperCase();
  return `${pc} | ${fmtPct(f.rate)}/h | ${fmtHours(f.etaHours)} | ~${fmtPct(f.projected)} at reset ${color}${risk}${C.n}`;
}

// ── Rate-limit state file (for the opt-in auto-continue watcher) ──────────
// The auto-continue.js watcher (spawned by the .bat when AUTO_CONTINUE=true)
// cannot read Claude's screen on native Windows, so the statusline persists
// the 5-hour usage %, its reset epoch, and the working folder to a small JSON
// file each render. The watcher polls that file and, once the limit resets,
// focuses the tab and types "continue". This write is best-effort and silent
// on any error — it must never disturb the statusline itself.
//
// hashCwd() must stay byte-for-byte identical to the copy in auto-continue.js
// (32-bit djb2 over a normalised path → 8 hex chars). The watcher is passed
// the working folder and derives the SAME filename, so writer and reader agree
// without the .bat having to compute a hash. Keep both in sync.
//
// The {five_hour:{pct,resets_at}} sub-shape is kept identical to the Kivun
// sibling (kivun-terminal-wsl payload/statusline.mjs) for future de-dup.
function hashCwd(s) {
  s = String(s || '').toLowerCase().replace(/\//g, '\\').replace(/\\+$/, '');
  let h = 5381;
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) + h + s.charCodeAt(i)) | 0;   // h*33 + c, 32-bit
  }
  return ('0000000' + (h >>> 0).toString(16)).slice(-8);
}

function writeRateLimitState(d) {
  try {
    const rl = d.rate_limits?.five_hour;
    if (!rl) return;
    const cwd = d.workspace?.current_dir || d.cwd || '';
    const rec = {
      five_hour: {
        pct: Math.round(rl.used_percentage || 0),
        resets_at: (typeof rl.resets_at === 'number') ? rl.resets_at : null
      },
      blocked: null,                         // native Windows has no output stream to read (G3)
      cwd,
      ts: Math.floor(Date.now() / 1000)      // epoch SECONDS, matches resets_at units
    };
    const base = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    const dir = path.join(base, 'LaunchpadAI');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'ratelimit-' + hashCwd(cwd) + '.json');
    const tmp = file + '.' + process.pid;    // tmp+rename template (kivun sibling :168-173)
    fs.writeFileSync(tmp, JSON.stringify(rec));
    fs.renameSync(tmp, file);
  } catch {}
}

// ── Effort source resolver ────────────
// Resolution order:
//   1) d.effort.level from stdin JSON (Anthropic issue #40261 — open as of 2026-05)
//   2) env CLAUDE_CODE_EFFORT_LEVEL
//   3) effortLevel in ~/.claude/settings.json (stale on mid-session /effort overrides)
// Returns null when no source available → field is hidden.
function readEffort(d) {
  const fromJson = d.effort?.level;
  if (fromJson) return String(fromJson);
  const fromEnv = process.env.CLAUDE_CODE_EFFORT_LEVEL;
  if (fromEnv) return String(fromEnv);
  try {
    const settingsPath = path.join(os.homedir(), '.claude', 'settings.json');
    const s = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
    if (s.effortLevel) return String(s.effortLevel);
  } catch {}
  return null;
}

// ── Progress Bar Builder ──────────────
function makeBar(pct, width = 10) {
  const filled = Math.round((pct / 100) * width);
  const empty = width - filled;
  let color = C.g;
  if (pct >= 80) color = C.r;
  else if (pct >= 50) color = C.y;
  return `${color}${'█'.repeat(filled)}${C.d}${'░'.repeat(empty)}${C.n}`;
}

// ── Reset Countdown ───────────────────
function resetIn(epochSec) {
  if (!epochSec) return '';
  const diffMs = epochSec * 1000 - Date.now();
  if (diffMs <= 0) return 'now';
  const totalMin = Math.floor(diffMs / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h >= 24) {
    const d = Math.floor(h / 24);
    const rh = h % 24;
    return `${d}d${rh}h`;
  }
  return h > 0 ? `${h}h${String(m).padStart(2, '0')}m` : `${m}m`;
}

// ── Exact Reset Date ──────────────────
// The PC's local time, in English like the rest of the bar (fixed names, so a Hebrew Windows
// doesn't mix scripts into it). Example: "4d4h (Tue Nov 10 01:30)".
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function resetLabel(epochSec) {
  const rst = resetIn(epochSec);
  if (!rst || rst === 'now') return rst;
  const t = new Date(epochSec * 1000);
  const hhmm = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
  return `${rst} (${DAYS[t.getDay()]} ${MONTHS[t.getMonth()]} ${t.getDate()} ${hhmm})`;
}

// ── Model ─────────────────────────────
function fieldModel(d) {
  const name = d.model?.display_name || '?';
  const color = /opus/i.test(name) ? C.g : C.y;
  return `${color}${name}${C.n}`;
}

// ── Context Used ──────────────────────
function fieldContextUsed(d) {
  const used = Math.round(d.context_window?.used_percentage || 0);
  return `Context ${makeBar(used)} ${used}%`;
}

// ── Project Folder ────────────────────
function fieldProject(d) {
  const dir = d.workspace?.current_dir || d.cwd || '';
  const folder = dir.split(/[/\\]/).filter(Boolean).pop() || '~';
  return `${C.c}${folder}${C.n}`;
}

// ── Token Counts (line 2, after the usage, before the version) ──
// Under 1,000 as is, then whole thousands (284K), from 1,000,000 with one decimal (1.2M).
function fmtTokens(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return Math.round(n / 1_000) + 'K';
  return String(n);
}

// The main conversation's size at Claude's last reply, as Claude Code sends it: input (with cache reads
// and writes) plus that reply's output. Not a running sum: it drops after /compact. Hidden at 0.
function fieldTokens(d) {
  const total = (d.context_window?.total_input_tokens || 0) + (d.context_window?.total_output_tokens || 0);
  if (!total) return '';
  return `${C.y}main: ${fmtTokens(total)} tokens${C.n}`;
}

// One helper agent: its last reply's input + cache writes + cache reads + output, for a helper that finishes
// the number Claude Code prints then; withOutput false leaves the output out (a workflow's helper, see
// workflowTokens). The file is read from its end: 64 KB, and more of it only when the last reply lies further
// back. Lines Claude Code writes without calling the model (<synthetic>) are skipped.
// 0 when there is no reply yet or the file can't be read.
const TAIL_BYTES = 64 * 1024;
function lastCallTokens(file, withOutput = true) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const size = fs.fstatSync(fd).size;
    for (let len = Math.min(size, TAIL_BYTES); ; len = Math.min(size, len * 8)) {
      const buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, size - len);
      const lines = buf.toString('utf8').split('\n');
      if (len < size) lines.shift();                 // the first line may be cut
      for (let i = lines.length - 1; i >= 0; i--) {
        if (!lines[i].includes('"usage"')) continue;
        let o;
        try { o = JSON.parse(lines[i]); } catch { continue; }
        const u = o?.type === 'assistant' ? o.message?.usage : null;
        if (!u || o.message.model === '<synthetic>') continue;
        return (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) +
          (u.cache_read_input_tokens || 0) + (withOutput ? u.output_tokens || 0 : 0);
      }
      if (len >= size) return 0;
    }
  } catch {
    return 0;
  } finally {
    if (fd !== undefined) try { fs.closeSync(fd); } catch {}
  }
}

// The helper files (agent-<id>.jsonl) directly in dir, added up. 0 when there is none.
function helperTokens(dir, withOutput) {
  let sum = 0;
  try {
    for (const f of fs.readdirSync(dir)) {
      if (/^agent-.*\.jsonl$/i.test(f)) sum += lastCallTokens(path.join(dir, f), withOutput);
    }
  } catch {}
  return sum;
}

// The total Claude Code saved for a workflow run when it ended (workflows/<run>.json, "totalTokens"), the number
// it shows for that run. undefined when the file is missing, damaged or holds no whole number of 0 or more.
function savedRunTokens(file) {
  try {
    const t = JSON.parse(fs.readFileSync(file, 'utf8'))?.totalTokens;
    return Number.isSafeInteger(t) && t >= 0 ? t : undefined;
  } catch {
    return undefined;
  }
}

// Every workflow run of this session. Claude Code keeps a run's helpers in subagents/workflows/<run>/ and,
// once the run ends, saves its total in workflows/<run>.json. A run counts that saved total; a run still
// working (no saved total yet) counts its helpers' last replies without their output, the way Claude Code
// counts a workflow's helpers.
function workflowTokens(base) {
  const savedDir = path.join(base, 'workflows'), runsDir = path.join(base, 'subagents', 'workflows');
  const runs = new Set();
  try {
    for (const e of fs.readdirSync(savedDir, { withFileTypes: true })) {
      if (!e.isDirectory() && /\.json$/i.test(e.name)) runs.add(e.name.slice(0, -'.json'.length));
    }
  } catch {}
  try {
    for (const e of fs.readdirSync(runsDir, { withFileTypes: true })) if (e.isDirectory()) runs.add(e.name);
  } catch {}
  let sum = 0;
  for (const run of runs) {
    sum += savedRunTokens(path.join(savedDir, run + '.json')) ?? helperTokens(path.join(runsDir, run), false);
  }
  return sum;
}

// Every helper agent of this session. Claude Code keeps each one's transcript as agent-<id>.jsonl in
// <transcript_path without .jsonl>/subagents (its sub-agents page), and a workflow's helpers one folder deeper.
// 0 when there is none.
function agentTokens(base) {
  return helperTokens(path.join(base, 'subagents'), true) + workflowTokens(base);
}

// Shown from the start of every session, "agents: 0 tokens" until a helper runs. Hidden only when Claude Code
// sends no session transcript path, since then the helpers can't be found.
function fieldAgentTokens(d) {
  const t = d.transcript_path;
  if (typeof t !== 'string' || !/\.jsonl$/i.test(t)) return '';
  return `${C.y}agents: ${fmtTokens(agentTokens(t.slice(0, -'.jsonl'.length)))} tokens${C.n}`;
}

// ── Duration ──────────────────────────
function fieldDuration(d) {
  const ms = d.cost?.total_duration_ms || 0;
  const totalMin = Math.floor(ms / 60000);
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  const fmt = hrs > 0
    ? `${hrs}:${String(mins).padStart(2, '0')}`
    : `${totalMin}m`;
  return `${C.d}duration:${fmt}${C.n}`;
}

// ── Full Path ─────────────────────────
function fieldFullPath(d) {
  const dir = d.workspace?.current_dir || d.cwd || '';
  if (!dir) return '';
  return `${C.d}${dir}${C.n}`;
}

// ── Effort Level (default-on, hides if unresolved) ──
function fieldEffort(d) {
  const level = readEffort(d);
  if (!level) return '';
  return `${C.m}effort:${level}${C.n}`;
}

// ── Session Cost (opt-in: KIVUN_SL_COST=1) ──
function fieldCost(d) {
  if (!SHOW_COST) return '';
  const usd = d.cost?.total_cost_usd;
  if (usd == null) return '';
  return `${C.g}$${Number(usd).toFixed(2)}${C.n}`;
}

// ── Cache Tokens (opt-in: KIVUN_SL_CACHE=1) ──
function fieldCache(d) {
  if (!SHOW_CACHE) return '';
  const cu = d.context_window?.current_usage;
  if (!cu) return '';
  const cache = (cu.cache_read_input_tokens || 0) + (cu.cache_creation_input_tokens || 0);
  if (cache <= 0) return '';
  return `${C.b}cache:${fmtTokens(cache)}${C.n}`;
}

// ── Tokens / Minute (opt-in: KIVUN_SL_TPM=1) ──
function fieldTpm(d) {
  if (!SHOW_TPM) return '';
  const ms = d.cost?.total_duration_ms || 0;
  if (ms < 5000) return '';
  const out = d.context_window?.total_output_tokens || 0;
  const tpm = Math.round(out / (ms / 60000));
  if (!tpm) return '';
  return `${C.c}tpm:${tpm}${C.n}`;
}

// ── 5-Hour Usage ──────────────────────
// When the weekly reset comes before the session's own reset, the Session bar shows the weekly
// reset time. Display only: writeRateLimitState() still gives auto-continue the session's own time.
function sessionResetAt(d) {
  const s = d.rate_limits?.five_hour?.resets_at;
  const w = d.rate_limits?.seven_day?.resets_at;
  return (typeof s === 'number' && typeof w === 'number' && w > 0 && w < s) ? w : s;
}

// Verified Ultra accounts have no 5-hour limit, so Claude Code sends no 5-hour figure for them (Anthropic's
// "What is the Ultra plan?"); the Session part then says so (docs/REQUIREMENTS-statusline-plans.md PL3).
function fieldUsage5h(d) {
  const rl = d.rate_limits?.five_hour;
  if (!rl) {
    if (planLabel(readAccount()) === 'Ultra') return ADVANCED_USAGE ? `${C.session}Session${C.n} ${C.g}unlimited${C.n}` : `Session ${C.g}unlimited${C.n}`;
    return ADVANCED_USAGE ? `${C.session}Session${C.n} ${C.d}-- rate data unavailable --${C.n}` : `Session ${C.d}-- undefined --${C.n}`;
  }
  const pct = Math.round(rl.used_percentage || 0);
  const rst = resetLabel(sessionResetAt(d));
  const label = ADVANCED_USAGE ? `${C.session}Session${C.n}` : 'Session';
  const details = ADVANCED_USAGE ? consumptionDetails('five_hour') : '';
  return `${label} ${makeBar(pct)} ${pct}%${rst ? C.d + ' resets in ' + rst + C.n : ''}${details ? ' | ' + details : ''}`;
}

// ── Account (plan, trial end) ─────────
// Claude Code keeps the signed-in account in .claude.json (in CLAUDE_CONFIG_DIR when set, else the home
// folder): the plan and, for a Claude Code trial, when it ends. It stores no end date for a paid
// subscription, so a cancelled or unpaid one can't be shown. Read once per render; null when unknown.
let accountCache;
function readAccount() {
  if (accountCache !== undefined) return accountCache;
  accountCache = null;
  const files = [];
  if (process.env.CLAUDE_CONFIG_DIR) files.push(path.join(process.env.CLAUDE_CONFIG_DIR, '.claude.json'));
  files.push(path.join(os.homedir(), '.claude.json'));
  for (const f of files) {
    try {
      const acct = JSON.parse(fs.readFileSync(f, 'utf8')).oauthAccount;
      if (acct && typeof acct === 'object') { accountCache = acct; break; }
    } catch {}
  }
  return accountCache;
}

// "Pro", "Max", "Ultra", "Team" from organizationType and organizationRateLimitTier. Anthropic renamed Max 20x to
// Ultra and Max 5x to Max; Claude Code still stores the old tier ids (docs/REQUIREMENTS-statusline-plans.md PL1).
function planLabel(acct) {
  const type = String(acct?.organizationType || '').replace(/^claude_/, '');
  if (!type) return '';
  const tierId = String(acct.organizationRateLimitTier || '');
  if (type === 'max') return /_20x$/.test(tierId) ? 'Ultra' : 'Max';
  const name = type.charAt(0).toUpperCase() + type.slice(1);
  const tier = /_(\d+x)$/.exec(tierId);
  return tier ? `${name} ${tier[1]}` : name;
}

// A Claude Code trial that ends before the weekly reset: "trial ends Sun Jan 4 23:05" (PC's local time).
function trialNote(weeklyResetSec) {
  const ends = Date.parse(readAccount()?.claudeCodeTrialEndsAt || '');
  if (!ends || ends <= Date.now()) return '';
  if (typeof weeklyResetSec === 'number' && weeklyResetSec > 0 && ends >= weeklyResetSec * 1000) return '';
  const t = new Date(ends);
  const hhmm = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
  return ` ${C.y}trial ends ${DAYS[t.getDay()]} ${MONTHS[t.getMonth()]} ${t.getDate()} ${hhmm}${C.n}`;
}

// ── 7-Day Usage ───────────────────────
function fieldUsage7d(d) {
  const rl = d.rate_limits?.seven_day;
  if (!rl) return ADVANCED_USAGE ? `${C.weekly}Weekly${C.n} ${C.d}-- rate data unavailable --${C.n}${trialNote(null)}` : `Weekly ${C.d}-- undefined --${C.n}${trialNote(null)}`;
  const pct = Math.round(rl.used_percentage || 0);
  const rst = resetLabel(rl.resets_at);
  const label = ADVANCED_USAGE ? `${C.weekly}Weekly${C.n}` : 'Weekly';
  const details = ADVANCED_USAGE ? consumptionDetails('seven_day') : '';
  return `${label} ${makeBar(pct)} ${pct}%${rst ? C.d + ' resets in ' + rst + C.n : ''}${details ? ' | ' + details : ''}${trialNote(rl.resets_at)}`;
}

// ── Plan (start of line 2) and Claude Code version (end of line 2) ──
function fieldPlan() {
  const plan = planLabel(readAccount());
  return plan ? `${C.d}${plan}${C.n}` : '';
}

function fieldVersion(d) {
  return d.version ? `${C.d}v${d.version}${C.n}` : '';
}

// ── Line 1: session info ──────────────
const LINE1 = [
  fieldProject,
  fieldModel,
  fieldEffort,
  fieldContextUsed,
  fieldCache,
  fieldTpm,
  fieldCost,
  fieldDuration,
  fieldFullPath
];

// ── Line 2: plan, usage bars, token counts and version ──
const LINE2 = [
  fieldPlan,
  fieldUsage5h,
  fieldUsage7d,
  fieldTokens,
  fieldAgentTokens,
  fieldVersion
];

// ── Input / Output ────────────────────
let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => { raw += chunk; });
process.stdin.on('end', () => {
  try {
    const data = JSON.parse(raw);
    if (ADVANCED_USAGE) trackUsage(data);
    writeRateLimitState(data);   // persist 5h usage for the auto-continue watcher (best-effort)
    const sep = `${C.d}|${C.n}`;
    const top = LINE1.map(fn => fn(data)).filter(Boolean).join(` ${sep} `);
    const bot = LINE2.map(fn => fn(data)).filter(Boolean).join(`  ${sep}  `);
    process.stdout.write(top + '\n');
    if (bot) process.stdout.write(bot + '\n');
  } catch {
    process.stdout.write('statusline: parse error\n');
  }
});
