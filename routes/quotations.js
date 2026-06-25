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

// ========== 报价单功能 ==========
// ========== 报价单功能 ==========
// 报价单数据模型: { id, quotationNo, customerName, customerPhone, customerAddress, title, items:[{name,unit,qty,price}],
//   discount:{type:'percent',value:0}, taxRate:0, notes, terms, validDays:7,
//   status:'draft'|'sent'|'confirmed'|'expired', createdAt, updatedAt, createdBy, timeline[] }

// 报价单列表
app.get('/quotations', requireAuth, (req, res) => {
  const data = readData();
  const kw = (req.query.keyword||'').trim().toLowerCase();
  let list = (data.quotations||[]).slice().reverse();
  if (kw) list = list.filter(q => q.quotationNo.toLowerCase().includes(kw) || (q.customerName||'').toLowerCase().includes(kw) || (q.customerPhone||'').includes(kw));
  const rows = list.map(q => {
    const sub = (q.items||[]).reduce((s,i) => s+(i.price||0)*(i.qty||1), 0);
    const disc = q.discount ? (q.discount.type==='percent' ? sub*q.discount.value/100 : (q.discount.value||0)) : 0;
    const total = Math.max(0, sub - disc + (sub - disc) * (q.taxRate||0) / 100);
    const stTag = {draft:'bg-slate-100 text-slate-600',sent:'bg-blue-100 text-blue-600',confirmed:'bg-green-100 text-green-700',expired:'bg-red-100 text-red-600'};
    const stLabel = {draft:'草稿',sent:'已发送',confirmed:'已确认',expired:'已过期'};
    return `<tr class="border-b border-slate-50 hover:bg-slate-50"><td class="px-4 py-3 font-mono text-xs">${q.quotationNo}</td><td class="px-4 py-3"><div class="font-medium">${q.customerName}</div><div class="text-xs text-slate-400">${q.customerPhone||''}</div></td><td class="px-4 py-3 text-xs text-slate-500">${q.title||'-'}</td><td class="px-4 py-3 font-medium">¥${total.toFixed(2)}</td><td class="px-4 py-3"><span class="badge ${stTag[q.status]||stTag.draft}">${stLabel[q.status]||'草稿'}</span></td><td class="px-4 py-3 text-xs text-slate-500">${safeDateShort(q.createdAt)}</td><td class="px-4 py-3"><a href="/quotation/${q.id}" class="text-blue-600 text-xs hover:underline">查看</a><a href="#" onclick="dupQuotation('${q.id}')" class="text-green-600 text-xs hover:underline ml-2">复用</a><a href="#" onclick="deleteQuotation('${q.id}')" class="text-red-400 hover:text-red-600 text-xs ml-2">删除</a></td></tr>`;
  }).join('') || '<tr><td colspan="7" class="px-4 py-12 text-center text-slate-400">暂无报价单</td></tr>';

  res.send(html('报价单管理', `
  <div class="max-w-7xl mx-auto">
    <div class="flex justify-between items-center mb-6"><div><h1 class="text-2xl font-bold">报价单管理</h1><p class="text-sm text-slate-500 mt-1">创建和管理客户报价单</p></div><div class="flex gap-2"><a href="/api/export/quotations" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm">导出 Excel</a><a href="/api/export/quotations-pdf" target="_blank" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">导出 PDF</a><a href="/quotation/create" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">+ 新建报价单</a></div></div>
    <div class="bg-white rounded-xl border p-4 mb-4"><form class="flex gap-2"><input type="text" name="keyword" value="${req.query.keyword||''}" placeholder="搜索报价单号/客户名/电话" class="flex-1 border rounded-lg px-3 py-2 text-sm"><button class="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm">搜索</button><a href="/quotations" class="px-4 py-2 bg-slate-50 hover:bg-slate-100 rounded-lg text-sm ${kw?'':'hidden'}">清除</a></form></div>
    <div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-3 text-xs font-medium">报价单号</th><th class="px-4 py-3 text-xs font-medium">客户</th><th class="px-4 py-3 text-xs font-medium">标题</th><th class="px-4 py-3 text-xs font-medium">总金额</th><th class="px-4 py-3 text-xs font-medium">状态</th><th class="px-4 py-3 text-xs font-medium">日期</th><th class="px-4 py-3 text-xs font-medium">操作</th></tr></thead><tbody>${rows}</tbody></table></div>
  </div>
  <script>
  function deleteQuotation(id){if(!confirm('确认删除此报价单？'))return;fetch('/api/quotation/delete',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'id='+id}).then(function(){location.reload()});}
  function dupQuotation(id){fetch('/api/quotation/duplicate',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'id='+id}).then(function(r){return r.json()}).then(function(d){if(d.id)location.href='/quotation/'+d.id;else alert('复制失败')});}
  </script>`, req.session.user));
});

