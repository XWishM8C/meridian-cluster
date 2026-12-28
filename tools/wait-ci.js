'use strict';
/* wait-ci.js - waits until the CI workflow for this commit has finished successfully.
 * The Release workflow runs it instead of repeating the checks that the push already started.
 *
 *   node tools/wait-ci.js [--repo OWNER/NAME] [--sha SHA]
 *
 * Needs gh. SHA defaults to GITHUB_SHA, repo to GITHUB_REPOSITORY. */
const cp = require('child_process');

const APPEAR_MS = Number(process.env.WAIT_CI_APPEAR_MS) || 3 * 60 * 1000;
const TIMEOUT_MS = Number(process.env.WAIT_CI_TIMEOUT_MS) || 45 * 60 * 1000;
const POLL_MS = Number(process.env.WAIT_CI_POLL_MS) || 15 * 1000;

function decide(runs, now, started, appearMs) {
  const mine = (runs || []).slice().sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || (b.databaseId || 0) - (a.databaseId || 0));
  const active = mine.filter((r) => r.status !== 'completed');
  if (active.length) return { wait: true, say: 'CI is still running: ' + (active[0].url || active[0].databaseId) };
  if (!mine.length) {
    if (now - started < appearMs) return { wait: true, say: 'waiting for CI of this commit to start' };
    return { fail: 'no CI run for this commit. Push it to main first, then start Release again.' };
  }
  const latest = mine[0];
  if (latest.conclusion === 'success') return { ok: true, say: 'CI of this commit passed: ' + (latest.url || latest.databaseId) };
  return { fail: 'CI of this commit ended as ' + (latest.conclusion || latest.status) + (latest.url ? ': ' + latest.url : '') + '. Nothing was uploaded.' };
}

function list(repo, sha) {
  const r = cp.spawnSync('gh', ['run', 'list', '--repo', repo, '--workflow', 'ci.yml', '--commit', sha, '--limit', '20', '--json', 'databaseId,status,conclusion,url,createdAt,headSha,event'], { encoding: 'utf8' });
  if (r.error) throw new Error('gh: ' + r.error.message);
  if (r.status !== 0) throw new Error('gh run list failed: ' + (r.stderr || r.stdout).trim());
  return JSON.parse(r.stdout || '[]').filter((run) => !run.headSha || run.headSha === sha);
}

function wait(o) {
  const started = Date.now(), repo = o.repo, sha = o.sha;
  if (!repo) throw new Error('need --repo or GITHUB_REPOSITORY');
  if (!sha) throw new Error('need --sha or GITHUB_SHA');
  console.log('waiting for CI of ' + sha.slice(0, 7) + ' on ' + repo);
  for (;;) {
    const now = Date.now();
    if (now - started > TIMEOUT_MS) throw new Error('CI of this commit did not finish in time. Nothing was uploaded.');
    const got = decide(list(repo, sha), now, started, APPEAR_MS);
    if (got.ok) { console.log(got.say); return got; }
    if (got.fail) throw new Error(got.fail);
    console.log(got.say);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, POLL_MS);
  }
}

module.exports = { decide, wait, list };

if (require.main === module) {
  const v = process.argv, has = (f) => v.indexOf(f) > 0, arg = (f, or) => (has(f) ? v[v.indexOf(f) + 1] : or);
  try { wait({ repo: arg('--repo', process.env.GITHUB_REPOSITORY), sha: arg('--sha', process.env.GITHUB_SHA) }); }
  catch (e) { console.error('wait-ci: ' + e.message); process.exitCode = 1; }
}
