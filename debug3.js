const fs = require('fs');
const c = fs.readFileSync('c:/Users/Administrator/Desktop/web/app.js', 'utf-8');
const lines = c.split('\n');
for (let i = 579; i < 800; i++) {
  const line = lines[i];
  if (line.includes('// =====') || line.includes('app.get(') || line.includes('app.post(')) {
    console.log((i+1) + ': ' + line.substring(0, 80));
  }
}
