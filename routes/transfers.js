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

// ========== 门店调货 ==========
// ========== 门店调货 ==========

// 调货单列表
app.get('/transfers', requireAuth, (req, res) => {
  const data = readData();
  const stores = data.stores || [];
  const storeMap = {};
  stores.forEach(s => storeMap[s.id] = s.name);
  const kw = (req.query.keyword||'').trim().toLowerCase();
  const stFilter = req.query.status||'';
  let list = (data.transfers||[]).slice().reverse();
  if (kw) list = list.filter(t => t.transferNo.toLowerCase().includes(kw));
  if (stFilter) list = list.filter(t => t.status === stFilter);
  const stLabel = {pending:'待核准',requested:'待核准',approved:'已核准',packing:'打包中',packed:'已打包',delivering:'配送中',received:'已签收',cancelled:'已取消'};
  const stTag = {pending:'bg-orange-100 text-orange-600',requested:'bg-orange-100 text-orange-600',approved:'bg-blue-100 text-blue-600',packing:'bg-yellow-100 text-yellow-700',packed:'bg-purple-100 text-purple-600',delivering:'bg-cyan-100 text-cyan-600',received:'bg-green-100 text-green-700',cancelled:'bg-red-100 text-red-600'};
  const rows = list.map(t => {
    const qty = (t.items||[]).reduce((s,i) => s+(i.qty||1), 0);
    return '<tr class="border-b border-slate-50 hover:bg-slate-50"><td class="px-4 py-3 font-mono text-xs">'+t.transferNo+'</td><td class="px-4 py-3 text-xs">'+(storeMap[t.fromStoreId]||t.fromStoreName||'-')+'</td><td class="px-4 py-3 text-xs">'+(storeMap[t.toStoreId]||t.toStoreName||'-')+'</td><td class="px-4 py-3 text-xs">'+qty+' 件</td><td class="px-4 py-3"><span class="badge '+(stTag[t.status]||stTag.pending)+'">'+(stLabel[t.status]||'待出库')+'</span></td><td class="px-4 py-3 text-xs text-slate-500">'+safeDateShort(t.createdAt)+'</td><td class="px-4 py-3"><a href="/transfer/'+t.id+'" class="text-blue-600 text-xs hover:underline">查看</a><a href="/transfer/'+t.id+'/delete" class="text-red-400 hover:text-red-600 text-xs ml-2" onclick="return confirm(\'确认删除？\')">删除</a></td></tr>';
  }).join('') || '<tr><td colspan="7" class="text-center py-12 text-slate-400">暂无调货单</td></tr>';

  const statuses = [{k:'',l:'全部'},{k:'requested',l:'待核准'},{k:'approved',l:'已核准'},{k:'packing',l:'打包中'},{k:'packed',l:'已打包'},{k:'delivering',l:'配送中'},{k:'received',l:'已签收'},{k:'cancelled',l:'已取消'}];
  const filterBtns = statuses.map(s => '<a href="/transfers?status='+s.k+(kw?'&keyword='+encodeURIComponent(kw):'')+'" class="px-3 py-1.5 rounded-lg text-xs font-medium transition '+(stFilter===s.k?'bg-orange-600 text-white':'bg-slate-100 text-slate-600 hover:bg-slate-200')+'">'+s.l+'</a>').join('');

  res.send(html('门店调货', '<div class="max-w-7xl mx-auto"><div class="flex justify-between items-center mb-6"><div><h1 class="text-2xl font-bold">门店调货</h1><p class="text-sm text-slate-500 mt-1">管理分店间配件调拨</p></div><div class="flex gap-2"><a href="/transfer/create" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">+ 新建调货单</a></div></div><div class="bg-white rounded-xl border p-4 mb-4"><form class="flex gap-2"><input type="text" name="keyword" value="'+(req.query.keyword||'')+'" placeholder="搜索调货单号" class="flex-1 border rounded-lg px-3 py-2 text-sm"><button class="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm">搜索</button><a href="/transfers" class="px-4 py-2 bg-slate-50 hover:bg-slate-100 rounded-lg text-sm '+(kw||stFilter?'':'hidden')+'">清除</a></form></div><div class="flex flex-wrap gap-2 mb-4">'+filterBtns+'</div><div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-3 text-xs font-medium">调货单号</th><th class="px-4 py-3 text-xs font-medium">调出门店</th><th class="px-4 py-3 text-xs font-medium">调入门店</th><th class="px-4 py-3 text-xs font-medium">数量</th><th class="px-4 py-3 text-xs font-medium">状态</th><th class="px-4 py-3 text-xs font-medium">日期</th><th class="px-4 py-3 text-xs font-medium">操作</th></tr></thead><tbody>'+rows+'</tbody></table></div></div>', req.session.user));
});

