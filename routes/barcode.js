// 自动生成 — 由 restore-missing-routes.js 从备份恢复
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { execSync: execCmd } = require('child_process');
const axios = require('axios');

module.exports = function(app, H) {
const {
  requireAuth, requirePerm, requireAdmin, requireAnyUser, requireTech,
  readData, saveData, savePartial, logAction, hasPermission, sanitize, html,
  renderTimeline, renderItems, deriveConvKey, encryptMsg, decryptMsg,
  APP_VERSION, PORT, HTTPS_PORT,
  upload, loginLimiter, tailwindSrc,
  DATA_FILE, POSITIONS, POSITION_MAP, POSITION_PERMS, PUBLIC_DIR,
  moveToTrash, log, api, ALL_PERM_ITEMS, getPosPerms, audit
} = H;

const APP_DIR = path.join(__dirname, '..');

function safeDate(d, locale, opts) {
  if (!d) return '—';
  try { var dt = new Date(d); if (isNaN(dt.getTime())) return '—'; return opts ? dt.toLocaleString(locale||'zh-CN', opts) : dt.toLocaleString(locale||'zh-CN'); } catch(e) { return '—'; }
}
function safeDateShort(d) {
  if (!d) return '—';
  try { var dt = new Date(d); if (isNaN(dt.getTime())) return '—'; return dt.toLocaleDateString('zh-CN'); } catch(e) { return '—'; }
}

// ========== 配件条码打印页 ==========
// ========== 配件条码打印页 ==========
app.get('/parts/barcode', requirePerm('part:*'), (req, res) => {
  const data = readData();
  var rows = (data.parts||[]).map(function(p){
    return '<tr class="border-b text-sm"><td class="px-3 py-2">'+p.name+'</td><td class="px-3 py-2 text-slate-500">'+(p.brand||'-')+'</td><td class="px-3 py-2 text-slate-500">'+(p.spec||'-')+'</td><td class="px-3 py-2 font-mono">¥'+(p.unitPrice||0).toFixed(2)+'</td><td class="px-3 py-2">'+(p.quantity||0)+'</td><td class="px-3 py-2"><label><input type="checkbox" class="barcode-chk" value="'+p.id+'"> 选中</label></td></tr>';
  }).join('');
  res.send(html('条码打印','<div class="max-w-6xl mx-auto"><div class="bg-white rounded-xl border p-4 mb-4"><div class="flex gap-3 items-center"><button onclick="printBarcodes()" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500">打印选中条码</button><span class="text-xs text-slate-400">或勾选需要打印条码的配件</span></div></div><div class="bg-white rounded-xl border overflow-hidden"><table class="w-full"><thead><tr class="bg-slate-50 text-xs text-slate-500"><th class="px-3 py-2 text-left">名称</th><th class="px-3 py-2 text-left">品牌</th><th class="px-3 py-2 text-left">规格</th><th class="px-3 py-2 text-left">单价</th><th class="px-3 py-2 text-left">库存</th><th class="px-3 py-2 text-left">打印</th></tr></thead><tbody>'+(rows||'<tr><td colspan="6" class="text-center py-8 text-slate-400">暂无配件</td></tr>')+'</tbody></table></div></div><script>function printBarcodes(){var ids=Array.from(document.querySelectorAll(".barcode-chk:checked")).map(function(c){return c.value});if(!ids.length){alert("请先勾选要打印的配件");return}window.open("/api/parts/barcode-print?ids="+ids.join(","),"_blank")}</script>', req.session.user));
});

// 条码打印页面（纯标签）
app.get('/api/parts/barcode-print', requirePerm('part:*'), function(req, res) {
  const data = readData();
  var ids = (req.query.ids||'').split(',').filter(Boolean);
  var parts = (data.parts||[]).filter(function(p){return ids.includes(p.id)});
  if (!parts.length) return res.send('请选择配件');
  var cards = parts.map(function(p){
    var label = (p.brand||'') + ' ' + p.name + ' ' + (p.spec||'');
    return '<div style="width:60mm;height:30mm;border:1px solid #ccc;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:4px;page-break-after:always;font-size:10px"><div style="font-weight:600;font-size:12px;text-align:center">'+label.trim()+'</div><div style="display:flex;gap:4px;margin-top:4px"><svg height="24" width="24"><rect x="0" y="0" width="24" height="24" fill="#000"/></svg></div><div style="font-family:monospace;font-size:9px;margin-top:2px;letter-spacing:1px">'+p.id.slice(-8)+'</div><div style="font-size:9px;color:#666">¥'+(p.unitPrice||0).toFixed(2)+'</div></div>';
  }).join('');
  res.send('<!DOCTYPE html><html><head><meta charset="UTF-8"><style>@page{margin:2mm;size:60mm 30mm}body{display:flex;flex-wrap:wrap;padding:2mm}*{box-sizing:border-box}</style></head><body onload="window.print()">'+cards+'</body></html>');
});

// 批量导入API
app.post('/api/import/customers', requirePerm('import:*'), upload.single('file'), function(req, res) {
  if (!req.file) return res.send('<script>alert("请选择文件");history.back()</script>');
  var data = readData();
  var content = fs.readFileSync(req.file.path, 'utf-8');
  var lines = content.split(String.fromCharCode(10)).filter(Boolean);
  var added = 0, skipped = 0;
  lines.forEach(function(line) {
    var cols = line.split(',').map(function(s){return s.trim().replace(/^"|"$/g,'')});
    if (cols.length < 2 || !cols[0] || !cols[1]) { skipped++; return; }
    var exists = data.customers.find(function(c){return c.phone === cols[1]});
    if (exists) { skipped++; return; }
    data.customers.push({ id: Date.now().toString()+Math.random().toString(36).slice(2,6), name: cols[0], phone: cols[1], address: cols[2]||'', notes: cols[3]||'', totalSpent: 0, orderCount: 0, createdAt: new Date().toISOString() });
    added++;
  });
  saveData(data);
  try { fs.unlinkSync(req.file.path); } catch(e) {}
  res.send('<script>alert("导入完成: 新增 '+added+' 条, 跳过 '+skipped+' 条");location.href="/customers"</script>');
});

app.post('/api/import/parts', requirePerm('import:*'), upload.single('file'), function(req, res) {
  if (!req.file) return res.send('<script>alert("请选择文件");history.back()</script>');
  var data = readData();
  var content = fs.readFileSync(req.file.path, 'utf-8');
  var lines = content.split(String.fromCharCode(10)).filter(Boolean);
  var added = 0, skipped = 0;
  lines.forEach(function(line) {
    var cols = line.split(',').map(function(s){return s.trim().replace(/^"|"$/g,'')});
    if (cols.length < 2 || !cols[0]) { skipped++; return; }
    data.parts.push({ id: Date.now().toString()+Math.random().toString(36).slice(2,6), name: cols[0], brand: cols[1]||'', spec: cols[2]||'', unitPrice: parseFloat(cols[3])||0, quantity: parseInt(cols[4])||0, category: cols[5]||'', createdAt: new Date().toISOString() });
    added++;
  });
  saveData(data);
  try { fs.unlinkSync(req.file.path); } catch(e) {}
  res.send('<script>alert("导入完成: 新增 '+added+' 条, 跳过 '+skipped+' 条");location.href="/parts"</script>');
});







// ========== 配件条码扫码 ==========
// ========== 配件条码扫码 ==========

// 配件扫码页面
app.get('/parts/scan', requireAuth, (req, res) => {
  const data = readData();
  const parts = data.parts || [];
  const barcode = (req.query.code||'').trim();
  let matched = [];
  if (barcode) matched = parts.filter(p => (p.barcode||'') === barcode);
  const tableRows = matched.map(p => '<tr class="border-b"><td class="px-4 py-3">'+p.name+'</td><td class="px-4 py-3 text-xs text-slate-500">'+(p.spec||'-')+'</td><td class="px-4 py-3 text-center">'+(p.barcode||'-')+'</td><td class="px-4 py-3 text-center font-medium '+(p.quantity<=3?'text-red-600':'text-slate-800')+'">'+p.quantity+'</td><td class="px-4 py-3 text-right">¥'+(p.unitPrice||0).toFixed(2)+'</td><td class="px-4 py-3"><a href="/parts?barcode='+p.barcode+'" class="text-blue-600 text-xs hover:underline">编辑</a></td></tr>').join('') || '<tr><td colspan="6" class="text-center py-8 text-slate-400">未找到匹配配件</td></tr>';

  res.send(html('扫码管理','<div class="max-w-4xl mx-auto"><div class="mb-6"><h1 class="text-2xl font-bold">扫码管理</h1><p class="text-sm text-slate-500 mt-1">条码扫描入库/出库/盘点</p></div><div class="bg-white rounded-xl border p-6 mb-4"><div class="mb-4"><video id="scanner" class="w-full max-w-md mx-auto rounded-lg bg-black" style="display:none" autoplay playsinline></video><canvas id="scannerCanvas" style="display:none"></canvas><div id="scanResult" class="text-center py-8 text-slate-400"><svg class="w-16 h-16 mx-auto mb-3 text-slate-300" fill="none" stroke="currentColor" stroke-width="1" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z"/></svg><p>点击下方按钮启动扫码</p></div><div class="flex justify-center gap-2"><button onclick="startScan()" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">启动扫码</button><button onclick="stopScan()" class="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm">停止</button></div></div><form class="flex gap-2"><input type="text" name="code" id="barcodeInput" placeholder="手动输入条码..." class="flex-1 border rounded-lg px-3 py-2 text-sm" value="'+barcode+'"><button class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">查询</button></form></div><div class="bg-white rounded-xl border"><div class="p-4 border-b flex items-center justify-between"><h3 class="text-sm font-semibold">查询结果 <span class="text-xs text-slate-400">'+(matched.length)+' 项</span></h3></div><div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="bg-slate-50"><th class="px-4 py-3 text-left text-xs font-medium">名称</th><th class="px-4 py-3 text-left text-xs font-medium">规格</th><th class="px-4 py-3 text-center text-xs font-medium">条码</th><th class="px-4 py-3 text-center text-xs font-medium">库存</th><th class="px-4 py-3 text-right text-xs font-medium">单价</th><th class="px-4 py-3 text-center text-xs font-medium">操作</th></tr></thead><tbody>'+tableRows+'</tbody></table></div></div></div><script>var scannerStream=null;function startScan(){var v=document.getElementById("scanner");var c=document.getElementById("scannerCanvas");var ctx=c.getContext("2d");if(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia){navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}}).then(function(s){scannerStream=s;v.srcObject=s;v.style.display="block";document.getElementById("scanResult").innerHTML="<p class=\\"text-green-600\\">扫码中...</p>";scanFrame()}).catch(function(e){alert("相机访问被拒绝: "+e.message)})}else{alert("浏览器不支持相机扫码")}}function scanFrame(){var v=document.getElementById("scanner");var c=document.getElementById("scannerCanvas");if(!scannerStream)return;if(v.videoWidth>0){c.width=v.videoWidth;c.height=v.videoHeight;c.getContext("2d").drawImage(v,0,0,c.width,c.height);var imgData=c.getContext("2d").getImageData(0,0,c.width,c.height);if(window.BarcodeDetector){new BarcodeDetector().detect(c).then(function(barcodes){if(barcodes.length>0){var code=barcodes[0].rawValue;document.getElementById("barcodeInput").value=code;stopScan();location.href="/parts/scan?code="+encodeURIComponent(code)}}).catch(function(){})}}if(scannerStream)setTimeout(scanFrame,500)}function stopScan(){if(scannerStream){scannerStream.getTracks().forEach(function(t){t.stop()});scannerStream=null;document.getElementById("scanner").style.display="none";document.getElementById("scanResult").innerHTML="<p class=\\"text-slate-400\\">扫码已停止</p>"}}</script>', req.session.user));
});

// 配件快速入库（扫码后操作）
app.post('/api/part/stock-in-quick', requirePerm('part:*'), (req, res) => {
  const data = readData();
  const { barcode, qty } = req.body;
  const part = (data.parts||[]).find(p => p.barcode === barcode);
  if (!part) return res.json({error:'未找到此条码的配件'});
  const q = parseInt(qty) || 1;
  part.quantity = (part.quantity||0) + q;
  if (!part.stockLog) part.stockLog = [];
  part.stockLog.push({type:'in', quantity:q, balance:part.quantity, remark:'扫码入库', operator:req.session.user.name, time:new Date().toISOString()});
  saveData(data);
  res.json({ok:true, name:part.name, quantity:part.quantity});
});





}; // end module.exports
