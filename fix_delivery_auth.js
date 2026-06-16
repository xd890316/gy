const fs = require('fs');
let c = fs.readFileSync('D:/web/app.js', 'utf8');

// Replace requireAuth with requireAnyUser for all delivery routes
c = c.replace(
  "app.get('/delivery/:id', requireAuth, (req, res) => {",
  "app.get('/delivery/:id', requireAnyUser, (req, res) => {"
);
c = c.replace(
  "app.post('/delivery/:id/update-status', requireAuth, (req, res) => {",
  "app.post('/delivery/:id/update-status', requireAnyUser, (req, res) => {"
);
c = c.replace(
  "app.post('/delivery/:id/update', requireAuth, (req, res) => {",
  "app.post('/delivery/:id/update', requireAnyUser, (req, res) => {"
);
c = c.replace(
  "app.get('/delivery/:id/delete', requireAuth, (req, res) => {",
  "app.get('/delivery/:id/delete', requireAnyUser, (req, res) => {"
);
c = c.replace(
  "app.get('/delivery/:id/edit', requireAuth, (req, res) => {",
  "app.get('/delivery/:id/edit', requireAnyUser, (req, res) => {"
);
c = c.replace(
  "app.get('/delivery/:id/delivery-print', requireAuth, (req, res) => {",
  "app.get('/delivery/:id/delivery-print', requireAnyUser, (req, res) => {"
);

// Fix the delivery detail page to handle tech users
// After the 'const stColor = ...' line, add user var for rendering
c = c.replace(
  "const stColor = stLabel==='completed'?'bg-green-100 text-green-700':stLabel==='shipped'?'bg-blue-100 text-blue-700':'bg-orange-100 text-orange-700';\n\n  res.send(html('送货单详情', `",
  "const stColor = stLabel==='completed'?'bg-green-100 text-green-700':stLabel==='shipped'?'bg-blue-100 text-blue-700':'bg-orange-100 text-orange-700';\n  const displayUser = req.session.user || (req.session.techUser ? { name: req.session.techUser.name, role: 'technician' } : null);\n\n  res.send(html('送货单详情', `"
);

// Fix the delivery detail page to use displayUser
c = c.replace(
  "</script>\`, req.session.user));\n});\n\n// ========== 工单详情 ==========",
  "</script>\`, displayUser));\n});\n\n// ========== 工单详情 =========="
);

// Fix the delivery edit page to accept tech users and use displayUser
c = c.replace(
  "app.get('/delivery/:id/edit', requireAuth, (req, res) => {",
  "app.get('/delivery/:id/edit', requireAnyUser, (req, res) => {"
);
c = c.replace(
  "  </div>\`, req.session.user));\n});\n\n// ========== 送货管理页面 ==========",
  "  </div>\`, req.session.user || (req.session.techUser ? {name:req.session.techUser.name,role:'technician'} : null)));\n});\n\n// ========== 送货管理页面 =========="
);

fs.writeFileSync('D:/web/app.js', c, 'utf8');
console.log('Delivery auth fixed');
