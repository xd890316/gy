// 自动提取模块 — 由 smart-extract.js 生成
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

// ========== 师傅登录页面渲染 ==========
function renderTechLogin(err) {
  return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>师傅登录 · 维修管理系统</title>\n'+
'<style>\n'+
':root{--teal:oklch(65% .14 170);--teal-bright:oklch(72% .16 170);--teal-dim:oklch(50% .12 170);--bg-page:oklch(96% .004 170);--bg-card:#fff;--bg-elevated:oklch(94% .004 170);--border-light:oklch(88% .005 170);--border-focus:oklch(65% .14 170 / .45);--text-primary:oklch(20% .008 170);--text-secondary:oklch(40% .008 170);--text-muted:oklch(55% .006 170);--text-dim:oklch(68% .004 170);--red-soft:oklch(50% .12 25);--red-bg:oklch(90% .04 25);--font-display:system-ui,"PingFang SC","Microsoft YaHei",sans-serif;--ease-expo:cubic-bezier(.16,1,.3,1);--ease-quart:cubic-bezier(.25,1,.5,1)}\n'+
'*,*::before,*::after{margin:0;padding:0;box-sizing:border-box}\n'+
'body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--bg-page);font-family:"Noto Sans SC",system-ui,sans-serif;position:relative;overflow:hidden}\n'+
'.bg-pattern{position:absolute;inset:0;background-image:linear-gradient(oklch(88% .005 170) 1px,transparent 1px),linear-gradient(90deg,oklch(88% .005 170) 1px,transparent 1px);background-size:48px 48px;opacity:.4;mask-image:radial-gradient(ellipse 70% 60% at 50% 45%,black,transparent 75%)}\n'+
'.bg-glow{position:absolute;border-radius:50%;filter:blur(100px);pointer-events:none}\n'+
'.bg-glow-1{width:480px;height:480px;top:-15%;right:-10%;background:oklch(65% .12 170 / .08)}\n'+
'.bg-glow-2{width:350px;height:350px;bottom:-12%;left:-8%;background:oklch(55% .1 190 / .05)}\n'+
'.login-wrap{position:relative;z-index:2;width:100%;max-width:400px;padding:20px}\n'+
'.login-card{background:var(--bg-card);border:1px solid var(--border-light);border-radius:20px;padding:44px 36px 32px;box-shadow:0 2px 8px rgba(0,0,0,.04),0 8px 32px rgba(0,0,0,.05);animation:cardIn .7s var(--ease-expo) both}\n'+
'@keyframes cardIn{0%{opacity:0;transform:translateY(20px) scale(.98)}100%{opacity:1;transform:translateY(0) scale(1)}}\n'+
'.brand{text-align:center;margin-bottom:28px;animation:fadeSlide .5s var(--ease-expo) .12s both}\n'+
'@keyframes fadeSlide{0%{opacity:0;transform:translateY(10px)}100%{opacity:1;transform:translateY(0)}}\n'+
'.brand-icon{display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;background:linear-gradient(135deg,oklch(65% .12 170 / .12),oklch(65% .12 170 / .03));border-radius:50%;margin-bottom:14px}\n'+
'.brand-name{font-family:var(--font-display);font-size:20px;font-weight:700;color:var(--text-primary)}\n'+
'.brand-desc{font-size:12.5px;color:var(--text-muted);margin-top:5px}\n'+
'.error-box{display:flex;align-items:center;gap:8px;background:var(--red-bg);border:1px solid oklch(75% .08 25 / .4);color:var(--red-soft);padding:10px 14px;border-radius:10px;margin-bottom:20px;font-size:13px;animation:shakeIn .35s var(--ease-expo)}\n'+
'@keyframes shakeIn{0%{opacity:0;transform:translateX(-8px)}50%{transform:translateX(3px)}100%{opacity:1;transform:translateX(0)}}\n'+
'.form-group{margin-bottom:14px;animation:fadeSlide .45s var(--ease-expo) .2s both}\n'+
'.form-group:nth-child(2){animation-delay:.25s}\n'+
'.form-input{display:block;width:100%;padding:13px 16px;background:var(--bg-elevated);border:1px solid var(--border-light);border-radius:11px;color:var(--text-primary);font-size:14px;font-family:"Noto Sans SC",system-ui,sans-serif;outline:none;transition:border-color .2s,box-shadow .2s}\n'+
'.form-input:focus{background:#fff;border-color:var(--border-focus);box-shadow:0 0 0 3px oklch(65% .14 170 / .1)}\n'+
'.form-input::placeholder{color:var(--text-dim);font-weight:300}\n'+
'.btn-group{animation:fadeSlide .45s var(--ease-expo) .3s both}\n'+
'.btn-login{width:100%;padding:13px 24px;background:linear-gradient(135deg,var(--teal),var(--teal-dim));color:#fff;border:none;border-radius:11px;font-size:14px;font-weight:700;font-family:var(--font-display);cursor:pointer;transition:all .25s var(--ease-quart);margin-top:6px}\n'+
'.btn-login:hover{transform:translateY(-2px);box-shadow:0 8px 28px oklch(65% .14 170 / .25)}\n'+
'.btn-login:active{transform:translateY(0)}\n'+
'.login-footer{text-align:center;margin-top:20px;padding-top:18px;border-top:1px solid var(--border-light);animation:fadeSlide .45s var(--ease-expo) .38s both}\n'+
'.login-footer a{color:var(--text-dim);font-size:12.5px;text-decoration:none;transition:color .2s;display:inline-flex;align-items:center;gap:5px;padding:4px 0}\n'+
'.login-footer a:hover{color:var(--text-secondary)}\n'+
'@media(max-width:480px){.login-card{padding:32px 24px 28px}}\n'+
'@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}\n'+
'</style></head><body>\n'+
'<div class="bg-pattern"></div><div class="bg-glow bg-glow-1"></div><div class="bg-glow bg-glow-2"></div>\n'+
'<div class="login-wrap"><div class="login-card"><div class="brand"><div class="brand-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--teal)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg></div><div class="brand-name">师傅工作台</div><div class="brand-desc">使用手机号和密码登录</div></div>\n'+
(err?'<div class="error-box"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'+err+'</div>':'')+
'<form method="POST" action="/tech-login" id="techForm" onsubmit="handleTechLogin(event)"><div class="form-group"><input type="text" name="phone" required class="form-input" placeholder="手机号" autocomplete="username"></div><div class="form-group"><input type="password" name="password" required class="form-input" placeholder="密码" autocomplete="current-password"></div><div class="btn-group"><button type="submit" class="btn-login" id="techBtn">登录工作台</button></div></form>\n'+
'<div class="login-footer"><a href="/login"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>管理员登录</a></div></div></div>\n'+
'<script>function handleTechLogin(e){var btn=document.getElementById("techBtn");btn.textContent="登录中...";btn.style.opacity=".7";setTimeout(function(){e.target.submit()},200)}</script>\n'+
'</body></html>';
}

