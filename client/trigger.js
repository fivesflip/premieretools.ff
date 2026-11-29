// Runs one shortcut command (window.CMD) and closes the window again.
// Premiere lists each trigger window under Keyboard Shortcuts as "Edit Tools: …".
const path = require('path');
const { evalJsx, logLine } = require(path.join(path.dirname(decodeURI(location.pathname)), 'commands.js'));
const COMMANDS = {
  warp: 'etWarp()',
};
const out = document.getElementById('msg');
(async () => {
  logLine(`== ${window.CMD}`);
  const res = String(await evalJsx(COMMANDS[window.CMD]));
  logLine(`== ${window.CMD} -> ${res}`);
  out.textContent = res;
  // Successes close right away; errors stay readable for a moment.
  const ok = /^Warp Stabilizer:/.test(res);
  setTimeout(() => window.__adobe_cep__.closeExtension(), ok ? 0 : 4000);
})();
