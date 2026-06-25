// 自动提取模块 — 由 smart-extract.js 生成
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { execSync: execCmd } = require('child_process');


module.exports = function(app, H) {
const {
  requireAuth, requirePerm, requireAdmin, requireAnyUser, requireTech,
  readData, saveData, savePartial, logAction, hasPermission, sanitize, html,
  renderTimeline, renderItems, deriveConvKey, encryptMsg, decryptMsg,
  APP_VERSION, PORT, HTTPS_PORT,
  upload, loginLimiter, tailwindSrc,
  DATA_FILE, POSITIONS, POSITION_MAP, POSITION_PERMS, PUBLIC_DIR,
  moveToTrash,
  log, api, ALL_PERM_ITEMS, getPosPerms, audit, generateCouponCode, COUPON_TYPES, normalizeCouponType, getCouponTypeLabel, findCoupon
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

// ===== 提取路由 =====


// ========== 配件管理 ==========
app.get('/parts', requireAuth, (req, res) => {
  const data = readData();
  
  // 筛选
  const keyword = (req.query.keyword||'').trim().toLowerCase();
  const barcodeSearch = (req.query.barcode||'').trim();
  const statusFilter = req.query.status||'';
  let parts = data.parts;
  if (barcodeSearch) parts = parts.filter(p => p.barcode === barcodeSearch);
  if (keyword) parts = parts.filter(p => (p.name||'').toLowerCase().includes(keyword) || (p.brand||'').toLowerCase().includes(keyword) || (p.spec||'').toLowerCase().includes(keyword) || (p.supplier||'').toLowerCase().includes(keyword) || (p.barcode||'').toLowerCase().includes(keyword));
  if (statusFilter === 'low') parts = parts.filter(p => p.quantity > 0 && p.quantity <= 3);
  else if (statusFilter === 'out') parts = parts.filter(p => p.quantity <= 0);
  else if (statusFilter === 'normal') parts = parts.filter(p => p.quantity > 3);

  const lowStock = data.parts.filter(p => p.quantity > 0 && p.quantity <= 3);
  const outOfStock = data.parts.filter(p => p.quantity <= 0);
  const statusBadge = (qty) => {
    if (qty <= 0) return '<span class="px-2 py-0.5 rounded text-xs bg-red-100 text-red-700 font-medium">缺货</span>';
    if (qty <= 3) return '<span class="px-2 py-0.5 rounded text-xs bg-amber-100 text-amber-700 font-medium">不足</span>';
    return '<span class="px-2 py-0.5 rounded text-xs bg-green-100 text-green-700 font-medium">正常</span>';
  };

  // 供应商下拉选项
  const supplierOpts = [...new Set(data.parts.map(p => p.supplier).filter(Boolean))].map(s => `<option value="${s}">${s}</option>`).join('');

  const rows = parts.map(p => `<tr class="border-b hover:bg-slate-50">
    <td class="px-4 py-3 font-medium">${p.name}</td>
    <td class="px-4 py-3 text-slate-500">${p.brand||'-'}</td>
    <td class="px-4 py-3 text-slate-500">${p.spec||'-'}</td>
    <td class="px-4 py-3 text-blue-500 font-mono text-xs">${p.serialNumber||'-'}</td>
    <td class="px-4 py-3"><span class="font-mono ${p.quantity<=0?'text-red-600 font-semibold':p.quantity<=3?'text-amber-600 font-semibold':''}">${p.quantity}</span></td>
    <td class="px-4 py-3">${statusBadge(p.quantity)}</td>
    <td class="px-4 py-3">¥${(parseFloat(p.unitPrice)||0).toFixed(2)}</td>
    <td class="px-4 py-3 text-slate-500">${p.supplier||'-'}</td>
    <td class="px-4 py-3">
      <button onclick="showEditPart('${p.id}','${p.name.replace(/'/g,"\\'")}','${(p.brand||'').replace(/'/g,"\\'")}','${(p.spec||'').replace(/'/g,"\\'")}','${(p.serialNumber||'').replace(/'/g,"\\'")}','${(p.barcode||'').replace(/'/g,"\\'")}','${p.unitPrice}','${(p.supplier||'').replace(/'/g,"\\'")}','${p.quantity}')" class="text-slate-500 text-xs hover:underline mr-2">编辑</button>
      <button onclick="showStockIn('${p.id}','${p.name.replace(/'/g,"\\'")}')" class="text-blue-600 text-xs hover:underline mr-2">入库</button>
      <a href="/part/${p.id}/log" class="text-slate-500 text-xs hover:underline mr-2">流水</a>
      <button onclick="delPart('${p.id}','${p.name.replace(/'/g,"\\'")}')" class="text-red-500 text-xs hover:underline">删除</button>
    </td>
  </tr>`).join('') || '<tr><td colspan="9" class="px-4 py-12 text-center text-slate-400">暂无配件</td></tr>';

  // 入库弹窗
  const stockInModal = '<div id="stockInModal" class="hidden fixed inset-0 bg-black/30 flex items-center justify-center z-50" onclick="if(event.target===this)closeStockIn()"><div class="bg-white rounded-xl p-6 w-96 shadow-xl" onclick="event.stopPropagation()"><h3 class="font-semibold mb-1" id="stockInTitle">入库</h3><p class="text-xs text-slate-400 mb-4">输入入库数量，增加配件库存</p><form method="POST" action="/part/stock-in" class="space-y-3"><input type="hidden" name="partId" id="stockInPartId"><div><label class="block text-xs text-slate-500 mb-1">入库数量</label><input type="number" name="quantity" min="1" value="1" required class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-xs text-slate-500 mb-1">备注（选填）</label><input type="text" name="remark" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="如: 向XX供应商采购"></div><div class="flex gap-2 justify-end pt-2"><button type="button" onclick="closeStockIn()" class="px-4 py-2 border rounded-lg text-sm text-slate-600 hover:bg-slate-50">取消</button><button type="submit" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500">确认入库</button></div></form></div></div>';

  // 编辑配件弹窗（增加数量字段）
  const editPartModal = '<div id="editPartModal" class="hidden fixed inset-0 bg-black/30 flex items-center justify-center z-50" onclick="if(event.target===this)closeEditPart()"><div class="bg-white rounded-xl p-6 w-96 shadow-xl" onclick="event.stopPropagation()"><h3 class="font-semibold mb-1">编辑配件</h3><form method="POST" action="/part/edit" class="space-y-3"><input type="hidden" name="partId" id="editPartId"><div><label class="block text-xs text-slate-500 mb-1">名称</label><input type="text" name="name" id="editPartName" required class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-xs text-slate-500 mb-1">品牌</label><input type="text" name="brand" id="editPartBrand" class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-xs text-slate-500 mb-1">规格</label><input type="text" name="spec" id="editPartSpec" class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-xs text-slate-500 mb-1">SN码</label><input type="text" name="serialNumber" id="editPartSN" class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-xs text-slate-500 mb-1">条码</label><input type="text" name="barcode" id="editPartBarcode" class="w-full border rounded-lg px-3 py-2 text-sm"></div><div class="grid grid-cols-2 gap-3"><div><label class="block text-xs text-slate-500 mb-1">单价</label><input type="number" name="unitPrice" step="0.01" id="editPartPrice" class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-xs text-slate-500 mb-1">库存数量</label><input type="number" name="quantity" min="0" id="editPartQty" class="w-full border rounded-lg px-3 py-2 text-sm"></div></div><div><label class="block text-xs text-slate-500 mb-1">供应商</label><input type="text" name="supplier" id="editPartSupplier" list="supplierList" class="w-full border rounded-lg px-3 py-2 text-sm"><datalist id="supplierList">'+supplierOpts+'</datalist></div><div class="flex gap-2 justify-end pt-2"><button type="button" onclick="closeEditPart()" class="px-4 py-2 border rounded-lg text-sm text-slate-600 hover:bg-slate-50">取消</button><button type="submit" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500">保存</button></div></form></div></div>';

  // 弹窗JS + 删除确认 + 导出CSV
  const modalJS = '<script>function showStockIn(id,name){document.getElementById("stockInPartId").value=id;document.getElementById("stockInTitle").textContent="入库 - "+name;document.getElementById("stockInModal").classList.remove("hidden");}function closeStockIn(){document.getElementById("stockInModal").classList.add("hidden");}function showEditPart(id,name,brand,spec,sn,barcode,price,supplier,qty){document.getElementById("editPartId").value=id;document.getElementById("editPartName").value=name;document.getElementById("editPartBrand").value=brand;document.getElementById("editPartSpec").value=spec;document.getElementById("editPartSN").value=sn;document.getElementById("editPartBarcode").value=barcode;document.getElementById("editPartPrice").value=price;document.getElementById("editPartSupplier").value=supplier;document.getElementById("editPartQty").value=qty;document.getElementById("editPartModal").classList.remove("hidden");}function closeEditPart(){document.getElementById("editPartModal").classList.add("hidden");}function delPart(id,name){if(!confirm("确认删除配件「"+name+"」？\\n\\n注意：如果该配件已被工单使用，删除后工单记录中将无法显示完整信息。"))return;window.location.href="/part/"+id+"/delete";}function exportPartsCSV(){var rows=[["名称","品牌","规格","SN码","库存","单价","供应商"].join(",")];document.querySelectorAll("#partsTable tbody tr").forEach(function(r){var cells=[];r.querySelectorAll("td").forEach(function(td,i){if(i===8)return;cells.push("\\""+(td.textContent.trim()||"")+"\\"");});rows.push(cells.join(","));});var blob=new Blob(["\\uFEFF"+rows.join("\\n")],{type:"text/csv;charset=utf-8"});var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="配件列表.csv";a.click();}</script>';

  res.send(html('配件管理', `
  <div class="max-w-7xl mx-auto">
    <div class="flex items-center justify-between mb-6"><div><h1 class="page-title">配件管理</h1><p class="page-sub">配件库存管理系统</p></div><div class="text-xs text-slate-400 bg-slate-100 px-3 py-1.5 rounded-lg"><span class="text-green-600 font-medium">${data.parts.length - lowStock.length - outOfStock.length}个正常</span> · <span class="text-amber-600 font-medium">${lowStock.length}个不足</span> · <span class="text-red-600 font-medium">${outOfStock.length}个缺货</span></div></div>
    <div class="bg-white rounded-xl border p-6 mb-6">
      <h2 class="font-semibold mb-4">添加配件</h2>
      <form method="POST" action="/part/add" class="flex gap-3 items-end flex-wrap">
        <div><label class="block text-xs text-slate-500 mb-1">名称 *</label><input type="text" name="name" required class="border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-xs text-slate-500 mb-1">品牌</label><input type="text" name="brand" class="border rounded-lg px-3 py-2 text-sm" placeholder="如: 金士顿"></div>
        <div><label class="block text-xs text-slate-500 mb-1">规格</label><input type="text" name="spec" class="border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-xs text-slate-500 mb-1">SN码</label><input type="text" name="serialNumber" class="border rounded-lg px-3 py-2 text-sm" placeholder="选填"></div>
        <div><label class="block text-xs text-slate-500 mb-1">条码</label><input type="text" name="barcode" class="border rounded-lg px-3 py-2 text-sm" placeholder="扫码或手动输入"></div>
        <div><label class="block text-xs text-slate-500 mb-1">数量</label><input type="number" name="quantity" value="1" min="0" class="border rounded-lg px-3 py-2 text-sm w-20"></div>
        <div><label class="block text-xs text-slate-500 mb-1">单价</label><input type="number" name="unitPrice" step="0.01" value="0" class="border rounded-lg px-3 py-2 text-sm w-24"></div>
        <div><label class="block text-xs text-slate-500 mb-1">供应商</label><input type="text" name="supplier" list="addSupplierList" class="border rounded-lg px-3 py-2 text-sm"><datalist id="addSupplierList">${supplierOpts}</datalist></div>
        <button type="submit" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">添加</button>
      </form>
    </div>
    <div class="bg-white rounded-xl border p-3 mb-4">
      <form method="GET" action="/parts" class="flex gap-3 items-center flex-wrap">
        <input type="text" name="keyword" value="${req.query.keyword||''}" placeholder="搜索名称/品牌/规格/供应商..." class="border rounded-lg px-3 py-2 text-sm min-w-[200px]">
        <select name="status" class="border rounded-lg px-3 py-2 text-sm">
          <option value="">全部状态</option>
          <option value="normal" ${statusFilter==='normal'?'selected':''}>正常</option>
          <option value="low" ${statusFilter==='low'?'selected':''}>库存不足</option>
          <option value="out" ${statusFilter==='out'?'selected':''}>缺货</option>
        </select>
        <button type="submit" class="px-4 py-2 bg-slate-700 text-white rounded-lg text-sm">搜索</button>
        ${keyword||statusFilter?'<a href="/parts" class="text-sm text-slate-400 hover:text-slate-600">清除筛选</a>':''}
        <button type="button" onclick="exportPartsCSV()" class="ml-auto px-3 py-2 border rounded-lg text-sm text-slate-600 hover:bg-slate-50">导出CSV</button>
      </form>
    </div>
    <div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm" id="partsTable"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-3">名称</th><th class="px-4 py-3">品牌</th><th class="px-4 py-3">规格</th><th class="px-4 py-3">SN码</th><th class="px-4 py-3">库存</th><th class="px-4 py-3">状态</th><th class="px-4 py-3">单价</th><th class="px-4 py-3">供应商</th><th class="px-4 py-3">操作</th></tr></thead><tbody>${rows}</tbody></table></div>
  </div>
  ${stockInModal}
  ${editPartModal}
  ${modalJS}`, req.session.user));
});
app.post('/part/add', requirePerm('part:*'), (req, res) => {
  const data = readData();
  data.parts.push({ id:Date.now().toString(), name:req.body.name, brand:req.body.brand||'', spec:req.body.spec||'', serialNumber:req.body.serialNumber||'', barcode:req.body.barcode||'', quantity:parseInt(req.body.quantity)||0, unitPrice:parseFloat(req.body.unitPrice)||0, supplier:req.body.supplier||'', createdAt:new Date().toISOString() });
  saveData(data);
  logAction(req.session.user.name, '添加配件', req.body.name);
  res.redirect('/parts');
});

// ========== 编辑配件 ==========
app.post('/part/edit', requirePerm('part:*'), (req, res) => {
  const data = readData();
  const part = data.parts.find(p => p.id === req.body.partId);
  if (part) {
    part.name = req.body.name || part.name;
    part.brand = req.body.brand || '';
    part.spec = req.body.spec || '';
    part.serialNumber = req.body.serialNumber || '';
    part.barcode = req.body.barcode || '';
    part.unitPrice = parseFloat(req.body.unitPrice) || 0;
    part.supplier = req.body.supplier || '';
    if (req.body.quantity !== undefined) part.quantity = parseInt(req.body.quantity) || 0;
  }
  saveData(data);
  logAction(req.session.user.name, '编辑配件', req.body.name);
  res.redirect('/parts');
});
app.get('/part/:id/delete', requirePerm('part:*'), (req, res) => {
  const data = readData();
  const p = data.parts.find(x => x.id === req.params.id);
  if (p) moveToTrash("part", p, req.session.user);
  if (!p) { res.redirect('/parts'); return; }
  // 检查是否有工单正在使用此配件
  const inUse = data.orders.some(o => (o.partsList||[]).some(pl => pl.id === p.id));
  if (inUse) {
    logAction(req.session.user.name, '删除配件(被阻止)', p.name+' 已被工单引用');
    return res.send(html('操作失败', `<div class="max-w-xl mx-auto mt-20 text-center"><div class="bg-white rounded-xl border p-8 shadow-sm"><div class="text-red-500 text-5xl mb-4">⚠️</div><h1 class="text-xl font-bold text-slate-800 mb-2">无法删除配件</h1><p class="text-slate-500 mb-6">该配件「${p.name}」已被工单引用，删除后工单记录将不完整。<br>建议将库存设为 0 以避免继续使用。</p><a href="/parts" class="inline-block px-5 py-2.5 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500">返回配件列表</a></div></div>`, req.session.user));
  }
  data.parts = data.parts.filter(x => x.id !== req.params.id);
  saveData(data);
  logAction(req.session.user.name, '删除配件', p.name);
  res.redirect('/parts');
});

// ========== 配件入库 ==========
app.post('/part/stock-in', requirePerm('part:*'), (req, res) => {
  const data = readData();
  const part = data.parts.find(p => p.id === req.body.partId);
  if (!part) return res.redirect('/parts');
  const qty = parseInt(req.body.quantity) || 0;
  if (qty <= 0) return res.redirect('/parts');
  part.quantity += qty;
  if (!part.stockLog) part.stockLog = [];
  part.stockLog.push({
    type: 'in', quantity: qty, balance: part.quantity,
    remark: req.body.remark || '手动入库',
    operator: req.session.user.name,
    time: new Date().toISOString()
  });
  saveData(data);
  logAction(req.session.user.name, '配件入库', part.name+' +'+req.body.quantity);
  res.redirect('/parts');
});

// ========== 配件流水 ==========
app.get('/part/:id/log', requireAuth, (req, res) => {
  const data = readData();
  const part = data.parts.find(p => p.id === req.params.id);
  if (!part) return res.redirect('/parts');
  const logs = (part.stockLog||[]).slice().reverse().map(l => {
    const c = l.type === 'in' ? 'text-green-600' : 'text-red-600';
    const label = l.type === 'in' ? '入库' : '出库';
    return `<tr class="border-b hover:bg-slate-50"><td class="px-4 py-3 text-xs text-slate-500">${safeDate(l.time)}</td><td class="px-4 py-3"><span class="px-2 py-0.5 rounded text-xs font-medium ${c} bg-${l.type==='in'?'green':'red'}-100">${label}</span></td><td class="px-4 py-3 font-mono">${l.quantity}</td><td class="px-4 py-3 font-mono">${l.balance}</td><td class="px-4 py-3 text-xs text-slate-500">${l.operator}</td><td class="px-4 py-3 text-xs text-slate-400">${l.remark||'-'}</td></tr>`;
  }).join('') || '<tr><td colspan="6" class="px-4 py-8 text-center text-slate-400">暂无流水记录</td></tr>';

  res.send(html('配件流水 - '+part.name, `
  <div class="max-w-5xl mx-auto">
    <div class="flex items-center gap-3 mb-6"><a href="/parts" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">${part.name}</h1><p class="text-slate-500 text-sm">当前库存: <span class="font-mono font-bold ${part.quantity<=0?'text-red-600':'text-green-600'}">${part.quantity}</span> · 品牌: ${part.brand||'-'} · 规格: ${part.spec||'-'} · 供应商: ${part.supplier||'-'}</p></div></div>
    <div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-3">时间</th><th class="px-4 py-3">类型</th><th class="px-4 py-3">数量</th><th class="px-4 py-3">结余</th><th class="px-4 py-3">操作人</th><th class="px-4 py-3">备注</th></tr></thead><tbody>${logs}</tbody></table></div>
  </div>`, req.session.user));
});


}; // end module.exports
