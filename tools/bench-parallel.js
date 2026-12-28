'use strict';
/* bench-parallel.js - run the bench in shards on one machine, from copies of this folder.
 *
 *   node tools/bench-parallel.js [--shards 4] [--port-base 8081] [--log-dir DIR] [--work-dir DIR] [--keep] [--] [keyword ...]
 *
 * bench/test.js builds into dist/ and serves on BENCH_PORT, so two runs cannot share a folder or a port.
 * Each shard therefore gets its own copy (without .git, dist and release) and its own port, and runs only
 * every N-th check (BENCH_PART). A keyword after -- (or a bare word) runs just the checks whose names
 * contain it, sharded the same way. Exit code is 0 only when every shard ends with exit code 0.
 *
 * This script needs Node 16.7 or newer (the bench itself needs Node 18). The app inside the bench still
 * runs on the car's Node 8 when APP_NODE points at it, as with bench/test.js. Logs are kept; the copies
 * are removed afterwards unless --keep is given. */
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');

const ROOT = path.join(__dirname, '..');
const COPY_SKIP = new Set(['.git', 'dist', 'release', 'node_modules']);

function parse(argv) {
  const o = { shards: 4, portBase: 8081, workDir: null, logDir: null, keep: false, help: false, words: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') { o.words = o.words.concat(argv.slice(i + 1)); break; }
    else if (a === '--shards') o.shards = Number(argv[++i]);
    else if (a === '--port-base') o.portBase = Number(argv[++i]);
    else if (a === '--work-dir') o.workDir = argv[++i];
    else if (a === '--log-dir') o.logDir = argv[++i];
    else if (a === '--keep') o.keep = true;
    else if (a === '--help' || a === '-h') o.help = true;
    else o.words.push(a);
  }
  if (!Number.isInteger(o.shards) || o.shards < 1 || o.shards > 16) throw new Error('--shards must be an integer from 1 to 16');
  if (!Number.isInteger(o.portBase) || o.portBase < 1024 || o.portBase + o.shards - 1 > 65535) throw new Error('--port-base is not a usable port range');
  return o;
}

function copyTree(from, to) {
  fs.cpSync(from, to, {
    recursive: true,
    filter: (src) => !(path.dirname(src) === from && COPY_SKIP.has(path.basename(src))),
  });
}

const active = new Set();
process.on('SIGINT', () => { for (const c of active) { try { c.kill(); } catch (e) { /* gone */ } } process.exit(130); });

function runShard(k, o, workRoot, logDir) {
  const dir = path.join(workRoot, 'shard-' + k), logFile = path.join(logDir, 'shard-' + k + '.log');
  return new Promise((resolve) => {
    try { copyTree(ROOT, dir); } catch (e) { console.error('[s' + k + '] copy failed: ' + e.message); resolve({ k, code: 1, fails: [], checks: null, logFile }); return; }
    const port = o.portBase + k - 1;
    const env = Object.assign({}, process.env, { BENCH_PORT: String(port), BENCH_PART: k + '/' + o.shards });
    const out = fs.createWriteStream(logFile);
    const fails = []; let checks = null, buf = '', done = false;
    const handle = (line) => {
      out.write(line + '\n');
      const m = line.match(/^FAIL (.*?) \(\d+(?:\.\d+)? s\)\s*$/);
      if (m) fails.push(m[1]);
      const c = line.match(/^(\d+) checks, (\d+) failed/);
      if (c) checks = { total: Number(c[1]), failed: Number(c[2]) };
      if (!/^\s/.test(line)) console.log('[s' + k + '] ' + line);          // the test lines; indented failure details stay in the log
    };
    const feed = (chunk) => {
      buf += chunk;
      for (;;) { const i = buf.indexOf('\n'); if (i < 0) break; handle(buf.slice(0, i).replace(/\r$/, '')); buf = buf.slice(i + 1); }
    };
    const finish = (code, signal, error) => {
      if (done) return; done = true;
      if (buf) { handle(buf.replace(/\r$/, '')); buf = ''; }
      if (error) handle('bench-parallel: ' + error);
      out.end(() => resolve({ k, code, signal, fails, checks, logFile, error }));
    };
    let child;
    try {
      child = cp.spawn(process.execPath, [path.join('bench', 'test.js')].concat(o.words), { cwd: dir, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    } catch (e) { finish(1, null, 'spawn failed: ' + e.message); return; }
    active.add(child);
    child.stdout.on('data', (c) => feed(c.toString()));
    child.stderr.on('data', (c) => feed(c.toString()));
    child.on('error', (e) => finish(1, null, 'spawn error: ' + e.message));
    child.on('close', (code, signal) => { active.delete(child); finish(code, signal, null); });
  });
}

const USAGE = 'usage: node tools/bench-parallel.js [--shards 4] [--port-base 8081] [--log-dir DIR] [--work-dir DIR] [--keep] [--] [keyword ...]';

(async () => {
  let o;
  try { o = parse(process.argv.slice(2)); } catch (e) { console.error('bench-parallel: ' + e.message); console.error(USAGE); process.exitCode = 2; return; }
  if (o.help) { console.log(USAGE); return; }
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*$/, '').replace('T', '-');
  const workRoot = o.workDir ? path.resolve(o.workDir) : path.join(os.tmpdir(), 'meridian-bench-' + stamp + '-' + process.pid);
  const logDir = o.logDir ? path.resolve(o.logDir) : path.join(os.tmpdir(), 'meridian-bench-logs', stamp);
  fs.mkdirSync(workRoot, { recursive: true }); fs.mkdirSync(logDir, { recursive: true });
  console.log('bench-parallel: ' + o.shards + ' shard(s), ports ' + o.portBase + '..' + (o.portBase + o.shards - 1) + (o.words.length ? ', only names containing: ' + o.words.join(' / ') : '') + '\ncopies: ' + workRoot + '\nlogs: ' + logDir);
  const t0 = Date.now();
  const res = await Promise.all(Array.from({ length: o.shards }, (_, i) => runShard(i + 1, o, workRoot, logDir)));
  let total = 0, failed = 0, bad = 0;
  for (const r of res) {
    if (r.checks) { total += r.checks.total; failed += r.checks.failed; }
    if (r.code !== 0 || !r.checks || r.checks.failed) bad++;
  }
  console.log('\nbench-parallel: ' + o.shards + ' shard(s) finished in ' + ((Date.now() - t0) / 60000).toFixed(1) + ' min');
  for (const r of res) console.log('  shard ' + r.k + ': exit ' + r.code + (r.signal ? ' (' + r.signal + ')' : '') + (r.error ? ' - ' + r.error : '') + (r.checks ? ', ' + r.checks.total + ' checks, ' + r.checks.failed + ' failed' : ', no summary') + '  log ' + r.logFile);
  const fails = [].concat(...res.map((r) => r.fails.map((f) => 'shard ' + r.k + ': ' + f)));
  console.log(total + ' checks, ' + failed + ' failed in ' + o.shards + ' shard(s)');
  if (fails.length) console.log('FAILED:\n  ' + fails.join('\n  '));
  if (!o.keep) for (const r of res) { try { fs.rmSync(path.join(workRoot, 'shard-' + r.k), { recursive: true, force: true }); } catch (e) { /* gone */ } }
  process.exitCode = bad ? 1 : 0;
})().catch((e) => { console.error('bench-parallel: ' + (e && e.stack || e)); process.exitCode = 1; });