// 创建调货单页
app.get('/transfer/create', requireAuth, (req, res) => {
  const data = readData();
  const stores = data.stores || [];
  const parts = data.parts || [];
  const curStoreId = req.session.storeId || 'default';
  const storeOpts = stores.map(s => '<option value="'+s.id+'|'+s.name+'" '+(s.id===curStoreId?'selected':'')+'>'+s.name+'</option>').join('');
  const ptOpts = parts.map(p => '<option value="'+p.name+'|'+(p.spec||'')+'|'+(p.unit||'个')+'">'+p.name+(p.spec?' ('+p.spec+')':'')+' ('+(p.unit||'个')+')</option>').join('');
  res.send(html('新建调货单', '<div class="max-w-5xl mx-auto"><div class="flex items-center gap-3 mb-6"><a href="/transfers" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">新建调货请求</h1><p class="text-sm text-slate-500 mt-1">B门店发起→A门店核准→打包→配送→签收</p></div></div><form method="POST" action="/api/transfer/create" class="bg-white rounded-xl border p-6 space-y-5"><div class="grid grid-cols-2 gap-4"><div><label class="block text-sm font-medium mb-1">调出门店 *（供货方）</label><select name="fromStoreId" id="fromStore" class="w-full border rounded-lg px-3 py-2 text-sm" required>'+storeOpts+'</select></div><div><label class="block text-sm font-medium mb-1">调入门店 *（需求方）</label><select name="toStoreId" id="toStore" class="w-full border rounded-lg px-3 py-2 text-sm" required><option value="">请选择</option>'+storeOpts+'</select></div></div><div class="bg-blue-50 rounded-lg p-3 text-sm text-blue-700"><strong>发起方：</strong>当前门店 <span class="font-mono">'+(stores.find(s=>s.id===curStoreId)?.name||'当前门店')+'</span> 发起向供货方调货的请求</div><div class="grid grid-cols-2 gap-4 hidden" id="requestStoreField"><div><label class="block text-sm font-medium mb-1">发起调货请求的门店</label><input type="text" name="requestFromStore" value="'+(stores.find(s=>s.id===curStoreId)?.name||'')+'" class="w-full border rounded-lg px-3 py-2 text-sm bg-slate-50" readonly></div></div><div><label class="block text-sm font-medium mb-2">调货项目</label><div class="mb-2"><select id="partSelect" class="border rounded-lg px-3 py-2 text-sm w-full" onchange="fillPart()"><option value="">-- 从配件库选择 --</option>'+ptOpts+'</select></div><div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="bg-slate-50"><th class="px-3 py-2 text-left text-xs font-medium w-8">#</th><th class="px-3 py-2 text-left text-xs font-medium">配件名称 *</th><th class="px-3 py-2 text-left text-xs font-medium w-20">规格</th><th class="px-3 py-2 text-center text-xs font-medium w-14">单位</th><th class="px-3 py-2 text-center text-xs font-medium w-20">数量</th><th class="px-3 py-2 w-8"></th></tr></thead><tbody id="trItems"></tbody></table></div><button type="button" onclick="addItem()" class="mt-2 text-xs text-blue-600 hover:text-blue-500">+ 添加项目</button></div><div><label class="block text-sm font-medium mb-1">备注</label><textarea name="notes" rows="2" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="调货原因、包装要求等"></textarea></div><div class="flex gap-2"><button type="submit" class="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium">创建调货单</button><a href="/transfers" class="px-5 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</a></div></form></div><script>function fillPart(){var v=document.getElementById("partSelect").value;if(!v)return;var p=v.split("|");addItem(p[0],p[1],p[2]);document.getElementById("partSelect").value=""}function addItem(n,sp,u){var t=document.getElementById("trItems");var r=t.insertRow();r.innerHTML=\'<td class="px-3 py-1 text-xs text-slate-400 text-center">\'+(t.rows.length)+\'</td><td><input type="text" name="itemName" value="\'+(n||"")+\'" class="w-full border rounded px-2 py-1.5 text-sm" required></td><td><input type="text" name="itemSpec" value="\'+(sp||"")+\'" class="w-full border rounded px-2 py-1.5 text-sm"></td><td><input type="text" name="itemUnit" value="\'+(u||"个")+\'" class="w-full border rounded px-2 py-1.5 text-sm text-center"></td><td><input type="number" name="itemQty" value="1" min="1" step="1" class="w-full border rounded px-2 py-1.5 text-sm text-center"></td><td class="px-1"><button type="button" onclick="this.parentElement.parentElement.remove()" class="text-red-400 text-xs">x</button></td>\';}addItem();document.querySelector("form").onsubmit=function(){var items=[];document.querySelectorAll("#trItems tr").forEach(function(r){var n=r.querySelector("[name=itemName]").value.trim();if(n)items.push({name:n,spec:r.querySelector("[name=itemSpec]").value||"",unit:r.querySelector("[name=itemUnit]").value||"个",qty:parseInt(r.querySelector("[name=itemQty]").value)||1})});var inp=document.createElement("input");inp.type="hidden";inp.name="itemsJson";inp.value=JSON.stringify(items);this.appendChild(inp)};</script>', req.session.user));
});

