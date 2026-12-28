#!/usr/bin/env node
'use strict';
/* publish.js - puts this commit on the GitHub release named "catalog", which the Store in the car reads.
 *
 *   node tools/publish.js [--dry-run] [--repo OWNER/NAME] [--work FOLDER] [--allow-dirty] [--id ID[,ID...]]
 *
 * Every folder in apps/ with an app.json is a component. Without --id every app is built and published; --id publishes
 * only the named app(s) and leaves the other components in catalog.json as they were. The Release workflow runs it after
 * the CI of this commit has passed. Packages go up first and catalog.json after them, so the catalog never names a
 * package that is not there yet. Older packages stay on the release.
 *
 * A published version never changes, because a car may have it already. When this build differs from what is published
 * under its number, the run stops before it uploads anything, and the version in app.json has to go up.
 *
 * --dry-run builds, compares and says what it would do. --allow-dirty takes files that are not committed; a real release
 * must not. Needs git, Python 3 and gh, signed in. */
const cp = require('child_process'), fs = require('fs'), path = require('path');
const { pack, sha256, ROOT, wanted } = require('./release');

const TAG = 'catalog', NOTES = path.join(ROOT, 'docs', 'RELEASE.md');

function ask(cmd, args) {
  const r = cp.spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.error) throw new Error(cmd + ': ' + r.error.message);
  return r;
}
function run(cmd, args) {
  const r = ask(cmd, args);
  if (r.status !== 0) throw new Error(cmd + ' ' + args.slice(0, 3).join(' ') + ' failed: ' + (r.stderr || r.stdout).trim());
  return r.stdout.trim();
}
const older = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number), i = x.findIndex((n, k) => n !== y[k]); return i >= 0 && x[i] < y[i]; };

/* why this package must not go up, or '' */
function conflict(mine, published, files) {
  const a = mine.artifact, listed = published.components.filter((c) => c.id === mine.id)[0], file = files.get(a.name);
  if (listed && older(mine.version, listed.version)) return listed.version + ' is published already, and this is ' + mine.version + '. The Store only goes up.';
  const other = listed && listed.artifact.name === a.name && listed.artifact.sha256 !== a.sha256 ? listed.artifact.sha256 : file !== undefined && file !== a.sha256 ? file || 'unknown' : '';
  return other && mine.version + ' is published already with other contents (' + other.slice(0, 12) + ', this build ' + a.sha256.slice(0, 12) + '). Raise "version" in apps/' + mine.id + '/app.json, commit it, and run this again.';
}

