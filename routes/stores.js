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

// ========== 门店管理 ==========
// ========== 门店管理 ==========

// 当前门店 API
app.get('/api/current-store', requireAuth, (req, res) => {
  const data = readData();
  const sid = req.session.storeId || 'all';
  if (sid === 'all') return res.json({ id: 'all', name: '全店' });
  const store = (data.stores||[]).find(s => s.id === sid);
  res.json({ id: sid, name: store ? store.name : '总店' });
});

// 门店列表
app.get('/stores', requireAuth, (req, res) => {
  const data = readData();
  const stores = data.stores || [];
  const current = req.session.storeId || 'default';
  const cards = stores.map(s => {
    const isCurrent = s.id === current;
    const orderCount = (data.orders||[]).filter(o => (o.storeId||'default') === s.id).length;
    return '<div class="bg-white rounded-xl border p-5 '+(isCurrent?'ring-2 ring-blue-500':'')+'"><div class="flex items-start justify-between"><div><h3 class="font-semibold text-base">'+(s.name||'未命名')+'</h3><p class="text-xs text-slate-500 mt-1">'+(s.address||'地址未设置')+'</p></div>'+(isCurrent?'<span class="badge bg-blue-100 text-blue-600 text-xs">当前</span>':'')+'</div><div class="mt-3 flex items-center gap-4 text-xs text-slate-400"><span>📞 '+(s.phone||'-')+'</span><span>👤 '+(s.manager||'-')+'</span><span>📋 '+orderCount+' 工单</span></div><div class="mt-3 flex gap-2"><a href="/store/'+s.id+'" class="text-xs text-blue-600 hover:underline font-medium">详情</a>'+(isCurrent?'':'<a href="/store/switch/'+s.id+'" class="text-xs text-blue-600 hover:underline">切换</a>')+'<a href="#" onclick="editStore(\''+s.id+'\',\''+s.name.replace(/'/g,"\\'")+'\',\''+(s.address||'').replace(/'/g,"\\'")+'\',\''+(s.phone||'').replace(/'/g,"\\'")+'\',\''+(s.manager||'').replace(/'/g,"\\'")+'\')" class="text-xs text-green-600 hover:underline">编辑</a><a href="/store/'+s.id+'/delete" class="text-xs text-red-400 hover:text-red-600 hover:underline" onclick="return confirm(\'确认删除门店 '+s.name+'？\')">删除</a></div></div>';
  }).join('');

  res.send(html('门店管理', `
  <div class="max-w-6xl mx-auto">
    <div class="flex justify-between items-center mb-6"><div><h1 class="text-2xl font-bold">门店管理</h1><p class="text-sm text-slate-500 mt-1">管理多门店和分店数据</p></div><button onclick="showAdd()" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">+ 新增门店</button></div>
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">${cards||'<div class="col-span-full text-center py-12 text-slate-400">暂无门店</div>'}</div>

    <!-- 新增/编辑弹窗 -->
    <div id="storeModal" class="fixed inset-0 z-50 hidden flex items-center justify-center bg-black/30" onclick="if(event.target===this)hideModal()">
      <div class="bg-white rounded-xl p-6 w-full max-w-md shadow-xl mx-4" onclick="event.stopPropagation()">
        <h2 class="text-lg font-bold mb-4" id="modalTitle">新增门店</h2>
        <form method="POST" action="/api/store/save" class="space-y-4">
          <input type="hidden" name="id" id="storeId" value="">
          <input type="hidden" name="_csrf" value="${req.session.csrfToken||''}">
          <div><label class="block text-sm font-medium mb-1">门店名称 *</label><input type="text" name="name" id="storeName" required class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div><label class="block text-sm font-medium mb-1">地址</label><input type="text" name="address" id="storeAddr" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div class="grid grid-cols-2 gap-3"><div><label class="block text-sm font-medium mb-1">电话</label><input type="text" name="phone" id="storePhone" class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-sm font-medium mb-1">负责人</label><input type="text" name="manager" id="storeManager" class="w-full border rounded-lg px-3 py-2 text-sm"></div></div>
          <div class="flex gap-2 pt-2"><button type="submit" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">保存</button><button type="button" onclick="hideModal()" class="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</button></div>
        </form>
      </div>
    </div>
  </div>
  <script>
  function showAdd(){document.getElementById('modalTitle').textContent='新增门店';document.getElementById('storeId').value='';document.getElementById('storeName').value='';document.getElementById('storeAddr').value='';document.getElementById('storePhone').value='';document.getElementById('storeManager').value='';document.getElementById('storeModal').classList.remove('hidden');}
  function editStore(id,name,addr,phone,mgr){document.getElementById('modalTitle').textContent='编辑门店';document.getElementById('storeId').value=id;document.getElementById('storeName').value=name;document.getElementById('storeAddr').value=addr;document.getElementById('storePhone').value=phone;document.getElementById('storeManager').value=mgr;document.getElementById('storeModal').classList.remove('hidden');}
  function hideModal(){document.getElementById('storeModal').classList.add('hidden');}
  </script>`, req.session.user));
});

// 门店保存 API
app.post('/api/store/save', requireAuth, (req, res) => {
  const data = readData();
  if (!data.stores) data.stores = [];
  const id = req.body.id || Date.now().toString();
  const existing = data.stores.find(s => s.id === id);
  if (existing) {
    existing.name = req.body.name || existing.name;
    existing.address = req.body.address || existing.address;
    existing.phone = req.body.phone || existing.phone;
    existing.manager = req.body.manager || existing.manager;
  } else {
    data.stores.push({ id, name: req.body.name||'新门店', address: req.body.address||'', phone: req.body.phone||'', manager: req.body.manager||'', createdAt: new Date().toISOString() });
  }
  saveData(data);
  logAction(req.session.user.name, existing?'编辑门店':'新增门店', req.body.name);
  res.redirect('/stores');
});

// 门店切换（仅管理员可切换门店）
app.get('/store/switch/:id', requireAuth, (req, res) => {
  if (req.session.user.role !== 'admin') return res.status(403).send('无权限切换门店');
  req.session.storeId = req.params.id;
  res.redirect(req.get('referer') || '/');
});

// 门店删除
app.get('/store/:id/delete', requireAuth, (req, res) => {
  if (req.params.id === 'default') return res.send('无法删除默认门店');
  const data = readData();
  const store = (data.stores||[]).find(s => s.id === req.params.id);
  if (store) moveToTrash('store', store, req.session.user);
  data.stores = (data.stores||[]).filter(s => s.id !== req.params.id);
  if (req.session.storeId === req.params.id) req.session.storeId = 'default';
  saveData(data);
  res.redirect('/stores');
});




// ========== 门店详情页 ==========
// ========== 门店详情页 ==========
app.get('/store/:id', requireAuth, (req, res) => {
  const data = readData();
  const store = (data.stores||[]).find(s => s.id === req.params.id);
  if (!store) return res.send(html('错误','<div class="text-center py-12"><h2 class="text-xl font-bold">门店不存在</h2><a href="/stores" class="text-blue-600 mt-4 inline-block">返回门店列表</a></div>', req.session.user));

  const storeId = store.id;
  const isCurrent = req.session.storeId === storeId;

  // 当前门店的员工
  const employees = data.users.filter(u => (u.storeId||'') === storeId || (u.role==='admin' && storeId==='default'));
  // 当前门店的工单
  const storeOrders = (data.orders||[]).filter(o => (o.storeId||'default') === storeId);
  // 当前门店的客户
  const storeCustomers = (data.customers||[]).filter(c => (c.storeId||'default') === storeId);
  // 当前门店的送货单
  const storeDeliveries = (data.orders||[]).filter(o => o.orderType === 'delivery' && (o.storeId||'default') === storeId);
  // 当前门店的师傅
  const storeTechs = data.technicians.filter(t => !t.storeId || t.storeId === storeId || storeId === 'default');

  // 统计
  const totalOrders = storeOrders.length;
  const completedOrders = storeOrders.filter(o => o.status === '已完成').length;
  const pendingOrders = storeOrders.filter(o => o.status === '待处理').length;
  const inProgressOrders = storeOrders.filter(o => o.status === '维修中').length;
  const totalRevenue = storeOrders.reduce((sum, o) => sum + (parseFloat(o.totalFee)||0), 0);
  const totalPartsCost = storeOrders.reduce((sum, o) => sum + (parseFloat(o.partsCost)||0), 0);
  const totalLabor = storeOrders.reduce((sum, o) => sum + (parseFloat(o.laborFee)||0), 0);
  const avgOrderValue = totalOrders > 0 ? (totalRevenue / totalOrders).toFixed(2) : 0;

  // 最近工单
  const recentOrders = storeOrders.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 10);

  // 月度收入趋势（近6个月）
  const monthLabels = [];
  const monthRevenue = [];
  const monthOrders = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(); d.setMonth(d.getMonth() - i);
    const ym = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0');
    monthLabels.push(ym);
    const mOrders = storeOrders.filter(o => o.createdAt && o.createdAt.startsWith(ym));
    monthRevenue.push(mOrders.reduce((s,o) => s + (parseFloat(o.totalFee)||0), 0));
    monthOrders.push(mOrders.length);
  }

  // 支付方式分布
  const payMethods = {};
  storeOrders.forEach(o => {
    const pm = o.paymentMethod || '其他';
    payMethods[pm] = (payMethods[pm]||0) + (parseFloat(o.totalFee)||0);
  });

  // 员工行
  const empRows = employees.map(u => {
    const pos = POSITION_MAP[u.position||'staff'];
    const posBadge = pos ? `<span class="badge ${pos.color} text-[11px]">${pos.name}</span>` : '';
    return `<tr class="border-b hover:bg-slate-50"><td class="px-3 py-2 text-sm">${u.name||u.username}</td><td class="px-3 py-2">${posBadge}</td><td class="px-3 py-2 text-xs text-slate-500">${u.phone||'-'}</td></tr>`;
  }).join('');

  // 工单行
  const orderRows = recentOrders.map(o => {
    const stColor = o.status==='已完成'?'bg-green-100 text-green-700':o.status==='维修中'?'bg-blue-100 text-blue-700':o.status==='待处理'?'bg-orange-100 text-orange-700':'bg-slate-100 text-slate-600';
    return `<tr class="border-b hover:bg-slate-50"><td class="px-3 py-2"><a href="/order/${o.id}" class="text-blue-600 hover:underline text-sm">${o.orderNo||'-'}</a></td><td class="px-3 py-2 text-sm">${o.customerName||'-'}</td><td class="px-3 py-2"><span class="badge ${stColor} text-[11px]">${o.status}</span></td><td class="px-3 py-2 text-sm text-right">¥${(parseFloat(o.totalFee)||0).toFixed(2)}</td><td class="px-3 py-2 text-xs text-slate-400">${o.createdAt ? o.createdAt.slice(0,10) : '-'}</td></tr>`;
  }).join('');

  // 支付方式图表数据
  const payChartLabels = JSON.stringify(Object.keys(payMethods));
  const payChartData = JSON.stringify(Object.values(payMethods));

  res.send(html(store.name+' - 门店详情', `
  <div class="max-w-6xl mx-auto">
    <div class="flex items-center gap-3 mb-6">
      <a href="/stores" class="text-slate-400 hover:text-slate-600">&larr; 返回</a>
      <div class="flex-1"><h1 class="text-2xl font-bold">${store.name}</h1><p class="text-sm text-slate-500">${store.address||'地址未设置'} ${store.phone?'· '+store.phone:''}</p></div>
      <div class="flex gap-2">
        ${isCurrent ? '<span class="badge bg-blue-100 text-blue-600 text-xs">当前门店</span>' : '<a href="/store/switch/'+store.id+'" class="btn btn-sm btn-outline">切换到此门店</a>'}
        <a href="#" onclick="editStore('${store.id}','${store.name.replace(/'/g,"\\'")}','${(store.address||'').replace(/'/g,"\\'")}','${(store.phone||'').replace(/'/g,"\\'")}','${(store.manager||'').replace(/'/g,"\\'")}')" class="btn btn-sm btn-outline">编辑</a>
      </div>
    </div>

    <!-- 统计卡片 -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <div class="stat-card"><div class="stat-icon" style="background:rgba(59,130,246,.12);color:#3b82f6"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg></div><div class="stat-label">总工单</div><div class="stat-value">${totalOrders}</div><div class="text-xs text-slate-400 mt-1">已完成 ${completedOrders} · 进行中 ${inProgressOrders}</div></div>
      <div class="stat-card"><div class="stat-icon" style="background:rgba(16,185,129,.12);color:#10b981"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg></div><div class="stat-label">总收入</div><div class="stat-value text-green-600">¥${totalRevenue.toFixed(2)}</div><div class="text-xs text-slate-400 mt-1">人工费 ¥${totalLabor.toFixed(2)} · 配件 ¥${totalPartsCost.toFixed(2)}</div></div>
      <div class="stat-card"><div class="stat-icon" style="background:rgba(59,130,246,.12);color:#3b82f6"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/></svg></div><div class="stat-label">客户数</div><div class="stat-value">${storeCustomers.length}</div><div class="text-xs text-slate-400 mt-1">员工 ${employees.length} 人 · 师傅 ${storeTechs.length} 人</div></div>
      <div class="stat-card"><div class="stat-icon" style="background:rgba(168,85,247,.12);color:#a855f7"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg></div><div class="stat-label">平均客单价</div><div class="stat-value">¥${avgOrderValue}</div><div class="text-xs text-slate-400 mt-1">${storeOrders.filter(o => o.status!=='已完成').length} 待处理</div></div>
    </div>

    <!-- 月度趋势 & 支付分布 -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
      <div class="bg-white rounded-xl border p-4">
        <h3 class="font-semibold text-sm mb-3">月度收入趋势</h3>
        <canvas id="revenueChart" height="180"></canvas>
      </div>
      <div class="bg-white rounded-xl border p-4">
        <h3 class="font-semibold text-sm mb-3">支付方式分布</h3>
        <canvas id="payChart" height="180"></canvas>
      </div>
    </div>

    <!-- 员工列表 -->
    <div class="bg-white rounded-xl border overflow-hidden mb-6">
      <div class="px-4 py-3 border-b bg-slate-50/50 flex items-center justify-between">
        <h3 class="font-semibold text-sm">门店员工 (${employees.length})</h3>
        <a href="/users" class="text-xs text-blue-600 hover:underline">管理用户</a>
      </div>
      <div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50/80"><th class="px-3 py-2 text-xs">姓名</th><th class="px-3 py-2 text-xs">职位</th><th class="px-3 py-2 text-xs">手机号</th></tr></thead><tbody>${empRows||'<tr><td colspan="3" class="px-3 py-6 text-center text-xs text-slate-400">暂无员工</td></tr>'}</tbody></table></div>
    </div>

    <!-- 最新工单 -->
    <div class="bg-white rounded-xl border overflow-hidden mb-6">
      <div class="px-4 py-3 border-b bg-slate-50/50 flex items-center justify-between">
        <h3 class="font-semibold text-sm">最新工单 (${totalOrders})</h3>
        <a href="/orders?store=${storeId}" class="text-xs text-blue-600 hover:underline">查看全部</a>
      </div>
      <div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50/80"><th class="px-3 py-2 text-xs">工单号</th><th class="px-3 py-2 text-xs">客户</th><th class="px-3 py-2 text-xs">状态</th><th class="px-3 py-2 text-xs text-right">金额</th><th class="px-3 py-2 text-xs">日期</th></tr></thead><tbody>${orderRows||'<tr><td colspan="5" class="px-3 py-6 text-center text-xs text-slate-400">暂无工单</td></tr>'}</tbody></table></div>
    </div>

    <!-- 编辑弹窗 -->
    <div id="storeModal" class="fixed inset-0 z-50 hidden flex items-center justify-center bg-black/30" onclick="if(event.target===this)hideModal()">
      <div class="bg-white rounded-xl p-6 w-full max-w-md shadow-xl mx-4" onclick="event.stopPropagation()">
        <h2 class="text-lg font-bold mb-4">编辑门店</h2>
        <form method="POST" action="/api/store/save" class="space-y-4">
          <input type="hidden" name="id" id="storeId" value="${store.id}">
          <input type="hidden" name="_csrf" value="${req.session.csrfToken||''}">
          <div><label class="block text-sm font-medium mb-1">门店名称 *</label><input type="text" name="name" id="storeName" required class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div><label class="block text-sm font-medium mb-1">地址</label><input type="text" name="address" id="storeAddr" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div class="grid grid-cols-2 gap-3"><div><label class="block text-sm font-medium mb-1">电话</label><input type="text" name="phone" id="storePhone" class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-sm font-medium mb-1">负责人</label><input type="text" name="manager" id="storeManager" class="w-full border rounded-lg px-3 py-2 text-sm"></div></div>
          <div class="flex gap-2 pt-2"><button type="submit" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">保存</button><button type="button" onclick="hideModal()" class="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</button></div>
        </form>
      </div>
    </div>
  </div>
  <script>
  function editStore(id,name,addr,phone,mgr){
    document.getElementById('storeId').value=id;
    document.getElementById('storeName').value=name;
    document.getElementById('storeAddr').value=addr;
    document.getElementById('storePhone').value=phone;
    document.getElementById('storeManager').value=mgr;
    document.getElementById('storeModal').classList.remove('hidden');
  }
  function hideModal(){document.getElementById('storeModal').classList.add('hidden');}
  // 月度收入趋势
  new Chart(document.getElementById('revenueChart'), {
    type: 'bar',
    data: {
      labels: ${JSON.stringify(monthLabels)},
      datasets: [
        { label: '收入 (¥)', data: ${JSON.stringify(monthRevenue)}, backgroundColor: 'rgba(59,130,246,.6)', borderRadius: 4 },
        { label: '工单数', data: ${JSON.stringify(monthOrders)}, backgroundColor: 'rgba(59,130,246,.5)', borderRadius: 4 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'top', labels: { boxWidth: 12, padding: 8, font: { size: 11 } } } },
      scales: { y: { beginAtZero: true, ticks: { font: { size: 10 } } } }
    }
  });
  // 支付方式分布
  new Chart(document.getElementById('payChart'), {
    type: 'doughnut',
    data: {
      labels: ${payChartLabels},
      datasets: [{ data: ${payChartData}, backgroundColor: ['rgba(59,130,246,.7)','rgba(16,185,129,.7)','rgba(59,130,246,.7)','rgba(239,68,68,.7)','rgba(139,92,246,.7)','rgba(236,72,153,.7)'] }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'right', labels: { boxWidth: 12, padding: 6, font: { size: 11 } } } }
    }
  });
  </script>`, req.session.user));
});