// 创建调货单 API
app.post('/api/transfer/create', requireAuth, (req, res) => {
  const data = readData();
  const no = 'TH' + Date.now().toString().slice(-8) + String(Math.floor(Math.random()*100)).toString().padStart(2,'0');
  let items = []; try { items = JSON.parse(req.body.itemsJson || '[]'); } catch(e) {}
  const fromOpt = (req.body.fromStoreId||'|').split('|');
  const toOpt = (req.body.toStoreId||'|').split('|');
  // 生成6位签收码
  const receiptCode = String(Math.floor(100000 + Math.random()*900000));
  const tr = {
    id: Date.now().toString(), transferNo: no,
    fromStoreId: fromOpt[0], fromStoreName: fromOpt[1]||'',
    toStoreId: toOpt[0], toStoreName: toOpt[1]||'',
    items, notes: req.body.notes||'',
    status: 'requested', // 新流程: requested → approved → packing → packed → delivering → received
    createdBy: req.session.user.name,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), completedAt: '', startedAt: '',
    // 新增字段
    requestFromStore: req.body.requestFromStore || '',  // 发起调货的门店名称
    approvedBy: '',        // 核准人
    packerName: '',        // 打包人
    deliveryMethod: '',     // 配送方式: staff(店员) / courier(跑腿) / logistics(物流)
    deliveryPerson: '',     // 配送人姓名
    deliveryPhone: '',      // 配送人电话
    deliveryNote: '',       // 配送备注
    receiptCode: receiptCode,  // 6位签收码
    receivedBy: '',         // 签收人
    receivedAt: '',         // 签收时间
    timeline: [{action:'创建调货请求', operator:req.session.user.name, time:new Date().toISOString()}]
  };
  if (!data.transfers) data.transfers = [];
  data.transfers.push(tr); saveData(data);
  logAction(req.session.user.name,'创建调货单',no+' '+fromOpt[1]+'→'+toOpt[1]);
  res.redirect('/transfer/'+tr.id);
});

