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


// ========== 客户管理 ==========
app.get('/customers', requireAuth, (req, res) => {
  const data = readData();
  const msg = req.query.msg ? `<div class="mb-4 px-4 py-3 rounded-lg text-sm ${req.query.msg.includes('成功') ? 'bg-green-50 border border-green-200 text-green-700' : 'bg-red-50 border border-red-200 text-red-700'}">${req.query.msg}</div>` : '';
  const kw = (req.query.keyword||'').trim().toLowerCase();
  let custList = data.customers.slice().reverse();
  // 按门店过滤：管理员看所有，员工只看自己门店
  const sessionStoreId = req.session.storeId || 'all';
  if (sessionStoreId !== 'all') custList = custList.filter(c => (c.storeId||'default') === sessionStoreId);
  if (kw) custList = custList.filter(c => (c.name||'').toLowerCase().includes(kw) || (c.phone||'').includes(kw));
  const cards = custList.map(c => {
    const recent = data.orders.filter(o => o.customerPhone === c.phone).slice(-3).reverse();
    const recentOrders = recent.map(o => `<div class="text-xs flex justify-between py-0.5"><span>${o.orderNo}</span><span class="${o.status==='已完成'?'text-green-600':o.status==='维修中'?'text-blue-600':'text-orange-600'}">${o.status}</span></div>`).join('');
    const quoteCount = (data.quotations||[]).filter(q => q.customerPhone === c.phone).length;
    const realCount = data.orders.filter(o => o.customerPhone === c.phone).length + (data.deliveries||[]).filter(o => o.customerPhone === c.phone).length + quoteCount;
    const realSpent = data.orders.filter(o => o.customerPhone === c.phone).reduce((s, o) => s + (o.totalFee||0), 0);
    return `<div class="bg-white rounded-xl border p-5 card"><div class="flex justify-between items-start mb-3"><div class="flex items-center gap-3"><div class="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center"><span class="text-blue-600 font-bold">${c.name[0]}</span></div><div><h3 class="font-semibold">${c.name}</h3><p class="text-xs text-slate-400">${c.phone}</p></div></div><div class="flex gap-2 items-center"><a href="/customer/${c.id}" class="text-blue-600 text-xs hover:underline">详情</a>${req.session.user.role === 'admin' ? `<form method="POST" action="/customer/${c.id}/delete" onsubmit="return confirm('确认删除客户「${c.name}」？')" class="inline"><button class="text-red-400 hover:text-red-600 text-xs">删除</button></form>` : ''}</div></div>
    <div class="grid grid-cols-3 gap-2 text-xs text-slate-500 pt-3 border-t"><div class="text-center"><div class="font-bold text-slate-700">${realCount}</div><div>总单数</div></div><div class="text-center"><div class="font-bold text-green-600">¥${realSpent.toFixed(0)}</div><div>消费总额</div></div><div class="text-center"><div class="font-bold text-slate-700">${c.lastVisit?safeDateShort(c.lastVisit):'-'}</div><div>最近到店</div></div></div>
    ${recentOrders ? '<div class="mt-3 pt-3 border-t"><p class="text-xs text-slate-400 mb-1">最近记录:</p>'+recentOrders+(quoteCount>0?'<div class="text-xs text-purple-500 mt-1">报价单: '+quoteCount+'份</div>':'')+'</div>' : (quoteCount>0?'<div class="mt-3 pt-3 border-t"><p class="text-xs text-purple-500">报价单: '+quoteCount+'份</p></div>':'')}</div>`;
  }).join('') || '<div class="col-span-full text-center py-12 text-slate-400 bg-white rounded-xl border">暂无客户数据</div>';

  res.send(html('客户管理', `
  <div class="max-w-6xl mx-auto">
    <div class="flex items-center justify-between mb-4 flex-wrap gap-3">
      <div class="flex items-center gap-3"><h1 class="text-2xl font-bold">客户管理</h1><span class="text-sm text-slate-400">共 ${data.customers.length} 位客户</span>${kw?'<span class="text-sm text-blue-500 font-medium">搜索到 ${custList.length} 位</span>':''}</div>
      <div class="flex gap-2"><a href="/api/export/customers" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm">导出 Excel</a><form class="flex gap-2"><input type="text" name="keyword" value="${req.query.keyword||''}" placeholder="搜索姓名或电话..." class="border rounded-lg px-3 py-2 text-sm w-56"><button class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">搜索</button>${kw?'<a href="/customers" class="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm">清除</a>':''}</form></div>
    </div>
    ${msg}
    <div class="bg-white rounded-xl border p-6 mb-6">
      <details ${!kw?'open':''}><summary class="font-semibold cursor-pointer flex items-center gap-2 text-sm text-slate-700"><svg class="w-4 h-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"/></svg>添加客户</summary>
      <form method="POST" action="/customer/add" class="flex flex-wrap gap-3 items-end mt-3">
        <div><label class="block text-xs text-slate-500 mb-1">姓名 *</label><input type="text" name="name" required class="border rounded-lg px-3 py-2 text-sm" style="min-width:120px"></div>
        <div><label class="block text-xs text-slate-500 mb-1">电话 *</label><input type="text" name="phone" required class="border rounded-lg px-3 py-2 text-sm" style="min-width:130px"></div>
        <div><label class="block text-xs text-slate-500 mb-1">设备类型</label><select name="deviceType" class="border rounded-lg px-3 py-2 text-sm"><option value="">选择</option><option>台式电脑</option><option>笔记本电脑</option><option>打印机</option><option>显示器</option><option>网络设备</option><option>监控设备</option><option>其他</option></select></div>
        <div><label class="block text-xs text-slate-500 mb-1">设备型号</label><input type="text" name="deviceModel" class="border rounded-lg px-3 py-2 text-sm" style="min-width:120px"></div>
        <button type="submit" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm transition">添加客户</button>
      </form>
      </details>
    </div>
  <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">${cards || '<div class="col-span-full text-center py-12 text-slate-400 bg-white rounded-xl border">'+(kw?'未找到匹配「'+kw+'」的客户':'暂无客户数据')+'</div>'}</div></div>`, req.session.user));
});
app.get('/customer/:id', requireAuth, (req, res) => {
  const data = readData();
  const c = data.customers.find(x => x.id === req.params.id);
  if (!c) return res.redirect('/customers');
  const orders = data.orders.filter(o => o.customerPhone === c.phone).reverse();
  const delOrders = (data.deliveries||[]).filter(o => o.customerPhone === c.phone).reverse();
  const quoteOrders = (data.quotations||[]).filter(q => q.customerPhone === c.phone).reverse();
  const realCount = orders.length + delOrders.length + quoteOrders.length;
  const realSpent = orders.reduce((s, o) => s + (o.totalFee||0), 0);
  const sm = {'待处理':'bg-orange-100 text-orange-700','维修中':'bg-blue-100 text-blue-700','已完成':'bg-green-100 text-green-700','未支付':'bg-red-100 text-red-700','已取消':'bg-gray-100 text-gray-500'};
  const qsStatus = {draft:'bg-slate-100 text-slate-600',sent:'bg-blue-100 text-blue-600',confirmed:'bg-green-100 text-green-700',expired:'bg-red-100 text-red-600'};
  const rows = orders.map(o => `<tr class="border-b hover:bg-slate-50"><td class="px-4 py-3 font-mono text-xs">${o.orderNo}</td><td class="px-4 py-3">${o.repairType||'-'}</td><td class="px-4 py-3 text-xs text-slate-500">${(o.partsList||[]).map(p=>p.name).join(',')||'-'}</td><td class="px-4 py-3 font-medium">¥${(o.totalFee||0).toFixed(2)}</td><td class="px-4 py-3"><span class="badge ${sm[o.status]||''}">${o.status}</span></td><td class="px-4 py-3 text-xs text-slate-500">${safeDateShort(o.createdAt)}</td><td class="px-4 py-3"><a href="/order/${o.id}" class="text-blue-600 text-xs">详情</a></td></tr>`).join('');
  const delRows = delOrders.map(o => `<tr class="border-b hover:bg-slate-50 bg-blue-50/30"><td class="px-4 py-3 font-mono text-xs text-blue-600">${o.orderNo}</td><td class="px-4 py-3 text-blue-600">送货单</td><td class="px-4 py-3 text-xs text-slate-500">${o.delivery?o.delivery.items||'-':'-'}</td><td class="px-4 py-3 font-medium">-</td><td class="px-4 py-3"><span class="badge ${o.delivery&&o.delivery.status==='completed'?'bg-green-100 text-green-700':o.delivery&&o.delivery.status==='shipped'?'bg-blue-100 text-blue-700':'bg-orange-100 text-orange-700'}">${o.delivery?{'pending':'待送货','shipped':'送货中','completed':'已送达'}[o.delivery.status]||'待送货':'待送货'}</span></td><td class="px-4 py-3 text-xs text-slate-500">${safeDateShort(o.createdAt)}</td><td class="px-4 py-3"><a href="/delivery/${o.id}" class="text-blue-600 text-xs">详情</a></td></tr>`).join('');
  const quoteRows = quoteOrders.map(q => `<tr class="border-b hover:bg-slate-50 bg-purple-50/30"><td class="px-4 py-3 font-mono text-xs text-purple-600">${q.quotationNo}</td><td class="px-4 py-3 text-purple-600">报价单</td><td class="px-4 py-3 text-xs text-slate-500">${q.title||'-'}</td><td class="px-4 py-3 font-medium">¥${((q.items||[]).reduce((s,i)=>s+(i.price||0)*(i.qty||1),0)*(1-((q.discount&&q.discount.value||0)/100))*(1+(q.taxRate||0)/100)).toFixed(2)}</td><td class="px-4 py-3"><span class="badge ${qsStatus[q.status]||'bg-slate-100 text-slate-600'}">${{draft:'草稿',sent:'已发送',confirmed:'已确认',expired:'已过期'}[q.status]||q.status}</span></td><td class="px-4 py-3 text-xs text-slate-500">${safeDateShort(q.createdAt)}</td><td class="px-4 py-3"><a href="/quotation/${q.id}" class="text-purple-600 text-xs">详情</a></td></tr>`).join('');
  const allRows = (rows + quoteRows + delRows) || '<tr><td colspan="7" class="px-4 py-8 text-center text-slate-400">暂无记录</td></tr>';

  res.send(html('客户详情', `
  <div class="max-w-5xl mx-auto">
    <div class="flex items-center gap-3 mb-6">
      <a href="/customers" class="text-slate-400 hover:text-slate-600">&larr;</a>
      <div class="flex-1"><h1 class="text-2xl font-bold">${c.name}</h1><p class="text-slate-500 text-sm">客户详情与维修记录</p></div>
      ${req.session.user.role === 'admin' ? `<button onclick="showEditCust()" class="px-3 py-1.5 bg-slate-600 hover:bg-slate-500 text-white text-xs rounded-lg transition mr-2">编辑</button><form method="POST" action="/customer/${c.id}/delete" onsubmit="return confirm('确认删除客户「${c.name}」？此操作不可恢复！')" class="inline"><button type="submit" class="px-3 py-1.5 bg-red-500 hover:bg-red-600 text-white text-xs rounded-lg transition">删除客户</button></form>` : ''}
    </div>
    <div class="bg-white rounded-xl border p-6 mb-6"><div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm"><div><span class="text-slate-500">姓名:</span> ${c.name}</div><div><span class="text-slate-500">电话:</span> ${c.phone}</div><div><span class="text-slate-500">设备类型:</span> ${c.deviceType||'-'}</div><div><span class="text-slate-500">设备型号:</span> ${c.deviceModel||'-'}</div><div><span class="text-slate-500">工单数:</span> <b>${realCount}</b></div><div><span class="text-slate-500">消费总额:</span> <b class="text-green-600">¥${realSpent.toFixed(2)}</b></div><div><span class="text-slate-500">首次到店:</span> ${c.createdAt?safeDateShort(c.createdAt):'-'}</div><div><span class="text-slate-500">最近到店:</span> ${c.lastVisit?safeDateShort(c.lastVisit):'-'}</div></div></div>
    <div class="bg-white rounded-xl border overflow-x-auto"><div class="px-5 py-4 border-b"><h2 class="font-semibold">服务记录</h2></div><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-3">单号</th><th class="px-4 py-3">类型</th><th class="px-4 py-3">内容</th><th class="px-4 py-3">收费</th><th class="px-4 py-3">状态</th><th class="px-4 py-3">时间</th><th class="px-4 py-3">操作</th></tr></thead><tbody>${allRows}</tbody></table></div>
  </div>
  <div id="editCustModal" class="hidden fixed inset-0 bg-black/30 flex items-center justify-center z-50" onclick="if(event.target===this)closeEditCust()"><div class="bg-white rounded-xl p-6 w-96 shadow-xl" onclick="event.stopPropagation()"><h3 class="font-semibold mb-4">编辑客户信息</h3><form method="POST" action="/customer/${c.id}/edit" class="space-y-3"><div><label class="block text-xs text-slate-500 mb-1">姓名</label><input type="text" name="name" value="${c.name.replace(/"/g,'&quot;')}" required class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-xs text-slate-500 mb-1">电话</label><input type="text" name="phone" value="${c.phone}" required class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-xs text-slate-500 mb-1">设备类型</label><input type="text" name="deviceType" value="${c.deviceType||''}" class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-xs text-slate-500 mb-1">设备型号</label><input type="text" name="deviceModel" value="${c.deviceModel||''}" class="w-full border rounded-lg px-3 py-2 text-sm"></div><div class="flex gap-2 justify-end pt-2"><button type="button" onclick="closeEditCust()" class="px-4 py-2 border rounded-lg text-sm text-slate-600 hover:bg-slate-50">取消</button><button type="submit" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500">保存</button></div></form></div></div>
  <script>function showEditCust(){document.getElementById('editCustModal').classList.remove('hidden');}function closeEditCust(){document.getElementById('editCustModal').classList.add('hidden');}</script>`, req.session.user));
});

