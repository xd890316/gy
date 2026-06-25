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

// ========== 订货单管理 ==========
// ========== 订货单管理 ==========

// 订货单列表
app.get('/purchases', requireAuth, (req, res) => {
  const data = readData();
  const kw = (req.query.keyword||'').trim().toLowerCase();
  const stFilter = req.query.status||'';
  let list = (data.purchases||[]).slice().reverse();
  if (kw) list = list.filter(p => p.purchaseNo.toLowerCase().includes(kw) || (p.supplierName||'').toLowerCase().includes(kw) || (p.supplierPhone||'').includes(kw));
  if (stFilter && ['pending','ordered','partial','received','cancelled'].includes(stFilter)) {
    list = list.filter(p => p.status === stFilter);
  }
  const rows = list.map(p => {
    const total = (p.items||[]).reduce((s,i) => s+(i.price||0)*(i.qty||1), 0);
    const received = (p.items||[]).reduce((s,i) => s+(i.received||0), 0);
    const totalQty = (p.items||[]).reduce((s,i) => s+(i.qty||1), 0);
    const stTag = {pending:'bg-orange-100 text-orange-600',ordered:'bg-blue-100 text-blue-600',partial:'bg-yellow-100 text-yellow-700',received:'bg-green-100 text-green-700',cancelled:'bg-red-100 text-red-600'};
    const stLabel = {pending:'待下单',ordered:'已下单',partial:'部分到货',received:'已到货',cancelled:'已取消'};
    const payTag = {unpaid:'',partial:'bg-amber-50 text-amber-600',paid:'bg-green-50 text-green-600'};
    const payLabel = {unpaid:'',partial:'部分付款',paid:'已付款'};
    const payBadge = (p.paymentStatus||'unpaid') !== 'unpaid' ? ' <span class="badge '+payTag[p.paymentStatus]+' text-[10px] px-1.5 py-0.5">'+payLabel[p.paymentStatus]+'</span>' : '';
    return `<tr class="border-b border-slate-50 hover:bg-slate-50"><td class="px-4 py-3 font-mono text-xs">${p.purchaseNo}</td><td class="px-4 py-3"><div class="font-medium">${p.supplierName}</div><div class="text-xs text-slate-400">${p.supplierContact||'-'}</div></td><td class="px-4 py-3 text-xs text-slate-500">${p.title||'-'}</td><td class="px-4 py-3 font-medium">¥${total.toFixed(2)}${payBadge}</td><td class="px-4 py-3"><span class="badge ${stTag[p.status]||stTag.pending}">${stLabel[p.status]||'待下单'}</span></td><td class="px-4 py-3 text-xs text-slate-500">${received}/${totalQty}</td><td class="px-4 py-3 text-xs text-slate-500">${safeDateShort(p.createdAt)}</td><td class="px-4 py-3"><a href="/purchase/${p.id}" class="text-blue-600 text-xs hover:underline">查看</a><a href="#" onclick="dupPurchase('${p.id}')" class="text-green-600 text-xs hover:underline ml-2">复用</a><a href="#" onclick="deletePurchase('${p.id}')" class="text-red-400 hover:text-red-600 text-xs ml-2">删除</a></td></tr>`;
  }).join('') || '<tr><td colspan="8" class="px-4 py-12 text-center text-slate-400">暂无订货单</td></tr>';

  const statuses = [{k:'',l:'全部'},{k:'pending',l:'待下单'},{k:'ordered',l:'已下单'},{k:'partial',l:'部分到货'},{k:'received',l:'已到货'},{k:'cancelled',l:'已取消'}];
  const filterBtns = statuses.map(s => '<a href="/purchases?status='+s.k+(kw?'&keyword='+encodeURIComponent(kw):'')+'" class="px-3 py-1.5 rounded-lg text-xs font-medium transition '+(stFilter===s.k?'bg-blue-600 text-white':'bg-slate-100 text-slate-600 hover:bg-slate-200')+'">'+s.l+'</a>').join('');

  res.send(html('订货管理', `
  <div class="max-w-7xl mx-auto">
    <div class="flex justify-between items-center mb-6"><div><h1 class="text-2xl font-bold">订货管理</h1><p class="text-sm text-slate-500 mt-1">管理配件采购订货单</p></div><div class="flex gap-2"><a href="/api/export/purchases" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm">导出 Excel</a><a href="/api/export/purchases-pdf" target="_blank" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">导出 PDF</a><a href="/purchase/create" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">+ 新建订货单</a></div></div>
    <div class="bg-white rounded-xl border p-4 mb-4"><form class="flex gap-2"><input type="text" name="keyword" value="${req.query.keyword||''}" placeholder="搜索订货单号/供应商名/电话" class="flex-1 border rounded-lg px-3 py-2 text-sm"><button class="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm">搜索</button><a href="/purchases" class="px-4 py-2 bg-slate-50 hover:bg-slate-100 rounded-lg text-sm ${kw||stFilter?'':'hidden'}">清除</a></form></div>
    <div class="flex flex-wrap gap-2 mb-4">${filterBtns}</div>
    <div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-3 text-xs font-medium">订货单号</th><th class="px-4 py-3 text-xs font-medium">供应商</th><th class="px-4 py-3 text-xs font-medium">标题</th><th class="px-4 py-3 text-xs font-medium">总金额</th><th class="px-4 py-3 text-xs font-medium">状态</th><th class="px-4 py-3 text-xs font-medium">到货/总量</th><th class="px-4 py-3 text-xs font-medium">日期</th><th class="px-4 py-3 text-xs font-medium">操作</th></tr></thead><tbody>${rows}</tbody></table></div>
  </div>
  <script>
  function deletePurchase(id){if(!confirm('确认删除此订货单？'))return;fetch('/api/purchase/delete',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'id='+id}).then(function(){location.reload()});}
  function dupPurchase(id){fetch('/api/purchase/duplicate',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'id='+id}).then(function(r){return r.json()}).then(function(d){if(d.id)location.href='/purchase/'+d.id;else alert('复制失败')});}
  </script>`, req.session.user));
});

