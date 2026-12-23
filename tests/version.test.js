// Checks that the version is the same in package.json, js/version.js and CHANGELOG.md.
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

const pkg = JSON.parse(read('package.json')).version;
const js = (read('js/version.js').match(/App\.VERSION\s*=\s*'([^']+)'/) || [])[1];
const log = (read('CHANGELOG.md').match(/^## \[(\d+\.\d+\.\d+)\]/m) || [])[1];

assert.match(pkg, /^\d+\.\d+\.\d+$/, 'package.json version must be SemVer');
assert.strictEqual(js, pkg, `js/version.js (${js}) != package.json (${pkg})`);
assert.strictEqual(log, pkg, `latest CHANGELOG entry (${log}) != package.json (${pkg})`);
if (process.env.GITHUB_REF_TYPE === 'tag') {
  assert.strictEqual(process.env.GITHUB_REF_NAME, 'v' + pkg, `tag ${process.env.GITHUB_REF_NAME} != v${pkg}`);
}
console.log(`version ok: v${pkg}`);