// 报价单创建页
app.get('/quotation/create', requireAuth, (req, res) => {
  const data = readData();
  const customers = data.customers || [];
  const custOpts = customers.map(c => '<option value="'+c.name+'|'+c.phone+'|'+(c.address||'')+'">'+c.name+' ('+c.phone+')</option>').join('');
  const now = new Date(); const expDate = new Date(now); expDate.setDate(expDate.getDate()+7);
  res.send(html('新建报价单', `
  <div class="max-w-5xl mx-auto">
    <div class="flex items-center gap-3 mb-6"><a href="/quotations" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">新建报价单</h1></div></div>
    <form method="POST" action="/api/quotation/create" class="bg-white rounded-xl border p-6 space-y-5">
      <div class="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div><label class="block text-sm font-medium mb-1">客户姓名 *</label><input type="text" name="customerName" id="custName" required list="custList" class="w-full border rounded-lg px-3 py-2 text-sm" onchange="selectCust()"><datalist id="custList">${custOpts}</datalist></div>
        <div><label class="block text-sm font-medium mb-1">联系电话</label><input type="text" name="customerPhone" id="custPhone" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-sm font-medium mb-1">客户地址</label><input type="text" name="customerAddress" id="custAddr" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
      </div>
      <div class="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div><label class="block text-sm font-medium mb-1">报价单标题</label><input type="text" name="title" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="例: 台式电脑维修报价"></div>
        <div><label class="block text-sm font-medium mb-1">制单人</label><input type="text" name="createdBy" value="${req.session.user.name}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-sm font-medium mb-1">有效期（天）</label><input type="number" name="validDays" value="7" min="1" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-sm font-medium mb-1">折扣 %</label><input type="number" name="discount" value="0" min="0" max="100" step="0.1" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-sm font-medium mb-1">税率 %</label><input type="number" name="taxRate" value="0" min="0" max="100" step="0.1" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="例: 13"></div>
      </div>
      <div><label class="block text-sm font-medium mb-2">报价项目</label>
        <div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="bg-slate-50"><th class="px-3 py-2 text-left text-xs font-medium w-8">#</th><th class="px-3 py-2 text-left text-xs font-medium">项目名称 *</th><th class="px-3 py-2 text-center text-xs font-medium w-16">单位</th><th class="px-3 py-2 text-center text-xs font-medium w-20">数量</th><th class="px-3 py-2 text-right text-xs font-medium w-28">单价</th><th class="px-3 py-2 text-right text-xs font-medium w-28">小计</th><th class="px-3 py-2 w-8"></th></tr></thead><tbody id="quotaItems"></tbody></table></div>
        <button type="button" onclick="addItem()" class="mt-2 text-xs text-blue-600 hover:text-blue-500">+ 添加项目</button>
      </div>
      <div class="border-t pt-4">
        <div class="flex justify-end gap-6 text-sm"><div>小计: <span id="subTotal">¥0.00</span></div><div>折扣: <span id="discTotal" class="text-orange-600">¥0.00</span></div><div class="border-l pl-4"><div>不含税: <span id="exTaxTotal" class="text-slate-600">¥0.00</span></div><div>税金 (<span id="taxRateDisplay">0</span>%): <span id="taxTotal" class="text-amber-600">¥0.00</span></div></div><div class="border-l pl-4 text-right"><div class="text-sm">合计:</div><div class="text-lg font-bold text-blue-600">¥<span id="quotaTotal">0.00</span></div></div></div>
      </div>
      <div class="grid grid-cols-2 gap-4">
        <div><label class="block text-sm font-medium mb-1">备注</label><textarea name="notes" rows="2" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="可选: 维修说明、保修条款等"></textarea></div>
        <div><label class="block text-sm font-medium mb-1">条款与条件</label><textarea name="terms" rows="2" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="可选: 付款方式、交货周期等">1. 本报价有效期为7天\n2. 付款方式：完工后支付</textarea></div>
      </div>
      <div class="flex gap-2"><button type="submit" class="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium">创建报价单</button><a href="/quotations" class="px-5 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</a></div>
    </form>
  </div>
  <script>
  function selectCust(){var n=document.getElementById('custName').value;for(var i=0;i<document.getElementById('custList').options.length;i++){var p=document.getElementById('custList').options[i].value.split('|');if(p[0]===n){document.getElementById('custPhone').value=p[1]||'';document.getElementById('custAddr').value=p[2]||'';break;}}}
  function addItem(n,q,p,u){var t=document.getElementById('quotaItems');var r=t.insertRow();r.innerHTML='<td class="px-3 py-1 text-xs text-slate-400 text-center">'+(t.rows.length)+'</td><td><input type="text" name="itemName" value="'+(n||'')+'" class="w-full border rounded px-2 py-1.5 text-sm" required></td><td><input type="text" name="itemUnit" value="'+(u||'项')+'" class="w-full border rounded px-2 py-1.5 text-sm text-center"></td><td><input type="number" name="itemQty" value="'+(q||1)+'" min="0.01" step="0.01" class="w-full border rounded px-2 py-1.5 text-sm text-center" onchange="calc()"></td><td><input type="number" name="itemPrice" value="'+(p||'')+'" min="0" step="0.01" class="w-full border rounded px-2 py-1.5 text-sm text-right" onchange="calc()"></td><td class="px-3 py-1 text-right text-sm text-slate-600 subCell">0.00</td><td class="px-1"><button type="button" onclick="this.parentElement.parentElement.remove();calc()" class="text-red-400 text-xs">x</button></td>';calc();}
  function calc(){var sub=0;document.querySelectorAll('#quotaItems tr').forEach(function(r){var qty=parseFloat(r.querySelector('[name=itemQty]').value)||1;var price=parseFloat(r.querySelector('[name=itemPrice]').value)||0;var line=qty*price;sub+=line;r.querySelector('.subCell').textContent='¥'+line.toFixed(2)});var d=parseFloat(document.querySelector('[name=discount]').value)||0;var t=parseFloat(document.querySelector('[name=taxRate]').value)||0;var di=sub*d/100;var tx=(sub-di)*t/100;var tot=sub-di+tx;document.getElementById('subTotal').textContent='¥'+sub.toFixed(2);document.getElementById('discTotal').textContent=(d>0?'-':'')+'¥'+di.toFixed(2);document.getElementById('exTaxTotal').textContent='¥'+(sub-di).toFixed(2);document.getElementById('taxRateDisplay').textContent=t;document.getElementById('taxTotal').textContent='¥'+tx.toFixed(2);document.getElementById('quotaTotal').textContent=Math.max(0,tot).toFixed(2);}
  addItem();document.querySelector('form').onsubmit=function(){var items=[];document.querySelectorAll('#quotaItems tr').forEach(function(r){var n=r.querySelector('[name=itemName]').value.trim();if(n)items.push({name:n,unit:r.querySelector('[name=itemUnit]').value||'项',qty:parseFloat(r.querySelector('[name=itemQty]').value)||1,price:parseFloat(r.querySelector('[name=itemPrice]').value)||0})});var inp=document.createElement('input');inp.type='hidden';inp.name='itemsJson';inp.value=JSON.stringify(items);this.appendChild(inp)};
  </script>`, req.session.user));
});