// 创建订货单页
app.get('/purchase/create', requireAuth, (req, res) => {
  try {
  const data = readData();
  const suppliers = data.suppliers || [];
  const parts = data.parts || [];
  const orders = data.orders || [];
  // 筛选维修中状态的工单
  const activeOrders = orders.filter(o => o.status === '维修中');
  const supOpts = suppliers.map(s => '<option value="'+s.name+'|'+(s.contact||'')+'|'+(s.phone||'')+'">'+s.name+' ('+(s.phone||'无电话')+')</option>').join('');
  const ptOpts = parts.map(p => '<option value="'+p.name+'|'+(p.spec||'')+'|'+p.unitPrice+'|'+(p.unit||'个')+'">'+p.name+(p.spec?' ('+p.spec+')':'')+' - ¥'+p.unitPrice+'/'+(p.unit||'个')+'</option>').join('');
  const ordOpts = activeOrders.map(o => '<option value="'+o.id+'|'+o.customerName+'|'+(o.customerPhone||'')+'|'+(o.deviceType||'')+'">#'+o.orderNo+' - '+o.customerName+(o.deviceType?' ('+o.deviceType+')':'')+'</option>').join('');
  res.send(html('新建订货单', `
  <div class="max-w-5xl mx-auto">
    <div class="flex items-center gap-3 mb-6"><a href="/purchases" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">新建订货单</h1></div></div>
    <form method="POST" action="/api/purchase/create" class="bg-white rounded-xl border p-6 space-y-5">
      <div class="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <div class="flex items-center gap-2 mb-3"><span class="w-2 h-2 rounded-full bg-blue-500"></span><span class="text-sm font-semibold text-blue-700">关联维修工单（可选）</span><span class="text-xs text-blue-400">选择正在维修的工单自动填入客户信息</span></div>
        <select id="orderSelect" class="w-full border rounded-lg px-3 py-2 text-sm" onchange="fillOrder()"><option value="">-- 不关联工单 --</option>${ordOpts}</select>
        <div id="orderInfo" class="mt-2 text-xs text-blue-600 hidden"></div>
        <input type="hidden" name="linkedOrderId" id="linkedOrderId" value="">
        <input type="hidden" name="linkedCustomerName" id="linkedCustomerName" value="">
        <input type="hidden" name="linkedCustomerPhone" id="linkedCustomerPhone" value="">
      </div>
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div><label class="block text-sm font-medium mb-1">供应商 *</label><input type="text" name="supplierName" id="supName" required list="supList" class="w-full border rounded-lg px-3 py-2 text-sm" onchange="selectSup()"><datalist id="supList">${supOpts}</datalist></div>
        <div><label class="block text-sm font-medium mb-1">联系人</label><input type="text" name="supplierContact" id="supContact" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="供应商联系人"></div>
        <div><label class="block text-sm font-medium mb-1">联系电话</label><input type="text" name="supplierPhone" id="supPhone" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="供应商电话"></div>
        <div><label class="block text-sm font-medium mb-1">订货标题</label><input type="text" name="title" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="例: 5月份配件补货"></div>
      </div>
      <div><label class="block text-sm font-medium mb-2">订货项目</label>
        <div class="mb-2 flex gap-2"><select id="partSelect" class="border rounded-lg px-3 py-2 text-sm flex-1" onchange="fillPart()"><option value="">-- 从配件库选择 --</option>${ptOpts}</select><span class="text-xs text-slate-400 self-center">选择配件自动填充</span></div>
        <div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="bg-slate-50"><th class="px-3 py-2 text-left text-xs font-medium w-8">#</th><th class="px-3 py-2 text-left text-xs font-medium">配件名称 *</th><th class="px-3 py-2 text-left text-xs font-medium w-20">规格</th><th class="px-3 py-2 text-center text-xs font-medium w-14">单位</th><th class="px-3 py-2 text-center text-xs font-medium w-20">数量</th><th class="px-3 py-2 text-right text-xs font-medium w-28">单价</th><th class="px-3 py-2 text-right text-xs font-medium w-28">小计</th><th class="px-3 py-2 w-8"></th></tr></thead><tbody id="pchItems"></tbody></table></div>
        <button type="button" onclick="addItem()" class="mt-2 text-xs text-blue-600 hover:text-blue-500">+ 添加项目</button>
      </div>
      <div class="border-t pt-4">
        <div class="flex justify-end gap-6 text-sm"><div>项目数: <span id="itemCount">0</span></div><div>总数量: <span id="totalQty">0</span></div><div class="border-l pl-4 text-right"><div class="text-sm">合计:</div><div class="text-lg font-bold text-blue-600">¥<span id="pchTotal">0.00</span></div></div></div>
      </div>
      <div class="border-t pt-4 grid grid-cols-2 md:grid-cols-4 gap-4">
        <div><label class="block text-sm font-medium mb-1">付款状态</label><select name="paymentStatus" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="unpaid">未付款</option><option value="partial">部分付款</option><option value="paid">已付款</option></select></div>
        <div><label class="block text-sm font-medium mb-1">已付金额 (¥)</label><input type="number" name="paymentAmount" value="0" min="0" step="0.01" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-sm font-medium mb-1">期望到货日期</label><input type="date" name="expectedDate" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-sm font-medium mb-1">备注</label><textarea name="notes" rows="1" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="可选: 付款方式、交货周期等"></textarea></div>
      </div>
      <div class="flex gap-2"><button type="submit" class="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium">创建订货单</button><a href="/purchases" class="px-5 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</a></div>
    </form>
  </div>
  <script>
  function fillOrder(){var v=document.getElementById('orderSelect').value;var info=document.getElementById('orderInfo');if(!v){info.classList.add('hidden');document.getElementById('linkedOrderId').value='';document.getElementById('linkedCustomerName').value='';document.getElementById('linkedCustomerPhone').value='';return;}var p=v.split('|');document.getElementById('linkedOrderId').value=p[0];document.getElementById('linkedCustomerName').value=p[1];document.getElementById('linkedCustomerPhone').value=p[2]||'';info.classList.remove('hidden');info.innerHTML='📌 工单客户: <strong>'+p[1]+'</strong> '+(p[2]?'电话: '+p[2]:'')+(p[3]?' · 设备: '+p[3]:'');}
  function selectSup(){var n=document.getElementById('supName').value;for(var i=0;i<document.getElementById('supList').options.length;i++){var p=document.getElementById('supList').options[i].value.split('|');if(p[0]===n){document.getElementById('supContact').value=p[1]||'';document.getElementById('supPhone').value=p[2]||'';break;}}}
  function fillPart(){var v=document.getElementById('partSelect').value;if(!v)return;var p=v.split('|');addItem(p[0],p[3],1,p[2],p[1]);document.getElementById('partSelect').value='';}
  function addItem(n,u,q,pr,sp){var t=document.getElementById('pchItems');var r=t.insertRow();r.innerHTML='<td class="px-3 py-1 text-xs text-slate-400 text-center">'+(t.rows.length)+'</td><td><input type="text" name="itemName" value="'+(n||'')+'" class="w-full border rounded px-2 py-1.5 text-sm" required></td><td><input type="text" name="itemSpec" value="'+(sp||'')+'" class="w-full border rounded px-2 py-1.5 text-sm" placeholder="规格"></td><td><input type="text" name="itemUnit" value="'+(u||'个')+'" class="w-full border rounded px-2 py-1.5 text-sm text-center"></td><td><input type="number" name="itemQty" value="'+(q||1)+'" min="1" step="1" class="w-full border rounded px-2 py-1.5 text-sm text-center" onchange="calc()"></td><td><input type="number" name="itemPrice" value="'+(pr||'')+'" min="0" step="0.01" class="w-full border rounded px-2 py-1.5 text-sm text-right" onchange="calc()"></td><td class="px-3 py-1 text-right text-sm text-slate-600 subCell">0.00</td><td class="px-1"><button type="button" onclick="this.parentElement.parentElement.remove();calc()" class="text-red-400 text-xs">x</button></td>';calc();}
  function calc(){var sub=0,tq=0;document.querySelectorAll('#pchItems tr').forEach(function(r){var qty=parseFloat(r.querySelector('[name=itemQty]').value)||1;var price=parseFloat(r.querySelector('[name=itemPrice]').value)||0;var line=qty*price;sub+=line;tq+=qty;r.querySelector('.subCell').textContent='¥'+line.toFixed(2)});document.getElementById('itemCount').textContent=document.querySelectorAll('#pchItems tr').length;document.getElementById('totalQty').textContent=tq;document.getElementById('pchTotal').textContent=sub.toFixed(2);}
  addItem();
  document.querySelector('form').onsubmit=function(){var items=[];document.querySelectorAll('#pchItems tr').forEach(function(r){var n=r.querySelector('[name=itemName]').value.trim();if(n)items.push({name:n,spec:r.querySelector('[name=itemSpec]').value||'',unit:r.querySelector('[name=itemUnit]').value||'个',qty:parseInt(r.querySelector('[name=itemQty]').value)||1,price:parseFloat(r.querySelector('[name=itemPrice]').value)||0,received:0})});var inp=document.createElement('input');inp.type='hidden';inp.name='itemsJson';inp.value=JSON.stringify(items);this.appendChild(inp)};
  </script>`, req.session.user));
  } catch(e) { log.error('[订货创建页错误]', e.stack || e.message); res.status(500).send('系统内部错误，请刷新页面重试'); }
});

