#!/usr/bin/env node
'use strict';
/* test-release.js - checks release.js and publish.js without touching GitHub: a stand-in for gh keeps a release in a
 * folder and refuses, as the real one does, to upload over a file without --clobber.
 *
 *   node tools/test-release.js */
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const { pack, unpack, sha256, ROOT, ID } = require('./release'), { conflict, older } = require('./publish'), { decide } = require('./wait-ci');
const BETA = 'meridian_cluster_beta';

let done = 0;
function ok(is, what, but) { if (!is) throw new Error('FAIL ' + what + (but === undefined ? '' : '\n     ' + (typeof but === 'string' ? but : JSON.stringify(but)))); done++; console.log('ok   ' + what); }
const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps', ID, 'app.json'), 'utf8')), betaSpec = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps', BETA, 'app.json'), 'utf8')), NAME = ID + '@' + spec.version + '.tgz', BETA_NAME = BETA + '@' + betaSpec.version + '.tgz', REPO = 'test/not-a-real-one';
const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

const GH = `#!/usr/bin/env node
const fs = require('fs'), path = require('path'), crypto = require('crypto'), a = process.argv.slice(2), E = process.env, dir = E.FAKE_RELEASE, what = a.slice(0, 2).join(' ');
fs.appendFileSync(E.FAKE_LOG, JSON.stringify(a) + '\\n');
const no = (s) => { console.error(s); process.exit(1); };
if (a[0] === 'api' && a[1] === '-X' && E.FAKE_NO_TAG) no('HTTP 403');
if (a[0] === 'api') { if (/commits/.test(a[1]) && E.FAKE_NOT_PUSHED) no('HTTP 422'); process.exit(0); }
if (a[2] !== 'catalog' || a[a.indexOf('--repo') + 1] !== '${REPO}') no('not the stand-in release');
if (what === 'release create') { fs.mkdirSync(dir); process.exit(0); }
if (!fs.existsSync(dir)) no('release not found');
if (what === 'release view') console.log(JSON.stringify({ assets: fs.readdirSync(dir).map((name) => ({ name, digest: E.FAKE_NO_DIGEST === name ? null : 'sha256:' + crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, name))).digest('hex') })) }));
else if (what === 'release download') process.stdout.write(fs.readFileSync(path.join(dir, a[a.indexOf('--pattern') + 1])));
else if (what === 'release upload') { const name = path.basename(a[3]), to = path.join(dir, name); if (fs.existsSync(to) && a.indexOf('--clobber') < 0) no('there is a file of this name'); if (E.FAKE_BREAK === name) fs.writeFileSync(to, 'something else'); else fs.copyFileSync(a[3], to); }
else if (what !== 'release edit') no('the stand-in does not know ' + a.join(' '));
`;

const WIN_SHIM = '#include <windows.h>\n#include <stdio.h>\n#include <string.h>\nstatic void q(char *d, size_t n, const char *s) { size_t k = strlen(d); d[k++] = \'"\'; for (; *s && k + 3 < n; s++) { if (*s == \'"\' || *s == \'\\\\\') d[k++] = \'\\\\\'; d[k++] = *s; } d[k++] = \'"\'; d[k] = 0; }\nint main(int argc, char **argv) {\n  char exe[MAX_PATH], cmd[32768] = "node "; STARTUPINFOA si; PROCESS_INFORMATION pi; DWORD code = 1; int i;\n  GetModuleFileNameA(NULL, exe, MAX_PATH); exe[strlen(exe) - 4] = 0;\n  q(cmd, sizeof(cmd), exe);\n  for (i = 1; i < argc; i++) { strcat(cmd, " "); q(cmd, sizeof(cmd), argv[i]); }\n  ZeroMemory(&si, sizeof(si)); si.cb = sizeof(si); si.dwFlags = STARTF_USESTDHANDLES;\n  si.hStdInput = GetStdHandle(STD_INPUT_HANDLE); si.hStdOutput = GetStdHandle(STD_OUTPUT_HANDLE); si.hStdError = GetStdHandle(STD_ERROR_HANDLE);\n  if (!CreateProcessA(NULL, cmd, NULL, NULL, TRUE, 0, NULL, NULL, &si, &pi)) return 127;\n  WaitForSingleObject(pi.hProcess, INFINITE); GetExitCodeProcess(pi.hProcess, &code);\n  CloseHandle(pi.hProcess); CloseHandle(pi.hThread); return (int)code;\n}\n';
function shim(dir, name, body) {
  fs.writeFileSync(path.join(dir, name), body, { mode: 0o755 });
  if (process.platform !== 'win32') return;
  const src = path.join(dir, 'shim.c'); if (!fs.existsSync(src)) fs.writeFileSync(src, WIN_SHIM);
  const built = cp.spawnSync('gcc', ['-O2', '-o', path.join(dir, name + '.exe'), src], { encoding: 'utf8' });
  if (built.status !== 0) throw new Error('gcc could not build the Windows ' + name + ' stand-in: ' + (built.stderr || built.error || built.stdout));
}
function rig(root) {
  const bin = path.join(root, 'bin'); let n = 0; fs.mkdirSync(bin); shim(bin, 'gh', GH);
  return (release, more, env) => {
    const log = path.join(root, 'log' + (++n)); fs.writeFileSync(log, '');
    const extra = more && more.indexOf('--id') >= 0 ? more : ['--id', ID].concat(more || []);
    const r = cp.spawnSync(process.execPath, [path.join(__dirname, 'publish.js'), '--repo', REPO, '--work', path.join(root, 'work' + n), '--allow-dirty'].concat(extra), { encoding: 'utf8', env: Object.assign({}, process.env, { PATH: bin + path.delimiter + process.env.PATH, GH_TOKEN: '', GITHUB_TOKEN: '', FAKE_RELEASE: release, FAKE_LOG: log }, env) });
    const calls = fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    return { good: r.status === 0, said: r.stdout + r.stderr, up: calls.filter((c) => c[1] === 'upload').map((c) => path.basename(c[3]) + (c.indexOf('--clobber') > 0 ? ' over' : '')).join(', '), calls: calls.map((c) => c.slice(0, 2).join(' ')) };
  };
}
const list = (dir) => fs.readdirSync(dir).sort().map((f) => f + ' ' + sha256(fs.readFileSync(path.join(dir, f)))).join('\n');

