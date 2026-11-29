// Updater: compares the installed version (CSXS/manifest.xml) with the one on GitHub and
// installs the latest main branch over this extension folder. The repo is private, so downloads
// go through the GitHub CLI (gh) and its login; tar + ditto come with macOS.
// A git checkout (developer machine) is never overwritten: update it with git pull instead.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const REPO = 'fivesflip/premieretools.ff';
const BRANCH = 'main';
const ROOT = path.dirname(__dirname);
const GH = ['/opt/homebrew/bin/gh', '/usr/local/bin/gh'].find(p => fs.existsSync(p));

function run(cmd, args, opts) {
  return new Promise((resolve, reject) =>
    execFile(cmd, args, Object.assign({ maxBuffer: 64 * 1024 * 1024, timeout: 120000 }, opts),
      (err, stdout, stderr) => err ? reject(new Error((stderr || err.message).trim())) : resolve(stdout)));
}

function gh(args, opts) {
  if (!GH) return Promise.reject(new Error('GitHub CLI fehlt: brew install gh && gh auth login'));
  return run(GH, args, opts);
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
    remote = versionOf(await gh(['api', `repos/${REPO}/contents/CSXS/manifest.xml?ref=${BRANCH}`,
      '-H', 'Accept: application/vnd.github.raw'], { timeout: 15000 }));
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
    fs.writeFileSync(tgz, await gh(['api', `repos/${REPO}/tarball/${BRANCH}`], { encoding: 'buffer' }));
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
