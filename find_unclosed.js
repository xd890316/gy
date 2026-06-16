const fs = require('fs');
const c = fs.readFileSync('c:/Users/Administrator/Desktop/web/app.js', 'utf-8');
const lines = c.split('\n');

let parens = 0;
let braces = 0;

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  for (const ch of line) {
    if (ch === '(') parens++;
    if (ch === ')') parens--;
    if (ch === '{') braces++;
    if (ch === '}') braces--;
  }
  // Print when imbalance starts
  if ((parens > 0 || braces > 0) && i > 680 && i < 710) {
    console.log((i+1) + ': ' + line.substring(0, 80) + `  [p:${parens} b:${braces}]`);
  }
}

console.log('Final - parens:', parens, 'braces:', braces);
