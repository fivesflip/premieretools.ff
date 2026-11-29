// Updater: compares the installed version (CSXS/manifest.xml) with the one on GitHub and
// installs the latest main branch over this extension folder. Uses curl + tar + ditto (macOS),
// no GitHub login needed (public repo).
// A git checkout (developer machine) is never overwritten: update it with git pull instead.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const REPO = 'fivesflip/premieretools.ff';
const BRANCH = 'main';
const ROOT = path.dirname(__dirname);
// GitHub API instead of raw.githubusercontent (that one caches for minutes); 60 calls/h without login.
const MANIFEST_URL = `https://api.github.com/repos/${REPO}/contents/CSXS/manifest.xml?ref=${BRANCH}`;
const TARBALL_URL = `https://codeload.github.com/${REPO}/tar.gz/refs/heads/${BRANCH}`;

function run(cmd, args, opts) {
  return new Promise((resolve, reject) =>
    execFile(cmd, args, Object.assign({ maxBuffer: 64 * 1024 * 1024, timeout: 120000 }, opts),
      (err, stdout, stderr) => err ? reject(new Error((stderr || err.message).trim())) : resolve(stdout)));
}

function versionOf(xml) {
  const m = /ExtensionBundleVersion="([\d.]+)"/.exec(xml || '');
  return m ? m[1] : null;
}

// true if a is newer than b ("2.10.0" > "2.9.1")
function newer(a, b) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
}

function localVersion() {
  return versionOf(fs.readFileSync(path.join(ROOT, 'CSXS', 'manifest.xml'), 'utf8'));
}

function isDevCheckout() {
  return fs.existsSync(path.join(ROOT, '.git'));
}

// Resolves to { local, remote, available } (remote is null when offline).
async function check() {
  const local = localVersion();
  let remote = null;
  try {
    remote = versionOf(await run('curl', ['-fsSL', '--max-time', '10', '-H', 'Accept: application/vnd.github.raw',
      MANIFEST_URL]));
  } catch (e) {}
  return { local, remote, available: !!(remote && local && newer(remote, local)) };
}

// Downloads main and copies it over the installed extension. Settings live in localStorage and
// the Python environment in ~/Library/Application Support/EditTools, so both survive.
async function install() {
  if (isDevCheckout()) throw new Error('Git-Checkout: bitte mit git pull aktualisieren');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'edittools-update-'));
  try {
    const tgz = path.join(tmp, 'main.tar.gz');
    const dir = path.join(tmp, 'src');
    fs.mkdirSync(dir);
    await run('curl', ['-fsSL', '--max-time', '120', '-o', tgz, TARBALL_URL]);
    await run('tar', ['-xzf', tgz, '-C', dir, '--strip-components', '1']);
    if (!versionOf(fs.readFileSync(path.join(dir, 'CSXS', 'manifest.xml'), 'utf8'))) {
      throw new Error('Download unvollständig (kein manifest.xml)');
    }
    await run('ditto', [dir, ROOT]);
    return localVersion();
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

module.exports = { check, install, isDevCheckout, localVersion, newer, versionOf, REPO };