// ========== 添加客户（管理员） ==========
app.post('/customer/add', requirePerm('customer:*'), (req, res) => {
  const data = readData();
  const { name, phone, deviceType, deviceModel } = req.body;
  if (!name || !phone) return res.redirect('/customers?msg='+encodeURIComponent('请填写姓名和电话'));
  const existing = data.customers.find(c => c.phone === phone);
  if (existing) return res.redirect('/customers?msg='+encodeURIComponent('该电话已存在客户：'+existing.name));
  data.customers.push({
    id: Date.now().toString(), name, phone,
    deviceType: deviceType||'', deviceModel: deviceModel||'',
    orderCount: 0, totalSpent: 0,
    createdAt: new Date().toISOString(), lastVisit: new Date().toISOString(),
    storeId: req.session.storeId || 'default'
  });
  saveData(data);
  logAction(req.session.user.name, '添加客户', req.body.name+' '+req.body.phone);
  res.redirect('/customers?msg='+encodeURIComponent('客户 '+name+' 添加成功'));
});

// ========== 删除客户（管理员） ==========
app.post('/customer/:id/delete', requirePerm('customer:*'), (req, res) => {
  const data = readData();
  const c = data.customers.find(x => x.id === req.params.id);
  if (!c) return res.redirect('/customers?msg='+encodeURIComponent('客户不存在'));
  moveToTrash('customer', c, req.session.user);
  data.customers = data.customers.filter(x => x.id !== req.params.id);
  saveData(data);
  logAction(req.session.user.name, '删除客户(回收站)', c.name);
  res.redirect('/customers');
});