// 调货单详情
app.get('/transfer/:id', requireAuth, (req, res) => {
  const data = readData();
  const t = (data.transfers||[]).find(x => x.id === req.params.id);
  if (!t) return res.send(html('错误','<div class="text-center py-12"><h2>调货单不存在</h2><a href="/transfers" class="text-blue-600 mt-4 inline-block">返回列表</a></div>',req.session.user));
  const stores = data.stores || [];
  const storeMap = {}; stores.forEach(s => storeMap[s.id] = s.name);
  const stLabel = {pending:'待核准',requested:'待核准',approved:'已核准',packing:'打包中',packed:'已打包',delivering:'配送中',received:'已签收',cancelled:'已取消'};
  const stColor = {pending:'bg-orange-100 text-orange-700',requested:'bg-orange-100 text-orange-700',approved:'bg-blue-100 text-blue-700',packing:'bg-yellow-100 text-yellow-700',packed:'bg-purple-100 text-purple-600',delivering:'bg-cyan-100 text-cyan-600',received:'bg-green-100 text-green-700',cancelled:'bg-red-100 text-red-600'};
  const ir = (t.items||[]).map((it,i) => '<tr class="border-b"><td class="px-4 py-3 text-xs text-slate-400 text-center w-8">'+(i+1)+'</td><td class="px-4 py-3">'+it.name+'</td><td class="px-4 py-3 text-xs text-slate-500">'+(it.spec||'-')+'</td><td class="px-4 py-3 text-center w-16">'+(it.unit||'个')+'</td><td class="px-4 py-3 text-center w-20 font-medium">'+it.qty+'</td></tr>').join('');
  const tl = (t.timeline||[]).map(tx => '<div class="text-xs text-slate-400 px-3 py-1">'+safeDate(tx.time)+' '+tx.operator+' '+tx.action+'</div>').join('');
  const s = data.settings||{};
  const canOperate = t.status !== 'received' && t.status !== 'cancelled';
  // 配送方式标签
  const dmLabel = {staff:'店员配送',courier:'跑腿配送',logistics:'物流配送'};

  res.send(html('调货单 '+t.transferNo,
    '<div class="max-w-5xl mx-auto"><div class="flex items-center justify-between mb-6 no-print">' +
      '<div class="flex items-center gap-3"><a href="/transfers" class="text-slate-400 hover:text-slate-600">&larr;</a>' +
        '<div><h1 class="text-xl font-bold">调货单 '+t.transferNo+'</h1><p class="text-xs text-slate-400">'+safeDate(t.createdAt)+' · '+(t.createdBy||'')+'</p></div>' +
      '</div>' +
      '<div class="flex gap-2">' +
        (canOperate?'<button onclick="showEditModal()" class="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm">编辑</button><select id="statusSelect" onchange="doTransferAction(this)" class="border rounded-lg px-3 py-1.5 text-sm"><option value="">操作...</option><option value="approved">✅ 核准调货</option><option value="packing">📦 开始打包</option><option value="packed">📋 打包完成</option><option value="delivering">🚚 开始配送</option><option value="received">📥 确认签收</option><option value="cancelled">❌ 取消</option></select>':'') +
        '<button onclick="window.print()" class="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm">打印</button>' +
      '</div>' +
    '</div>' +
    '<div class="bg-white rounded-xl border p-6 md:p-8 mb-6">' +
      '<div class="flex justify-between mb-6 text-sm">' +
        '<div><p class="font-medium text-slate-700">调出门店</p><p class="text-lg font-bold text-orange-600">'+(storeMap[t.fromStoreId]||t.fromStoreName||'-')+'</p></div>' +
        '<div class="text-right"><p class="font-medium text-slate-700">调入门店</p><p class="text-lg font-bold text-green-600">'+(storeMap[t.toStoreId]||t.toStoreName||'-')+'</p></div>' +
      '</div>' +
      '<div class="flex items-center justify-center my-4">' +
        '<svg class="w-8 h-8 text-orange-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"/></svg>' +
        '<span class="mx-2 px-3 py-1 badge '+(stColor[t.status]||stColor.pending)+'">'+(stLabel[t.status]||'待出库')+'</span>' +
      '</div>' +
      // 时间信息
      '<div class="flex justify-center gap-6 text-xs text-slate-400 mb-4">' +
        '<span>创建: '+safeDate(t.createdAt)+'</span>' +
        (t.startedAt ? '<span>开始: '+safeDate(t.startedAt)+'</span>' : '') +
        (t.completedAt ? '<span>结束: '+safeDate(t.completedAt)+'</span>' : '') +
      '</div>' +
      '<table class="w-full text-sm border-t mt-4"><thead><tr class="bg-slate-50">' +
        '<th class="px-4 py-3 text-left text-xs font-medium text-slate-500 w-8">#</th>' +
        '<th class="px-4 py-3 text-left text-xs font-medium text-slate-500">配件名称</th>' +
        '<th class="px-4 py-3 text-left text-xs font-medium text-slate-500 w-20">规格</th>' +
        '<th class="px-4 py-3 text-center text-xs font-medium text-slate-500 w-16">单位</th>' +
        '<th class="px-4 py-3 text-center text-xs font-medium text-slate-500 w-20">数量</th>' +
      '</tr></thead><tbody>'+ir+'</tbody></table>' +
      (t.notes?'<div class="mt-4 p-3 bg-slate-50 rounded-lg text-sm" id="notesDisplay"><p class="font-medium text-slate-700 mb-1">备注</p><p class="text-slate-600 whitespace-pre-wrap">'+t.notes+'</p></div>':'') +
    // 配送信息
    (t.deliveryPerson ? '<div class="mt-4 p-4 bg-cyan-50 rounded-lg border border-cyan-200">' +
      '<p class="font-medium text-sm text-cyan-800 mb-2">🚚 配送信息</p>' +
      '<div class="grid grid-cols-2 gap-2 text-sm text-cyan-700">' +
        '<div><span class="text-cyan-500">配送方式：</span>'+({staff:'店员配送',courier:'跑腿配送',logistics:'物流配送'}[t.deliveryMethod]||t.deliveryMethod)+'</div>' +
        '<div><span class="text-cyan-500">配送人：</span>'+t.deliveryPerson+'</div>' +
        (t.deliveryPhone?'<div><span class="text-cyan-500">联系电话：</span>'+t.deliveryPhone+'</div>':'') +
        (t.deliveryNote?'<div class="col-span-2"><span class="text-cyan-500">备注：</span>'+t.deliveryNote+'</div>':'') +
      '</div>' +
    '</div>' : '') +
    // 签收码（打包完成后显示）
    ((t.status === 'packed' || t.status === 'delivering' || t.status === 'received') ? '<div class="mt-4 p-4 bg-yellow-50 rounded-lg border border-yellow-200">' +
      '<p class="font-medium text-sm text-yellow-800 mb-2">🔑 签收码</p>' +
      '<div class="flex items-center gap-3">' +
        '<span class="text-3xl font-bold text-yellow-700 tracking-[0.5em] font-mono">'+(t.receiptCode||'------')+'</span>' +
        (t.status !== 'received' ? '<span class="text-xs text-yellow-500">将此码告知收货方，用于签收确认</span>' : '') +
      '</div>' +
    '</div>' : '') +
    // 签收信息
    (t.status === 'received' ? '<div class="mt-4 p-4 bg-green-50 rounded-lg border border-green-200">' +
      '<p class="font-medium text-sm text-green-800 mb-2">✅ 签收信息</p>' +
      '<div class="text-sm text-green-700">' +
        '<div><span class="text-green-500">签收人：</span>'+t.receivedBy+'</div>' +
        '<div><span class="text-green-500">签收时间：</span>'+safeDate(t.receivedAt||t.completedAt)+'</div>' +
      '</div>' +
    '</div>' : '') +
    '</div>' +
    '<div class="bg-white rounded-xl border p-5 no-print"><h3 class="text-sm font-semibold mb-2">操作记录</h3>'+(tl||'<div class="text-xs text-slate-400">暂无记录</div>')+'</div>' +

    // Edit modal
    '<div id="editModal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:99;align-items:center;justify-content:center" onclick="if(event.target===this)hideEditModal()">' +
      '<div style="background:#fff;border-radius:16px;padding:24px;width:600px;max-width:90vw;max-height:85vh;overflow-y:auto" onclick="event.stopPropagation()">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">' +
          '<h3 style="font-size:16px;font-weight:700">编辑调货单</h3>' +
          '<button onclick="hideEditModal()" style="border:none;background:none;font-size:20px;cursor:pointer;color:#94a3b8">&times;</button>' +
        '</div>' +
        '<div style="margin-bottom:12px"><label style="display:block;font-size:13px;font-weight:500;margin-bottom:4px">备注</label>' +
          '<textarea id="editNotes" rows="3" style="width:100%;border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;font-size:13px"></textarea></div>' +
        '<div style="margin-bottom:12px"><label style="display:block;font-size:13px;font-weight:500;margin-bottom:4px">调货项目</label>' +
          '<div id="editItems"></div>' +
          '<button onclick="addItemRow()" style="margin-top:6px;font-size:12px;color:#2563eb;border:none;background:none;cursor:pointer">+ 添加项目</button>' +
        '</div>' +
        '<button onclick="saveEditTransfer()" style="width:100%;padding:10px;background:#2563eb;color:#fff;border:none;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer">保存修改</button>' +
      '</div>' +
    '</div>' +
    '<script>var transferId=\''+t.id+'\';' +
      'function escHtml(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\'/g,"&#39;").replace(/"/g,"&quot;");}' +
      'function showEditModal(){' +
        'var items=[];document.querySelectorAll(\'table tbody tr\').forEach(function(r){var c=r.querySelectorAll(\'td\');if(c.length>=5)items.push({name:c[1].textContent.trim(),spec:c[2].textContent.trim(),unit:c[3].textContent.trim(),qty:parseInt(c[4].textContent.trim())||1});});' +
        'var notesDiv=document.getElementById(\'notesDisplay\');if(!notesDiv)notesDiv=document.querySelector(\'.whitespace-pre-wrap\');' +
        'document.getElementById(\'editNotes\').value=notesDiv?notesDiv.textContent.replace(\'备注\',\'\').trim():\'\';' +
        'renderEditItems(items);' +
        'document.getElementById(\'editModal\').style.display=\'flex\';' +
      '}' +
      'function renderEditItems(items){' +
        'var html=\'\';window._editItems=items;' +
        'items.forEach(function(it,i){' +
          'html+=\'<div style="display:flex;gap:6px;margin-bottom:6px">\';' +
          'html+=\'<input value="\'+escHtml(it.name)+\'" placeholder="名称" style="flex:2;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;font-size:12px" oninput="window._editItems[\'+i+\'].name=this.value">\';' +
          'html+=\'<input value="\'+escHtml(it.spec||\'\')+\'" placeholder="规格" style="flex:1;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;font-size:12px" oninput="window._editItems[\'+i+\'].spec=this.value">\';' +
          'html+=\'<input value="\'+escHtml(it.unit||\'\')+\'" placeholder="单位" style="width:50px;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;font-size:12px" oninput="window._editItems[\'+i+\'].unit=this.value">\';' +
          'html+=\'<input value="\'+it.qty+\'" type="number" min="1" style="width:50px;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;font-size:12px" oninput="window._editItems[\'+i+\'].qty=parseInt(this.value)||1">\';' +
          'html+=\'<button onclick="this.parentElement.remove();window._editItems.splice(\'+i+\',1)" style="border:none;background:none;color:#ef4444;cursor:pointer">&times;</button></div>\';' +
        '});' +
        'document.getElementById(\'editItems\').innerHTML=html;' +
      '}' +
      'function addItemRow(){window._editItems.push({name:\'\',spec:\'\',unit:\'\',qty:1});renderEditItems(window._editItems);}' +
      'function hideEditModal(){document.getElementById(\'editModal\').style.display=\'none\';}' +
      'function saveEditTransfer(){' +
        'var notes=document.getElementById(\'editNotes\').value;' +
        'fetch(\'/api/transfer/update\',{method:\'POST\',headers:{\'Content-Type\':\'application/x-www-form-urlencoded\'},body:\'id=\'+transferId+\'&notes=\'+encodeURIComponent(notes)+\'&items=\'+encodeURIComponent(JSON.stringify(window._editItems))}).then(function(r){return r.json()}).then(function(d){if(d.ok)location.reload();else alert(d.error||\'保存失败\');});' +
      '}' +
      'function doTransferAction(sel){var v=sel.value;if(!v){sel.value="";return}if(v==="cancelled"&&!confirm("确认取消此调货单？")){sel.value="";return}var extra="";if(v==="delivering"){var m=prompt("配送方式: 1=店员配送 2=跑腿配送 3=物流配送","1");if(m==="2")extra+="&deliveryMethod=courier";else if(m==="3")extra+="&deliveryMethod=logistics";else extra+="&deliveryMethod=staff";var p=prompt("配送人","");if(p)extra+="&deliveryPerson="+encodeURIComponent(p);var ph=prompt("配送电话","");if(ph)extra+="&deliveryPhone="+encodeURIComponent(ph);var n=prompt("配送备注","");if(n)extra+="&deliveryNote="+encodeURIComponent(n)}if(v==="received"){var c=prompt("签收码(6位)","");if(!c){alert("请输入签收码");sel.value="";return}extra+="&receiptCode="+encodeURIComponent(c);var s=prompt("签收人","");if(s)extra+="&receivedBy="+encodeURIComponent(s)}fetch("/api/transfer/status",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:"id="+transferId+"&status="+v+extra}).then(function(r){return r.json()}).then(function(d){if(d.ok){sel.value="";location.reload()}else{sel.value="";alert(d.error||"操作失败")}});}' +
    '</script>',
    req.session.user
  ));
});