// ===== 提取路由 =====


// ========== 师傅登录 ==========
app.get('/tech-login', (req, res) => {
  if (req.session.techUser) return res.redirect('/tech/dashboard');
  res.send(renderTechLogin(null));
});
app.post('/tech-login', (req, res) => {
  const data = readData();
  const tech = (data.technicians||[]).find(t => t.phone === req.body.phone);
  if (!tech || !tech.password || !bcrypt.compareSync(req.body.password, tech.password)) {
    logAction(req.body.phone, '师傅登录失败', '手机号: '+req.body.phone+'，IP: '+req.ip);
    return res.send(renderTechLogin('手机号或密码错误'));
  }
  req.session.techUser = { id: tech.id, name: tech.name, phone: tech.phone, role: 'technician' };
  logAction(tech.name, '师傅登录', '师傅:'+tech.name+' 登录，IP: '+req.ip);
  res.redirect('/tech/dashboard');
});
app.get('/tech/logout', (req, res) => {
  logAction(req.session?.techUser?.name||'系统', '师傅登出', '师傅登出');
  req.session.destroy();
  res.redirect('/tech-login');
});

// ========== 师傅仪表盘 ==========
app.get('/tech/dashboard', requireTech, (req, res) => {
  const data = readData();
  const tech = req.session.techUser;
  const myOrders = data.orders.filter(o => o.technician === tech.name).reverse();
  const myDeliveries = (data.deliveries||[]).filter(o => (o.technician === tech.name || (o.delivery && o.delivery.technician === tech.name))).reverse();
  const allItems = [...myOrders, ...myDeliveries].sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
  const pending = myOrders.filter(o => o.status === '待处理');
  const processing = myOrders.filter(o => o.status === '维修中');
  const completed = myOrders.filter(o => o.status === '已完成');
  const delPending = myDeliveries.filter(o => (o.delivery&&o.delivery.status||'pending') === 'pending');
  const delShipped = myDeliveries.filter(o => o.delivery&&o.delivery.status === 'shipped');
  const delCompleted = myDeliveries.filter(o => o.delivery&&o.delivery.status === 'completed');

  const rows = myOrders.map(o => {
    const sm = {'待处理':'bg-orange-100 text-orange-700','维修中':'bg-blue-100 text-blue-700','已完成':'bg-green-100 text-green-700','未支付':'bg-red-100 text-red-700'};
    return `<tr class="border-b hover:bg-slate-50"><td class="px-3 py-3 font-mono text-xs">${o.orderNo}</td><td class="px-3 py-3">${o.customerName}<div class="text-xs text-slate-400">${o.customerPhone}</div></td><td class="px-3 py-3">${o.deviceType||'-'}</td><td class="px-3 py-3">${o.urgency === '特急' ? '<span class="text-red-600 font-semibold text-xs">🔴 特急</span>' : o.urgency === '紧急' ? '<span class="text-orange-600 font-semibold text-xs">🟠 紧急</span>' : '<span class="text-slate-400 text-xs">普通</span>'}</td><td class="px-3 py-3"><span class="badge ${sm[o.status]||''}">${o.status}</span></td><td class="px-3 py-3 text-xs text-slate-500">${safeDateShort(o.createdAt)}</td><td class="px-3 py-3"><a href="/tech/order/${o.id}" class="text-blue-600 text-xs hover:underline">处理</a></td></tr>`;
  }).join('');
  const delRows = myDeliveries.map(o => {
    const d = o.delivery||{};
    const st = d.status||'pending';
    const stTag = st === 'completed' ? '<span class="badge bg-green-100 text-green-700">已送达</span>' : st === 'shipped' ? '<span class="badge bg-blue-100 text-blue-700">送货中</span>' : '<span class="badge bg-orange-100 text-orange-700">待送货</span>';
    return `<tr class="border-b hover:bg-slate-50 bg-blue-50/30"><td class="px-3 py-3 font-mono text-xs text-blue-600">${o.orderNo}</td><td class="px-3 py-3">${o.customerName}<div class="text-xs text-slate-400">${o.customerPhone}</div></td><td class="px-3 py-3 text-blue-600">送货单</td><td class="px-3 py-3">${o.urgency === '特急' ? '<span class="text-red-600 font-semibold text-xs">🔴 特急</span>' : o.urgency === '紧急' ? '<span class="text-orange-600 font-semibold text-xs">🟠 紧急</span>' : '<span class="text-slate-400 text-xs">普通</span>'}</td><td class="px-3 py-3">${stTag}</td><td class="px-3 py-3 text-xs text-slate-500">${safeDateShort(o.createdAt)}</td><td class="px-3 py-3"><a href="/delivery/${o.id}" class="text-blue-600 text-xs hover:underline">查看</a></td></tr>`;
  }).join('');
  const allRows = rows + delRows || '<tr><td colspan="7" class="px-4 py-12 text-center text-slate-400">暂无分配的工单</td></tr>';

  const totalRevenue = completed.reduce((s,o) => s+(o.totalFee||0),0);
  const rate = data.settings.commissionRate || 30;
  const commission = (completed.reduce((s,o) => s+(o.laborFee||0),0) * rate / 100).toFixed(2);

  res.send(`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>师傅工作台 - ${data.settings.storeName||'维修管理系统'}</title>
<script src="${tailwindSrc}"></script>
<style>*{font-family:-apple-system,'PingFang SC','Microsoft YaHei',sans-serif}body{background:#f1f5f9}.badge{padding:2px 10px;border-radius:999px;font-size:.75rem;font-weight:600}</style></head><body>
<div class="flex h-screen">
  <aside class="w-56 bg-slate-900 text-white flex flex-col flex-shrink-0">
    <div class="p-5 border-b border-slate-700"><h1 class="text-base font-bold text-green-400">🔧 师傅工作台</h1><p class="text-xs text-slate-400 mt-1">${tech.name} · ${tech.phone}</p></div>
    <nav class="flex-1 p-3 space-y-1">
      <a href="/tech/dashboard" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm bg-white/10">我的工单</a>
      <a href="/tech/profile" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的绩效</a>
      <a href="/tech/chat" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">💬 通讯</a>
      <a href="/tech/purchases" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📦 订货查询</a>
      <a href="/tech/knowledge" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📚 维修知识库</a>
      <a href="/tech/transfers" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">🔄 门店调货</a>
      <a href="#" onclick="showBulletinHistory();return false" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">历史公告</a>
      <div class="border-t border-slate-700 my-2"></div>
      <a href="/tech/logout" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-red-300 hover:text-red-200">退出</a>
    </nav>
  </aside>
  <main class="flex-1 overflow-y-auto p-6">
    <div class="max-w-6xl mx-auto">
      <div class="mb-6"><h1 class="text-2xl font-bold text-slate-800">我的工单</h1><p class="text-sm text-slate-500 mt-1">欢迎回来，${tech.name}</p></div>
      <div class="grid grid-cols-5 gap-4 mb-6">
        <div class="bg-white rounded-xl p-5 border"><p class="text-xs text-slate-500">待处理</p><p class="text-2xl font-bold text-orange-500 mt-1">${pending.length}</p></div>
        <div class="bg-white rounded-xl p-5 border"><p class="text-xs text-slate-500">维修中</p><p class="text-2xl font-bold text-blue-500 mt-1">${processing.length}</p></div>
        <div class="bg-white rounded-xl p-5 border"><p class="text-xs text-slate-500">待送货</p><p class="text-2xl font-bold text-orange-500 mt-1">${delPending.length}</p></div>
        <div class="bg-white rounded-xl p-5 border"><p class="text-xs text-slate-500">送货中</p><p class="text-2xl font-bold text-blue-500 mt-1">${delShipped.length}</p></div>
        <div class="bg-white rounded-xl p-5 border"><p class="text-xs text-slate-500">已完成/送达</p><p class="text-2xl font-bold text-green-500 mt-1">${completed.length + delCompleted.length}</p></div>
      </div>
      <div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-3 py-3">工单号</th><th class="px-3 py-3">客户</th><th class="px-3 py-3">设备/类型</th><th class="px-3 py-3">紧急程度</th><th class="px-3 py-3">状态</th><th class="px-3 py-3">创建时间</th><th class="px-3 py-3">操作</th></tr></thead><tbody>${allRows}</tbody></table></div>
    </div>
  </main>
</div>
<script>
fetch("/api/bulletin").then(function(r){return r.json()}).then(function(d){
  if(d.bulletin){
    var banner=document.createElement("div");
    banner.id="bulletinBanner";
    banner.style.cssText="position:fixed;top:0;left:0;right:0;z-index:99999;background:linear-gradient(135deg,#3b82f6,#2563eb);color:#fff;padding:10px 20px;display:flex;align-items:center;justify-content:center;gap:10px;box-shadow:0 2px 16px rgba(0,0,0,.2);font-size:14px;font-weight:500;cursor:pointer;animation:fadeIn .3s ease";
    banner.onclick=function(){this.remove()};
    banner.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg><span style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">📢 '+d.bulletin+'</span><span style="font-size:11px;opacity:.8;flex-shrink:0">点击关闭 ✕</span>';
    document.body.insertBefore(banner,document.body.firstChild);
  }
});
function showBulletinHistory(){
  // 公告历史已合并到主视图
  fetch("/api/bulletins").then(function(r){return r.json()}).then(function(d){
    var b=d.bulletins||[];
    if(b.length===0){alert('暂无历史公告');return}
    var list=b.map(function(item){return '<div style="padding:10px 0;border-bottom:1px solid #eee"><div style="font-size:12px;color:#999;margin-bottom:4px">'+safeDate(item.createdAt)+'</div><div style="font-size:14px;color:#333;white-space:pre-wrap">'+item.content+(item.validUntil?'<span style="font-size:11px;color:#999;display:block;margin-top:4px">有效期至: '+safeDate(item.validUntil)+'</span>':'<span style="font-size:11px;color:#999;display:block;margin-top:4px">长期有效</span>')+'</div></div>'}).join('');
    var div=document.createElement("div");
    div.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;z-index:999";
    div.onclick=function(e){if(e.target===this)this.remove()};
    div.innerHTML='<div style="background:#fff;border-radius:16px;padding:24px;width:380px;max-width:90vw;max-height:80vh;overflow-y:auto;box-shadow:0 20px 60px rgba(0,0,0,.15)"><div style="display:flex;align-items:center;gap:8px;margin-bottom:16px"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg><span style="font-weight:700;font-size:16px">历史公告</span></div>'+list+'<button style="margin-top:16px;width:100%;padding:9px 0;background:#1a1d29;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer" onclick="this.parentNode.parentNode.remove()">关闭</button></div>';
    document.body.appendChild(div);
  });
}
// 师傅端消息未读检查
function checkTechMsgBadge(){
  var badge=document.getElementById('techMsgBadge');
  if(!badge)return;
  fetch('/api/tech/messages/unread').then(function(r){return r.json()}).then(function(d){
    if(d.count>0){badge.textContent=d.count>99?'99+':d.count;badge.classList.remove('hidden');}
    else{badge.classList.add('hidden');}
  });
}
checkTechMsgBadge();
setInterval(checkTechMsgBadge,10000);
</script>
</body></html>`);
});

