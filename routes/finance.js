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

// ========== 财务对账 ==========
// ========== 财务对账 ==========

app.get('/finance', requirePerm('finance:view'), (req, res) => {
  const data = readData();
  const now = new Date();
  const startStr = req.query.start || (now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-01');
  const endStr = req.query.end || now.toISOString().slice(0,10);
  const start = new Date(startStr);
  const end = new Date(endStr+'T23:59:59');
  const orders = (data.orders||[]).filter(o => { const d = new Date(o.createdAt); return d >= start && d <= end && o.status === '已完成'; });
  const purchases = (data.purchases||[]).filter(p => { const d = new Date(p.createdAt); return d >= start && d <= end; });
  const revenue = orders.reduce((s,o) => s+(o.totalFee||0), 0);
  const labor = orders.reduce((s,o) => s+(o.laborFee||0), 0);
  const partsCost = orders.reduce((s,o) => s+(o.partsCost||0), 0);
  const purchaseTotal = purchases.reduce((s,p) => s+(p.items||[]).reduce((si,i) => si+(i.price||0)*(i.qty||1),0), 0);
  const profit = revenue - partsCost;

  const pmMap = {}; orders.forEach(o => { const pm = o.paymentMethod||'现金'; pmMap[pm] = (pmMap[pm]||0)+(o.totalFee||0); });
  const pmRows = Object.entries(pmMap).map(([k,v]) => '<tr class="border-b"><td class="px-4 py-2 text-sm">'+k+'</td><td class="px-4 py-2 text-sm text-right font-medium">¥'+v.toFixed(2)+'</td><td class="px-4 py-2 text-sm text-right">'+(v/revenue*100).toFixed(1)+'%</td></tr>').join('');

  res.send(html('财务对账','<div class="max-w-6xl mx-auto"><div class="mb-6"><div class="flex justify-between items-center"><div><h1 class="text-2xl font-bold">财务对账</h1><p class="text-sm text-slate-500 mt-1">收支明细与利润分析</p></div><div><a href="/api/export/finance?start='+startStr+'&end='+endStr+'" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm">导出 Excel</a></div></div><form class="flex gap-2 mt-4 items-end"><div><label class="block text-xs font-medium mb-1 text-slate-500">开始日期</label><input type="date" name="start" value="'+startStr+'" class="border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-xs font-medium mb-1 text-slate-500">结束日期</label><input type="date" name="end" value="'+endStr+'" class="border rounded-lg px-3 py-2 text-sm"></div><button class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">查询</button></form></div><div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6"><div class="bg-white rounded-xl border p-4"><p class="text-xs text-slate-500">已完成工单</p><p class="text-2xl font-bold mt-1">'+orders.length+'</p></div><div class="bg-white rounded-xl border p-4"><p class="text-xs text-slate-500">总收入</p><p class="text-2xl font-bold mt-1 text-green-600">¥'+revenue.toFixed(2)+'</p></div><div class="bg-white rounded-xl border p-4"><p class="text-xs text-slate-500">配件成本</p><p class="text-2xl font-bold mt-1 text-orange-600">¥'+partsCost.toFixed(2)+'</p></div><div class="bg-white rounded-xl border p-4"><p class="text-xs text-slate-500">毛利</p><p class="text-2xl font-bold mt-1 '+(profit>=0?'text-blue-600':'text-red-600')+'">¥'+profit.toFixed(2)+'</p></div></div><div class="grid grid-cols-2 gap-4 mb-6"><div class="bg-white rounded-xl border p-5"><h3 class="text-sm font-semibold mb-4">收入明细</h3><div class="space-y-3"><div class="flex justify-between text-sm"><span class="text-slate-500">人工费收入</span><span class="font-medium">¥'+labor.toFixed(2)+'</span></div><div class="flex justify-between text-sm"><span class="text-slate-500">配件费收入</span><span class="font-medium">¥'+(revenue-labor).toFixed(2)+'</span></div><div class="border-t pt-2 flex justify-between text-sm font-semibold"><span>合计收入</span><span class="text-green-600">¥'+revenue.toFixed(2)+'</span></div></div></div><div class="bg-white rounded-xl border p-5"><h3 class="text-sm font-semibold mb-4">支出明细</h3><div class="space-y-3"><div class="flex justify-between text-sm"><span class="text-slate-500">工单配件成本</span><span class="font-medium">¥'+partsCost.toFixed(2)+'</span></div><div class="flex justify-between text-sm"><span class="text-slate-500">采购订货金额</span><span class="font-medium">¥'+purchaseTotal.toFixed(2)+'</span></div><div class="border-t pt-2 flex justify-between text-sm font-semibold"><span>合计支出</span><span class="text-orange-600">¥'+(partsCost+purchaseTotal).toFixed(2)+'</span></div></div></div></div><div class="grid grid-cols-2 gap-4 mb-6"><div class="bg-white rounded-xl border p-5"><h3 class="text-sm font-semibold mb-4">付款方式分布</h3><table class="w-full text-sm"><thead><tr class="bg-slate-50"><th class="px-4 py-2 text-left text-xs font-medium">方式</th><th class="px-4 py-2 text-right text-xs font-medium">金额</th><th class="px-4 py-2 text-right text-xs font-medium">占比</th></tr></thead><tbody>'+pmRows+'</tbody></table></div><div class="bg-white rounded-xl border p-5"><h3 class="text-sm font-semibold mb-4">利润概览</h3><div class="space-y-3"><div class="flex justify-between text-sm"><span class="text-slate-500">总收入</span><span class="font-medium text-green-600">¥'+revenue.toFixed(2)+'</span></div><div class="flex justify-between text-sm"><span class="text-slate-500">配件成本</span><span class="font-medium text-orange-600">-¥'+partsCost.toFixed(2)+'</span></div><div class="border-t pt-2 flex justify-between text-sm font-semibold"><span>毛利</span><span class="'+(profit>=0?'text-blue-600':'text-red-600')+'">¥'+profit.toFixed(2)+'</span></div><div class="flex justify-between text-xs text-slate-400"><span>毛利率</span><span>'+(revenue>0?(profit/revenue*100).toFixed(1):'0.0')+'%</span></div></div></div></div></div>', req.session.user));
});

// 财务对账导出
app.get('/api/export/finance', requireAuth, (req, res) => {
  try {
    const data = readData();
    const start = new Date(req.query.start||'2000-01-01');
    const end = new Date((req.query.end||new Date().toISOString().slice(0,10))+'T23:59:59');
    const orders = (data.orders||[]).filter(o => { const d=new Date(o.createdAt); return d>=start&&d<=end && o.status==='已完成'; });
    const rows = orders.map(o => ({'工单号':o.orderNo,'客户':o.customerName,'电话':o.customerPhone,'设备':o.deviceType||'','故障':o.faultDescription||'','维修费':(o.laborFee||0).toFixed(2),'配件费':(o.partsCost||0).toFixed(2),'总金额':(o.totalFee||0).toFixed(2),'支付方式':o.paymentMethod||'','状态':o.status,'完成时间':o.completedAt?safeDate(o.completedAt):''}));
    const wb = require('xlsx').utils.book_new();
    const ws = require('xlsx').utils.json_to_sheet(rows);
    require('xlsx').utils.book_append_sheet(wb, ws, '财务对账');
    const buf = require('xlsx').write(wb, {type:'buffer', bookType:'xlsx'});
    const fn = '财务对账_'+req.query.start+'~'+req.query.end+'.xlsx';
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename='+encodeURIComponent(fn));
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败: '+e.message); }
});




// ========== 微信通知 ==========
// ========== 微信通知 ==========

// 获取微信 Access Token
// wechatTokenCache 由 H 传入


















// 发送模板消息
// sendWechatTemplate 由 H 传入


// 手动触发微信通知（在工单详情页操作）
app.post('/api/notify/wechat', requireAuth, async (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.body.id);
  if (!order) return res.json({error:'工单不存在'});
  const sent = await sendWechatTemplate(order, data.settings);
  if (sent) {
    if (!order.timeline) order.timeline = [];
    order.timeline.push({action:'微信通知客户取件', operator:req.session.user.name, time:new Date().toISOString()});
    saveData(data);
    res.json({ok:true});
  } else {
    res.json({ok:false, error:'发送失败，请确认已配置微信AppID/Secret/模板ID'});
  }
});

// 测试微信配置
app.get('/api/wechat/test', requireAuth, async (req, res) => {
  const data = readData();
  const token = await getWechatToken(data.settings);
  res.json({ok:!!token, msg: token ? 'AccessToken获取成功' : '获取失败，请检查AppID和AppSecret' });
});




// ========== 客户小程序 API ==========
// ========== 客户小程序 API ==========

// 客户查询API（小程序使用）
app.get('/api/customer/order', (req, res) => {
  const data = readData();
  const { phone, orderNo } = req.query;
  if (!phone && !orderNo) return res.json({error:'请提供手机号或工单号'});
  let orders = data.orders || [];
  if (phone) orders = orders.filter(o => o.customerPhone === phone);
  if (orderNo) orders = orders.filter(o => o.orderNo === orderNo);
  orders = orders.slice(0, 10).map(o => ({
    id: o.id, orderNo: o.orderNo, customerName: o.customerName,
    deviceType: o.deviceType, status: o.status,
    faultDescription: o.faultDescription,
    totalFee: o.totalFee, createdAt: o.createdAt,
    completedAt: o.completedAt || null,
    timeline: (o.timeline||[]).slice(-5)
  }));
  res.json({list: orders, store: {name: (data.settings||{}).storeName, phone: (data.settings||{}).storePhone, address: (data.settings||{}).storeAddress}});
});

// 客户绑定微信OpenID
app.post('/api/customer/bind-wechat', (req, res) => {
  const data = readData();
  const { phone, openId } = req.body;
  if (!phone || !openId) return res.json({error:'参数不完整'});
  if (!data.wechatBindings) data.wechatBindings = [];
  const existing = data.wechatBindings.find(b => b.phone === phone);
  if (existing) existing.openId = openId;
  else data.wechatBindings.push({phone, openId, createdAt: new Date().toISOString()});
  saveData(data);
  res.json({ok:true});
});





}; // end module.exports
