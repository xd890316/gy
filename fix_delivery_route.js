const fs = require('fs');
let code = fs.readFileSync('D:/web/app.js', 'utf8');

// Find the delivery print route and modify it to support both URL patterns
const startMarker = "// ========== 送货单打印 ==========";

// Read the existing route
const start = code.indexOf(startMarker);
const end = code.indexOf("// ========== 师傅管理 ==========", start);

if (start < 0 || end < 0) {
  console.log('Markers not found');
  process.exit(1);
}

// Build the new dual-route version
const newRoutes = `// ========== 送货单打印（支持 /order/:id 和 /delivery/:id） ==========
app.get('/order/:id/delivery-print', requireAuth, (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id) || (data.deliveries||[]).find(o => o.id === req.params.id);
  if (!order || !order.delivery) return res.send('\u5de5\u5355\u4e0d\u5b58\u5728\u6216\u65e0\u9001\u8d27\u4fe1\u606f');
` + 
code.substring(code.indexOf('const d = order.delivery;', start), code.indexOf('// ========== 师傅管理 ==========', start));

// Replace with new route that also has /delivery/:id/delivery-print version
const newCode = `// ========== 送货单打印（支持 /order/:id 和 /delivery/:id） ==========
app.get(['/order/:id/delivery-print', '/delivery/:id/delivery-print'], requireAuth, (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id) || (data.deliveries||[]).find(o => o.id === req.params.id);
  if (!order || !order.delivery) return res.send('\u5de5\u5355\u4e0d\u5b58\u5728\u6216\u65e0\u9001\u8d27\u4fe1\u606f');
` + code.substring(code.indexOf('const d = order.delivery;', start), code.indexOf('// ========== 师傅管理 ==========', start));

code = code.substring(0, start) + newCode;
fs.writeFileSync('D:/web/app.js', code, 'utf8');
console.log('Done');