//
// 更新调货单状态（增强版工作流）
app.post('/api/transfer/status', requireAuth, (req, res) => {
  const data = readData();
  const t = (data.transfers||[]).find(x => x.id === req.body.id);
  if (!t) return res.json({error:'不存在'});
  const status = req.body.status;
  const validTransitions = {
    'pending': ['approved', 'cancelled'],    // 兼容旧数据
    'requested': ['approved', 'cancelled'],
    'approved': ['packing', 'cancelled'],
    'packing': ['packed', 'cancelled'],
    'packed': ['delivering', 'cancelled'],
    'delivering': ['received', 'cancelled'],
    'received': [],
    'cancelled': []
  };
  const allowed = validTransitions[t.status] || [];
  const stLabel = {
    approved:'已核准，准备打包', packing:'打包中',
    packed:'已打包，等待配送', delivering:'配送中',
    received:'已签收', cancelled:'已取消'
  };
  const operator = req.session.user.name;
  if (!allowed.includes(status)) return res.json({error:'当前状态('+(stLabel[t.status]||t.status)+')不能执行此操作'});

  t.status = status; t.updatedAt = new Date().toISOString();
  if (status === 'received') { t.completedAt = new Date().toISOString(); t.receivedAt = new Date().toISOString(); }
  if (!t.timeline) t.timeline = [];

  // 根据状态记录额外信息
  if (status === 'approved') { t.approvedBy = operator; if (!t.startedAt) t.startedAt = new Date().toISOString(); }
  if (status === 'packing') t.packerName = operator;
  if (status === 'delivering') {
    t.deliveryPerson = req.body.deliveryPerson || operator;
    t.deliveryPhone = req.body.deliveryPhone || '';
    t.deliveryMethod = req.body.deliveryMethod || 'staff';
    t.deliveryNote = req.body.deliveryNote || '';
  }
  if (status === 'received') {
    t.receivedBy = req.body.receivedBy || operator;
    // 验证签收码
    const inputCode = req.body.receiptCode || '';
    if (!inputCode) return res.json({error:'请输入签收码'});
    if (inputCode !== t.receiptCode) return res.json({error:'签收码错误，请核对'});
  }

  t.timeline.push({action:stLabel[status]||status, operator:operator, time:new Date().toISOString()});
  saveData(data);
  logAction(operator,'更新调货状态',t.transferNo+' -> '+stLabel[status]);
  res.json({ok:true});
});

