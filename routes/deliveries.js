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


// ========== 送货单独立操作 ==========
app.post('/delivery/:id/update-status', requireAnyUser, (req, res) => {
  const data = readData();
  const order = (data.deliveries||[]).find(o => o.id === req.params.id);
  if (order && req.body.status) {
    if (!order.delivery) order.delivery = {};
    order.delivery.status = req.body.status;
    if (!order.timeline) order.timeline = [];
    order.timeline.push({action:'送货状态: '+(req.body.status==='completed'?'已送达':req.body.status==='shipped'?'送货中':'待送货'),operator:req.session.user?.name||req.session.techUser?.name||'系统',time:new Date().toISOString()});
    order.updatedAt = new Date().toISOString();
    saveData(data);
    res.redirect('/delivery/'+order.id);
  } else {
    res.redirect('/deliveries');
  }
});
app.post('/delivery/:id/update', requireAnyUser, (req, res) => {
  try {
    const data = readData();
    const order = (data.deliveries||[]).find(o => o.id === req.params.id);
    if (order) {
      if (!order.delivery) order.delivery = {};
      order.delivery.technician = req.body.deliveryTech || '';
      order.technician = req.body.deliveryTech || order.technician;
      if (req.body.urgency) order.urgency = req.body.urgency;
      order.delivery.time = req.body.deliveryTime || '';
      order.delivery.address = req.body.deliveryAddress || '';
      order.delivery.phone = req.body.deliveryPhone || order.customerPhone || '';
      order.delivery.items = req.body.deliveryItems || '';
      order.delivery.note = req.body.deliveryNote || '';
      order.delivery.remindAt = req.body.deliveryRemindAt || '';
      order.notes = req.body.deliveryNote || '';
      // 支付信息
      order.customerType = req.body.customerType || '个人客户';
      order.paid = req.body.paid || '0';
      order.payment = req.body.payment || '';
      order.settlement = req.body.settlement || '现结';
      order.updatedAt = new Date().toISOString();
      saveData(data);
      logAction(req.session.user?.name||req.session.techUser?.name||'系统', '更新送货单', '单号:'+order.orderNo);
      res.redirect('/delivery/'+order.id);
    } else {
      log.error('[更新送货单] 找不到ID:', req.params.id);
      res.redirect('/deliveries');
    }
  } catch(e) {
    log.error('[更新送货单错误]', e.message);
    res.redirect('/deliveries');
  }
});
app.get('/delivery/:id/delete', requireAuth, (req, res) => {
  try {
    const data = readData();
    if (!data.deliveries) data.deliveries = [];
    const before = data.deliveries.length;
    const delOrder = data.deliveries.find(o => o.id === req.params.id);
      if (delOrder) moveToTrash("delivery", delOrder, req.session.user);
    data.deliveries = data.deliveries.filter(o => o.id !== req.params.id);
    if (data.deliveries.length < before) {
      // 删除送货单时同步更新客户统计
      if (delOrder) {
        const cust = data.customers.find(c => c.phone === delOrder.customerPhone);
        if (cust) cust.orderCount = Math.max(0, (cust.orderCount||0) - 1);
      }
      saveData(data);
    }
    res.redirect('/deliveries');
  } catch(e) {
    log.error('[删除送货单错误]', e.message);
    res.redirect('/deliveries');
  }
});
app.get('/delivery/:id/edit', requireAuth, (req, res) => {
  const data = readData();
  const order = (data.deliveries||[]).find(o => o.id === req.params.id);
  if (!order) return res.send('送货单不存在');
  const d = order.delivery || {};
  const techOpts = data.technicians.map(t => '<option value="'+t.name+'" '+(d.technician===t.name?'selected':'')+'>'+t.name+'</option>').join('');

  res.send(html('编辑送货单', `
  <div class="max-w-4xl mx-auto">
    <div class="flex justify-between mb-6"><div><h1 class="text-2xl font-bold">编辑送货单</h1><p class="text-slate-500 text-sm">${order.orderNo}</p></div><a href="/delivery/${order.id}" class="text-sm text-blue-600">返回详情</a></div>
    <form method="POST" action="/delivery/${order.id}/update" class="space-y-6">
      <div class="bg-white rounded-xl border p-6">
        <h2 class="font-semibold mb-4">客户信息</h2>
        <div class="grid grid-cols-2 gap-4">
          <div><label class="block text-sm font-medium mb-1">客户姓名</label><input type="text" name="customerName" value="${order.customerName}" class="w-full border rounded-lg px-3 py-2 text-sm" readonly style="background:#f1f5f9"></div>
          <div><label class="block text-sm font-medium mb-1">联系电话</label><input type="text" name="customerPhone" value="${order.customerPhone}" class="w-full border rounded-lg px-3 py-2 text-sm" readonly style="background:#f1f5f9"></div>
          <div style="grid-column:1/-1"><label class="block text-sm font-medium mb-1">送货地址</label><input type="text" name="deliveryAddress" value="${d.address||''}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div><label class="block text-sm font-medium mb-1">送货师傅</label><select name="deliveryTech" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="">请选择师傅</option>${techOpts}</select></div>
          <div><label class="block text-sm font-medium mb-1">紧急程度</label><select name="urgency" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="普通" ${order.urgency==='普通'?'selected':''}>普通</option><option value="紧急" ${order.urgency==='紧急'?'selected':''}>紧急</option><option value="特急" ${order.urgency==='特急'?'selected':''}>特急</option></select></div>
          <div><label class="block text-sm font-medium mb-1">送货时间</label><input type="datetime-local" name="deliveryTime" value="${d.time?new Date(d.time).toISOString().slice(0,16):''}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div style="grid-column:1/-1"><label class="block text-sm font-medium mb-1">联系电话</label><input type="text" name="deliveryPhone" value="${d.phone||order.customerPhone}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div style="grid-column:1/-1"><label class="block text-sm font-medium mb-1">货物清单</label><div id="delItemListEdit">${renderItems(d.items||"")}</div><button type="button" onclick="addDelItemEdit()" class="mt-2 text-xs text-blue-600 hover:text-blue-500">+ 添加物品</button><input type="hidden" name="deliveryItems" id="deliveryItemsInputEdit" value="${(d.items||'').replace(/"/g,'&quot;')}"></div>
          <div style="grid-column:1/-1"><label class="block text-sm font-medium mb-1">备注</label><textarea name="deliveryNote" rows="2" class="w-full border rounded-lg px-3 py-2 text-sm">${d.note||order.notes||''}</textarea></div>
        </div>
      </div>
      <div class="bg-white rounded-xl border p-6">
        <h2 class="font-semibold mb-4 flex items-center gap-2"><svg class="w-4 h-4 text-green-600" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"/></svg>支付信息</h2>
        <div class="grid grid-cols-2 gap-4">
          <div><label class="block text-sm font-medium mb-1">客户类型</label><select name="customerType" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="个人客户" ${(order.customerType||'个人客户')==='个人客户'?'selected':''}>个人客户</option><option value="公司客户" ${(order.customerType||'')==='公司客户'?'selected':''}>公司客户</option></select></div>
          <div><label class="block text-sm font-medium mb-1">是否已支付</label><select name="paid" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="0" ${(order.paid||d.paid||'0')==='0'?'selected':''}>未支付</option><option value="1" ${(order.paid||d.paid||'0')==='1'?'selected':''}>已支付</option></select></div>
          <div><label class="block text-sm font-medium mb-1">支付方式</label><select name="payment" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="" ${!order.payment?'selected':''}>请选择</option><option value="现金" ${order.payment==='现金'?'selected':''}>现金</option><option value="微信" ${order.payment==='微信'?'selected':''}>微信</option><option value="支付宝" ${order.payment==='支付宝'?'selected':''}>支付宝</option><option value="银行卡" ${order.payment==='银行卡'?'selected':''}>银行卡</option><option value="月结" ${order.payment==='月结'?'selected':''}>月结</option><option value="对公" ${order.payment==='对公'?'selected':''}>对公</option></select></div>
          <div><label class="block text-sm font-medium mb-1">结算方式</label><select name="settlement" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="现结" ${(order.settlement||'现结')==='现结'?'selected':''}>现结</option><option value="月结" ${(order.settlement||'')==='月结'?'selected':''}>月结</option><option value="赊账" ${order.settlement==='赊账'?'selected':''}>赊账</option><option value="对公转账" ${order.settlement==='对公转账'?'selected':''}>对公转账</option></select></div>
        </div>
      </div>
      <div class="flex gap-3">
        <button type="submit" class="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-medium rounded-lg">保存修改</button>
        <a href="/delivery/${order.id}" class="px-6 py-2.5 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50">取消</a>
      </div>
    </form>
  </div>
  <script>
  function syncDelItemsEdit(){
    var items=[];
    var rows=document.querySelectorAll('#delItemListEdit > div.space-y-2 > div');
    if(!rows.length)rows=document.querySelectorAll('#delItemListEdit > div');
    rows.forEach(function(row){
      if(row.tagName!=='DIV'||!row.querySelectorAll)return;
      var inputs=row.querySelectorAll('input');
      if(inputs.length>=3){
        var name=inputs[0].value.trim();
        if(name) items.push(name+'|'+(inputs[1].value||'1')+'|'+(inputs[2].value||''));
      }
    });
    var inp=document.getElementById('deliveryItemsInputEdit');
    if(inp)inp.value=items.join('\\n');
  }
  function addDelItemEdit(){
    var list=document.getElementById('delItemListEdit');
    var container=list.querySelector('.space-y-2');
    if(!container){list.innerHTML='<div class="space-y-2"></div>';container=list.firstElementChild;}
    var div=document.createElement('div');
    div.className='flex gap-2 items-center';
    div.innerHTML='<input type="text" placeholder="物品名称" class="flex-1 border rounded px-2 py-1.5 text-sm" onchange="syncDelItemsEdit()"><input type="number" value="1" min="1" placeholder="数量" class="w-16 border rounded px-2 py-1.5 text-sm text-center" onchange="syncDelItemsEdit()"><input type="number" value="" min="0" step="0.01" placeholder="价格" class="w-24 border rounded px-2 py-1.5 text-sm text-right" onchange="syncDelItemsEdit()"><button type="button" onclick="this.parentElement.remove();syncDelItemsEdit()" class="text-red-400 hover:text-red-600 text-xs px-1">x</button>';
    container.appendChild(div);
    syncDelItemsEdit();
  }
  </script>`, req.session.user));
});

