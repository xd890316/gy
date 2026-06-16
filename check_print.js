const fs = require('fs');
const c = fs.readFileSync('c:/Users/Administrator/Desktop/web/app.js', 'utf-8');
console.log('Has print route:', c.includes("app.get('/order/:id/print'"));
console.log('Has paper class:', c.includes('.paper{'));