// 创建报价单 API
app.post('/api/quotation/create', requireAuth, (req, res) => {
  const data = readData();
  const no = 'BJ' + Date.now().toString().slice(-8) + String(Math.floor(Math.random()*100)).toString().padStart(2,'0');
  let items = []; try { items = JSON.parse(req.body.itemsJson || '[]'); } catch(e) {}
  if (items.length===0 && req.body.itemName) {
    var ns=Array.isArray(req.body.itemName)?req.body.itemName:[req.body.itemName];
    for(var i=0;i<ns.length;i++) if(ns[i].trim()) items.push({name:ns[i].trim(),unit:(Array.isArray(req.body.itemUnit)?req.body.itemUnit[i]:req.body.itemUnit)||'项',qty:parseFloat((Array.isArray(req.body.itemQty)?req.body.itemQty[i]:req.body.itemQty))||1,price:parseFloat((Array.isArray(req.body.itemPrice)?req.body.itemPrice[i]:req.body.itemPrice))||0});
  }
  const dv = parseFloat(req.body.discount)||0;
  const qt = {id:Date.now().toString(),quotationNo:no,customerName:req.body.customerName||'',customerPhone:req.body.customerPhone||'',customerAddress:req.body.customerAddress||'',title:req.body.title||'',items,discount:{type:'percent',value:dv},taxRate:parseFloat(req.body.taxRate)||0,notes:req.body.notes||'',terms:req.body.terms||'',validDays:parseInt(req.body.validDays)||7,status:'draft',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),createdBy:req.body.createdBy||req.session.user.name,timeline:[{action:'创建报价单',operator:req.session.user.name,time:new Date().toISOString()}]};
  if (!data.quotations) data.quotations = [];
  data.quotations.push(qt); saveData(data);
  logAction(req.session.user.name,'创建报价单','客户:'+qt.customerName+' 单号:'+no);
  res.redirect('/quotation/'+qt.id);
});

