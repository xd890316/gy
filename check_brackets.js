const fs = require('fs');
const c = fs.readFileSync('c:/Users/Administrator/Desktop/web/app.js', 'utf-8');
const lines = c.split('\n');

// Count unclosed brackets
let parens = 0, braces = 0, brackets = 0;

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  // Skip template literals and strings (simple approach)
  for (const ch of line) {
    if (ch === '(') parens++;
    if (ch === ')') parens--;
    if (ch === '{') braces++;
    if (ch === '}') braces--;
    if (ch === '[') brackets++;
    if (ch === ']') brackets--;
  }
}

console.log('Unclosed parentheses:', parens);
console.log('Unclosed braces:', braces);
console.log('Unclosed brackets:', brackets);