// 创建订货单 API
app.post('/api/purchase/create', requireAuth, (req, res) => {
  try {
  const data = readData();
  const no = 'DH' + Date.now().toString().slice(-8) + String(Math.floor(Math.random()*100)).toString().padStart(2,'0');
  let items = []; try { items = JSON.parse(req.body.itemsJson || '[]'); } catch(e) {}
  if (items.length===0 && req.body.itemName) {
    var ns=Array.isArray(req.body.itemName)?req.body.itemName:[req.body.itemName];
    for(var i=0;i<ns.length;i++) if(ns[i].trim()) items.push({name:ns[i].trim(),spec:(Array.isArray(req.body.itemSpec)?req.body.itemSpec[i]:req.body.itemSpec)||'',unit:(Array.isArray(req.body.itemUnit)?req.body.itemUnit[i]:req.body.itemUnit)||'个',qty:parseInt((Array.isArray(req.body.itemQty)?req.body.itemQty[i]:req.body.itemQty))||1,price:parseFloat((Array.isArray(req.body.itemPrice)?req.body.itemPrice[i]:req.body.itemPrice))||0,received:0});
  }
  const pch = {id:Date.now().toString(),purchaseNo:no,supplierName:req.body.supplierName||'',supplierContact:req.body.supplierContact||'',supplierPhone:req.body.supplierPhone||'',title:req.body.title||'',items,notes:req.body.notes||'',status:'pending',paymentStatus:req.body.paymentStatus||'unpaid',paymentAmount:parseFloat(req.body.paymentAmount)||0,expectedDate:req.body.expectedDate||'',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),createdBy:req.session.user.name,linkedOrderId:req.body.linkedOrderId||'',linkedCustomerName:req.body.linkedCustomerName||'',linkedCustomerPhone:req.body.linkedCustomerPhone||'',timeline:[{action:'创建订货单',operator:req.session.user.name,time:new Date().toISOString()}]};
  if (!data.purchases) data.purchases = [];
  data.purchases.push(pch); saveData(data);
  logAction(req.session.user.name,'创建订货单','供应商:'+pch.supplierName+' 单号:'+no);
  res.redirect('/purchase/'+pch.id);
  } catch(e) { log.error('[订货创建API错误]', e.stack || e.message); res.status(500).send('系统内部错误，请刷新页面重试'); }
});