// 报价单详情
app.get('/quotation/:id', requireAuth, (req, res) => {
  const data = readData();
  const q = (data.quotations||[]).find(x => x.id === req.params.id);
  if (!q) return res.send(html('错误','<div class="text-center py-12"><h2>报价单不存在</h2><a href="/quotations" class="text-blue-600 mt-4 inline-block">返回列表</a></div>',req.session.user));
  const sub = (q.items||[]).reduce((s,i)=>s+(i.price||0)*(i.qty||1),0);
  const disc = q.discount?(q.discount.type==='percent'?sub*q.discount.value/100:(q.discount.value||0)):0;
  const taxable = sub-disc; const tax = taxable*(q.taxRate||0)/100; const total = Math.max(0,taxable+tax);
  const s=data.settings||{}; const sn=s.storeName||'维修管理系统'; const sp=s.storePhone||''; const sa=s.storeAddress||'';
  const stLabel={draft:'草稿',sent:'已发送',confirmed:'已确认',expired:'已过期'};
  const stColor={draft:'bg-orange-100 text-orange-700',sent:'bg-blue-100 text-blue-700',confirmed:'bg-green-100 text-green-700',expired:'bg-red-100 text-red-600'};
  const ir = (q.items||[]).map((it,i)=>'<tr class="border-b"><td class="px-4 py-3 text-xs text-slate-400 text-center w-8">'+(i+1)+'</td><td class="px-4 py-3">'+it.name+'</td><td class="px-4 py-3 text-center text-slate-500 w-16">'+(it.unit||'项')+'</td><td class="px-4 py-3 text-center w-20">'+it.qty+'</td><td class="px-4 py-3 text-right w-28">¥'+(it.price||0).toFixed(2)+'</td><td class="px-4 py-3 text-right font-medium w-28">¥'+((it.price||0)*(it.qty||1)).toFixed(2)+'</td></tr>').join('');
  const tl = (q.timeline||[]).map(t=>'<div class="text-xs text-slate-400 px-3 py-1">'+safeDate(t.time)+' '+t.operator+' '+t.action+'</div>').join('');

  res.send(html('报价单 '+q.quotationNo, `
  <div class="max-w-5xl mx-auto">
    <div class="flex items-center justify-between mb-6 no-print">
      <div class="flex items-center gap-3"><a href="/quotations" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-xl font-bold">报价单 ${q.quotationNo}</h1><p class="text-xs text-slate-400">${safeDate(q.createdAt||q.updatedAt)} · ${q.createdBy||""}</p></div></div>
      <div class="flex gap-2 flex-wrap">
        <select onchange="updateStatus(this.value)" class="border rounded-lg px-3 py-1.5 text-sm"><option value="draft" ${q.status==='draft'?'selected':''}>草稿</option><option value="sent" ${q.status==='sent'?'selected':''}>已发送</option><option value="confirmed" ${q.status==='confirmed'?'selected':''}>已确认</option><option value="expired" ${q.status==='expired'?'selected':''}>已过期</option></select>
        <a href="/quotation/${q.id}/edit" class="px-3 py-1.5 border rounded-lg text-sm hover:bg-slate-50">编辑</a>
        <a href="/quotation/${q.id}/print" target="_blank" class="px-3 py-1.5 border border-green-300 text-green-600 rounded-lg text-sm hover:bg-green-50">打印版</a>
        <a href="/api/export/quotation/${q.id}/xlsx" class="px-3 py-1.5 bg-green-600 text-white rounded-lg text-sm hover:bg-green-500">导出 Excel</a>
        <a href="/api/export/quotation/${q.id}/pdf" target="_blank" class="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500">导出 PDF</a>
        <button onclick="window.print()" class="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm">打印</button><span id="receiptDisplay" style="display:none" class="px-3 py-1.5 bg-green-100 text-green-700 rounded-lg text-sm font-mono font-bold"></span>
      </div>
    </div>

    <div class="bg-white rounded-xl border p-6 md:p-10 mb-6 print-area">
      <div class="text-center mb-8"><h1 class="text-2xl font-bold mb-1">${sn}</h1><p class="text-xs text-slate-400">${sa} ${sp}</p><div class="border-b-2 border-blue-600 w-16 mx-auto my-3"></div><h2 class="text-xl font-semibold text-blue-600">${q.title||'报价单'}</h2></div>
      <div class="flex justify-between mb-8 text-sm"><div><p class="font-medium text-slate-700">致: ${q.customerName}</p><p class="text-slate-500">${q.customerPhone||''} ${q.customerAddress||''}</p></div><div class="text-right text-slate-500"><p>单号: <span class="text-slate-800">${q.quotationNo}</span></p><p>日期: ${safeDateShort(q.createdAt||q.updatedAt)}</p><p>有效期至: ${(q.createdAt||q.updatedAt) ? new Date(new Date(q.createdAt||q.updatedAt).getTime()+(q.validDays||7)*86400000).toLocaleDateString('zh-CN') : '—'}</p></div></div>

      <table class="w-full text-sm border-t mb-6"><thead><tr class="bg-slate-50"><th class="px-4 py-3 text-left text-xs font-medium text-slate-500 w-8">#</th><th class="px-4 py-3 text-left text-xs font-medium text-slate-500">项目名称</th><th class="px-4 py-3 text-center text-xs font-medium text-slate-500 w-16">单位</th><th class="px-4 py-3 text-center text-xs font-medium text-slate-500 w-20">数量</th><th class="px-4 py-3 text-right text-xs font-medium text-slate-500 w-28">单价</th><th class="px-4 py-3 text-right text-xs font-medium text-slate-500 w-28">小计</th></tr></thead><tbody>${ir}</tbody></table>

      <div class="flex justify-end mb-6"><div class="w-72 space-y-1 text-sm"><div class="flex justify-between"><span class="text-slate-500">小计:</span><span>¥${sub.toFixed(2)}</span></div>${disc>0?'<div class="flex justify-between text-orange-600"><span>折扣 ('+(q.discount.value)+'%):</span><span>-¥'+disc.toFixed(2)+'</span></div>':''}<div class="border-t pt-1 mt-1"><div class="flex justify-between"><span class="text-slate-500">不含税价:</span><span>¥${taxable.toFixed(2)}</span></div>${(q.taxRate||0)>0?'<div class="flex justify-between text-amber-600"><span>税金 ('+(q.taxRate)+'%):</span><span>¥'+tax.toFixed(2)+'</span></div>':''}</div><div class="flex justify-between text-lg font-bold text-blue-600 border-t-2 pt-2 mt-2"><span>合计:</span><span>¥${total.toFixed(2)}</span></div></div></div>

      ${q.notes?'<div class="mb-4 p-4 bg-slate-50 rounded-lg text-sm"><p class="font-medium text-slate-700 mb-1">备注</p><p class="text-slate-600 whitespace-pre-wrap">'+q.notes+'</p></div>':''}
      ${q.terms?'<div class="mb-6 p-4 bg-blue-50 rounded-lg text-sm"><p class="font-medium text-blue-700 mb-1">条款与条件</p><p class="text-blue-600 whitespace-pre-wrap">'+q.terms+'</p></div>':''}

      <div class="mt-8 pt-6 border-t grid grid-cols-2 text-sm text-slate-500"><div><p class="font-medium text-slate-700">制单人</p><p>${q.createdBy||""}</p></div><div class="text-right"><p class="font-medium text-slate-700">客户确认签字</p><p>___________________</p></div></div>
    </div>

    <div class="bg-white rounded-xl border p-5 mb-6 no-print"><h3 class="text-sm font-semibold mb-2">操作记录</h3>${tl||'<div class="text-xs text-slate-400">暂无记录</div>'}</div>
  </div>
  <script>function updateStatus(v){fetch('/api/quotation/status',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'id=${q.id}&status='+v}).then(function(){location.reload()});}</script>`, req.session.user));
});

