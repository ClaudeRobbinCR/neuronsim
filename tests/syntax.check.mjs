import { readFileSync } from 'fs';
for (const f of ['engine.js', 'app.js']) {
  const src = readFileSync(new URL('../src/NeuroSim/wwwroot/' + f, import.meta.url), 'utf8');
  new Function(src); // throws SyntaxError if broken
  console.log('parse ok: ' + f + ' (' + src.length + ' chars)');
}
