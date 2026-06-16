const fs = require('fs');
const c = fs.readFileSync('c:/Users/Administrator/Desktop/web/app.js', 'utf-8');
const lines = c.split('\n');

// Find where the detail template should end (search for patterns unique to the detail page)
for (let i = 584; i < Math.min(700, lines.length); i++) {
  if (lines[i].includes('req.session.user)') && lines[i].includes('));') && i > 600) {
    console.log('Possible detail route end at line:', i+1, ':', lines[i].substring(0, 80));
  }
  // Find where the corrupted transition to print template happens
  if (lines[i].includes('@page{margin') || lines[i].includes('.hdr{') || lines[i].includes('.bp{')) {
    console.log('Print CSS leaked into detail route at line:', i+1, ':', lines[i].substring(0, 80));
  }
}

// Find print route definition
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes("print'")) {
    console.log('Print route mention at line:', i+1, ':', lines[i].substring(0, 80));
  }
}