function testPack(root) {
  const one = path.join(root, 'one'), two = path.join(root, 'two'), cat = pack(one, 'https://x/'); pack(two, 'https://x/');
  ok(list(one) === list(two), 'the same files give the same bytes');
  const components = cat.components, c = components.filter((x) => x.id === ID)[0], b = components.filter((x) => x.id === BETA)[0];
  ok(components.length === 2 && c && b && components[0].id === ID, 'one catalog carries both app components', components.map((x) => x.id));
  const data = fs.readFileSync(path.join(one, NAME)), files = unpack(data), p = JSON.parse(files.get('package/package.json').data.toString('utf8')), names = Array.from(files.keys());
  ok(c.artifact.name === NAME && c.artifact.size === data.length && c.artifact.sha256 === sha256(data) && c.artifact.url === 'https://x/' + NAME, 'the catalog describes the official package as it is', c.artifact);
  ok(c.iconSha256 === sha256(fs.readFileSync(path.join(one, c.icon))), 'and its icon');
  ok(c.id === ID && c.version === spec.version && c.requires['cluster-render'] && c.requires['waze-on-cluster'] && c.mguHmi.join() === 'ID7', 'it asks for the renderer and Maps on cluster, for iDrive 7', c);
  ok(p.name === ID && p.version === spec.version && p.main === 'javascript/app.js' && p.mguAppStartType === 'autostart', 'the package starts with the car', p);
  ok(!names.some((f) => /node_modules|oap-sdk/.test(f)), 'nothing of BMW\u2019s oap-sdk is inside');
  ['javascript/app.js', 'javascript/welcome-name.js', 'javascript/wordmark.js', 'javascript/art.pack', 'javascript/NOTICE', 'javascript/kit/mgu.js', 'cluster-map-layouts.json', 'manifest.json', 'permissions.json', 'rhmiData/application.json'].forEach((f) => ok(files.has('package/' + f), 'inside: ' + f));
  ok(Array.from(files.values()).every((f) => f.owner === '' && f.time === 499162500), 'no owner\u2019s name and no clock time inside');

  const bdata = fs.readFileSync(path.join(one, BETA_NAME)), bfiles = unpack(bdata), bp = JSON.parse(bfiles.get('package/package.json').data.toString('utf8'));
  ok(b.id === BETA && b.version === betaSpec.version && b.title === 'Meridian G22 Beta' && b.artifact.name === BETA_NAME && b.artifact.sha256 === sha256(bdata), 'the beta is its own component and version', b);
  ok(bp.name === BETA && bp.version === betaSpec.version && bp.main === 'javascript/app.js' && bp.mguAppStartType === 'autostart', 'the beta package has its own id', bp);
  ok(bfiles.has('package/javascript/app.js') && bfiles.has('package/rhmiData/application.json') && b.iconSha256 === sha256(fs.readFileSync(path.join(one, b.icon))), 'and its own icon and package files');
  const bspec = JSON.parse(bfiles.get('package/javascript/kit/app-spec.json').data.toString('utf8')), setting = (spec, key) => spec.settings.filter((s) => s.key === key)[0], bs = setting(bspec, 'opening'), ba = setting(bspec, 'autostart');
  ok(bs && bs.default === 'road' && ba && ba.default === 'off', 'the beta opens with Night road and does not start with the car by default', { opening: bs && bs.default, autostart: ba && ba.default });
  return one;
}