// 订货单详情
app.get('/purchase/:id', requireAuth, (req, res) => {
  const data = readData();
  const p = (data.purchases||[]).find(x => x.id === req.params.id);
  if (!p) return res.send(html('错误','<div class="text-center py-12"><h2>订货单不存在</h2><a href="/purchases" class="text-blue-600 mt-4 inline-block">返回列表</a></div>',req.session.user));
  const total = (p.items||[]).reduce((s,i)=>s+(i.price||0)*(i.qty||1),0);
  const totalQty = (p.items||[]).reduce((s,i)=>s+(i.qty||1),0);
  const totalReceived = (p.items||[]).reduce((s,i)=>s+(i.received||0),0);
  const s=data.settings||{}; const sn=s.storeName||'维修管理系统'; const sp=s.storePhone||''; const sa=s.storeAddress||'';
  const stLabel={pending:'待下单',ordered:'已下单',partial:'部分到货',received:'已到货',cancelled:'已取消'};
  const stColor={pending:'bg-orange-100 text-orange-700',ordered:'bg-blue-100 text-blue-700',partial:'bg-yellow-100 text-yellow-700',received:'bg-green-100 text-green-700',cancelled:'bg-red-100 text-red-600'};
  const ir = (p.items||[]).map((it,i)=>'<tr class="border-b"><td class="px-4 py-3 text-xs text-slate-400 text-center w-8">'+(i+1)+'</td><td class="px-4 py-3">'+it.name+'</td><td class="px-4 py-3 text-xs text-slate-500">'+(it.spec||'-')+'</td><td class="px-4 py-3 text-center w-16">'+(it.unit||'个')+'</td><td class="px-4 py-3 text-center w-20">'+it.qty+'</td><td class="px-4 py-3 text-right w-28">¥'+(it.price||0).toFixed(2)+'</td><td class="px-4 py-3 text-right font-medium w-28">¥'+((it.price||0)*(it.qty||1)).toFixed(2)+'</td><td class="px-4 py-3 text-center w-20"><span class="'+(it.received>=it.qty?'text-green-600 font-medium':'text-amber-600')+'">'+(it.received||0)+'/'+it.qty+'</span></td></tr>').join('');
  const tl = (p.timeline||[]).map(t=>'<div class="text-xs text-slate-400 px-3 py-1">'+safeDate(t.time)+' '+t.operator+' '+t.action+'</div>').join('');
  const allDone = p.items && p.items.every(it => (it.received||0) >= (it.qty||1));
  const canReceive = p.status !== 'cancelled' && !allDone;

  res.send(html('订货单 '+p.purchaseNo, `
  <div class="max-w-6xl mx-auto">
    <div class="flex items-center justify-between mb-6 no-print">
      <div class="flex items-center gap-3"><a href="/purchases" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-xl font-bold">订货单 ${p.purchaseNo}</h1><p class="text-xs text-slate-400">${safeDate(p.createdAt)} · ${p.createdBy||""}</p></div></div>
      <div class="flex gap-2 flex-wrap">
        <select onchange="updateStatus(this.value)" class="border rounded-lg px-3 py-1.5 text-sm"><option value="pending" ${p.status==='pending'?'selected':''}>待下单</option><option value="ordered" ${p.status==='ordered'?'selected':''}>已下单</option><option value="partial" ${p.status==='partial'?'selected':''}>部分到货</option><option value="received" ${p.status==='received'?'selected':''}>已到货</option><option value="cancelled" ${p.status==='cancelled'?'selected':''}>已取消</option></select>
        <a href="/purchase/${p.id}/edit" class="px-3 py-1.5 border rounded-lg text-sm hover:bg-slate-50">编辑</a>
        <a href="/purchase/${p.id}/print" target="_blank" class="px-3 py-1.5 border border-green-300 text-green-600 rounded-lg text-sm hover:bg-green-50">打印版</a>
        <a href="/api/export/purchase/${p.id}/xlsx" class="px-3 py-1.5 bg-green-600 text-white rounded-lg text-sm hover:bg-green-500">导出 Excel</a>
        <a href="/api/export/purchase/${p.id}/pdf" target="_blank" class="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500">导出 PDF</a>
        <button onclick="window.print()" class="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm">打印</button>
      </div>
    </div>

    <div class="bg-white rounded-xl border p-6 mb-6 no-print">
      <h3 class="text-sm font-semibold mb-3">到货登记</h3>
      <div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="bg-slate-50"><th class="px-3 py-2 text-left text-xs font-medium">#</th><th class="px-3 py-2 text-left text-xs font-medium">配件名称</th><th class="px-3 py-2 text-center text-xs font-medium w-20">订货数量</th><th class="px-3 py-2 text-center text-xs font-medium w-20">已到货</th><th class="px-3 py-2 text-center text-xs font-medium w-28">本次到货</th></tr></thead><tbody>${(p.items||[]).map((it,i)=>'<tr class="border-b"><td class="px-3 py-2 text-xs text-slate-400 text-center">'+(i+1)+'</td><td class="px-3 py-2">'+it.name+' '+(it.spec?'<span class="text-xs text-slate-400">'+it.spec+'</span>':'')+'</td><td class="px-3 py-2 text-center">'+it.qty+'</td><td class="px-3 py-2 text-center"><span class="'+(it.received>=it.qty?'text-green-600':'text-amber-600')+'">'+(it.received||0)+'</span></td><td class="px-3 py-2 text-center"><input type="number" class="receive-input border rounded px-2 py-1 w-20 text-center text-sm" data-idx="'+i+'" min="0" max="'+(it.qty-(it.received||0))+'" value="0" '+(canReceive?'':'disabled')+'></td></tr>').join('')}</tbody></table></div>
      <div class="mt-3 flex gap-2">${canReceive?'<button onclick="receiveParts()" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm">确认到货</button>':''}      ${allDone && p.status!=='received'?'<span class="px-3 py-1.5 bg-green-100 text-green-700 rounded-lg text-sm">全部已到货</span>':''}</div>
    </div>

    ${p.linkedOrderId?function(){const lo = (data.orders||[]).find(o => o.id === p.linkedOrderId); return lo?'<div class="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6 no-print"><div class="flex items-center gap-2 mb-2"><span class="w-2 h-2 rounded-full bg-blue-500"></span><span class="text-sm font-semibold text-blue-700">关联维修工单</span></div><div class="flex items-center gap-4 text-sm"><span class="text-blue-600">工单号: <a href="/order/'+lo.id+'" class="font-mono hover:underline">#'+lo.orderNo+'</a></span><span class="text-blue-600">客户: '+p.linkedCustomerName+'</span>'+(p.linkedCustomerPhone?'<span class="text-blue-600">电话: '+p.linkedCustomerPhone+'</span>':'')+'</div></div>':'<div class="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6 no-print"><div class="flex items-center gap-2"><span class="w-2 h-2 rounded-full bg-blue-500"></span><span class="text-sm text-blue-600">关联工单: '+p.linkedCustomerName+(p.linkedCustomerPhone?' ('+p.linkedCustomerPhone+')':'')+'</span></div></div>';}():''}

    <div class="bg-white rounded-xl border p-6 md:p-10 mb-6 print-area">
      <div class="text-center mb-8"><h1 class="text-2xl font-bold mb-1">${sn}</h1><p class="text-xs text-slate-400">${sa} ${sp}</p><div class="border-b-2 border-orange-600 w-16 mx-auto my-3"></div><h2 class="text-xl font-semibold text-orange-600">${p.title||'采购订货单'}</h2></div>
      <div class="flex justify-between mb-8 text-sm"><div><p class="font-medium text-slate-700">供应商: ${p.supplierName}</p><p class="text-slate-500">${p.supplierContact?'联系人: '+p.supplierContact+' ':' '}${p.supplierPhone||''}</p></div><div class="text-right text-slate-500"><p>单号: <span class="text-slate-800">${p.purchaseNo}</span></p><p>日期: ${safeDateShort(p.createdAt)}</p><p>状态: <span class="badge ${stColor[p.status]||stColor.pending}">${stLabel[p.status]||'待下单'}</span></p></div></div>

      <table class="w-full text-sm border-t mb-6"><thead><tr class="bg-slate-50"><th class="px-4 py-3 text-left text-xs font-medium text-slate-500 w-8">#</th><th class="px-4 py-3 text-left text-xs font-medium text-slate-500">配件名称</th><th class="px-4 py-3 text-left text-xs font-medium text-slate-500 w-20">规格</th><th class="px-4 py-3 text-center text-xs font-medium text-slate-500 w-16">单位</th><th class="px-4 py-3 text-center text-xs font-medium text-slate-500 w-20">数量</th><th class="px-4 py-3 text-right text-xs font-medium text-slate-500 w-28">单价</th><th class="px-4 py-3 text-right text-xs font-medium text-slate-500 w-28">小计</th></tr></thead><tbody>${ir.replace(/<td class="px-4 py-3 text-center w-20">.*?<\/td>/g,'')}</tbody></table>

      <div class="flex justify-end mb-6"><div class="w-64 space-y-1 text-sm"><div class="flex justify-between"><span class="text-slate-500">合计金额:</span><span class="font-bold text-lg text-orange-600">¥${total.toFixed(2)}</span></div><div class="flex justify-between text-xs text-slate-400"><span>订货数量:</span><span>${totalQty} 件</span></div><div class="flex justify-between text-xs text-slate-400"><span>已到货:</span><span>${totalReceived} 件</span></div>${(p.paymentStatus||'unpaid')!=='unpaid'?'<div class="border-t pt-1 mt-1"><div class="flex justify-between text-xs"><span>付款:</span><span class="'+(p.paymentStatus==='paid'?'text-green-600':'text-amber-600')+'">'+(p.paymentStatus==='paid'?'已付款 ¥'+((p.paymentAmount||0).toFixed(2)):'部分付款 ¥'+((p.paymentAmount||0).toFixed(2)))+'</span></div></div>':''}</div></div>

      ${p.notes?'<div class="mb-4 p-4 bg-slate-50 rounded-lg text-sm"><p class="font-medium text-slate-700 mb-1">备注</p><p class="text-slate-600 whitespace-pre-wrap">'+p.notes+'</p></div>':''}

      <div class="mt-8 pt-6 border-t grid grid-cols-2 text-sm text-slate-500"><div><p class="font-medium text-slate-700">制单人</p><p>${p.createdBy||""}</p></div><div class="text-right"><p class="font-medium text-slate-700">供应商确认</p><p>___________________</p></div></div>
    </div>

    <div class="bg-white rounded-xl border p-5 mb-6 no-print"><h3 class="text-sm font-semibold mb-2">操作记录</h3>${tl||'<div class="text-xs text-slate-400">暂无记录</div>'}</div>
  </div>
  <script>
  function updateStatus(v){fetch('/api/purchase/status',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'id=${p.id}&status='+v}).then(function(){location.reload()});}
  function receiveParts(){var r=[];document.querySelectorAll('.receive-input').forEach(function(inp){var v=parseInt(inp.value)||0;if(v>0)r.push({idx:parseInt(inp.dataset.idx),qty:v})});if(r.length===0)return alert('请填写到货数量');fetch('/api/purchase/receive',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'id=${p.id}&items='+encodeURIComponent(JSON.stringify(r))}).then(function(resp){return resp.json()}).then(function(d){if(d.ok)location.reload();else alert(d.error||'到货登记失败')});}
  function updatePayment(s,a){fetch('/api/purchase/payment',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'id=${p.id}&paymentStatus='+s+'&paymentAmount='+a}).then(function(r){return r.json()}).then(function(d){if(d.ok)location.reload();else alert(d.error||'更新失败')});}
  </script>`, req.session.user));
});