// 编辑报价单
app.get('/quotation/:id/edit', requireAuth, (req, res) => {
  const data = readData();
  const q = (data.quotations||[]).find(x => x.id === req.params.id);
  if (!q) return res.redirect('/quotations');
  const cst=data.customers||[]; const co=cst.map(c=>'<option value="'+c.name+'|'+c.phone+'|'+(c.address||'')+'">'+c.name+' ('+c.phone+')</option>').join('');
  const ih=(q.items||[]).map((it,i)=>'<tr><td class="px-3 py-1 text-xs text-slate-400 text-center">'+(i+1)+'</td><td><input type="text" name="itemName" value="'+it.name.replace(/"/g,'&quot;')+'" class="w-full border rounded px-2 py-1.5 text-sm" required></td><td><input type="text" name="itemUnit" value="'+(it.unit||'项')+'" class="w-full border rounded px-2 py-1.5 text-sm text-center"></td><td><input type="number" name="itemQty" value="'+it.qty+'" min="0.01" step="0.01" class="w-full border rounded px-2 py-1.5 text-sm text-center" onchange="calc()"></td><td><input type="number" name="itemPrice" value="'+(it.price||0)+'" min="0" step="0.01" class="w-full border rounded px-2 py-1.5 text-sm text-right" onchange="calc()"></td><td class="px-3 py-1 text-right text-sm text-slate-600 subCell">¥'+((it.price||0)*(it.qty||1)).toFixed(2)+'</td><td class="px-1"><button type="button" onclick="this.parentElement.parentElement.remove();calc()" class="text-red-400 text-xs">x</button></td></tr>').join('');

  res.send(html('编辑报价单',`
  <div class="max-w-5xl mx-auto"><div class="flex items-center gap-3 mb-6"><a href="/quotation/${q.id}" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">编辑报价单 ${q.quotationNo}</h1></div></div>
    <form method="POST" action="/api/quotation/update" class="bg-white rounded-xl border p-6 space-y-5"><input type="hidden" name="id" value="${q.id}">
      <div class="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div><label class="block text-sm font-medium mb-1">客户姓名 *</label><input type="text" name="customerName" value="${q.customerName}" required list="cstEdit" class="w-full border rounded-lg px-3 py-2 text-sm" onchange="sc()"><datalist id="cstEdit">${co}</datalist></div>
        <div><label class="block text-sm font-medium mb-1">联系电话</label><input type="text" name="customerPhone" id="cpE" value="${q.customerPhone||''}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-sm font-medium mb-1">客户地址</label><input type="text" name="customerAddress" id="caE" value="${q.customerAddress||''}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
      </div>
      <div class="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div><label class="block text-sm font-medium mb-1">标题</label><input type="text" name="title" value="${q.title||''}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-sm font-medium mb-1">制单人</label><input type="text" name="createdBy" value="${q.createdBy||''}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-sm font-medium mb-1">有效期(天)</label><input type="number" name="validDays" value="${q.validDays||7}" min="1" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-sm font-medium mb-1">折扣 %</label><input type="number" name="discount" value="${q.discount?q.discount.value:0}" min="0" step="0.1" class="w-full border rounded-lg px-3 py-2 text-sm" onchange="calc()"></div>
        <div><label class="block text-sm font-medium mb-1">税率 %</label><input type="number" name="taxRate" value="${q.taxRate||0}" min="0" step="0.1" class="w-full border rounded-lg px-3 py-2 text-sm" onchange="calc()"></div>
      </div>
      <div><label class="block text-sm font-medium mb-2">报价项目</label><div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="bg-slate-50"><th class="px-3 py-2 text-left text-xs font-medium">#</th><th class="px-3 py-2 text-left text-xs font-medium">项目</th><th class="px-3 py-2 text-center text-xs font-medium w-16">单位</th><th class="px-3 py-2 text-center text-xs font-medium w-20">数量</th><th class="px-3 py-2 text-right text-xs font-medium w-28">单价</th><th class="px-3 py-2 text-right text-xs font-medium w-28">小计</th><th class="px-3 py-2 w-8"></th></tr></thead><tbody id="qie">${ih}</tbody></table></div>
      <button type="button" onclick="ae()" class="mt-2 text-xs text-blue-600 hover:text-blue-500">+ 添加项目</button></div>
      <div class="border-t pt-4"><div class="flex justify-end gap-4 text-sm"><div>小计: <span id="stE">¥0.00</span></div><div>折扣: <span id="dtE" class="text-orange-600">¥0.00</span></div><div class="border-l pl-3">不含税: <span id="exE" class="text-slate-600">¥0.00</span><br>税金: <span id="ttE" class="text-amber-600">¥0.00</span></div><div class="border-l pl-3 text-right"><div class="text-sm">合计:</div><div class="text-lg font-bold text-blue-600">¥<span id="qtE">0.00</span></div></div></div></div>
      <div class="grid grid-cols-2 gap-4"><div><label class="block text-sm font-medium mb-1">备注</label><textarea name="notes" rows="2" class="w-full border rounded-lg px-3 py-2 text-sm">${q.notes||''}</textarea></div><div><label class="block text-sm font-medium mb-1">条款</label><textarea name="terms" rows="2" class="w-full border rounded-lg px-3 py-2 text-sm">${q.terms||''}</textarea></div></div>
      <div class="flex gap-2"><button type="submit" class="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium">保存修改</button><a href="/quotation/${q.id}" class="px-5 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</a></div>
    </form></div>
  <script>
  function sc(){var n=document.querySelector('[name=customerName]').value;for(var i=0;i<document.getElementById('cstEdit').options.length;i++){var p=document.getElementById('cstEdit').options[i].value.split('|');if(p[0]===n){document.getElementById('cpE').value=p[1]||'';document.getElementById('caE').value=p[2]||'';break}}}
  function calc(){var sub=0;document.querySelectorAll('#qie tr').forEach(function(r){var q=parseFloat(r.querySelector('[name=itemQty]').value)||1;var p=parseFloat(r.querySelector('[name=itemPrice]').value)||0;var l=q*p;sub+=l;r.querySelector('.subCell').textContent='¥'+l.toFixed(2)});var d=parseFloat(document.querySelector('[name=discount]').value)||0;var t=parseFloat(document.querySelector('[name=taxRate]').value)||0;var di=sub*d/100;var tx=(sub-di)*t/100;var tot=sub-di+tx;document.getElementById('stE').textContent='¥'+sub.toFixed(2);document.getElementById('dtE').textContent=(d>0?'-':'')+'¥'+di.toFixed(2);document.getElementById('exE').textContent='¥'+(sub-di).toFixed(2);document.getElementById('ttE').textContent='¥'+tx.toFixed(2);document.getElementById('qtE').textContent=Math.max(0,tot).toFixed(2);}
  function ae(){var t=document.getElementById('qie');var r=t.insertRow();r.innerHTML='<td class="px-3 py-1 text-xs text-slate-400 text-center">'+(t.rows.length)+'</td><td><input type="text" name="itemName" class="w-full border rounded px-2 py-1.5 text-sm" required></td><td><input type="text" name="itemUnit" value="项" class="w-full border rounded px-2 py-1.5 text-sm text-center"></td><td><input type="number" name="itemQty" value="1" min="0.01" step="0.01" class="w-full border rounded px-2 py-1.5 text-sm text-center" onchange="calc()"></td><td><input type="number" name="itemPrice" min="0" step="0.01" class="w-full border rounded px-2 py-1.5 text-sm text-right" onchange="calc()"></td><td class="px-3 py-1 text-right text-sm text-slate-600 subCell">0.00</td><td class="px-1"><button type="button" onclick="this.parentElement.parentElement.remove();calc()" class="text-red-400 text-xs">x</button></td>';calc();}
  setTimeout(calc,100);
  document.querySelector('form').onsubmit=function(){var items=[];document.querySelectorAll('#qie tr').forEach(function(r){var n=r.querySelector('[name=itemName]').value.trim();if(n)items.push({name:n,unit:r.querySelector('[name=itemUnit]').value||'项',qty:parseFloat(r.querySelector('[name=itemQty]').value)||1,price:parseFloat(r.querySelector('[name=itemPrice]').value)||0})});var inp=document.createElement('input');inp.type='hidden';inp.name='itemsJson';inp.value=JSON.stringify(items);this.appendChild(inp)};
  </script>`, req.session.user));
});

// 更新报价单 API
app.post('/api/quotation/update', requireAuth, (req, res) => {
  const data = readData();
  const q = (data.quotations||[]).find(x => x.id === req.body.id);
  if (!q) return res.redirect('/quotations');
  let items = []; try { items = JSON.parse(req.body.itemsJson||'[]'); } catch(e) {}
  if (items.length===0 && req.body.itemName) {
    var ns=Array.isArray(req.body.itemName)?req.body.itemName:[req.body.itemName];
    for(var i=0;i<ns.length;i++) if(ns[i].trim()) items.push({name:ns[i].trim(),unit:(Array.isArray(req.body.itemUnit)?req.body.itemUnit[i]:req.body.itemUnit)||'项',qty:parseFloat((Array.isArray(req.body.itemQty)?req.body.itemQty[i]:req.body.itemQty))||1,price:parseFloat((Array.isArray(req.body.itemPrice)?req.body.itemPrice[i]:req.body.itemPrice))||0});
  }
  Object.assign(q,{customerName:req.body.customerName||q.customerName,customerPhone:req.body.customerPhone||'',customerAddress:req.body.customerAddress||'',title:req.body.title||'',createdBy:req.body.createdBy||q.createdBy,items,discount:{type:'percent',value:parseFloat(req.body.discount)||0},taxRate:parseFloat(req.body.taxRate)||0,notes:req.body.notes||'',terms:req.body.terms||'',validDays:parseInt(req.body.validDays)||7,updatedAt:new Date().toISOString()});
  if (!q.timeline) q.timeline = []; q.timeline.push({action:'更新报价单',operator:req.session.user.name,time:new Date().toISOString()});
  saveData(data); logAction(req.session.user.name,'更新报价单',q.quotationNo);
  res.redirect('/quotation/'+q.id);
});

// 报价单打印版
app.get('/quotation/:id/print', requireAuth, (req, res) => {
  const data = readData();
  const q = (data.quotations||[]).find(x => x.id === req.params.id);
  if (!q) return res.send('报价单不存在');
  const sub = (q.items||[]).reduce((s,i)=>s+(i.price||0)*(i.qty||1),0);
  const disc = q.discount?(q.discount.type==='percent'?sub*q.discount.value/100:(q.discount.value||0)):0;
  const taxable = sub-disc; const tax = taxable*(q.taxRate||0)/100; const total = Math.max(0,taxable+tax);
  const s=data.settings||{}; const sn=s.storeName||'维修管理系统'; const sp=s.storePhone||''; const sa=s.storeAddress||'';
  const rows = (q.items||[]).map((it,i)=>'<tr><td style="padding:6px 8px;border-bottom:1px solid #ddd;text-align:center">'+(i+1)+'</td><td style="padding:6px 8px;border-bottom:1px solid #ddd">'+it.name+'</td><td style="padding:6px 8px;border-bottom:1px solid #ddd;text-align:center">'+(it.unit||'项')+'</td><td style="padding:6px 8px;border-bottom:1px solid #ddd;text-align:center">'+it.qty+'</td><td style="padding:6px 8px;border-bottom:1px solid #ddd;text-align:right">¥'+(it.price||0).toFixed(2)+'</td><td style="padding:6px 8px;border-bottom:1px solid #ddd;text-align:right">¥'+((it.price||0)*(it.qty||1)).toFixed(2)+'</td></tr>').join('');

  res.send('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>'+(q.title||'报价单')+' '+q.quotationNo+'</title><style>body{font-family:\'PingFang SC\',\'Microsoft YaHei\',sans-serif;padding:40px;color:#333;font-size:13px;line-height:1.6}table{width:100%;border-collapse:collapse;margin:20px 0}.hc{text-align:center;margin-bottom:28px}.hc h1{font-size:22px;font-weight:700;margin:0 0 4px}.dv{width:50px;border-bottom:2px solid #2563eb;margin:10px auto}.hc h2{font-size:18px;color:#2563eb;margin:8px 0 0}.if{display:flex;justify-content:space-between;margin:20px 0;font-size:12px}.tt{text-align:right;margin-top:15px;padding-top:10px;border-top:2px solid #2563eb;font-size:13px}.tt .nm{font-size:24px;font-weight:700;color:#2563eb}.ft{display:flex;justify-content:space-between;margin-top:30px;padding-top:15px;border-top:1px dashed #999;font-size:12px;color:#666}@media print{body{padding:20px}button,.np{display:none!important}}</style></head><body><div class="hc"><h1>'+sn+'</h1><p style="color:#888;font-size:12px;margin:2px 0">'+sa+' '+sp+'</p><div class="dv"></div><h2>'+(q.title||'报价单')+'</h2></div><div class="if"><div><b>致:</b> '+q.customerName+'<br>'+(q.customerPhone||'')+'<br>'+(q.customerAddress||'')+'</div><div style="text-align:right"><b>单号:</b> '+q.quotationNo+'<br><b>日期:</b> '+safeDateShort(q.createdAt||q.updatedAt)+'<br><b>有效期:</b> '+( (q.createdAt||q.updatedAt) ? new Date(new Date(q.createdAt||q.updatedAt).getTime()+(q.validDays||7)*86400000).toLocaleDateString('zh-CN') : '—')+'</div></div><table><thead><tr style="background:#f0f2f5"><th style="padding:6px 8px;text-align:left;border-bottom:2px solid #2563eb;font-size:12px">#</th><th style="padding:6px 8px;text-align:left;border-bottom:2px solid #2563eb;font-size:12px">项目</th><th style="padding:6px 8px;text-align:center;border-bottom:2px solid #2563eb;font-size:12px">单位</th><th style="padding:6px 8px;text-align:center;border-bottom:2px solid #2563eb;font-size:12px">数量</th><th style="padding:6px 8px;text-align:right;border-bottom:2px solid #2563eb;font-size:12px">单价</th><th style="padding:6px 8px;text-align:right;border-bottom:2px solid #2563eb;font-size:12px">小计</th></tr></thead><tbody>'+rows+'</tbody></table><div style="text-align:right;margin-top:15px"><div style="display:inline-block;text-align:right;min-width:250px"><div style="display:flex;justify-content:space-between;padding:3px 0;font-size:13px"><span style="color:#888">小计:</span><span>¥'+sub.toFixed(2)+'</span></div>'+(disc>0?'<div style="display:flex;justify-content:space-between;padding:3px 0;font-size:13px;color:#2563eb"><span>折扣('+(q.discount.value)+'%):</span><span>-¥'+disc.toFixed(2)+'</span></div>':'')+'<div style="display:flex;justify-content:space-between;padding:3px 0;font-size:12px"><span>不含税:</span><span>¥'+(sub-disc).toFixed(2)+'</span></div>'+(tax>0?'<div style="display:flex;justify-content:space-between;padding:3px 0;font-size:12px;color:#2563eb"><span>税金('+(q.taxRate)+'%):</span><span>¥'+tax.toFixed(2)+'</span></div>':'')+'<div style="display:flex;justify-content:space-between;padding:8px 0 0;border-top:2px solid #2563eb;font-size:16px;font-weight:700;color:#2563eb"><span>合计:</span><span>¥'+total.toFixed(2)+'</span></div></div></div>'+(q.notes?'<div style="margin-top:20px;padding:10px 12px;background:#f5f6f8;border-radius:4px;font-size:12px"><b>备注:</b><br>'+q.notes.split('\\n').join('<br>')+'</div>':'')+(q.terms?'<div style="margin-top:12px;padding:10px 12px;background:#eef2ff;border-radius:4px;font-size:12px"><b>条款:</b><br>'+q.terms.split('\\n').join('<br>')+'</div>':'')+'<div class="ft"><div><b>制单人:</b> '+(q.createdBy||"")+'</div><div><b>客户签字:</b> ___________</div></div><div class="np" style="text-align:center;margin-top:30px"><button onclick="window.print()" style="padding:8px 24px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer">打印</button></div></body></html>');
});

// 更新报价单状态
app.post('/api/quotation/status', requireAuth, (req, res) => {
  const data = readData();
  const q = (data.quotations||[]).find(x => x.id === req.body.id);
  if (q && ['draft','sent','confirmed','expired'].includes(req.body.status)) {
    q.status = req.body.status; q.updatedAt = new Date().toISOString();
    if (!q.timeline) q.timeline = [];
    q.timeline.push({action:'状态变更为:'+req.body.status, operator:req.session.user.name, time:new Date().toISOString()});
    saveData(data); logAction(req.session.user.name,'更新报价单状态',q.quotationNo+' -> '+req.body.status);
  }
  res.json({ok:true});
});

// 删除报价单
app.post('/api/quotation/delete', requireAuth, (req, res) => {
  const data = readData();
  if (!data.quotations) data.quotations = [];
  const q = data.quotations.find(x => x.id === req.body.id);
  if (q) moveToTrash('quotation', q, req.session.user);
  data.quotations = data.quotations.filter(q => q.id !== req.body.id);
  saveData(data); res.json({ok:true, message:'已移至回收站'});
});

// 复制报价单
app.post('/api/quotation/duplicate', requireAuth, (req, res) => {
  const data = readData();
  const src = (data.quotations||[]).find(x => x.id === req.body.id);
  if (!src) return res.json({error:'不存在'});
  const no = 'BJ' + Date.now().toString().slice(-8) + String(Math.floor(Math.random()*100)).toString().padStart(2,'0');
  const copy = JSON.parse(JSON.stringify(src));
  copy.id = Date.now().toString(); copy.quotationNo = no; copy.status = 'draft';
  copy.createdAt = new Date().toISOString(); copy.updatedAt = new Date().toISOString();
  copy.timeline = [{action:'从 '+src.quotationNo+' 复制创建', operator:req.session.user.name, time:new Date().toISOString()}];
  if (!data.quotations) data.quotations = [];
  data.quotations.push(copy); saveData(data);
  res.json({id:copy.id});
});





}; // end module.exports