function testWait() {
  const t0 = 1e12, run = (more) => Object.assign({ databaseId: 1, status: 'completed', conclusion: 'success', url: 'https://example/1', createdAt: '2026-12-28T01:00:00Z', headSha: 'abc' }, more);
  ok(decide([run()], t0, t0, 1000).ok, 'a finished successful CI is enough');
  ok(decide([run({ status: 'in_progress', conclusion: null })], t0, t0, 1000).wait, 'Release waits while CI is still running');
  ok(decide([], t0, t0, 1000).wait, 'and while the push CI has not appeared yet');
  ok(/Push it to main first/.test(decide([], t0 + 1000, t0, 1000).fail), 'no CI after the wait: stopped');
  ok(/ended as failure/.test(decide([run({ conclusion: 'failure' })], t0, t0, 1000).fail), 'a failed CI stops the release');
  ok(/ended as cancelled/.test(decide([run({ conclusion: 'cancelled' })], t0, t0, 1000).fail), 'so does a cancelled one');
  ok(decide([run({ databaseId: 1, conclusion: 'failure', createdAt: '2026-12-28T01:00:00Z' }), run({ databaseId: 2, createdAt: '2026-12-28T02:00:00Z' })], t0, t0, 1000).ok, 'a later successful re-run is the one that counts');
  ok(decide([run({ databaseId: 2, status: 'queued', conclusion: null, createdAt: '2026-12-28T02:00:00Z' }), run({ databaseId: 1 })], t0, t0, 1000).wait, 'a newer run still going is waited for, even after an older success');
}

function testConflict() {
  const mine = { id: 'a', version: '1.10.0', artifact: { name: 'a@1.10.0.tgz', sha256: 'aa' } }, pub = (version, sha) => ({ components: [{ id: 'a', version, artifact: { name: 'a@' + version + '.tgz', sha256: sha } }] }), none = new Map();
  ok(older('1.9.0', '1.10.0') && !older('1.10.0', '1.9.0') && !older('1.9.0', '1.9.0') && !older('2.0.0', '1.9.9'), 'versions are compared as numbers');
  ok(!conflict(mine, { components: [] }, none) && !conflict(mine, pub('1.9.0', 'x'), new Map([['a@1.9.0.tgz', 'x']])), 'a new version may go up');
  ok(!conflict(mine, pub('1.10.0', 'aa'), new Map([['a@1.10.0.tgz', 'aa']])), 'the same version with the same contents is fine');
  ok(/other contents/.test(conflict(mine, pub('1.10.0', 'bb'), none)) && /other contents/.test(conflict(mine, { components: [] }, new Map([['a@1.10.0.tgz', 'bb']]))), 'the same version with other contents is stopped');
  ok(/other contents/.test(conflict(mine, { components: [] }, new Map([['a@1.10.0.tgz', null]]))), 'so is one whose contents GitHub does not tell');
  ok(/only goes up/.test(conflict(mine, pub('1.11.0', 'x'), none)), 'a version below the published one is stopped');
}

