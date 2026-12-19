'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const template = read('src/template.html');
const style = read('src/style.css');
const engine = read('src/engine.js');
const app = read('src/app.js');

function inline(html, marker, content) {
  if (!html.includes(marker)) throw new Error(`Missing build marker: ${marker}`);
  return html.replace(marker, () => content);
}

let output = template;
output = inline(output, '/*__STYLE__*/', style);
output = inline(output, '/*__ENGINE__*/', engine);
output = inline(output, '/*__APP__*/', app);

fs.writeFileSync(path.join(root, 'index.html'), output, 'utf8');
console.log(`Built index.html (${(Buffer.byteLength(output, 'utf8') / 1024).toFixed(1)} KB)`);