// ========== 师傅工单详情 ==========
app.get('/tech/order/:id', requireTech, (req, res) => {
  const data = readData();
  const tech = req.session.techUser;
  const order = data.orders.find(o => o.id === req.params.id && o.technician === tech.name);
  if (!order) return res.send('<script>alert("工单不存在或不属于你");location.href="/tech/dashboard"</script>');

  const partOpts = data.parts.map(p => `<option value="${p.id}">${p.name}${p.brand?' ['+p.brand+']':''} (${p.spec||''}) - ¥${p.unitPrice} / 库存:${p.quantity}</option>`).join('');
  const _q = v => parseInt(v)||0;
  const _p = v => parseFloat(v)||0;
  const partsHtml = (order.partsList||[]).map(p => `<div class="flex justify-between items-center text-sm py-2 border-b border-slate-100"><div><span class="font-medium">${p.name}</span> ${p.brand?'<span class="text-slate-400 ml-1">['+p.brand+']</span>':''} ${p.spec?'<span class="text-slate-400">('+p.spec+')</span>':''} ${p.serialNumber?'<span class="text-blue-500 text-xs font-mono ml-1">'+p.serialNumber+'</span>':''}<span class="ml-2 text-slate-400">×${_q(p.quantity)}</span></div><div class="flex items-center gap-2"><span>¥${(_q(p.quantity)*_p(p.unitPrice)).toFixed(2)}</span><a href="/tech/order/${order.id}/remove-part/${order.partsList.indexOf(p)}" class="text-red-400 text-xs hover:text-red-600" onclick="return confirm(\'确认移除？\')">移除</a></div></div>`).join('') || '<p class="text-sm text-slate-400 py-2">暂无配件</p>';

  res.send(`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>工单 ${order.orderNo} - 师傅工作台</title>
<script src="${tailwindSrc}"></script>
<style>*{font-family:-apple-system,'PingFang SC','Microsoft YaHei',sans-serif}body{background:#f1f5f9}.badge{padding:2px 10px;border-radius:999px;font-size:.75rem;font-weight:600}</style></head><body>
<div class="flex h-screen">
  <aside class="w-56 bg-slate-900 text-white flex flex-col flex-shrink-0">
    <div class="p-5 border-b border-slate-700"><h1 class="text-base font-bold text-green-400">🔧 师傅工作台</h1><p class="text-xs text-slate-400 mt-1">${tech.name}</p></div>
    <nav class="flex-1 p-3 space-y-1">
      <a href="/tech/dashboard" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的工单</a>
      <a href="/tech/profile" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的绩效</a>
      <a href="/tech/messages" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📨 消息<span id="techMsgBadge" class="ml-auto hidden px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold">0</span></a>
      <a href="/tech/purchases" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📦 订货查询</a>
      <a href="/tech/knowledge" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📚 维修知识库</a>
      <a href="/tech/transfers" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">🔄 门店调货</a>
      <a href="#" onclick="showBulletinHistory();return false" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">历史公告</a>
      <div class="border-t border-slate-700 my-2"></div>
      <a href="/tech/logout" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-red-300 hover:text-red-200">退出</a>
    </nav>
  </aside>
  <main class="flex-1 overflow-y-auto p-6">
    <div class="max-w-4xl mx-auto">
      <div class="bg-white rounded-xl border p-6 mb-4">
        <div class="flex justify-between items-start mb-4"><div><h1 class="text-xl font-bold">${order.orderNo}</h1><p class="text-sm text-slate-500">${order.customerName} · ${order.customerPhone}</p></div><span class="badge ${order.status==='已完成'?'bg-green-100 text-green-700':order.status==='维修中'?'bg-blue-100 text-blue-700':'bg-orange-100 text-orange-700'}">${order.status}</span></div>
        <div class="grid grid-cols-2 gap-3 text-sm"><div><span class="text-slate-500">设备:</span> ${order.deviceType||'-'} ${order.deviceModel||''}</div><div><span class="text-slate-500">维修类型:</span> ${order.repairType||'-'}</div><div><span class="text-slate-500">紧急程度:</span> ${order.urgency === '特急' ? '<span class="text-red-600 font-semibold">🔴 特急</span>' : order.urgency === '紧急' ? '<span class="text-orange-600 font-semibold">🟠 紧急</span>' : '<span class="text-slate-500">普通</span>'}</div><div><span class="text-slate-500">创建时间:</span> ${safeDate(order.createdAt)}</div></div>
      </div>
      <div class="bg-white rounded-xl border p-6 mb-4"><h2 class="font-semibold mb-3">故障描述</h2><p class="text-sm whitespace-pre-wrap">${order.faultDescription||'无描述'}</p></div>
      ${order.delivery ? '<div class="bg-white rounded-xl border p-6 mb-4"><h2 class="font-semibold mb-3">送货信息</h2><div class="text-sm space-y-1"><div><span class="text-slate-500">送货地址:</span> '+(order.delivery.address||'-')+'</div><div><span class="text-slate-500">送货时间:</span> '+(order.delivery.time?safeDate(order.delivery.time):'-')+'</div><div><span class="text-slate-500">货物:</span> '+(order.delivery.items||'-')+'</div><div><span class="text-slate-500">备注:</span> '+(order.delivery.note||'-')+'</div><div><span class="text-slate-500">状态:</span> '+(order.delivery.status==='completed'?'<span class="text-green-600 font-medium">已送达</span>':order.delivery.status==='shipped'?'<span class="text-blue-600 font-medium">送货中</span>':'<span class="text-orange-600 font-medium">待送货</span>')+'</div></div></div>' : ''}
      <div class="bg-white rounded-xl border p-6 mb-4">
        <h2 class="font-semibold mb-3">配件清单</h2>
        <div class="mb-3">${partsHtml}</div>
        <div class="flex justify-between text-sm pb-2 border-b"><span>配件费合计</span><span class="font-bold">¥${(order.partsCost||0).toFixed(2)}</span></div>
        <div class="flex justify-between text-sm py-1"><span>人工费</span><span>¥${(order.laborFee||0).toFixed(2)}</span></div>
        <div class="flex justify-between text-sm font-bold text-blue-600 pt-2"><span>总计</span><span>¥${(order.totalFee||0).toFixed(2)}</span></div>
        ${order.couponDiscount ? '<div class="flex justify-between text-sm pt-1"><span>优惠券抵扣</span><span class="text-purple-600">-¥'+(order.couponDiscount||0).toFixed(2)+'</span></div><div class="flex justify-between text-xs text-slate-400 pt-1"><span>优惠码: '+(order.couponCode||'-')+'</span></div>' : ''}
        <!-- 添加配件 -->
        <div class="mt-4 pt-4 border-t">
          <details class="group">
            <summary class="text-sm font-medium text-blue-600 cursor-pointer hover:text-blue-500">+ 添加配件</summary>
            <div class="mt-3">
              <!-- 方式1: 从配件库选择 -->
              <form method="POST" action="/tech/order/${order.id}/add-part" class="space-y-3 mb-4 p-3 bg-slate-50 rounded-lg">
                <p class="text-xs text-slate-500 font-medium">从配件库选择</p>
                <div class="grid grid-cols-3 gap-2">
                  <div class="col-span-2"><select name="partId" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="">选择配件...</option>${partOpts}</select></div>
                  <div><input type="number" name="qty" value="1" min="1" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="数量"></div>
                </div>
                <button type="submit" class="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs rounded-lg">选择添加</button>
              </form>
              <!-- 方式2: 自定义添加 -->
              <form method="POST" action="/tech/order/${order.id}/add-part-custom" class="space-y-3 p-3 bg-white border rounded-lg">
                <p class="text-xs text-slate-500 font-medium">自定义添加新配件</p>
                <div class="grid grid-cols-2 gap-3">
                  <div><input type="text" name="partName" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="配件名称"></div>
                  <div><input type="text" name="partSpec" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="规格"></div>
                  <div><input type="number" name="qty" value="1" min="1" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="数量"></div>
                  <div><input type="number" name="unitPrice" step="0.01" value="0" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="单价"></div>
                  <div class="col-span-2"><input type="text" name="partSN" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="SN码（选填）"></div>
                </div>
                <button type="submit" class="px-3 py-1.5 bg-green-600 hover:bg-green-500 text-white text-xs rounded-lg">自定义添加</button>
              </form>
            </div>
          </details>
        </div>
      </div>
      <div class="bg-white rounded-xl border p-6 mb-4"><h2 class="font-semibold mb-3">操作</h2>
        <form method="POST" action="/tech/order/${order.id}/update" class="space-y-3">
          <div><label class="block text-sm text-slate-500 mb-1">更新状态</label><select name="status" class="w-full border rounded-lg px-3 py-2 text-sm">
            <option value="">保持当前（${order.status}）</option>
            <option value="待处理">待处理</option>
            <option value="维修中">维修中</option>
            <option value="已完成">已完成</option>
            <option value="未支付">未支付</option>
            <option value="已取消">已取消</option>
          </select></div>
          <div><label class="block text-sm text-slate-500 mb-1">维修备注</label><textarea name="notes" rows="3" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="填写维修过程、更换配件等备注信息...">${order.notes||''}</textarea></div>
          <button type="submit" class="px-6 py-2.5 bg-green-600 hover:bg-green-500 text-white font-medium rounded-lg text-sm">提交</button>
        </form>
      </div>
      <div class="bg-white rounded-xl border p-6 mb-4"><h2 class="font-semibold mb-3">费用设置</h2>
        <form method="POST" action="/tech/order/${order.id}/update-fee" class="space-y-3">
          <div class="grid grid-cols-2 gap-3">
            <div><label class="block text-sm text-slate-500 mb-1">人工服务费(元)</label><input type="number" name="laborFee" step="0.01" min="0" value="${order.laborFee||0}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
            <div><label class="flex items-center gap-2 pt-6 cursor-pointer"><input type="checkbox" name="useCustomPrice" value="1" ${order.useCustomPrice?'checked':''} onchange="document.getElementById('cpDiv').style.display=this.checked?'block':'none'"> <span class="text-sm text-slate-700">自定义总价</span></label></div>
          </div>
          <div id="cpDiv" style="${order.useCustomPrice?'':'display:none'}"><label class="block text-sm text-slate-500 mb-1">总价(元)</label><input type="number" name="customTotalPrice" step="0.01" min="0" value="${order.customTotalPrice||order.totalFee||0}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <button type="submit" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded-lg">保存费用</button>
        </form>
      </div>
      <div class="bg-white rounded-xl border p-6"><h2 class="font-semibold mb-3">时间线</h2><div class="space-y-0">${renderTimeline(order.timeline)}</div></div>
    </div>
  </main>
</div>
</body></html>`);
});
app.post('/tech/order/:id/update', requireTech, (req, res) => {
  const data = readData();
  const tech = req.session.techUser;
  const order = data.orders.find(o => o.id === req.params.id && o.technician === tech.name);
  if (!order) return res.redirect('/tech/dashboard');
  const { status, notes } = req.body;
  if (status && order.status !== status) {
    order.timeline.push({action:'师傅状态变更: '+order.status+' → '+status, operator:tech.name, time:new Date().toISOString()});
    order.status = status;
    if (status === '已完成') {
      order.completedAt = new Date().toISOString();
      const warrantyDays = parseInt(data.settings.warrantyMonths) || 365;
      if (warrantyDays > 0) {
        const wd = new Date(); wd.setDate(wd.getDate() + warrantyDays);
        order.warrantyEndDate = wd.toISOString();
      }
    } else {
      // 从已完成改回其他状态 → 清除完成时间和保修
      if (order.completedAt) order.completedAt = '';
      if (order.warrantyEndDate) order.warrantyEndDate = '';
    }
  }
  if (notes) {
    if (order.notes !== notes) {
      order.timeline.push({action:'师傅备注: '+(notes||'').substring(0,50), operator:tech.name, time:new Date().toISOString()});
    }
    order.notes = notes;
  }
  order.updatedAt = new Date().toISOString();
  saveData(data);
  res.redirect('/tech/order/'+order.id);
});

