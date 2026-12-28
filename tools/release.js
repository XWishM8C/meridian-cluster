#!/usr/bin/env node
'use strict';
/* release.js - packs what the Store installs: each app's package, icon and one catalog.json.
 *
 *   node tools/release.js [--out FOLDER] [--base-url URL] [--id ID ...]        (without --out: release/out)
 *
 * Every folder in apps/ with an app.json is one component. With no --id, every app is built. These are the files of
 * the GitHub release named "catalog", which the Store reads when this repository is added on "Releases". The format is
 * mgu-store's (docs/PUBLISHING.md there, "Catalog"). Nobody may pass on BMW's oap-sdk, so the package leaves it out
 * and the head unit adds its own. The same files give the same bytes. Needs Python 3. */
const cp = require('child_process'), crypto = require('crypto'), fs = require('fs'), path = require('path'), zlib = require('zlib');

const ROOT = path.join(__dirname, '..'), APPS = path.join(ROOT, 'apps'), ID = 'meridian_cluster';
const LANGUAGE = process.env.MERIDIAN_LANGUAGE || 'zh-CN';   // this fork's Store package is the Chinese build; the source and bench stay English

/* every app folder with an app.json, the official one first */
function ids() {
  return fs.readdirSync(APPS).filter((d) => fs.existsSync(path.join(APPS, d, 'app.json'))).sort();
}
function wanted(only) {
  const all = ids(), list = only && only.length ? Array.from(new Set(only)) : all;
  list.forEach((id) => { if (all.indexOf(id) < 0) throw new Error('unknown app: ' + id + ' (have ' + all.join(', ') + ')'); });
  return list;
}
const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');

/* the files in a package: Map of name -> { data, owner, time } */
function unpack(tgz) {
  const t = zlib.gunzipSync(tgz), files = new Map();
  const text = (at, n) => { const s = t.toString('utf8', at, at + n), end = s.indexOf('\0'); return end < 0 ? s : s.slice(0, end); };
  for (let at = 0; at + 512 <= t.length && t[at];) {
    const size = parseInt(text(at + 124, 12), 8) || 0, type = String.fromCharCode(t[at + 156]), front = text(at + 345, 155);
    const name = (front ? front + '/' : '') + text(at, 100);
    if (type === '0') files.set(name, { data: t.subarray(at + 512, at + 512 + size), owner: text(at + 265, 32), time: parseInt(text(at + 136, 12), 8) });
    else if (type !== '5') throw new Error(name + ' is neither a file nor a folder');
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
}

/* builds every selected app and writes its package, icon and the shared catalog into out; base goes in front of the package name in the catalog */
function pack(out, base, only) {
  const list = wanted(only), components = [];
  const python = process.env.PYTHON || 'python3';             // Windows has no python3 command; PYTHON=python works there
  const env = Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' });
  fs.mkdirSync(out, { recursive: true });
  for (const id of list) {
    const folder = path.join(APPS, id), spec = JSON.parse(fs.readFileSync(path.join(folder, 'app.json'), 'utf8')), name = id + '@' + spec.version + '.tgz';
    if (spec.id !== id) throw new Error('apps/' + id + '/app.json says id ' + spec.id + ', not ' + id);
    if (!/^\d+\.\d+\.\d+$/.test(spec.version)) throw new Error('the version in apps/' + id + '/app.json has to be x.y.z, it is ' + spec.version);
    const r = cp.spawnSync(python, ['kit/tools/build.py', '--without-sdk', id, '--language', LANGUAGE], { cwd: ROOT, encoding: 'utf8', env });
    if (r.error || r.status !== 0) throw new Error('the build failed for ' + id + ': ' + (r.error ? r.error.message : r.stdout + r.stderr));

    const data = fs.readFileSync(path.join(ROOT, 'dist', name)), icon = fs.readFileSync(path.join(folder, 'icon.png')), files = unpack(data);
    const inside = JSON.parse(files.get('package/package.json').data.toString('utf8')), foreign = Array.from(files.keys()).filter((f) => /(^|\/)(node_modules|oap-sdk)(\/|$)/.test(f));
    const builtSpec = JSON.parse(files.get('package/javascript/kit/app-spec.json').data.toString('utf8'));   // the Store texts in the package's language
    if (inside.name !== id || inside.version !== spec.version) throw new Error('the package says it is ' + inside.name + '@' + inside.version + ', not ' + id + '@' + spec.version);
    if (foreign.length) throw new Error('BMW\u2019s oap-sdk must not be in a release: ' + foreign.join(', '));
    if (icon.readUInt32BE(16) !== 140 || icon.readUInt32BE(20) !== 140) throw new Error('the car\u2019s Apps menu shows the icon pixel for pixel, so it has to be 140 x 140, not ' + icon.readUInt32BE(16) + ' x ' + icon.readUInt32BE(20));
    if (icon.length > 128 * 1024) throw new Error('the Store takes icons up to 128 KB, ' + id + ' has ' + icon.length + ' bytes');

    components.push({
      id, kind: 'app', title: builtSpec.title || spec.title, description: inside.description || spec.description, version: spec.version, icon: id + '.png', iconSha256: sha256(icon),
      artifact: { name, size: data.length, sha256: sha256(data), url: (base || '') + name },
      requires: spec.requires, uninstallable: true, mguHmi: spec.mguHmi,
    });
    fs.writeFileSync(path.join(out, name), data);
    fs.writeFileSync(path.join(out, id + '.png'), icon);
  }
  const catalog = { schema: 2, components };
  fs.writeFileSync(path.join(out, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
  return catalog;
}

module.exports = { pack, unpack, sha256, ROOT, ID, ids, wanted };

if (require.main === module) {
  const a = process.argv.slice(2); let out = path.join(ROOT, 'release', 'out'), base = '', only = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--out') out = a[++i];
    else if (a[i] === '--base-url') base = a[++i];
    else if (a[i] === '--id') only.push(a[++i]);
    else if (!a[i].startsWith('-')) only.push(a[i]);
    else throw new Error('unknown option: ' + a[i]);
  }
  try {
    const catalog = pack(path.resolve(out), base, only);
    catalog.components.forEach((c) => console.log(c.artifact.name + '  ' + c.artifact.size + ' bytes  ' + c.artifact.sha256.slice(0, 12)));
    console.log(catalog.components.length + ' component(s) in ' + (path.relative(process.cwd(), path.resolve(out)) || '.'));
  } catch (e) { console.error('release: ' + e.message); process.exitCode = 1; }
}