// ========== 送货管理页面 ==========
app.get('/deliveries', requireAuth, (req, res) => {
  const data = readData();
  let orders = data.deliveries && data.deliveries.length > 0 ? data.deliveries : data.orders.filter(o => o.orderType === 'delivery');
  // 搜索
  const kw = (req.query.keyword||'').trim().toLowerCase();
  if (kw) {
    orders = orders.filter(o =>
      (o.orderNo||'').toLowerCase().includes(kw) ||
      (o.customerName||'').toLowerCase().includes(kw) ||
      (o.customerPhone||'').includes(kw) ||
      (o.delivery&&o.delivery.address||'').toLowerCase().includes(kw) ||
      (o.delivery&&o.delivery.technician||'').toLowerCase().includes(kw)
    );
  }
  orders.sort((a,b) => {
    const aTime = a.delivery.time || a.createdAt;
    const bTime = b.delivery.time || b.createdAt;
    return new Date(bTime) - new Date(aTime);
  });
  const statusMap = {'pending':'待送货','shipped':'送货中','completed':'已送达'};
  const rows = orders.map(o => {
    const d = o.delivery;
    const st = d.status || 'pending';
    const urg = o.urgency === '特急' ? '<span class="text-red-600 font-semibold text-xs">🔴 特急</span>' : o.urgency === '紧急' ? '<span class="text-orange-600 font-semibold text-xs">🟠 紧急</span>' : '';
    const stTag = st === 'completed' ? '<span class="badge bg-green-100 text-green-700">已送达</span>' :
                  st === 'shipped' ? '<span class="badge bg-blue-100 text-blue-700">送货中</span>' :
                  '<span class="badge bg-orange-100 text-orange-700">待送货</span>';
    return '<tr class="border-b hover:bg-slate-50"><td class="px-4 py-3 font-mono text-xs">' + o.orderNo + '</td>' +
      '<td class="px-4 py-3"><div class="font-medium">' + o.customerName + '</div><div class="text-xs text-slate-400">' + (d.phone||o.customerPhone) + '</div></td>' +
      '<td class="px-4 py-3 text-xs">' + (d.address||'-') + '</td>' +
      '<td class="px-4 py-3">' + (d.technician||'-') + '</td>' +
      '<td class="px-4 py-3 text-xs">' + (d.time ? safeDate(d.time) : '-') + '</td>' +
      '<td class="px-4 py-3"><div class="text-xs">' + (d.items||'-') + '</div></td>' +
      '<td class="px-4 py-3">' + stTag + '</td>' +
      '<td class="px-4 py-3">' + urg + '</td>' +
      '<td class="px-4 py-3"><a href="/delivery/'+o.id+'" class="text-blue-600 text-xs hover:underline">详情</a></td></tr>';
  }).join('') || '<tr><td colspan="9" class="px-4 py-12 text-center text-slate-400">暂无送货记录</td></tr>';

  // 统计
  const pendingCount = orders.filter(o => o.delivery && (o.delivery.status||'pending') === 'pending').length;
  const shippedCount = orders.filter(o => o.delivery && o.delivery.status === 'shipped').length;
  const doneCount = orders.filter(o => o.delivery && o.delivery.status === 'completed').length;

  res.send(html('送货管理', `
  <div class="max-w-7xl mx-auto">
    <div class="flex justify-between items-center mb-6"><div><h1 class="text-2xl font-bold">送货管理</h1><p class="text-sm text-slate-500 mt-1">共 ${orders.length} 条送货记录${kw?'，搜索到 '+orders.length+' 条':''}</p></div><div class="flex gap-2"><a href="/api/export/deliveries" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm">导出 Excel</a><a href="/api/export/deliveries-pdf" target="_blank" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">导出 PDF</a><button onclick="showNewForm()" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">+ 新增送货单</button></div></div>
    <!-- 搜索与筛选 -->
    <div class="bg-white rounded-xl border p-4 mb-4">
      <form method="GET" class="flex gap-3 items-center flex-wrap">
        <input type="text" name="keyword" value="${req.query.keyword||''}" placeholder="搜索单号/客户/电话/地址/师傅..." class="border rounded-lg px-3 py-2 text-sm min-w-[200px]">
        <button type="submit" class="px-4 py-2 bg-slate-700 text-white rounded-lg text-sm">搜索</button>
        ${kw?'<a href="/deliveries" class="text-sm text-slate-400 hover:text-slate-600">清除筛选</a>':''}
      </form>
    </div>
    <!-- 新增送货单表单 -->
    <div id="newDeliveryForm" class="hidden bg-white rounded-xl border p-6 mb-6">
      <h2 class="font-semibold mb-4">新增送货单</h2>
      <form method="POST" action="/api/delivery/create" class="grid grid-cols-2 gap-4">
        <div><label class="block text-sm font-medium mb-1">客户姓名 *</label><input type="text" name="customerName" required class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-sm font-medium mb-1">联系电话 *</label><input type="text" name="customerPhone" required class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div class="col-span-2"><label class="block text-sm font-medium mb-1">送货地址 *</label><input type="text" name="deliveryAddress" required placeholder="详细地址" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-sm font-medium mb-1">送货师傅</label><select name="deliveryTech" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="">选择师傅</option>${data.technicians.map(t=>'<option value="'+t.name+'">'+t.name+'</option>').join('')}</select></div>
        <div><label class="block text-sm font-medium mb-1">紧急程度</label><select name="urgency" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="普通">普通</option><option value="紧急">紧急</option><option value="特急">特急</option></select></div>
        <div><label class="block text-sm font-medium mb-1">送货时间</label><input type="datetime-local" name="deliveryTime" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div class="col-span-2"><label class="block text-sm font-medium mb-1">货物清单</label><div id="delItemListNew"></div><button type="button" onclick="addDelItemNew()" class="mt-2 text-xs text-blue-600 hover:text-blue-500">+ 添加物品</button><input type="hidden" name="deliveryItems" id="deliveryItemsInputNew" value=""></div>
        <div class="col-span-2"><label class="block text-sm font-medium mb-1">备注</label><input type="text" name="deliveryNote" placeholder="注意事项" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div class="col-span-2 bg-slate-50 -mx-6 -mb-6 px-6 py-4 border-t"><h3 class="text-sm font-semibold mb-3 text-slate-700">支付信息</h3><div class="grid grid-cols-2 gap-4">
          <div><label class="block text-xs text-slate-500 mb-1">客户类型</label><select name="customerType" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="个人客户">个人客户</option><option value="公司客户">公司客户</option></select></div>
          <div><label class="block text-xs text-slate-500 mb-1">是否支付</label><select name="paid" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="0">未支付</option><option value="1">已支付</option></select></div>
          <div><label class="block text-xs text-slate-500 mb-1">支付方式</label><select name="payment" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="">请选择</option><option value="现金">现金</option><option value="微信">微信</option><option value="支付宝">支付宝</option><option value="银行卡">银行卡</option><option value="月结">月结</option><option value="对公">对公</option></select></div>
          <div><label class="block text-xs text-slate-500 mb-1">结算方式</label><select name="settlement" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="现结">现结</option><option value="月结">月结</option>
          <option value="赊账">赊账</option>
          <option value="对公转账">对公转账</option></select></div>
        </div></div>
        <div class="col-span-2 flex gap-2"><button type="submit" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">创建送货单</button><button type="button" onclick="hideNewForm()" class="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-sm">取消</button></div>
      </form>
    </div>
    <div class="grid grid-cols-3 gap-4 mb-6">
      <div class="bg-white rounded-xl border p-5"><p class="text-xs text-slate-500">待送货</p><p class="text-2xl font-bold text-orange-500 mt-1">${pendingCount}</p></div>
      <div class="bg-white rounded-xl border p-5"><p class="text-xs text-slate-500">送货中</p><p class="text-2xl font-bold text-blue-500 mt-1">${shippedCount}</p></div>
      <div class="bg-white rounded-xl border p-5"><p class="text-xs text-slate-500">已送达</p><p class="text-2xl font-bold text-green-500 mt-1">${doneCount}</p></div>
    </div>
    <div class="data-table overflow-x-auto">
      <table class="w-full text-sm"><thead><tr><th>工单号</th><th>客户/电话</th><th>送货地址</th><th>送货师傅</th><th>送货时间</th><th>货物清单</th><th>状态</th><th>紧急</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table>
    </div>
  </div>
  <script>function syncDelItemsNew(){
  var items=[];
  var rows=document.querySelectorAll('#delItemListNew > div.space-y-2 > div');
  if(!rows.length)rows=document.querySelectorAll('#delItemListNew > div');
  rows.forEach(function(row){
    if(row.tagName!=='DIV'||!row.querySelectorAll)return;
    var inputs=row.querySelectorAll('input');
    if(inputs.length>=3){
      var name=inputs[0].value.trim();
      if(name) items.push(name+'|'+(inputs[1].value||'1')+'|'+(inputs[2].value||''));
    }
  });
  var inp=document.getElementById('deliveryItemsInputNew');
  if(inp)inp.value=items.join('\\n');
}
function addDelItemNew(){
  var list=document.getElementById('delItemListNew');
  var container=list.querySelector('.space-y-2');
  if(!container){list.innerHTML='<div class="space-y-2"></div>';container=list.firstElementChild;}
  var div=document.createElement('div');
  div.className='flex gap-2 items-center';
  div.innerHTML='<input type="text" placeholder="物品名称" class="flex-1 border rounded px-2 py-1.5 text-sm" onchange="syncDelItemsNew()"><input type="number" value="1" min="1" placeholder="数量" class="w-16 border rounded px-2 py-1.5 text-sm text-center" onchange="syncDelItemsNew()"><input type="number" value="" min="0" step="0.01" placeholder="价格" class="w-24 border rounded px-2 py-1.5 text-sm text-right" onchange="syncDelItemsNew()"><button type="button" onclick="this.parentElement.remove();syncDelItemsNew()" class="text-red-400 hover:text-red-600 text-xs px-1">x</button>';
  container.appendChild(div);
  syncDelItemsNew();
}
function syncDelItemsEdit(){
  var items=[];
  var rows=document.querySelectorAll('#delItemListEdit > div.space-y-2 > div');
  if(!rows.length)rows=document.querySelectorAll('#delItemListEdit > div');
  rows.forEach(function(row){
    if(row.tagName!=='DIV'||!row.querySelectorAll)return;
    var inputs=row.querySelectorAll('input');
    if(inputs.length>=3){
      var name=inputs[0].value.trim();
      if(name) items.push(name+'|'+(inputs[1].value||'1')+'|'+(inputs[2].value||''));
    }
  });
  var inp=document.getElementById('deliveryItemsInputEdit');
  if(inp)inp.value=items.join('\\n');
}
function addDelItemEdit(){
  var list=document.getElementById('delItemListEdit');
  var container=list.querySelector('.space-y-2');
  if(!container){list.innerHTML='<div class="space-y-2"></div>';container=list.firstElementChild;}
  var div=document.createElement('div');
  div.className='flex gap-2 items-center';
  div.innerHTML='<input type="text" placeholder="物品名称" class="flex-1 border rounded px-2 py-1.5 text-sm" onchange="syncDelItemsEdit()"><input type="number" value="1" min="1" placeholder="数量" class="w-16 border rounded px-2 py-1.5 text-sm text-center" onchange="syncDelItemsEdit()"><input type="number" value="" min="0" step="0.01" placeholder="价格" class="w-24 border rounded px-2 py-1.5 text-sm text-right" onchange="syncDelItemsEdit()"><button type="button" onclick="this.parentElement.remove();syncDelItemsEdit()" class="text-red-400 hover:text-red-600 text-xs px-1">x</button>';
  container.appendChild(div);
  syncDelItemsEdit();
}
function syncDelItemsOrder(){
  var items=[];
  var rows=document.querySelectorAll('#delItemListOrder > div.space-y-2 > div');
  if(!rows.length)rows=document.querySelectorAll('#delItemListOrder > div');
  rows.forEach(function(row){
    if(row.tagName!=='DIV'||!row.querySelectorAll)return;
    var inputs=row.querySelectorAll('input');
    if(inputs.length>=3){
      var name=inputs[0].value.trim();
      if(name) items.push(name+'|'+(inputs[1].value||'1')+'|'+(inputs[2].value||''));
    }
  });
  var inp=document.getElementById('deliveryItemsInputOrder');
  if(inp)inp.value=items.join('\\n');
}
function addDelItemOrder(){
  var list=document.getElementById('delItemListOrder');
  var container=list.querySelector('.space-y-2');
  if(!container){list.innerHTML='<div class="space-y-2"></div>';container=list.firstElementChild;}
  var div=document.createElement('div');
  div.className='flex gap-2 items-center';
  div.innerHTML='<input type="text" placeholder="物品名称" class="flex-1 border rounded px-2 py-1.5 text-sm" onchange="syncDelItemsOrder()"><input type="number" value="1" min="1" placeholder="数量" class="w-16 border rounded px-2 py-1.5 text-sm text-center" onchange="syncDelItemsOrder()"><input type="number" value="" min="0" step="0.01" placeholder="价格" class="w-24 border rounded px-2 py-1.5 text-sm text-right" onchange="syncDelItemsOrder()"><button type="button" onclick="this.parentElement.remove();syncDelItemsOrder()" class="text-red-400 hover:text-red-600 text-xs px-1">x</button>';
  container.appendChild(div);
  syncDelItemsOrder();
}
function showNewForm(){document.getElementById('newDeliveryForm').classList.remove('hidden')}function hideNewForm(){document.getElementById('newDeliveryForm').classList.add('hidden')}</script>`, req.session.user));
});