function publish(o) {
  const say = (s) => console.log((o.dry ? 'would: ' : '') + s), files = () => new Map(JSON.parse(run('gh', ['release', 'view', TAG, '--repo', o.repo, '--json', 'assets'])).assets.map((a) => [a.name, a.digest ? a.digest.replace(/^sha256:/, '') : null]));
  const open = run('git', ['status', '--porcelain']);
  if (open && !o.dirty) throw new Error('some files are not committed, so the release would not match its source:\n' + open);
  const commit = run('git', ['rev-parse', 'HEAD']);
  const ids = wanted(o.ids), base = 'https://github.com/' + o.repo + '/releases/download/' + TAG + '/';

  fs.rmSync(o.work, { recursive: true, force: true });
  const built = pack(o.work, base, ids);
  const seen = ask('gh', ['release', 'view', TAG, '--repo', o.repo, '--json', 'assets']), first = seen.status !== 0;
  if (first && !/release not found/i.test(seen.stderr)) throw new Error('cannot read the release: ' + seen.stderr.trim());
  const there = first ? new Map() : files(), published = there.has('catalog.json') ? JSON.parse(run('gh', ['release', 'download', TAG, '--repo', o.repo, '--pattern', 'catalog.json', '--output', '-'])) : { components: [] };
  const why = built.components.map((c) => conflict(c, published, there)).filter(Boolean)[0];
  if (why) throw new Error(why + ' Nothing was uploaded.');
  if (!o.dry && ask('gh', ['api', 'repos/' + o.repo + '/commits/' + commit, '--silent']).status !== 0) throw new Error('commit ' + commit.slice(0, 7) + ' is not on GitHub yet: push it first. Nothing was uploaded.');

  /* the catalog is the union: published entries we did not build stay as they are, selected entries are replaced */
  const merged = new Map((published.components || []).map((c) => [c.id, c]));
  built.components.forEach((c) => {
    const old = merged.get(c.id);
    if (old && old.highest && !older(old.highest, c.version)) c.highest = old.highest;
    merged.set(c.id, c);
  });
  const catalog = Object.assign({}, published, { schema: 2, components: Array.from(merged.values()).sort((a, b) => a.id < b.id ? -1 : 1) });
  fs.writeFileSync(path.join(o.work, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n');

  const upload = (name, over) => { say('upload ' + name); if (!o.dry) run('gh', ['release', 'upload', TAG, path.join(o.work, name), '--repo', o.repo].concat(over ? '--clobber' : [])); };
  const notes = path.join(o.work, 'notes.md'), title = built.components.map((c) => c.title + ' ' + c.version).join(' + ') + ' for iDrive 7';
  /* a single component may have its own release text (docs/RELEASE-<id>.md); everything else uses the shared page */
  const notesSource = (ids.length === 1 && fs.existsSync(path.join(ROOT, 'docs', 'RELEASE-' + ids[0] + '.md'))) ? path.join(ROOT, 'docs', 'RELEASE-' + ids[0] + '.md') : NOTES;
  fs.writeFileSync(notes, fs.readFileSync(notesSource, 'utf8').trim() + '\n\n' + built.components.map((c) => c.id + '@' + c.version).join(', ') + ' built from commit ' + commit + '.\n');
  if (first) { say('make the release "' + TAG + '"'); if (!o.dry) run('gh', ['release', 'create', TAG, '--repo', o.repo, '--target', commit, '--title', title, '--notes-file', notes]); }

  for (const c of built.components) {
    const a = c.artifact;
    if (there.has(a.name)) console.log(a.name + ' is there already, with the same contents'); else upload(a.name);
  }
  if (!o.dry) {
    const now = files();
    for (const c of built.components) { const a = c.artifact; if (now.get(a.name) !== null && now.get(a.name) !== a.sha256) throw new Error(a.name + ' did not arrive as it was built, so the catalog stays as it was'); }
  }
  built.components.forEach((c) => { if (there.get(c.icon) !== sha256(fs.readFileSync(path.join(o.work, c.icon)))) upload(c.icon, there.has(c.icon)); });
  const catalogHash = sha256(fs.readFileSync(path.join(o.work, 'catalog.json')));
  if (there.get('catalog.json') !== catalogHash) upload('catalog.json', there.has('catalog.json'));

  /* the page of the release: its text, and the tag on the commit the component(s) were built from */
  if (!first) {
    say('update the text and the tag of the release');
    if (!o.dry) {
      run('gh', ['release', 'edit', TAG, '--repo', o.repo, '--title', title, '--notes-file', notes]);
      const tag = ask('gh', ['api', '-X', 'PATCH', 'repos/' + o.repo + '/git/refs/tags/' + TAG, '-f', 'sha=' + commit, '-F', 'force=true', '--silent']);
      if (tag.status !== 0) console.log('the tag stays where it was (' + tag.stderr.trim() + '). The car does not need it, and the text names the commit.');
    }
  }
  console.log(o.dry ? 'dry run: nothing was uploaded' : built.components.map((c) => c.title + ' ' + c.version).join(', ') + ' on https://github.com/' + o.repo + '/releases/tag/' + TAG);
}

module.exports = { conflict, older, publish };

if (require.main === module) {
  const v = process.argv, has = (f) => v.indexOf(f) > 0, arg = (f, or) => (has(f) ? v[v.indexOf(f) + 1] : or);
  const ids = (arg('--id', '') || process.env.COMPONENT_ID || '').split(',').map((s) => s.trim()).filter(Boolean);
  try { publish({ dry: has('--dry-run'), dirty: has('--allow-dirty'), ids, repo: arg('--repo', process.env.GITHUB_REPOSITORY || 'Drake1804/meridian-cluster'), work: path.resolve(arg('--work', path.join(ROOT, 'release', 'work'))) }); }
  catch (e) { console.error('publish: ' + e.message); process.exitCode = 1; }
}
