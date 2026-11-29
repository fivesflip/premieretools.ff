// ExtendScript bridge shared by the Edit Tools panel.
const fs = require('fs');
const path = require('path');

// Every ExtendScript call and its result go to this log, so problems can be traced afterwards.
const LOG = path.join(require('os').homedir(), 'Library', 'Logs', 'EditTools', 'edittools.log');

function logLine(msg) {
  try {
    fs.mkdirSync(path.dirname(LOG), { recursive: true });
    fs.appendFileSync(LOG, `${new Date().toISOString()} ${msg}\n`);
  } catch (e) {}
}

// Wraps the expression so ExtendScript errors come back as text instead of "EvalScript error."
const evalJsx = s => new Promise(r => {
  const wrapped = `(function(){try{return String(${s});}catch(e){return "ERR "+e.toString()+" (Zeile "+e.line+")";}})()`;
  window.__adobe_cep__.evalScript(wrapped, res => {
    if (!s.startsWith('fs')) logLine(`jsx ${s.length > 300 ? s.slice(0, 300) + '…' : s}\n  -> ${String(res).slice(0, 2000).replace(/\n/g, '\n     ')}`);
    r(res);
  });
});

module.exports = { evalJsx, logLine };
