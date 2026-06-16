const fs = require('fs');
const c = fs.readFileSync('c:/Users/Administrator/Desktop/web/app.js', 'utf-8');
const getRoutes = [
  "app.get('/order/:id/edit'",
  "app.get('/order/:id/print'",
  "app.get('/order/:id/delete'",
  "app.get('/order/:id/remove-part/:idx'"
];
getRoutes.forEach(r => {
  console.log(r + ': ' + (c.includes(r) ? 'OK' : 'MISSING'));
});

// Also check the save POST route
const postRoutes = [
  "app.post('/order/:id/save'",
  "app.post('/order/:id/update'",
];
postRoutes.forEach(r => {
  console.log(r + ': ' + (c.includes(r) ? 'OK' : 'MISSING'));
});
