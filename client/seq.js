// First sequence for a new project: Full HD at the frame rate of the footage in 02_Footage
// (plain Node, also runnable outside Premiere for testing).
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { scan } = require('./scan.js');

const TPS = 254016000000;  // Premiere ticks per second
const VIDEO = new Set(['mp4', 'mov', 'mxf', 'mts', 'm2ts', 'avi', 'mkv', 'm4v']);
const FFPROBE = ['/opt/homebrew/bin/ffprobe', '/usr/local/bin/ffprobe'].find(p => fs.existsSync(p)) || 'ffprobe';
const MAX_PROBE = 20;      // enough to find the dominant frame rate on big card dumps

function probeRate(file) {
  return new Promise(resolve => {
    execFile(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate',
      '-of', 'default=nw=1:nk=1', file], { timeout: 15000 }, (err, stdout) => {
      const [num, den] = String(stdout || '').trim().split('/').map(Number);
      resolve(!err && num > 0 && den > 0 ? { num, den } : null);
    });
  });
}

// Most common frame rate among the video files in 02_Footage, or null if there are none yet.
async function footageRate(root) {
  const files = scan(root).filter(f => f.bin.startsWith('02_Footage') &&
    VIDEO.has(path.extname(f.file).slice(1).toLowerCase()));
  const counts = new Map();
  for (const f of files.slice(0, MAX_PROBE)) {
    const r = await probeRate(f.file);
    if (!r) continue;
    const key = `${r.num}/${r.den}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  if (!counts.size) return null;
  const [key, count] = [...counts].sort((a, b) => b[1] - a[1])[0];
  const [num, den] = key.split('/').map(Number);
  const fps = num / den;
  return {
    num, den, count, total: files.length,
    frameTicks: Math.round(TPS * den / num),
    label: Number.isInteger(fps) ? String(fps) : fps.toFixed(3).replace(/0+$/, ''),
  };
}

// Premiere's own "HD 1080p" presets; the closest one is used as base, the exact rate is set afterwards.
const PRESETS = { 23.976: 'HD 1080p 23.976 fps', 25: 'HD 1080p 25 fps', 29.97: 'HD 1080p 29.97 fps',
  50: 'HD 1080p 50 fps', 59.94: 'HD 1080p 59.94 fps' };

function presetFor(fps) {
  // CEPHtmlEngine runs inside the host app bundle: .../Contents/MacOS/CEPHtmlEngine.app/...
  const contents = process.execPath.split('/Contents/MacOS/')[0] + '/Contents';
  const dirs = [path.join(contents, 'Settings', 'SequencePresets', 'HD 1080p')];
  try {
    for (const app of fs.readdirSync('/Applications').filter(n => n.startsWith('Adobe Premiere Pro'))) {
      for (const b of fs.readdirSync(path.join('/Applications', app)).filter(n => n.endsWith('.app'))) {
        dirs.push(path.join('/Applications', app, b, 'Contents', 'Settings', 'SequencePresets', 'HD 1080p'));
      }
    }
  } catch (e) {}
  const best = Object.keys(PRESETS).map(Number).sort((a, b) => Math.abs(a - fps) - Math.abs(b - fps))[0];
  for (const d of dirs) {
    const p = path.join(d, PRESETS[best] + '.sqpreset');
    if (fs.existsSync(p)) return p;
  }
  return null;
}

module.exports = { footageRate, presetFor, TPS };