// 编辑订货单
app.get('/purchase/:id/edit', requireAuth, (req, res) => {
  const data = readData();
  const p = (data.purchases||[]).find(x => x.id === req.params.id);
  if (!p) return res.redirect('/purchases');
  const sup=data.suppliers||[]; const so=sup.map(s=>'<option value="'+s.name+'|'+(s.contact||'')+'|'+(s.phone||'')+'">'+s.name+' ('+(s.phone||'无电话')+')</option>').join('');
  const ih=(p.items||[]).map((it,i)=>'<tr><td class="px-3 py-1 text-xs text-slate-400 text-center">'+(i+1)+'</td><td><input type="text" name="itemName" value="'+it.name.replace(/"/g,'&quot;')+'" class="w-full border rounded px-2 py-1.5 text-sm" required></td><td><input type="text" name="itemSpec" value="'+(it.spec||'')+'" class="w-full border rounded px-2 py-1.5 text-sm"></td><td><input type="text" name="itemUnit" value="'+(it.unit||'个')+'" class="w-full border rounded px-2 py-1.5 text-sm text-center"></td><td><input type="number" name="itemQty" value="'+it.qty+'" min="1" step="1" class="w-full border rounded px-2 py-1.5 text-sm text-center" onchange="calc()"></td><td><input type="number" name="itemPrice" value="'+(it.price||0)+'" min="0" step="0.01" class="w-full border rounded px-2 py-1.5 text-sm text-right" onchange="calc()"></td><td class="px-3 py-1 text-right text-sm text-slate-600 subCell">¥'+((it.price||0)*(it.qty||1)).toFixed(2)+'</td><td class="px-1"><button type="button" onclick="this.parentElement.parentElement.remove();calc()" class="text-red-400 text-xs">x</button></td></tr>').join('');

  res.send(html('编辑订货单',`
  <div class="max-w-5xl mx-auto"><div class="flex items-center gap-3 mb-6"><a href="/purchase/${p.id}" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">编辑订货单 ${p.purchaseNo}</h1></div></div>
    <form method="POST" action="/api/purchase/update" class="bg-white rounded-xl border p-6 space-y-5"><input type="hidden" name="id" value="${p.id}"><input type="hidden" name="linkedOrderId" value="${p.linkedOrderId||''}"><input type="hidden" name="linkedCustomerName" value="${p.linkedCustomerName||''}"><input type="hidden" name="linkedCustomerPhone" value="${p.linkedCustomerPhone||''}">
      ${p.linkedOrderId?function(){const lo = (data.orders||[]).find(o => o.id === p.linkedOrderId); const loName = lo?'<a href="/order/'+lo.id+'" class="text-blue-600 hover:underline">#'+lo.orderNo+'</a>':p.linkedOrderId; return '<div class="bg-blue-50 border border-blue-200 rounded-xl p-3 text-sm"><span class="text-blue-600">📌 关联维修工单: '+loName+' · 客户: '+p.linkedCustomerName+(p.linkedCustomerPhone?' · 电话: '+p.linkedCustomerPhone:'')+'</span></div>';}():''}
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div><label class="block text-sm font-medium mb-1">供应商 *</label><input type="text" name="supplierName" value="${p.supplierName}" required list="supEdit" class="w-full border rounded-lg px-3 py-2 text-sm" onchange="se()"><datalist id="supEdit">${so}</datalist></div>
        <div><label class="block text-sm font-medium mb-1">联系人</label><input type="text" name="supplierContact" id="scE" value="${p.supplierContact||''}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-sm font-medium mb-1">联系电话</label><input type="text" name="supplierPhone" id="spE" value="${p.supplierPhone||''}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-sm font-medium mb-1">标题</label><input type="text" name="title" value="${p.title||''}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
      </div>
      <div><label class="block text-sm font-medium mb-2">订货项目</label><div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="bg-slate-50"><th class="px-3 py-2 text-left text-xs font-medium">#</th><th class="px-3 py-2 text-left text-xs font-medium">配件</th><th class="px-3 py-2 text-left text-xs font-medium w-20">规格</th><th class="px-3 py-2 text-center text-xs font-medium w-14">单位</th><th class="px-3 py-2 text-center text-xs font-medium w-20">数量</th><th class="px-3 py-2 text-right text-xs font-medium w-28">单价</th><th class="px-3 py-2 text-right text-xs font-medium w-28">小计</th><th class="px-3 py-2 w-8"></th></tr></thead><tbody id="pie">${ih}</tbody></table></div>
      <button type="button" onclick="ae()" class="mt-2 text-xs text-blue-600 hover:text-blue-500">+ 添加项目</button></div>
      <div class="border-t pt-4"><div class="flex justify-end gap-4 text-sm"><div>项目数: <span id="icE">0</span></div><div>总数量: <span id="tqE">0</span></div><div class="border-l pl-3 text-right"><div class="text-sm">合计:</div><div class="text-lg font-bold text-orange-600">¥<span id="ptE">0.00</span></div></div></div></div>
      <div class="border-t pt-4 grid grid-cols-3 gap-4">
        <div><label class="block text-sm font-medium mb-1">付款状态</label><select name="paymentStatus" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="unpaid" ${(p.paymentStatus||'unpaid')==='unpaid'?'selected':''}>未付款</option><option value="partial" ${p.paymentStatus==='partial'?'selected':''}>部分付款</option><option value="paid" ${p.paymentStatus==='paid'?'selected':''}>已付款</option></select></div>
        <div><label class="block text-sm font-medium mb-1">已付金额 (¥)</label><input type="number" name="paymentAmount" value="${p.paymentAmount||0}" min="0" step="0.01" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-sm font-medium mb-1">期望到货日期</label><input type="date" name="expectedDate" value="${p.expectedDate||''}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
      </div>
      <div><label class="block text-sm font-medium mb-1">备注</label><textarea name="notes" rows="2" class="w-full border rounded-lg px-3 py-2 text-sm">${p.notes||''}</textarea></div>
      <div class="flex gap-2"><button type="submit" class="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium">保存修改</button><a href="/purchase/${p.id}" class="px-5 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</a></div>
    </form></div>
  <script>
  function se(){var n=document.querySelector('[name=supplierName]').value;for(var i=0;i<document.getElementById('supEdit').options.length;i++){var p=document.getElementById('supEdit').options[i].value.split('|');if(p[0]===n){document.getElementById('scE').value=p[1]||'';document.getElementById('spE').value=p[2]||'';break}}}
  function calc(){var sub=0,tq=0;document.querySelectorAll('#pie tr').forEach(function(r){var q=parseInt(r.querySelector('[name=itemQty]').value)||1;var p=parseFloat(r.querySelector('[name=itemPrice]').value)||0;var l=q*p;sub+=l;tq+=q;r.querySelector('.subCell').textContent='¥'+l.toFixed(2)});document.getElementById('icE').textContent=document.querySelectorAll('#pie tr').length;document.getElementById('tqE').textContent=tq;document.getElementById('ptE').textContent=sub.toFixed(2);}
  function ae(){var t=document.getElementById('pie');var r=t.insertRow();r.innerHTML='<td class="px-3 py-1 text-xs text-slate-400 text-center">'+(t.rows.length)+'</td><td><input type="text" name="itemName" class="w-full border rounded px-2 py-1.5 text-sm" required></td><td><input type="text" name="itemSpec" class="w-full border rounded px-2 py-1.5 text-sm"></td><td><input type="text" name="itemUnit" value="个" class="w-full border rounded px-2 py-1.5 text-sm text-center"></td><td><input type="number" name="itemQty" value="1" min="1" step="1" class="w-full border rounded px-2 py-1.5 text-sm text-center" onchange="calc()"></td><td><input type="number" name="itemPrice" min="0" step="0.01" class="w-full border rounded px-2 py-1.5 text-sm text-right" onchange="calc()"></td><td class="px-3 py-1 text-right text-sm text-slate-600 subCell">0.00</td><td class="px-1"><button type="button" onclick="this.parentElement.parentElement.remove();calc()" class="text-red-400 text-xs">x</button></td>';calc();}
  setTimeout(calc,100);
  document.querySelector('form').onsubmit=function(){var items=[];document.querySelectorAll('#pie tr').forEach(function(r){var n=r.querySelector('[name=itemName]').value.trim();if(n)items.push({name:n,spec:r.querySelector('[name=itemSpec]').value||'',unit:r.querySelector('[name=itemUnit]').value||'个',qty:parseInt(r.querySelector('[name=itemQty]').value)||1,price:parseFloat(r.querySelector('[name=itemPrice]').value)||0,received:0})});var inp=document.createElement('input');inp.type='hidden';inp.name='itemsJson';inp.value=JSON.stringify(items);this.appendChild(inp)};
  </script>`, req.session.user));
});

// 更新订货单 API
app.post('/api/purchase/update', requireAuth, (req, res) => {
  const data = readData();
  const p = (data.purchases||[]).find(x => x.id === req.body.id);
  if (!p) return res.redirect('/purchases');
  let items = []; try { items = JSON.parse(req.body.itemsJson||'[]'); } catch(e) {}
  if (items.length===0 && req.body.itemName) {
    var ns=Array.isArray(req.body.itemName)?req.body.itemName:[req.body.itemName];
    for(var i=0;i<ns.length;i++) if(ns[i].trim()) items.push({name:ns[i].trim(),spec:(Array.isArray(req.body.itemSpec)?req.body.itemSpec[i]:req.body.itemSpec)||'',unit:(Array.isArray(req.body.itemUnit)?req.body.itemUnit[i]:req.body.itemUnit)||'个',qty:parseInt((Array.isArray(req.body.itemQty)?req.body.itemQty[i]:req.body.itemQty))||1,price:parseFloat((Array.isArray(req.body.itemPrice)?req.body.itemPrice[i]:req.body.itemPrice))||0,received:0});
  }
  Object.assign(p,{supplierName:req.body.supplierName||p.supplierName,supplierContact:req.body.supplierContact||'',supplierPhone:req.body.supplierPhone||'',title:req.body.title||'',items,notes:req.body.notes||'',paymentStatus:req.body.paymentStatus||p.paymentStatus||'unpaid',paymentAmount:parseFloat(req.body.paymentAmount)||p.paymentAmount||0,expectedDate:req.body.expectedDate||p.expectedDate||'',linkedOrderId:req.body.linkedOrderId||p.linkedOrderId||'',linkedCustomerName:req.body.linkedCustomerName||p.linkedCustomerName||'',linkedCustomerPhone:req.body.linkedCustomerPhone||p.linkedCustomerPhone||'',updatedAt:new Date().toISOString()});
  if (!p.timeline) p.timeline = []; p.timeline.push({action:'更新订货单',operator:req.session.user.name,time:new Date().toISOString()});
  saveData(data); logAction(req.session.user.name,'更新订货单',p.purchaseNo);
  res.redirect('/purchase/'+p.id);
});

// 订货单打印版
app.get('/purchase/:id/print', requireAuth, (req, res) => {
  const data = readData();
  const p = (data.purchases||[]).find(x => x.id === req.params.id);
  if (!p) return res.send('订货单不存在');
  const total = (p.items||[]).reduce((s,i)=>s+(i.price||0)*(i.qty||1),0);
  const totalQty = (p.items||[]).reduce((s,i)=>s+(i.qty||1),0);
  const s=data.settings||{}; const sn=s.storeName||'维修管理系统'; const sp=s.storePhone||''; const sa=s.storeAddress||'';
  const stLabel={pending:'待下单',ordered:'已下单',partial:'部分到货',received:'已到货',cancelled:'已取消'};
  const rows = (p.items||[]).map((it,i)=>'<tr><td style="padding:6px 8px;border-bottom:1px solid #ddd;text-align:center">'+(i+1)+'</td><td style="padding:6px 8px;border-bottom:1px solid #ddd">'+it.name+'</td><td style="padding:6px 8px;border-bottom:1px solid #ddd;text-align:center">'+(it.spec||'-')+'</td><td style="padding:6px 8px;border-bottom:1px solid #ddd;text-align:center">'+(it.unit||'个')+'</td><td style="padding:6px 8px;border-bottom:1px solid #ddd;text-align:center">'+it.qty+'</td><td style="padding:6px 8px;border-bottom:1px solid #ddd;text-align:right">¥'+(it.price||0).toFixed(2)+'</td><td style="padding:6px 8px;border-bottom:1px solid #ddd;text-align:right">¥'+((it.price||0)*(it.qty||1)).toFixed(2)+'</td></tr>').join('');

  res.send('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>'+(p.title||'订货单')+' '+p.purchaseNo+'</title><style>body{font-family:\'PingFang SC\',\'Microsoft YaHei\',sans-serif;padding:40px;color:#333;font-size:13px;line-height:1.6}table{width:100%;border-collapse:collapse;margin:20px 0}.hc{text-align:center;margin-bottom:28px}.hc h1{font-size:22px;font-weight:700;margin:0 0 4px}.dv{width:50px;border-bottom:2px solid #ea580c;margin:10px auto}.hc h2{font-size:18px;color:#ea580c;margin:8px 0 0}.if{display:flex;justify-content:space-between;margin:20px 0;font-size:12px}.tt{text-align:right;margin-top:15px;padding-top:10px;border-top:2px solid #ea580c;font-size:13px}.tt .nm{font-size:24px;font-weight:700;color:#ea580c}.ft{display:flex;justify-content:space-between;margin-top:30px;padding-top:15px;border-top:1px dashed #999;font-size:12px;color:#666}.lo{border:1px dashed #93c5fd;background:#eff6ff;padding:8px 12px;border-radius:6px;font-size:11px;color:#2563eb;margin:10px 0}@media print{body{padding:20px}button,.np{display:none!important}}</style></head><body><div class="hc"><h1>'+sn+'</h1><p style="color:#888;font-size:12px;margin:2px 0">'+sa+' '+sp+'</p><div class="dv"></div><h2>'+(p.title||'采购订货单')+'</h2></div><div class="if"><div><b>供应商:</b> '+p.supplierName+'<br>'+(p.supplierContact?'联系人: '+p.supplierContact+'<br>':'')+(p.supplierPhone||'')+'</div><div style="text-align:right"><b>单号:</b> '+p.purchaseNo+'<br><b>日期:</b> '+safeDateShort(p.createdAt)+'<br><b>状态:</b> '+(stLabel[p.status]||'待下单')+'</div></div>'+(p.linkedCustomerName?'<div class="lo">📌 关联工单客户: '+p.linkedCustomerName+(p.linkedCustomerPhone?' · 电话: '+p.linkedCustomerPhone:'')+'</div>':'')+'<table><thead><tr style="background:#f0f2f5"><th style="padding:6px 8px;text-align:left;border-bottom:2px solid #ea580c;font-size:12px">#</th><th style="padding:6px 8px;text-align:left;border-bottom:2px solid #ea580c;font-size:12px">配件名称</th><th style="padding:6px 8px;text-align:center;border-bottom:2px solid #ea580c;font-size:12px">规格</th><th style="padding:6px 8px;text-align:center;border-bottom:2px solid #ea580c;font-size:12px">单位</th><th style="padding:6px 8px;text-align:center;border-bottom:2px solid #ea580c;font-size:12px">数量</th><th style="padding:6px 8px;text-align:right;border-bottom:2px solid #ea580c;font-size:12px">单价</th><th style="padding:6px 8px;text-align:right;border-bottom:2px solid #ea580c;font-size:12px">小计</th></tr></thead><tbody>'+rows+'</tbody></table><div class="tt"><span style="font-weight:600;color:#475569">合计: </span><span class="nm">¥'+total.toFixed(2)+'</span><br><span style="font-size:11px;color:#94a3b8">总数量: '+totalQty+' 件</span></div>'+ (p.notes?'<div style="margin-top:16px;padding:12px;background:#fefce8;border-radius:6px;font-size:12px"><b style="color:#92400e">备注:</b><br><span style="color:#713f12">'+p.notes+'</span></div>':'') +'<div class="ft"><div><b>制单人:</b> '+(p.createdBy||"")+'</div><div><b>供应商确认:</b> ___________________</div></div><div class="np" style="text-align:center;margin-top:20px"><button onclick="window.print()" style="padding:8px 32px;background:#ea580c;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer">打印 / 保存PDF</button></div></body></html>');
});

// 更新订货单状态
app.post('/api/purchase/status', requireAuth, (req, res) => {
  const data = readData();
  const p = (data.purchases||[]).find(x => x.id === req.body.id);
  if (!p) return res.json({error:'不存在'});
  if (p.status === 'cancelled' && req.body.status !== 'cancelled') return res.json({error:'已取消的订货单不能变更状态'});

  const newStatus = req.body.status;
  if (!['pending','ordered','partial','received','cancelled'].includes(newStatus)) return res.json({error:'无效状态'});

  // 状态变更为到货时，自动录入库存
  let autoUpdated = 0;
  if ((newStatus === 'received' || newStatus === 'partial') && p.status !== 'received') {
    const parts = data.parts || [];
    (p.items||[]).forEach((item, idx) => {
      const oldReceived = item.received || 0;
      const remainQty = (item.qty||1) - oldReceived;
      if (remainQty <= 0) return;
      // 标记已到货
      item.received = (item.qty||1);
      // 自动更新库存
      const partName = (item.name||'').trim().toLowerCase();
      const partSpec = (item.spec||'').trim().toLowerCase();
      const matched = parts.filter(pr => {
        const pn = (pr.name||'').trim().toLowerCase();
        if (pn !== partName) return false;
        if (partSpec && pr.spec) return (pr.spec||'').trim().toLowerCase() === partSpec;
        return true;
      });
      matched.forEach(pr => {
        if (!pr.quantity) pr.quantity = 0;
        pr.quantity += remainQty;
        if (!pr.stockLog) pr.stockLog = [];
        pr.stockLog.push({
          type: 'in', quantity: remainQty, balance: pr.quantity,
          remark: '订货到货(自动): '+p.purchaseNo,
          operator: req.session.user.name,
          time: new Date().toISOString()
        });
        autoUpdated++;
      });
      // 门店库存 - 自动到货加入发起门店
      if (remainQty > 0) {
        if (!data.storeParts) data.storeParts = [];
        var si = req.session.user.storeId || req.session.storeId || 'default';
        var sp = data.storeParts.find(function(x) { return x.partName === partName && x.storeId === si; });
        if (sp) sp.quantity = (sp.quantity||0) + remainQty;
        else data.storeParts.push({ partName: partName, spec: partSpec, storeId: si, quantity: remainQty });
      }
    });
  }

  p.status = newStatus;
  p.updatedAt = new Date().toISOString();
  if (!p.timeline) p.timeline = [];
  const note = autoUpdated > 0 ? '已到货，自动更新'+autoUpdated+'项库存' : '状态变更为:'+newStatus;
  p.timeline.push({action:note, operator:req.session.user.name, time:new Date().toISOString()});
  saveData(data);
  logAction(req.session.user.name,'更新订货单状态',p.purchaseNo+' -> '+newStatus+(autoUpdated>0?' 自动入库':''));
  res.json({ok:true, autoUpdated});
});

// 到货登记 API
app.post('/api/purchase/receive', requireAuth, (req, res) => {
  const data = readData();
  const p = (data.purchases||[]).find(x => x.id === req.body.id);
  if (!p) return res.json({error:'订货单不存在'});
  if (p.status === 'cancelled') return res.json({error:'已取消的订货单不能到货'});
  let items = []; try { items = JSON.parse(req.body.items || '[]'); } catch(e) {}
  const parts = data.parts || [];
  const updatedParts = [];
  items.forEach(it => {
    const idx = it.idx;
    if (p.items[idx] !== undefined) {
      const oldReceived = p.items[idx].received || 0;
      const qtyToAdd = Math.min(it.qty, p.items[idx].qty - oldReceived);
      p.items[idx].received = oldReceived + qtyToAdd;
      // 自动更新配件库存：按名称匹配
      if (qtyToAdd > 0) {
        const partName = (p.items[idx].name||'').trim().toLowerCase();
        const partSpec = (p.items[idx].spec||'').trim().toLowerCase();
        const matched = parts.filter(pr => {
          const pn = (pr.name||'').trim().toLowerCase();
          if (pn !== partName) return false;
          if (partSpec && pr.spec) {
            return (pr.spec||'').trim().toLowerCase() === partSpec;
          }
          return true;
        });
        matched.forEach(pr => {
          if (!pr.quantity) pr.quantity = 0;
          pr.quantity += qtyToAdd;
          if (!pr.stockLog) pr.stockLog = [];
          pr.stockLog.push({
            type: 'in', quantity: qtyToAdd, balance: pr.quantity,
            remark: '订货到货: '+p.purchaseNo,
            operator: req.session.user.name,
            time: new Date().toISOString()
          });
          if (!updatedParts.includes(pr.id)) updatedParts.push(pr.id);
        });
        // 门店库存 - 到货自动加入发起门店
        if (qtyToAdd > 0 && !data.storeParts) data.storeParts = [];
        if (qtyToAdd > 0) {
          var si = req.session.user.storeId || req.session.storeId || 'default';
          var sp = data.storeParts.find(function(x) { return x.partName === partName && x.storeId === si; });
          if (sp) sp.quantity = (sp.quantity||0) + qtyToAdd;
          else data.storeParts.push({ partName: partName, spec: partSpec, storeId: si, quantity: qtyToAdd });
        }
      }
    }
  });
  const allDone = p.items.every(it => (it.received||0) >= (it.qty||1));
  const anyReceived = p.items.some(it => (it.received||0) > 0);
  if (allDone) p.status = 'received';
  else if (anyReceived) p.status = 'partial';
  else p.status = 'ordered';
  p.updatedAt = new Date().toISOString();
  if (!p.timeline) p.timeline = [];
  const stockNote = updatedParts.length > 0 ? '，已更新'+updatedParts.length+'项库存' : '';
  p.timeline.push({action:'到货登记'+stockNote, operator:req.session.user.name, time:new Date().toISOString()});
  saveData(data); logAction(req.session.user.name,'订货到货',p.purchaseNo+(updatedParts.length>0?' 已更新库存':''));
  res.json({ok:true});
});

// 更新付款状态 API
app.post('/api/purchase/payment', requireAuth, (req, res) => {
  const data = readData();
  const p = (data.purchases||[]).find(x => x.id === req.body.id);
  if (!p) return res.json({error:'订货单不存在'});
  const validStatus = ['unpaid','partial','paid'];
  if (validStatus.includes(req.body.paymentStatus)) {
    p.paymentStatus = req.body.paymentStatus;
    p.paymentAmount = parseFloat(req.body.paymentAmount) || 0;
    p.updatedAt = new Date().toISOString();
    if (!p.timeline) p.timeline = [];
    const stLabel = {unpaid:'未付款',partial:'部分付款',paid:'已付款'};
    p.timeline.push({action:'付款状态:'+stLabel[req.body.paymentStatus]+' 金额:¥'+(p.paymentAmount).toFixed(2), operator:req.session.user.name, time:new Date().toISOString()});
    saveData(data); logAction(req.session.user.name,'更新付款状态',p.purchaseNo+' -> '+stLabel[req.body.paymentStatus]);
  }
  res.json({ok:true});
});

// 删除订货单
app.post('/api/purchase/delete', requireAuth, (req, res) => {
  const data = readData();
  if (!data.purchases) data.purchases = [];
  const p = data.purchases.find(x => x.id === req.body.id);
  if (p) moveToTrash('purchase', p, req.session.user);
  data.purchases = data.purchases.filter(p => p.id !== req.body.id);
  saveData(data); res.json({ok:true, message:'已移至回收站'});
});

// 复制订货单
app.post('/api/purchase/duplicate', requireAuth, (req, res) => {
  const data = readData();
  const src = (data.purchases||[]).find(x => x.id === req.body.id);
  if (!src) return res.json({error:'不存在'});
  const no = 'DH' + Date.now().toString().slice(-8) + String(Math.floor(Math.random()*100)).toString().padStart(2,'0');
  const copy = JSON.parse(JSON.stringify(src));
  copy.id = Date.now().toString(); copy.purchaseNo = no; copy.status = 'pending';
  copy.createdAt = new Date().toISOString(); copy.updatedAt = new Date().toISOString();
  copy.items = (copy.items||[]).map(it => ({...it, received:0}));
  copy.timeline = [{action:'从 '+src.purchaseNo+' 复制创建', operator:req.session.user.name, time:new Date().toISOString()}];
  if (!data.purchases) data.purchases = [];
  data.purchases.push(copy); saveData(data);
  res.json({id:copy.id});
});





}; // end module.exports
