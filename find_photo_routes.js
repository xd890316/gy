const fs = require('fs');
const c = fs.readFileSync('c:/Users/Administrator/Desktop/web/app.js', 'utf-8');
const lines = c.split('\n');
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes("upload-photos") || lines[i].includes("delete-photo")) {
    console.log((i+1) + ': ' + lines[i].substring(0, 100));
  }
}