// ========== 门店绩效对比 ==========
// ========== 门店绩效对比 ==========
app.get('/store-performance', requireAuth, (req, res) => {
  try {
    const data = readData();
    const stores = data.stores || [];
    const orders = data.orders.filter(o => (o.orderType||'repair') !== 'delivery');

    // 每个门店的统计
    const perfData = stores.map(s => {
      const sOrders = orders.filter(o => (o.storeId||'default') === s.id);
      const completed = sOrders.filter(o => o.status === '已完成');
      const totalRev = completed.reduce((sum, o) => sum + (parseFloat(o.totalFee)||0), 0);
      const totalParts = completed.reduce((sum, o) => sum + (parseFloat(o.partsCost)||0), 0);
      const totalLabor = completed.reduce((sum, o) => sum + (parseFloat(o.laborFee)||0), 0);
      const empCount = data.users.filter(u => (u.storeId||'') === s.id || (u.role==='admin' && s.id==='default')).length;
      const avgOrder = completed.length > 0 ? (totalRev / completed.length) : 0;
      // 今日数据：避免 Invalid Date 导致错误
      const todayStr = new Date().toDateString();
      const todayOrders = sOrders.filter(o => {
        if (!o.createdAt) return false;
        try { return safeDateShort(o.createdAt) === todayStr && o.status !== '已取消'; }
        catch(e) { return false; }
      });
      const todayRev = todayOrders.reduce((sum, o) => sum + (parseFloat(o.totalFee)||0), 0);

      return { id: s.id, name: s.name, total: sOrders.length, completed: completed.length, pending: sOrders.filter(o => o.status === '待处理').length, inProgress: sOrders.filter(o => o.status === '维修中').length, revenue: totalRev, partsCost: totalParts, labor: totalLabor, avgOrder, employees: empCount, todayOrders: todayOrders.length, todayRevenue: todayRev };
    }).sort((a, b) => b.revenue - a.revenue);

    const totalRevenue = perfData.reduce((sum, p) => sum + p.revenue, 0);
    const totalOrdersCount = perfData.reduce((sum, p) => sum + p.total, 0);
    const totalEmployees = perfData.reduce((sum, p) => sum + p.employees, 0);

    // 空状态
    if (stores.length === 0) {
      return res.send(html('门店绩效对比', `
      <div class="max-w-4xl mx-auto"><div class="mb-6"><h1 class="page-title">门店绩效对比</h1></div>
      <div class="bg-white rounded-xl border p-12 text-center"><div class="text-5xl text-slate-200 mb-4">🏪</div><h2 class="text-lg font-semibold text-slate-500 mb-2">暂无门店</h2><p class="text-sm text-slate-400">请先在门店管理中创建门店</p></div></div>`, req.session.user));
    }

    const perfRows = perfData.map((p, i) => {
      const pct = totalRevenue > 0 ? ((p.revenue / totalRevenue) * 100) : 0;
      const rankColors = ['text-yellow-600', 'text-slate-500', 'text-orange-700', 'text-slate-400', 'text-slate-400', 'text-slate-400'];
      return `<tr class="border-b hover:bg-slate-50">
        <td class="px-4 py-3"><span class="font-bold ${rankColors[i]||'text-slate-400'}">#${i+1}</span></td>
        <td class="px-4 py-3 font-medium">${p.name||'未命名'}</td>
        <td class="px-4 py-3 text-center">${p.total}</td>
        <td class="px-4 py-3 text-center"><span class="text-green-600 font-medium">${p.completed}</span> / <span class="text-orange-600">${p.pending}</span> / <span class="text-blue-600">${p.inProgress}</span></td>
        <td class="px-4 py-3 text-right font-medium">¥${p.revenue.toFixed(2)}</td>
        <td class="px-4 py-3 text-right text-slate-500 text-xs">人工 ¥${p.labor.toFixed(2)}<br>配件 ¥${p.partsCost.toFixed(2)}</td>
        <td class="px-4 py-3 text-right">¥${p.avgOrder.toFixed(2)}</td>
        <td class="px-4 py-3 text-center">${p.employees}</td>
        <td class="px-4 py-3 text-center">${p.todayOrders}<span class="text-xs text-slate-400 ml-1">(¥${p.todayRevenue.toFixed(0)})</span></td>
        <td class="px-4 py-3"><div class="w-24 bg-slate-100 rounded-full h-2 inline-block align-middle mr-1"><div class="bg-blue-500 rounded-full h-2 transition-all" style="width:${Math.min(100, pct)}%"></div></div><span class="text-xs text-slate-400 align-middle">${pct.toFixed(1)}%</span></td>
        <td class="px-4 py-3"><a href="/store/${p.id}" class="text-blue-600 text-xs hover:underline font-medium">详情</a></td></tr>`;
    }).join('');

    // 图表数据（确保数字类型）
    const storeNames = JSON.stringify(perfData.map(p => p.name||'未命名'));
    const storeRevenues = JSON.stringify(perfData.map(p => p.revenue));
    const storeOrdersData = JSON.stringify(perfData.map(p => p.total));

    res.send(html('门店绩效对比', `
    <div class="max-w-7xl mx-auto">
      <div class="mb-6"><h1 class="page-title">门店绩效对比</h1><p class="page-sub">各门店经营数据横向对比 · ${new Date().toLocaleDateString('zh-CN')} 更新</p></div>

      <!-- 总览统计 -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div class="stat-card"><div class="stat-icon" style="background:rgba(59,130,246,.12);color:#3b82f6"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg></div><div class="stat-label">门店总数</div><div class="stat-value">${stores.length}</div></div>
        <div class="stat-card"><div class="stat-icon" style="background:rgba(16,185,129,.12);color:#10b981"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg></div><div class="stat-label">总收入</div><div class="stat-value text-green-600">¥${totalRevenue.toFixed(2)}</div></div>
        <div class="stat-card"><div class="stat-icon" style="background:rgba(59,130,246,.12);color:#3b82f6"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg></div><div class="stat-label">总工单</div><div class="stat-value">${totalOrdersCount}</div></div>
        <div class="stat-card"><div class="stat-icon" style="background:rgba(168,85,247,.12);color:#a855f7"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/></svg></div><div class="stat-label">总员工</div><div class="stat-value">${totalEmployees}</div></div>
      </div>

      <!-- 图表 -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div class="bg-white rounded-xl border p-4"><h3 class="font-semibold text-sm mb-3">门店收入对比</h3><div class="h-48"><canvas id="revenueChart"></canvas></div></div>
        <div class="bg-white rounded-xl border p-4"><h3 class="font-semibold text-sm mb-3">门店工单数对比</h3><div class="h-48"><canvas id="ordersChart"></canvas></div></div>
      </div>

      <!-- 排名表 -->
      <div class="bg-white rounded-xl border overflow-hidden">
        <div class="px-4 py-3 border-b bg-slate-50/50 flex items-center justify-between"><h3 class="font-semibold text-sm">门店排名</h3><span class="text-xs text-slate-400">按收入降序</span></div>
        <div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50/80"><th class="px-4 py-2 text-xs w-12">排名</th><th class="px-4 py-2 text-xs">门店</th><th class="px-4 py-2 text-xs text-center">总工单</th><th class="px-4 py-2 text-xs text-center">已完成/待处理/进行中</th><th class="px-4 py-2 text-xs text-right">总收入</th><th class="px-4 py-2 text-xs text-right">人工/配件</th><th class="px-4 py-2 text-xs text-right">客单价</th><th class="px-4 py-2 text-xs text-center">员工</th><th class="px-4 py-2 text-xs text-center">今日</th><th class="px-4 py-2 text-xs">占比</th><th class="px-4 py-2 text-xs w-12">操作</th></tr></thead><tbody>${perfRows||'<tr><td colspan="11" class="px-4 py-12 text-center text-slate-400">暂无数据</td></tr>'}</tbody></table></div>
      </div>
    </div>
    <script>
    new Chart(document.getElementById('revenueChart'), {
      type: 'bar',
      data: { labels: ${storeNames}, datasets: [{ label: '收入 (¥)', data: ${storeRevenues}, backgroundColor: 'rgba(59,130,246,.6)', borderRadius: 4 }] },
      options: { responsive: true, maintainAspectRatio: true, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function(ctx){return '¥'+ctx.parsed.y.toFixed(2);} } } }, scales: { y: { beginAtZero: true, ticks: { callback: function(v){return '¥'+v;} } } } }
    });
    new Chart(document.getElementById('ordersChart'), {
      type: 'bar',
      data: { labels: ${storeNames}, datasets: [{ label: '工单数', data: ${storeOrdersData}, backgroundColor: 'rgba(59,130,246,.6)', borderRadius: 4 }] },
      options: { responsive: true, maintainAspectRatio: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
    });
    </script>`, req.session.user));
  } catch(e) {
    log.error('[门店绩效错误]', e.stack||e.message);
    res.status(500).send(html('门店绩效对比', '<div class="max-w-lg mx-auto mt-20 text-center"><div class="text-5xl text-red-300 mb-4">⚠️</div><h2 class="text-lg font-bold text-slate-700 mb-2">数据加载失败</h2><p class="text-sm text-slate-400 mb-6">'+e.message+'</p><a href="/store-performance" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">刷新重试</a></div>', req.session.user));
  }
});





}; // end module.exports