function testPublish(root, built) {
  const go = rig(root), rel = path.join(root, 'release'), copy = (name) => { const to = path.join(root, name); fs.mkdirSync(to); fs.readdirSync(rel).forEach((f) => fs.copyFileSync(path.join(rel, f), path.join(to, f))); return to; };
  let r = go(rel, ['--dry-run']); ok(r.good && !fs.existsSync(rel) && !r.up && /would: make the release/.test(r.said), 'dry run: says what it would do and does nothing', r.said);
  r = go(rel, [], { FAKE_NOT_PUSHED: '1' }); ok(!r.good && !fs.existsSync(rel) && /push it first/.test(r.said), 'a commit that is not on GitHub: stopped', r.said);
  r = go(rel); ok(r.good && r.up === [NAME, ID + '.png', 'catalog.json'].join(', '), 'the first release: package, icon, and the catalog last', r.up + r.said);
  const c = json(path.join(rel, 'catalog.json')).components[0]; ok(c.artifact.url === 'https://github.com/' + REPO + '/releases/download/catalog/' + NAME && c.artifact.sha256 === sha256(fs.readFileSync(path.join(rel, NAME))), 'the catalog leads to the package on the release', c.artifact);
  ok(sha256(fs.readFileSync(path.join(rel, NAME))) === sha256(fs.readFileSync(path.join(built, NAME))), 'which is the one release.js packs');
  const before = list(rel); r = go(rel); ok(r.good && !r.up && list(rel) === before && /same contents/.test(r.said), 'the same again: nothing is uploaded', r.up + r.said);

  const officialBefore = json(path.join(rel, 'catalog.json')).components.filter((c) => c.id === ID)[0];
  r = go(rel, ['--id', BETA]); ok(r.good && r.up === [BETA_NAME, BETA + '.png', 'catalog.json over'].join(', '), 'publishing only the beta adds it beside the official entry', r.up + r.said);
  const both = json(path.join(rel, 'catalog.json')).components;
  ok(both.length === 2 && both.some((c) => c.id === ID) && both.some((c) => c.id === BETA && c.version === betaSpec.version), 'the catalog keeps both components after a selected publish', both.map((c) => c.id));
  ok(JSON.stringify(both.filter((c) => c.id === ID)[0]) === JSON.stringify(officialBefore) && fs.existsSync(path.join(rel, NAME)) && fs.existsSync(path.join(rel, BETA_NAME)), 'the unselected official entry and its package stay untouched');
  r = go(rel, ['--id', BETA]); ok(r.good && !r.up && /same contents/.test(r.said), 'publishing the beta again uploads nothing', r.up + r.said);
  r = go(rel, ['--id', 'not_an_app']); ok(!r.good && !r.up, 'an unknown component id stops before upload', r.said);

  const old = copy('old'), cat = json(path.join(old, 'catalog.json')); cat.components[0].version = '0.0.9'; cat.components[0].artifact.name = ID + '@0.0.9.tgz'; fs.renameSync(path.join(old, NAME), path.join(old, ID + '@0.0.9.tgz')); fs.writeFileSync(path.join(old, 'catalog.json'), JSON.stringify(cat));
  r = go(old); ok(r.good && r.up === NAME + ', catalog.json over' && fs.existsSync(path.join(old, ID + '@0.0.9.tgz')), 'a new version: package, then the catalog; the older package stays', r.up + r.said);
  ok(r.calls.slice(-2).join() === 'release edit,api -X', 'then the text and the tag of the release', r.calls);

  r = go(rel, [], { FAKE_NO_TAG: '1' }); ok(r.good && /tag stays where it was \(HTTP 403\)/.test(r.said), 'a tag GitHub does not move: said, and no failure', r.said);

  const other = copy('other'); fs.writeFileSync(path.join(other, NAME), 'a package with other contents'); r = go(other); ok(!r.good && !r.up && /Raise "version"/.test(r.said), 'other contents under a published number: stopped, nothing uploaded', r.said);
  r = go(copy('mute'), [], { FAKE_NO_DIGEST: NAME }); ok(!r.good && !r.up, 'contents GitHub does not tell: stopped, nothing uploaded', r.said);
  const broken = path.join(root, 'broken'); r = go(broken, [], { FAKE_BREAK: NAME }); ok(!r.good && r.up === NAME && !fs.existsSync(path.join(broken, 'catalog.json')), 'a package that arrives broken: no catalog', r.up + r.said);

  const git = path.join(root, 'git'); fs.mkdirSync(git); shim(git, 'git', '#!/usr/bin/env node\nprocess.exit(process.argv[2] === "status" ? (console.log(" M apps/x.js"), 0) : 0);\n');
  const d = cp.spawnSync(process.execPath, [path.join(__dirname, 'publish.js'), '--repo', REPO, '--work', path.join(root, 'workd')], { encoding: 'utf8', env: Object.assign({}, process.env, { PATH: git + path.delimiter + path.join(root, 'bin') + path.delimiter + process.env.PATH, FAKE_LOG: path.join(root, 'logd'), FAKE_RELEASE: rel }) });
  ok(d.status === 1 && /not committed/.test(d.stderr) && !fs.existsSync(path.join(root, 'logd')), 'files that are not committed: stopped before GitHub is asked anything', d.stderr);
}

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'meridian-release-'));
try { testWait(); testConflict(); testPublish(root, testPack(root)); console.log(done + ' checks, 0 failed'); }
catch (e) { console.error(e.message); process.exitCode = 1; }
finally { fs.rmSync(root, { recursive: true, force: true }); }