// ========== 师傅端费用设置 ==========
app.post('/tech/order/:id/update-fee', requireTech, (req, res) => {
  const data = readData();
  const tech = req.session.techUser;
  const order = data.orders.find(o => o.id === req.params.id && o.technician === tech.name);
  if (!order) return res.redirect('/tech/dashboard');
  const laborFee = parseFloat(req.body.laborFee) || 0;
  const useCustom = req.body.useCustomPrice === '1';
  const customPrice = useCustom ? (parseFloat(req.body.customTotalPrice) || 0) : 0;
  const partsCost = order.partsCost || 0;
  order.timeline.push({action:'师傅修改费用: 人工费 '+(order.laborFee||0)+' → '+laborFee+(useCustom?' 自定义总价:'+customPrice:''), operator:tech.name, time:new Date().toISOString()});
  order.laborFee = laborFee;
  order.useCustomPrice = useCustom;
  order.customTotalPrice = customPrice;
  order.totalFee = useCustom ? customPrice : (partsCost + laborFee);
  order.updatedAt = new Date().toISOString();
  saveData(data);
  res.redirect('/tech/order/'+order.id);
});

// ========== 师傅端添加配件（从库存选择） ==========
app.post('/tech/order/:id/add-part', requireTech, (req, res) => {
  const data = readData();
  const tech = req.session.techUser;
  const order = data.orders.find(o => o.id === req.params.id && o.technician === tech.name);
  if (!order) return res.redirect('/tech/dashboard');
  const { partId, qty } = req.body;
  if (!partId) return res.redirect('/tech/order/'+order.id);
  const part = data.parts.find(p => p.id === partId);
  if (!part || part.quantity <= 0) return res.redirect('/tech/order/'+order.id);
  const quantity = parseInt(qty) || 1;
  // 扣库存
  part.quantity -= quantity;
  if (!part.stockLog) part.stockLog = [];
  part.stockLog.push({type:'out',quantity,balance:part.quantity,remark:'师傅添加: '+order.orderNo+' 客户:'+order.customerName,operator:tech.name,time:new Date().toISOString()});
  // 添加到工单
  order.partsList.push({id:part.id, name:part.name, brand:part.brand||'', spec:part.spec||'', serialNumber:part.serialNumber||'', quantity, unitPrice:parseFloat(part.unitPrice)||0});
  order.partsCost = order.partsList.reduce((s,p) => s + p.quantity*p.unitPrice, 0);
  order.totalFee = order.partsCost + (order.laborFee||0);
  order.timeline.push({action:'师傅从库存添加配件: '+part.name+(part.spec?' ('+part.spec+')':'')+' ×'+quantity, operator:tech.name, time:new Date().toISOString()});
  saveData(data);
  res.redirect('/tech/order/'+order.id);
});

