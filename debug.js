const fs = require('fs');
const c = fs.readFileSync('c:/Users/Administrator/Desktop/web/app.js', 'utf-8');
const lines = c.split('\n');

// Find print route
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes("app.get('/order/:id/print'")) {
    console.log('Print route at line:', i+1);
    console.log('Content:', lines[i].substring(0, 80));
    console.log('---');
    // Print next 10 lines
    for (let j = i; j < Math.min(i+10, lines.length); j++) {
      console.log((j+1) + ': ' + lines[j].substring(0, 100));
    }
    break;
  }
}

// Find detail route
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes("app.get('/order/:id'") && !lines[i].includes("app.get('/order/:id/")) {
    console.log('Detail route at line:', i+1);
    console.log('Content:', lines[i].substring(0, 80));
    break;
  }
}

// Check line 654
if (lines.length >= 654) {
  console.log('Line 654:', lines[653].substring(0, 120));
}