// ========== 送货单详情 ==========
app.get('/delivery/:id', requireAnyUser, (req, res) => {
  const data = readData();
  const order = (data.deliveries || []).find(o => o.id === req.params.id);
  if (!order) return res.send(html('错误','<div class="text-center py-12"><h2 class="text-xl font-bold">送货单不存在</h2><a href="/deliveries" class="text-blue-600 mt-4 inline-block">返回列表</a></div>', req.session.user));
  const d = order.delivery || {};
  const techOpts = data.technicians.map(t => '<option value="'+t.name+'" '+(d.technician===t.name?'selected':'')+'>'+t.name+'</option>').join('');
  const statusLabel = {pending:'待送货',shipped:'送货中',completed:'已送达'};
  const stLabel = d.status||'pending';
  const stColor = stLabel==='completed'?'bg-green-100 text-green-700':stLabel==='shipped'?'bg-blue-100 text-blue-700':'bg-orange-100 text-orange-700';
  const displayUser = req.session.user || null;
  const isTechUser = !!req.session.techUser;

  function renderDeliveryContent() { return `
  <div class="max-w-4xl mx-auto">
    <!-- 顶部操作栏 -->
    <div class="flex items-center justify-between mb-6">
      <div class="flex items-center gap-4">
        <a href="/deliveries" class="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 hover:border-slate-300 transition no-print">&larr;</a>
        <div>
          <div class="flex items-center gap-3">
            <h1 class="text-xl font-bold text-slate-800">送货单详情</h1>
            <span class="badge ${stColor}">${statusLabel[stLabel]||'待送货'}</span>
          </div>
          <p class="text-sm text-slate-400 mt-0.5">${order.orderNo} · ${safeDate(order.createdAt)}</p>
        </div>
      </div>
      <div class="flex gap-2 no-print">
        ${!isTechUser ? '<a href="/delivery/'+order.id+'/edit" class="btn btn-outline btn-sm"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>编辑</a>' : ''}
        <a href="/delivery/${order.id}/delivery-print" target="_blank" class="btn btn-outline btn-sm text-green-600 border-green-300 hover:bg-green-50"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"/></svg>打印送货单</a>
        <a href="/api/export/delivery/${order.id}/xlsx" class="btn btn-outline btn-sm text-green-600 border-green-300 hover:bg-green-50"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>导出 Excel</a>
        <a href="/api/export/delivery/${order.id}/pdf" target="_blank" class="btn btn-outline btn-sm text-blue-600 border-blue-300 hover:bg-blue-50"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"/></svg>导出 PDF</a>
        ${!isTechUser ? '<a href="/delivery/'+order.id+'/delete" class="btn btn-danger btn-sm" onclick="return confirm(\'确认删除？\')"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>删除</a>' : ''}
      </div>
    </div>

    <!-- 客户与送货信息卡 -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
      <div class="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
        <div class="flex items-center gap-2 mb-4"><div class="w-7 h-7 rounded-lg bg-blue-100 flex items-center justify-center"><svg class="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="M20 8v6m-3-3h6"/></svg></div><h2 class="font-semibold text-slate-800">客户信息</h2></div>
        <div class="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <div class="flex items-center gap-2"><span class="text-slate-400 w-16">客户</span><span class="font-medium text-slate-700">${order.customerName}</span></div>
          <div class="flex items-center gap-2"><span class="text-slate-400 w-16">电话</span><span class="font-medium text-slate-700">${order.customerPhone}</span></div>
          <div style="grid-column:1/-1" class="flex items-start gap-2"><span class="text-slate-400 w-16 flex-shrink-0">地址</span><span class="font-medium text-slate-700">${d.address||'<span class="text-slate-400">未填写</span>'}</span></div>
          <!-- 支付信息 -->
          <div class="flex items-center gap-2"><span class="text-slate-400 w-16">客户类型</span><span class="font-medium text-slate-700">${order.customerType||d.customerType||'个人客户'}</span></div>
          <div class="flex items-center gap-2"><span class="text-slate-400 w-16">支付方式</span><span class="font-medium text-slate-700">${order.payment||d.payment||'未设置'}</span></div>
          <div class="flex items-center gap-2"><span class="text-slate-400 w-16">支付状态</span><span class="font-medium text-slate-700">${(order.paid||d.paid)==='1'?'<span class="text-green-600 font-semibold">✓ 已支付</span>':'<span class="text-orange-600">未支付</span>'}</span></div>
          <div class="flex items-center gap-2"><span class="text-slate-400 w-16">结算方式</span><span class="font-medium text-slate-700">${order.settlement||d.settlement||'现结'}</span></div>
        </div>
        <div class="mt-4 pt-4 border-t border-slate-100">
          <div class="flex items-center gap-2 mb-3"><div class="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center"><svg class="w-4 h-4 text-amber-600" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0"/></svg></div><h2 class="font-semibold text-slate-800">配送信息</h2></div>
          <div class="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div class="flex items-center gap-2"><span class="text-slate-400 w-16">师傅</span><span class="font-medium text-slate-700">${d.technician||'<span class="text-slate-400">未指派</span>'}</span></div>
            <div class="flex items-center gap-2"><span class="text-slate-400 w-16">紧急</span><span class="font-medium text-slate-700">${order.urgency === '特急' ? '<span class="text-red-600 font-semibold">🔴 特急</span>' : order.urgency === '紧急' ? '<span class="text-orange-600 font-semibold">🟠 紧急</span>' : '<span class="text-slate-500">普通</span>'}</span></div>
            <div class="flex items-center gap-2"><span class="text-slate-400 w-16">时间</span><span class="font-medium text-slate-700">${d.time?safeDate(d.time):'<span class="text-slate-400">待定</span>'}</span></div>
          </div>
        </div>
      </div>
      <div class="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-center items-center">
        <div class="text-4xl mb-2">${stLabel==='completed'?'✅':stLabel==='shipped'?'🚚':'📦'}</div>
        <div class="text-lg font-bold ${stLabel==='completed'?'text-green-600':stLabel==='shipped'?'text-blue-600':'text-orange-600'}">${statusLabel[stLabel]||'待送货'}</div>
        <div class="text-xs text-slate-400 mt-1">${stLabel==='completed'?'已送达客户':stLabel==='shipped'?'配送进行中':'等待安排配送'}</div>
        ${stLabel !== 'completed' ? '<form method="POST" action="/delivery/'+order.id+'/update-status" class="mt-4 w-full"><input type="hidden" name="status" value="completed"><button type="submit" class="w-full py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm font-medium transition">标记已送达</button></form>' : ''}
      </div>
    </div>

    <!-- 货物清单 -->
    <div class="bg-white rounded-xl border border-slate-200 p-5 mb-6">
      <div class="flex items-center gap-2 mb-4"><div class="w-7 h-7 rounded-lg bg-purple-100 flex items-center justify-center"><svg class="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg></div><h2 class="font-semibold text-slate-800">货物清单</h2></div>
      ${d.items ? (function(){
        var lines = d.items.split('\\\\n').filter(function(l){return l.trim()});
        if (lines.length === 0) return '<div class="text-sm text-slate-400 text-center py-6">无货物清单</div>';
        var totalPrice = 0;
        var itemRows = lines.map(function(line, i){
          var parts = line.split('|');
          var name = parts[0] || line.trim();
          var qty = parseFloat(parts[1]) || 1;
          var price = parseFloat(parts[2]) || 0;
          totalPrice += qty * price;
          return '<tr class="border-b border-slate-50 hover:bg-slate-50"><td class="px-4 py-3 text-xs text-slate-400 w-8 text-center">'+(i+1)+'</td><td class="px-4 py-3 text-sm text-slate-700">'+name+'</td><td class="px-4 py-3 text-sm text-slate-600 text-center">'+qty+'</td><td class="px-4 py-3 text-sm text-right text-slate-700">'+(price?'¥'+price.toFixed(2):'-')+'</td></tr>';
        }).join('');
        var totalRow = totalPrice > 0 ? '<tr class="bg-slate-50 font-semibold"><td colspan="2" class="px-4 py-3 text-sm text-right text-slate-700">合计</td><td class="px-4 py-3 text-sm text-center text-slate-700">'+(lines.reduce(function(s,l){var p=l.split('|');return s+(parseFloat(p[1])||1);},0))+'</td><td class="px-4 py-3 text-sm text-right text-blue-600 font-bold">¥'+totalPrice.toFixed(2)+'</td></tr>' : '';
        return '<table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-2.5 font-medium text-xs w-8 text-center">#</th><th class="px-4 py-2.5 font-medium text-xs">货物名称</th><th class="px-4 py-2.5 font-medium text-xs text-center w-20">数量</th><th class="px-4 py-2.5 font-medium text-xs text-right w-24">价格</th></tr></thead><tbody>'+itemRows+totalRow+'</tbody></table>';
      })() : '<div class="text-sm text-slate-400 text-center py-6">无货物清单</div>'}
    </div>

    <!-- 备注与修改 -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      <div class="bg-white rounded-xl border border-slate-200 p-5">
        <div class="flex items-center gap-2 mb-3"><div class="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center"><svg class="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z"/></svg></div><h2 class="font-semibold text-slate-800">备注</h2></div>
        <p class="text-sm text-slate-600 whitespace-pre-wrap">${d.note||order.notes||'<span class="text-slate-400">无备注</span>'}</p>
      </div>
      ${!isTechUser ? `
      <div class="bg-white rounded-xl border border-slate-200 p-5">
        <div class="flex items-center gap-2 mb-3"><div class="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center"><svg class="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 6v6m0 0v6m0-6h6m-6 0H6"/></svg></div><h2 class="font-semibold text-slate-800">快捷操作</h2></div>
        <div class="flex flex-wrap gap-2">
          <a href="/delivery/${order.id}/edit" class="px-3 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-600 hover:bg-slate-50 transition">修改送货信息</a>
          <button onclick="document.getElementById('statusForm').classList.toggle('hidden')" class="px-3 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-600 hover:bg-slate-50 transition">更新状态</button>
        </div>
        <form id="statusForm" method="POST" action="/delivery/${order.id}/update-status" class="hidden mt-3 flex gap-2">
          <select name="status" class="border rounded px-2 py-1.5 text-xs">
            <option value="pending" ${stLabel==='pending'?'selected':''}>待送货</option>
            <option value="shipped" ${stLabel==='shipped'?'selected':''}>送货中</option>
            <option value="completed" ${stLabel==='completed'?'selected':''}>已送达</option>
          </select>
          <button type="submit" class="px-3 py-1.5 bg-blue-600 text-white rounded text-xs">确定</button>
        </form>
      </div>
      ` : `
      <div class="bg-white rounded-xl border border-slate-200 p-5">
        <div class="flex items-center gap-2 mb-3"><div class="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center"><svg class="w-4 h-4 text-amber-600" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 6v6m0 0v6m0-6h6m-6 0H6"/></svg></div><h2 class="font-semibold text-slate-800">师傅操作</h2></div>
        <div class="space-y-3">
          <div><label class="block text-xs text-slate-500 mb-1">当前师傅</label><div class="text-sm font-medium">${d.technician||'<span class="text-slate-400">未指派</span>'}</div></div>
          <form method="POST" action="/delivery/${order.id}/update" class="space-y-2">
            <div><label class="block text-xs text-slate-500 mb-1">修改送货时间</label><input type="datetime-local" name="deliveryTime" value="${d.time?new Date(d.time).toISOString().slice(0,16):''}" class="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"></div>
            <button type="submit" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">保存时间</button>
          </form>
          <div class="border-t pt-2">
            <form method="POST" action="/delivery/${order.id}/update" class="space-y-2">
              <div><label class="block text-xs text-slate-500 mb-1">转单给其他师傅</label><select name="deliveryTech" class="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"><option value="">选择师傅</option>${data.technicians.map(t => '<option value="'+t.name+'" '+(t.name===d.technician?'selected':'')+'>'+t.name+'</option>').join('')}</select></div>
              <button type="submit" class="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-white rounded-lg text-sm">转单</button>
            </form>
          </div>
        </div>
      </div>
      `}
    </div>

    ${!isTechUser ? `
    <!-- 修改送货信息表单 -->
    <div class="bg-white rounded-xl border border-slate-200 p-5 mb-6">
      <div class="flex items-center gap-2 mb-4"><div class="w-7 h-7 rounded-lg bg-blue-100 flex items-center justify-center"><svg class="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg></div><h2 class="font-semibold text-slate-800">修改送货信息</h2></div>
      <form method="POST" action="/delivery/${order.id}/update" class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div><label class="block text-xs text-slate-500 mb-1">送货师傅</label><select name="deliveryTech" class="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"><option value="">请选择师傅</option>${techOpts}</select></div>
        <div><label class="block text-xs text-slate-500 mb-1">紧急程度</label><select name="urgency" class="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"><option value="普通" ${order.urgency==='普通'?'selected':''}>普通</option><option value="紧急" ${order.urgency==='紧急'?'selected':''}>紧急</option><option value="特急" ${order.urgency==='特急'?'selected':''}>特急</option></select></div>
        <div><label class="block text-xs text-slate-500 mb-1">送货时间</label><input type="datetime-local" name="deliveryTime" value="${d.time?new Date(d.time).toISOString().slice(0,16):''}" class="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"></div>
        <div style="grid-column:1/-1"><label class="block text-xs text-slate-500 mb-1">送货地址</label><input type="text" name="deliveryAddress" value="${d.address||''}" class="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition" placeholder="详细地址"></div>
        <div><label class="block text-xs text-slate-500 mb-1">联系电话</label><input type="text" name="deliveryPhone" value="${d.phone||order.customerPhone}" class="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"></div>
        <div><label class="block text-xs text-slate-500 mb-1">送货提醒时间</label><input type="datetime-local" name="deliveryRemindAt" value="${d.remindAt?new Date(d.remindAt).toISOString().slice(0,16):''}" class="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"></div>
        <div style="grid-column:1/-1"><label class="block text-xs text-slate-500 mb-1">货物清单</label><div id="delItemList">${renderItems(d.items||"")}</div><button type="button" onclick="addDelItem()" class="mt-2 text-xs text-blue-600 hover:text-blue-500">+ 添加物品</button><input type="hidden" name="deliveryItems" id="deliveryItemsInput" value="${(d.items||'').replace(/"/g,'&quot;')}"></div>
        <div style="grid-column:1/-1"><label class="block text-xs text-slate-500 mb-1">备注</label><input type="text" name="deliveryNote" value="${d.note||''}" class="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition" placeholder="注意事项"></div>
        <div style="grid-column:1/-1"><button type="submit" class="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition">保存修改</button></div>
      </form>` : ''}  </div>
  </div>
  <script>
function renderItems(data){
  if(!data||data.trim()==='')return'<div class="text-xs text-slate-400 py-2">暂无物品，点击下方添加</div>';
  var lines=data.split('\\n').filter(function(l){return l.trim()});
  var html='<div class="space-y-2">';
  for(var i=0;i<lines.length;i++){
    var parts=lines[i].split('|');
    var name=parts[0]||'',qty=parts[1]||'1',price=parts[2]||'';
    html+='<div class="flex gap-2 items-center"><input type="text" value="'+name.replace(/"/g,'&quot;')+'" placeholder="物品名称" class="flex-1 border rounded px-2 py-1.5 text-sm" onchange="syncDelItems()"><input type="number" value="'+qty+'" min="1" placeholder="数量" class="w-16 border rounded px-2 py-1.5 text-sm text-center" onchange="syncDelItems()"><input type="number" value="'+price+'" min="0" step="0.01" placeholder="价格" class="w-24 border rounded px-2 py-1.5 text-sm text-right" onchange="syncDelItems()"><button type="button" onclick="this.parentElement.remove();syncDelItems()" class="text-red-400 hover:text-red-600 text-xs px-1">x</button></div>';
  }
  return html+'</div>';
}
function syncDelItems(){
  var items=[];
  var rows=document.querySelectorAll('#delItemList > div.space-y-2 > div');
  if(!rows.length)rows=document.querySelectorAll('#delItemList > div');
  rows.forEach(function(row){
    if(row.tagName!=='DIV'||!row.querySelectorAll)return;
    var inputs=row.querySelectorAll('input');
    if(inputs.length>=3){
      var name=inputs[0].value.trim();
      if(name) items.push(name+'|'+(inputs[1].value||'1')+'|'+(inputs[2].value||''));
    }
  });
  var inp=document.getElementById('deliveryItemsInput');
  if(inp)inp.value=items.join('\\n');
}
function addDelItem(){
  var list=document.getElementById('delItemList');
  var container=list.querySelector('.space-y-2');
  if(!container){list.innerHTML='<div class="space-y-2"></div>';container=list.firstElementChild;}
  var div=document.createElement('div');
  div.className='flex gap-2 items-center';
  div.innerHTML='<input type="text" placeholder="物品名称" class="flex-1 border rounded px-2 py-1.5 text-sm" onchange="syncDelItems()"><input type="number" value="1" min="1" placeholder="数量" class="w-16 border rounded px-2 py-1.5 text-sm text-center" onchange="syncDelItems()"><input type="number" value="" min="0" step="0.01" placeholder="价格" class="w-24 border rounded px-2 py-1.5 text-sm text-right" onchange="syncDelItems()"><button type="button" onclick="this.parentElement.remove();syncDelItems()" class="text-red-400 hover:text-red-600 text-xs px-1">x</button>';
  container.appendChild(div);
  syncDelItems();
}
function completeDelivery(id){
    if(!confirm('确认标记为已送达？'))return;
    fetch('/api/delivery/complete',{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':getCsrfToken()},body:JSON.stringify({id:id})}).then(function(r){if(r.ok)return r.json();throw new Error('请求失败')}).then(function(d){if(d.ok)location.reload();else alert('操作失败')}).catch(function(e){alert('操作失败:'+e.message)});
  }
  </script>`;
  }
  var content = renderDeliveryContent();
  if (isTechUser) {
    res.send('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>送货单详情</title><script src="'+tailwindSrc+'"></script><style>*{font-family:-apple-system,\'PingFang SC\',\'Microsoft YaHei\',sans-serif}body{background:#f1f5f9}.badge{padding:2px 10px;border-radius:999px;font-size:.75rem;font-weight:600}</style></head><body><div class="max-w-4xl mx-auto p-4"><div class="flex items-center gap-3 mb-4"><a href="/tech/dashboard" class="text-slate-400 hover:text-slate-600">&larr; 返回工作台</a></div>'+content+'</div><script>var lc=1781760264332;setInterval(function(){fetch("/api/orders/voice-check?since="+lc).then(function(r){return r.json()}).then(function(d){if(d.orders&&d.orders.length>0){d.orders.forEach(function(o){if(o.status==="待处理"){try{var u=new SpeechSynthesisUtterance("新工单 "+o.customerName+" "+(o.deviceType||""));u.lang="zh-CN";u.rate=0.85;speechSynthesis.speak(u)}catch(e){}}})}lc=d.serverTime||Date.now()})},30000);</script></body></html>');
  } else {
    res.send(html('送货单详情', content, displayUser));
  }
});

// ========== 送货单打印(新路径) ==========
app.get('/delivery/:id/delivery-print', requireAnyUser, (req, res) => {
  res.redirect('/order/' + req.params.id + '/delivery-print');
});


}; // end module.exports