// ========== 师傅端自定义添加配件 ==========
app.post('/tech/order/:id/add-part-custom', requireTech, (req, res) => {
  const data = readData();
  const tech = req.session.techUser;
  const order = data.orders.find(o => o.id === req.params.id && o.technician === tech.name);
  if (!order) return res.redirect('/tech/dashboard');
  const { partName, partSpec, partSN, qty, unitPrice } = req.body;
  if (!partName || !partName.trim()) return res.redirect('/tech/order/'+order.id);
  const quantity = parseInt(qty) || 1;
  const price = parseFloat(unitPrice) || 0;
  const spec = partSpec || '';
  const sn = (partSN||'').trim();
  const newPart = { id: Date.now().toString()+'_tp', name: partName.trim(), spec, serialNumber: sn, quantity, unitPrice: price, supplier: '', createdAt: new Date().toISOString() };
  // 添加到工单（不入配件库）
  order.partsList.push({id:newPart.id, name:newPart.name, spec, serialNumber: sn, quantity, unitPrice: price});
  order.partsCost = order.partsList.reduce((s,p) => s + p.quantity*p.unitPrice, 0);
  order.totalFee = order.partsCost + (order.laborFee||0);
  order.timeline.push({action:'师傅自定义添加配件: '+partName.trim()+(sn?' SN:'+sn:''), operator:tech.name, time:new Date().toISOString()});
  saveData(data);
  res.redirect('/tech/order/'+order.id);
});