// 删除调货单
app.get('/transfer/:id/delete', requireAuth, (req, res) => {
  const data = readData();
  const t = (data.transfers||[]).find(x => x.id === req.params.id);
  if (t) moveToTrash('transfer', t, req.session.user);
  data.transfers = (data.transfers||[]).filter(t => t.id !== req.params.id);
  saveData(data);
  res.redirect('/transfers');
});




// ========== 调货单编辑 API ==========
// ========== 调货单编辑 API ==========
app.post('/api/transfer/update', requireAuth, (req, res) => {
  try {
    const data = readData();
    const t = (data.transfers||[]).find(x => x.id === req.body.id);
    if (!t) return res.json({ok:false, error:'调货单不存在'});
    t.notes = req.body.notes || t.notes;
    if (req.body.items) {
      try { t.items = typeof req.body.items === 'string' ? JSON.parse(req.body.items) : req.body.items; } catch(e) {}
    }
    t.updatedAt = new Date().toISOString();
    if (!t.timeline) t.timeline = [];
    t.timeline.push({action:'编辑调货单',operator:req.session.user.name,time:new Date().toISOString()});
    saveData(data);
    logAction(req.session.user.name, '编辑调货单', t.transferNo);
    res.json({ok:true});
  } catch(e) { res.json({ok:false, error:e.message}); }
});





}; // end module.exports