// ========== 编辑客户 ==========
app.post('/customer/:id/edit', requirePerm('customer:*'), (req, res) => {
  const data = readData();
  const c = data.customers.find(x => x.id === req.params.id);
  if (!c) return res.redirect('/customers?msg='+encodeURIComponent('客户不存在'));
  if (req.body.name) c.name = req.body.name;
  if (req.body.phone) c.phone = req.body.phone;
  c.deviceType = req.body.deviceType || '';
  c.deviceModel = req.body.deviceModel || '';
  saveData(data);
  logAction(req.session.user.name, '编辑客户', c.name);
  res.redirect('/customer/'+c.id);
});
app.get('/users', requireAdmin, (req, res) => {
  const data = readData();
  const stores = data.stores || [];
  const storeMap = {}; stores.forEach(s => storeMap[s.id] = s.name);
  const posOpts = POSITIONS.map(p => '<option value="'+p.id+'">'+p.name+'</option>').join('');
  const storeOpts = '<option value="">不限门店</option>' + stores.map(s => '<option value="'+s.id+'">'+s.name+'</option>').join('');
  const msg = req.query.msg ? `<div class="mb-4 px-4 py-3 rounded-lg text-sm ${req.query.msg.includes('成功')||req.query.msg.includes('已更新')?'bg-green-50 border border-green-200 text-green-700':'bg-red-50 border border-red-200 text-red-700'}">${sanitize(req.query.msg)}</div>` : '';
  const rows = data.users.map(u => {
    const pos = POSITION_MAP[u.position||'staff'];
    const posName = pos ? pos.name : '员工';
    const posColor = pos ? pos.color : 'bg-slate-100 text-slate-600';
    const storeName = u.storeId ? (storeMap[u.storeId]||'未知门店') : (u.role==='admin'?'全店':'未分配');
    return `<tr class="border-b hover:bg-slate-50"><td class="px-4 py-3">${sanitize(u.username)}</td><td class="px-4 py-3">${sanitize(u.name||'-')}</td><td class="px-4 py-3"><span class="badge ${posColor}">${posName}</span></td><td class="px-4 py-3 text-xs text-slate-500">${storeName}</td><td class="px-4 py-3">${u.phone?'<span class="text-slate-700">'+sanitize(u.phone)+'</span>':'<span class="text-xs text-slate-300">未绑定</span>'}</td><td class="px-4 py-3"><span class="badge ${u.role==='admin'?'bg-purple-100 text-purple-700':'bg-slate-100 text-slate-600'}">${u.role==='admin'?'管理员':'员工'}</span></td><td class="px-4 py-3">${u.username==='admin'?'<span class="text-xs text-slate-400">系统保留</span>':'<a href="/user/'+u.id+'/edit" class="text-blue-600 text-xs hover:underline mr-2">编辑</a><a href="/user/'+u.id+'/delete" class="text-red-500 text-xs hover:text-red-700" onclick="return confirm(\'确认删除用户 '+sanitize(u.username)+'？\')">删除</a>'}</td></tr>`;
  }).join('');
  const currentUser = data.users.find(u => u.id === req.session.user.id);
  res.send(html('用户管理', `
  <div class="max-w-6xl mx-auto">
    <div class="mb-6"><h1 class="text-2xl font-bold">用户与权限管理</h1><p class="text-sm text-slate-500 mt-1">管理员工账号、门店关联和职位权限</p></div>
    ${msg}
    <div class="bg-white rounded-xl border p-6 mb-6">
      <h2 class="font-semibold mb-4">添加用户</h2>
      <form method="POST" action="/user/add" class="flex gap-3 items-end flex-wrap">
        <div><label class="block text-xs text-slate-500 mb-1">用户名 *</label><input type="text" name="username" required class="border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-xs text-slate-500 mb-1">密码 *</label><input type="password" name="password" required class="border rounded-lg px-3 py-2 text-sm" minlength="6"></div>
        <div><label class="block text-xs text-slate-500 mb-1">姓名</label><input type="text" name="name" class="border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-xs text-slate-500 mb-1">职位</label><select name="position" class="border rounded-lg px-3 py-2 text-sm">${posOpts}</select></div>
        <div><label class="block text-xs text-slate-500 mb-1">所属门店</label><select name="storeId" class="border rounded-lg px-3 py-2 text-sm">${storeOpts}</select></div>
        <div><label class="block text-xs text-slate-500 mb-1">角色</label><select name="role" class="border rounded-lg px-3 py-2 text-sm"><option value="staff">员工</option><option value="admin">管理员</option></select></div>
        <div><label class="block text-xs text-slate-500 mb-1">手机号</label><input type="text" name="phone" class="border rounded-lg px-3 py-2 text-sm" placeholder="11位手机号"></div>
        <button type="submit" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">添加</button>
      </form>
    </div>
    <div class="bg-white rounded-xl border overflow-x-auto mb-6"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-3">用户名</th><th class="px-4 py-3">姓名</th><th class="px-4 py-3">职位</th><th class="px-4 py-3">所属门店</th><th class="px-4 py-3">绑定手机号</th><th class="px-4 py-3">角色</th><th class="px-4 py-3">操作</th></tr></thead><tbody>${rows}</tbody></table></div>
    <!-- 绑定手机号 -->
    <div class="bg-white rounded-xl border p-6 mb-6">
      <h2 class="font-semibold mb-4 flex items-center gap-2"><svg class="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"/></svg>绑定手机号（扫码登录）</h2>
      <p class="text-xs text-slate-400 mb-4">为已有用户绑定手机号，绑定后可用手机号扫码登录系统</p>
      <form method="POST" action="/user/bind-phone" class="flex gap-3 items-end flex-wrap">
        <div><label class="block text-xs text-slate-500 mb-1">选择用户</label><select name="userId" class="border rounded-lg px-3 py-2 text-sm">${data.users.map(u => '<option value="'+u.id+'">'+sanitize(u.username)+' ('+sanitize(u.name||'')+')'+(u.phone?' · 已绑定':'')+'</option>').join('')}</select></div>
        <div><label class="block text-xs text-slate-500 mb-1">手机号</label><input type="text" name="phone" required class="border rounded-lg px-3 py-2 text-sm" placeholder="输入11位手机号" pattern="[0-9]{11}" title="请输入11位手机号"></div>
        <button type="submit" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm transition">绑定</button>
      </form>
    </div>
    <div class="bg-white rounded-xl border p-6">
      <h2 class="font-semibold mb-4 flex items-center gap-2"><svg class="w-4 h-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>修改密码</h2>
      <form method="POST" action="/user/change-password" class="max-w-md space-y-3">
        <input type="hidden" name="userId" value="${req.session.user.id}">
        <div><label class="block text-xs text-slate-500 mb-1">当前登录账号</label><input type="text" value="${sanitize(req.session.user.name)} (${sanitize(req.session.user.username)})" disabled class="w-full border border-slate-200 bg-slate-50 rounded-lg px-3 py-2 text-sm text-slate-500"></div>
        <div><label class="block text-xs text-slate-500 mb-1">原密码 *</label><input type="password" name="oldPassword" required class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="输入当前密码"></div>
        <div><label class="block text-xs text-slate-500 mb-1">新密码 *</label><input type="password" name="newPassword" required minlength="6" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="至少6位字符"></div>
        <div><label class="block text-xs text-slate-500 mb-1">确认新密码 *</label><input type="password" name="confirmPassword" required minlength="6" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="再次输入新密码"></div>
        <button type="submit" class="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm transition">更新密码</button>
      </form>
    </div>
  </div>`, req.session.user));
});
app.post('/user/add', requireAdmin, (req, res) => {
  const data = readData();
  const { username, password, name, role } = req.body;
  if (!username || !password) return res.redirect('/users?msg='+encodeURIComponent('用户名和密码不能为空'));
  if (password.length < 6) return res.redirect('/users?msg='+encodeURIComponent('密码至少6位'));
  if (data.users.find(u => u.username === username)) return res.redirect('/users?msg='+encodeURIComponent('用户名已存在'));
  data.users.push({ id:Date.now().toString(), username, password:bcrypt.hashSync(password, SALT_ROUNDS), name:name||username, role:role||'staff', position:req.body.position||'staff', storeId:req.body.storeId||'', phone:req.body.phone||'' });
  saveData(data);
  logAction(req.session.user.name, '添加用户', req.body.username);
  res.redirect('/users?msg='+encodeURIComponent('用户添加成功'));
});
app.post('/user/bind-phone', requireAdmin, (req, res) => {
  const data = readData();
  const { userId, phone } = req.body;
  if (!userId) return res.redirect('/users?msg='+encodeURIComponent('请选择用户'));
  if (!phone || !/^1[3-9]\d{9}$/.test(phone)) return res.redirect('/users?msg='+encodeURIComponent('请输入有效的11位手机号'));
  const user = data.users.find(u => u.id === userId);
  if (!user) return res.redirect('/users?msg='+encodeURIComponent('用户不存在'));
  // 检查手机号是否已被其他用户绑定
  const other = data.users.find(u => u.phone === phone && u.id !== userId);
  if (other) return res.redirect('/users?msg='+encodeURIComponent('该手机号已被用户 '+sanitize(other.username)+' 绑定'));
  user.phone = phone;
  saveData(data);
  logAction(req.session.user.name, '绑定手机号', '用户:'+user.username+' 绑定手机号:'+phone);
  res.redirect('/users?msg='+encodeURIComponent('手机号绑定成功'));
});
app.post('/user/change-password', requireAuth, (req, res) => {
  const data = readData();
  const { userId, oldPassword, newPassword, confirmPassword } = req.body;

  // 只能修改自己的密码
  if (userId !== req.session.user.id) return res.redirect('/users?msg='+encodeURIComponent('只能修改自己的密码'));

  const user = data.users.find(u => u.id === userId);
  if (!user) return res.redirect('/users?msg='+encodeURIComponent('用户不存在'));

  // 验证原密码
  if (!bcrypt.compareSync(oldPassword, user.password)) return res.redirect('/users?msg='+encodeURIComponent('原密码错误'));

  // 验证新密码
  if (!newPassword || newPassword.length < 6) return res.redirect('/users?msg='+encodeURIComponent('新密码至少6位'));
  if (newPassword !== confirmPassword) return res.redirect('/users?msg='+encodeURIComponent('两次输入的新密码不一致'));
  if (oldPassword === newPassword) return res.redirect('/users?msg='+encodeURIComponent('新密码不能与原密码相同'));

  // 使用 bcrypt 12 轮加密保存
  user.password = bcrypt.hashSync(newPassword, SALT_ROUNDS);
  saveData(data);
  logAction(req.session.user.name, '修改密码', '用户:'+(req.body.userId||req.session.user.name));
  res.redirect('/users?msg='+encodeURIComponent('密码已更新成功'));
});
app.get('/user/:id/delete', requireAdmin, (req, res) => {
  const data = readData();
  const delUser = data.users.find(u => u.id === req.params.id);
  if (delUser) moveToTrash("user", delUser, req.session.user);
    if (delUser) moveToTrash("user", delUser, req.session.user);
  if (!delUser) return res.redirect('/users');
  data.users = data.users.filter(u => u.id !== req.params.id);
  saveData(data);
  logAction(req.session.user.name, '删除用户', delUser.username);
  res.redirect('/users');
});
app.get('/user/:id/edit', requireAdmin, (req, res) => {
  const data = readData();
  const u = data.users.find(x => x.id === req.params.id);
  if (!u) return res.redirect('/users');
  const stores = data.stores || [];
  const storeOpts = '<option value="">不限门店</option>' + stores.map(s => '<option value="'+s.id+'" '+(s.id===u.storeId?'selected':'')+'>'+s.name+'</option>').join('');
  const posOpts = POSITIONS.map(p => '<option value="'+p.id+'" '+(p.id===(u.position||'staff')?'selected':'')+'>'+p.name+'</option>').join('');
  res.send(html('编辑用户', '<div class="max-w-lg mx-auto"><div class="flex items-center gap-3 mb-6"><a href="/users" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">编辑用户</h1><p class="text-sm text-slate-500">'+u.username+'</p></div></div><form method="POST" action="/user/'+u.id+'/update" class="bg-white rounded-xl border p-6 space-y-4"><div><label class="block text-sm font-medium mb-1">姓名</label><input type="text" name="name" value="'+(u.name||'').replace(/"/g,'&quot;')+'" class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-sm font-medium mb-1">职位</label><select name="position" class="w-full border rounded-lg px-3 py-2 text-sm">'+posOpts+'</select></div><div><label class="block text-sm font-medium mb-1">所属门店</label><select name="storeId" class="w-full border rounded-lg px-3 py-2 text-sm">'+storeOpts+'</select></div><div><label class="block text-sm font-medium mb-1">角色</label><select name="role" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="staff" '+(u.role==='staff'?'selected':'')+'>员工</option><option value="admin" '+(u.role==='admin'?'selected':'')+'>管理员</option></select></div><div><label class="block text-sm font-medium mb-1">手机号</label><input type="text" name="phone" value="'+(u.phone||'')+'" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="11位手机号"></div><div><label class="block text-sm font-medium mb-1">新密码（留空不修改）</label><input type="password" name="password" class="w-full border rounded-lg px-3 py-2 text-sm" minlength="6" placeholder="不修改请留空"></div><div class="flex gap-2"><button type="submit" class="px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">保存</button><a href="/users" class="px-5 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</a></div></form></div>', req.session.user));
});
app.post('/user/:id/update', requireAdmin, (req, res) => {
  const data = readData();
  const u = data.users.find(x => x.id === req.params.id);
  if (!u) return res.redirect('/users');
  u.name = req.body.name || u.name;
  u.position = req.body.position || u.position || 'staff';
  u.storeId = req.body.storeId || '';
  u.role = req.body.role || u.role;
  u.phone = req.body.phone || '';
  if (req.body.password && req.body.password.length >= 6) u.password = bcrypt.hashSync(req.body.password, SALT_ROUNDS);
  saveData(data);
  logAction(req.session.user.name, '编辑用户', u.username);
  res.redirect('/users?msg='+encodeURIComponent('用户已更新'));
});

// ========== 供应商管理 ==========
app.get('/suppliers', requirePerm('purchase:*'), (req, res) => {
  const data = readData();
  if (!data.suppliers) data.suppliers = [];
  const kw = (req.query.keyword||'').trim().toLowerCase();
  let list = data.suppliers;
  if (kw) list = list.filter(s => (s.name||'').toLowerCase().includes(kw) || (s.contact||'').toLowerCase().includes(kw) || (s.phone||'').includes(kw));
  const cards = list.map(s => `
    <div class="bg-white rounded-xl border p-5 card">
      <div class="flex items-center gap-3 mb-3">
        <div class="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center"><span class="text-purple-600 font-bold">${(s.name||'?')[0]}</span></div>
        <div><h3 class="font-semibold">${s.name}</h3><p class="text-xs text-slate-400">${s.contact||'-'}</p></div>
      </div>
      <div class="text-xs text-slate-500 space-y-1"><div>电话: ${s.phone||'-'}</div><div>地址: ${s.address||'-'}</div></div>
      <div class="mt-3 pt-3 border-t flex justify-between items-center"><a href="/supplier/${s.id}" class="text-blue-600 text-xs hover:underline font-medium">详情</a><a href="/supplier/${s.id}/delete" class="text-red-500 text-xs" onclick="return confirm('确认删除供应商？')">删除</a></div>
    </div>`).join('') || '<div class="col-span-full text-center py-12 text-slate-400">'+(kw?'未找到匹配供应商':'暂无供应商')+'</div>';

  res.send(html('供应商管理', `
  <div class="max-w-6xl mx-auto">
    <div class="flex items-center justify-between mb-6"><div><h1 class="text-2xl font-bold">供应商管理</h1><p class="text-sm text-slate-500">共 ${data.suppliers.length} 家供应商${kw?'，匹配 '+list.length+' 家':''}</p></div><div class="flex gap-2"><a href="/api/export/suppliers" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm">导出 Excel</a></div></div>
    <div class="bg-white rounded-xl border p-4 mb-4">
      <form method="GET" class="flex gap-3 items-center">
        <input type="text" name="keyword" value="${req.query.keyword||''}" placeholder="搜索名称/联系人/电话..." class="border rounded-lg px-3 py-2 text-sm min-w-[200px]">
        <button type="submit" class="px-4 py-2 bg-slate-700 text-white rounded-lg text-sm">搜索</button>
        ${kw?'<a href="/suppliers" class="text-sm text-slate-400 hover:text-slate-600">清除筛选</a>':''}
      </form>
    </div>
    <div class="bg-white rounded-xl border p-6 mb-6">
      <h2 class="font-semibold mb-4">添加供应商</h2>
      <form method="POST" action="/supplier/add" class="flex gap-3 items-end flex-wrap">
        <div><label class="block text-xs text-slate-500 mb-1">名称 *</label><input type="text" name="name" required class="border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-xs text-slate-500 mb-1">联系人</label><input type="text" name="contact" class="border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-xs text-slate-500 mb-1">电话</label><input type="text" name="phone" class="border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-xs text-slate-500 mb-1">地址</label><input type="text" name="address" class="border rounded-lg px-3 py-2 text-sm" style="min-width:200px"></div>
        <button type="submit" class="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm">添加</button>
      </form>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">${cards}</div>
  </div>`, req.session.user));
});
app.post('/supplier/add', requirePerm('purchase:*'), (req, res) => {
  const data = readData();
  if (!data.suppliers) data.suppliers = [];
  data.suppliers.push({ id: Date.now().toString(), name: req.body.name, contact: req.body.contact||'', phone: req.body.phone||'', address: req.body.address||'', createdAt: new Date().toISOString() });
  saveData(data);
  logAction(req.session.user.name, '添加供应商', req.body.name);
  res.redirect('/suppliers');
});
app.get('/supplier/:id/delete', requirePerm('purchase:*'), (req, res) => {
  const data = readData();
  const s = (data.suppliers||[]).find(x => x.id === req.params.id);
    if (s) moveToTrash("supplier", s, req.session.user);
  data.suppliers = (data.suppliers||[]).filter(x => x.id !== req.params.id);
  saveData(data);
  if (s) logAction(req.session.user.name, '删除供应商', s.name);
  res.redirect('/suppliers');
});


}; // end module.exports