// ========== 师傅端移除配件 ==========
app.get('/tech/order/:id/remove-part/:idx', requireTech, (req, res) => {
  const data = readData();
  const tech = req.session.techUser;
  const order = data.orders.find(o => o.id === req.params.id && o.technician === tech.name);
  if (!order) return res.redirect('/tech/dashboard');
  const idx = parseInt(req.params.idx);
  if (idx >= 0 && idx < order.partsList.length) {
    const removed = order.partsList[idx];
    // 恢复库存
    if (removed && removed.id) {
      const orig = data.parts.find(p => p.id === removed.id);
      if (orig) {
        const qty = parseInt(removed.quantity) || 0;
        orig.quantity += qty;
        if (!orig.stockLog) orig.stockLog = [];
        orig.stockLog.push({type:'in',quantity:qty,balance:orig.quantity,remark:'师傅移除配件退回: '+order.orderNo,operator:tech.name,time:new Date().toISOString()});
      }
    }
    order.partsList.splice(idx, 1);
    order.partsCost = order.partsList.reduce((s,p) => s + ((parseInt(p.quantity)||0)*(parseFloat(p.unitPrice)||0)), 0);
    order.totalFee = order.partsCost + (order.laborFee||0);
    order.timeline.push({action:'师傅移除配件: '+removed.name, operator:tech.name, time:new Date().toISOString()});
  }
  saveData(data);
  res.redirect('/tech/order/'+order.id);
});

