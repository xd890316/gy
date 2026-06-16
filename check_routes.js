const fs = require('fs');
const c = fs.readFileSync('c:/Users/Administrator/Desktop/web/app.js', 'utf-8');
const routes = ['update-payment','update-notes','upload-photos','transfer','rate','add-part','remove-part','update','save','delete'];
routes.forEach(r => {
  const pattern = "app.post('/order/:id/" + r + "'";
  console.log(r + ': ' + (c.includes(pattern) ? 'OK' : 'MISSING'));
});