// ========== 师傅绩效 ==========
app.get('/tech/profile', requireTech, (req, res) => {
  const data = readData();
  const tech = req.session.techUser;
  const myOrders = data.orders.filter(o => o.technician === tech.name);
  const completed = myOrders.filter(o => o.status === '已完成');
  const totalRevenue = completed.reduce((s,o) => s+(o.totalFee||0),0);
  const totalLabor = completed.reduce((s,o) => s+(o.laborFee||0),0);
  const totalParts = completed.reduce((s,o) => s+(o.partsCost||0),0);
  const rate = data.settings.commissionRate || 30;
  const commission = (totalLabor * rate / 100).toFixed(2);
  const rated = completed.filter(o => o.rating > 0);
  const avgRating = rated.length ? (rated.reduce((s,o) => s+o.rating, 0)/rated.length).toFixed(1) : '暂无';

  res.send(`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>我的绩效 - 师傅工作台</title>
<script src="${tailwindSrc}"></script>
<style>*{font-family:-apple-system,'PingFang SC','Microsoft YaHei',sans-serif}body{background:#f1f5f9}</style></head><body>
<div class="flex h-screen">
  <aside class="w-56 bg-slate-900 text-white flex flex-col flex-shrink-0">
    <div class="p-5 border-b border-slate-700"><h1 class="text-base font-bold text-green-400">🔧 师傅工作台</h1><p class="text-xs text-slate-400 mt-1">${tech.name}</p></div>
    <nav class="flex-1 p-3 space-y-1">
      <a href="/tech/dashboard" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的工单</a>
      <a href="/tech/profile" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm bg-white/10">我的绩效</a>
      <a href="/tech/chat" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">💬 通讯</a>
      <a href="/tech/purchases" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📦 订货查询</a>
      <a href="/tech/knowledge" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📚 维修知识库</a>
      <a href="/tech/transfers" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">🔄 门店调货</a>
      <a href="#" onclick="showBulletinHistory();return false" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">历史公告</a>
      <div class="border-t border-slate-700 my-2"></div>
      <a href="/tech/logout" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-red-300 hover:text-red-200">退出</a>
    </nav>
  </aside>
  <main class="flex-1 overflow-y-auto p-6">
    <div class="max-w-4xl mx-auto">
      <div class="mb-6"><h1 class="text-2xl font-bold text-slate-800">我的绩效</h1><p class="text-sm text-slate-500 mt-1">${tech.name} · ${tech.phone}</p></div>
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div class="bg-white rounded-xl p-5 border"><p class="text-xs text-slate-500">总工单</p><p class="text-2xl font-bold text-slate-800 mt-1">${myOrders.length}</p></div>
        <div class="bg-white rounded-xl p-5 border"><p class="text-xs text-slate-500">已完成</p><p class="text-2xl font-bold text-green-600 mt-1">${completed.length}</p></div>
        <div class="bg-white rounded-xl p-5 border"><p class="text-xs text-slate-500">平均评分</p><p class="text-2xl font-bold text-yellow-500 mt-1">${avgRating}</p></div>
        <div class="bg-white rounded-xl p-5 border"><p class="text-xs text-slate-500">提成金额</p><p class="text-2xl font-bold text-purple-600 mt-1">¥${commission}</p></div>
      </div>
      <div class="bg-white rounded-xl border p-6 mb-4"><h2 class="font-semibold mb-3">收入明细</h2>
        <div class="space-y-3 text-sm"><div class="flex justify-between py-2 border-b"><span>总收入</span><span class="font-bold text-green-600">¥${totalRevenue.toFixed(2)}</span></div><div class="flex justify-between py-2 border-b"><span>配件费</span><span class="text-slate-600">¥${totalParts.toFixed(2)}</span></div><div class="flex justify-between py-2 border-b"><span>人工费</span><span class="font-bold text-blue-600">¥${totalLabor.toFixed(2)}</span></div><div class="flex justify-between py-2"><span>提成比例</span><span class="font-bold">${rate}%</span></div></div>
      </div>
      <div class="bg-white rounded-xl border p-6"><h2 class="font-semibold mb-3">最近完成的工单</h2>
        ${completed.slice(-5).reverse().map(o => '<div class="flex justify-between items-center py-2 border-b text-sm"><div><span class="font-mono">'+o.orderNo+'</span><span class="ml-2 text-slate-500">'+o.customerName+'</span></div><div><span class="text-green-600 font-medium">¥'+(o.totalFee||0).toFixed(2)+'</span></div></div>').join('')||'<p class="text-sm text-slate-400">暂无</p>'}
      </div>
    </div>
  </main>
</div>
<script>
function showBulletinHistory(){
  fetch("/api/bulletins").then(function(r){return r.json()}).then(function(d){
    var b=d.bulletins||[];
    if(b.length===0){alert('暂无历史公告');return}
    var list=b.map(function(item){return '<div style=\"padding:10px 0;border-bottom:1px solid #eee\"><div style=\"font-size:12px;color:#999;margin-bottom:4px\">'+safeDate(item.createdAt)+'</div><div style=\"font-size:14px;color:#333;white-space:pre-wrap\">'+item.content+(item.validUntil?'<span style="font-size:11px;color:#999;display:block;margin-top:4px">有效期至: '+safeDate(item.validUntil)+'</span>':'<span style="font-size:11px;color:#999;display:block;margin-top:4px">长期有效</span>')+'</div></div>'}).join('');
    var div=document.createElement("div");
    div.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;z-index:999";
    div.onclick=function(e){if(e.target===this)this.remove()};
    div.innerHTML='<div style=\"background:#fff;border-radius:16px;padding:24px;width:380px;max-width:90vw;max-height:80vh;overflow-y:auto;box-shadow:0 20px 60px rgba(0,0,0,.15)"><div style=\"display:flex;align-items:center;gap:8px;margin-bottom:16px\"><svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#64748b\" stroke-width=\"2\"><path d=\"M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9\"/><path d=\"M13.73 21a2 2 0 0 1-3.46 0\"/></svg><span style=\"font-weight:700;font-size:16px\">历史公告</span></div>'+list+'<button style=\"margin-top:16px;width:100%;padding:9px 0;background:#1a1d29;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer\" onclick=\"this.parentNode.remove()\">关闭</button></div>';
    document.body.appendChild(div);
  });
}
fetch("/api/bulletin").then(function(r){return r.json()}).then(function(d){
  if(d.bulletin){
    var banner=document.createElement("div");
    banner.id="bulletinBanner";
    banner.style.cssText="position:fixed;top:0;left:0;right:0;z-index:9999;background:linear-gradient(135deg,#3b82f6,#2563eb);color:#fff;padding:8px 16px;display:flex;align-items:center;justify-content:center;gap:8px;box-shadow:0 2px 12px rgba(0,0,0,.15);font-size:13px;font-weight:500;cursor:pointer";
    banner.onclick=function(){this.remove()};
    banner.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg><span style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">📢 '+d.bulletin+'</span><span style="font-size:11px;opacity:.8;flex-shrink:0">点击关闭 ✕</span>';
    document.body.insertBefore(banner,document.body.firstChild);
  }
});
</script>
</body></html>`);
});


}; // end module.exports
