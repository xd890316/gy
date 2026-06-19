// 所有内联路由 - 支持热更新
// 由 extract_routes.js 自动生成
// 当此文件更新时，hotReloadRoutes 会清除缓存并重新加载

// 本模块依赖的第三方包
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const axios = require('axios');
const { execSync: execCmd } = require('child_process');

module.exports = function(app, H) {
// 从 H 中解构所有需要的方法和变量
const {
  requireAuth, requirePerm, requireAdmin, requireAnyUser, requireTech,
  readData, saveData, logAction, hasPermission, sanitize, html,
  renderTimeline, renderItems, deriveConvKey, encryptMsg, decryptMsg,
  APP_VERSION, PORT, HTTPS_PORT,
  upload, loginLimiter, tailwindSrc,
  DATA_FILE, POSITIONS, POSITION_MAP, POSITION_PERMS, PUBLIC_DIR,
  moveToTrash
} = H;

const APP_DIR = path.join(__dirname, '..');

// ========== 粘贴路由代码开始 ==========

// ========== 登录 ==========
app.get('/login', (req, res) => {
  if (req.session.user) return res.redirect('/');
  const data = readData();
  res.send(renderLogin(null, data.settings));
});

app.post('/login', (req, res) => {
  const { username, password } = req.body;
  const data = readData();
  const user = data.users.find(u => u.username === username);
  if (!user || !bcrypt.compareSync(password, user.password)) {
    logAction(username||req.ip, '登录失败', '用户名: '+username+'，IP: '+req.ip);
    return res.send(renderLogin('用户名或密码错误', data.settings));
  }
  req.session.user = { id: user.id, username: user.username, role: user.role, name: user.name, position: user.position || 'staff', storeId: user.storeId || '' };
  // 登录时自动设置门店：管理员看到全店，员工看到自己所属门店
  req.session.storeId = user.role === 'admin' ? 'all' : (user.storeId || 'default');
  logAction(user.name, '登录', '管理员登录，IP: '+req.ip);
  res.redirect('/');
});

app.get('/logout', (req, res) => {
  logAction(req.session?.user?.name||'系统', '登出', '管理员登出');
  req.session.destroy();
  res.redirect('/login');
});

// ========== 师傅登录 ==========
function renderTechLogin(err) {
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>师傅登录 · 维修管理系统</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&family=Noto+Sans+SC:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{--teal:oklch(65% .14 170);--teal-bright:oklch(72% .16 170);--teal-dim:oklch(50% .12 170);--bg-page:oklch(96% .004 170);--bg-card:#fff;--bg-elevated:oklch(94% .004 170);--border-light:oklch(88% .005 170);--border-focus:oklch(65% .14 170 / .45);--text-primary:oklch(20% .008 170);--text-secondary:oklch(40% .008 170);--text-muted:oklch(55% .006 170);--text-dim:oklch(68% .004 170);--red-soft:oklch(50% .12 25);--red-bg:oklch(90% .04 25);--font-display:system-ui,'PingFang SC','Microsoft YaHei',sans-serif;--ease-expo:cubic-bezier(.16,1,.3,1);--ease-quart:cubic-bezier(.25,1,.5,1)}
*,*::before,*::after{margin:0;padding:0;box-sizing:border-box}
body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--bg-page);font-family:'Noto Sans SC',system-ui,sans-serif;position:relative;overflow:hidden;-webkit-font-smoothing:antialiased}
.bg-pattern{position:absolute;inset:0;background-image:linear-gradient(oklch(88% .005 170) 1px,transparent 1px),linear-gradient(90deg,oklch(88% .005 170) 1px,transparent 1px);background-size:48px 48px;opacity:.4;mask-image:radial-gradient(ellipse 70% 60% at 50% 45%,black,transparent 75%);-webkit-mask-image:radial-gradient(ellipse 70% 60% at 50% 45%,black,transparent 75%)}
.bg-glow{position:absolute;border-radius:50%;filter:blur(100px);pointer-events:none}
.bg-glow-1{width:480px;height:480px;top:-15%;right:-10%;background:oklch(65% .12 170 / .08)}
.bg-glow-2{width:350px;height:350px;bottom:-12%;left:-8%;background:oklch(55% .1 190 / .05)}
.login-wrap{position:relative;z-index:2;width:100%;max-width:400px;padding:20px}
.login-card{background:var(--bg-card);border:1px solid var(--border-light);border-radius:20px;padding:44px 36px 32px;box-shadow:0 2px 8px rgba(0,0,0,.04),0 8px 32px rgba(0,0,0,.05);animation:cardIn .7s var(--ease-expo) both}
@keyframes cardIn{0%{opacity:0;transform:translateY(20px) scale(.98)}100%{opacity:1;transform:translateY(0) scale(1)}}
.brand{text-align:center;margin-bottom:28px;animation:fadeSlide .5s var(--ease-expo) .12s both}
@keyframes fadeSlide{0%{opacity:0;transform:translateY(10px)}100%{opacity:1;transform:translateY(0)}}
.brand-icon{display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;background:linear-gradient(135deg,oklch(65% .12 170 / .12),oklch(65% .12 170 / .03));border-radius:50%;margin-bottom:14px;position:relative}
.brand-icon::after{content:'';position:absolute;inset:-1px;border-radius:51%;background:linear-gradient(135deg,var(--teal-dim),transparent 60%);opacity:.3;pointer-events:none}
.brand-name{font-family:var(--font-display);font-size:20px;font-weight:700;color:var(--text-primary)}
.brand-desc{font-size:12.5px;color:var(--text-muted);margin-top:5px}
.error-box{display:flex;align-items:center;gap:8px;background:var(--red-bg);border:1px solid oklch(75% .08 25 / .4);color:var(--red-soft);padding:10px 14px;border-radius:10px;margin-bottom:20px;font-size:13px;animation:shakeIn .35s var(--ease-expo)}
@keyframes shakeIn{0%{opacity:0;transform:translateX(-8px)}50%{transform:translateX(3px)}100%{opacity:1;transform:translateX(0)}}
.form-group{margin-bottom:14px;animation:fadeSlide .45s var(--ease-expo) .2s both}
.form-group:nth-child(2){animation-delay:.25s}
.form-input{display:block;width:100%;padding:13px 16px;background:var(--bg-elevated);border:1px solid var(--border-light);border-radius:11px;color:var(--text-primary);font-size:14px;font-family:'Noto Sans SC',system-ui,sans-serif;outline:none;transition:border-color .2s,box-shadow .2s}
.form-input:focus{background:#fff;border-color:var(--border-focus);box-shadow:0 0 0 3px oklch(65% .14 170 / .1)}
.form-input::placeholder{color:var(--text-dim);font-weight:300}
.btn-group{animation:fadeSlide .45s var(--ease-expo) .3s both}
.btn-login{width:100%;padding:13px 24px;background:linear-gradient(135deg,var(--teal),var(--teal-dim));color:#fff;border:none;border-radius:11px;font-size:14px;font-weight:700;font-family:var(--font-display);cursor:pointer;transition:all .25s var(--ease-quart);margin-top:6px}
.btn-login:hover{transform:translateY(-2px);box-shadow:0 8px 28px oklch(65% .14 170 / .25)}
.btn-login:active{transform:translateY(0)}
.login-footer{text-align:center;margin-top:20px;padding-top:18px;border-top:1px solid var(--border-light);animation:fadeSlide .45s var(--ease-expo) .38s both}
.login-footer a{color:var(--text-dim);font-size:12.5px;text-decoration:none;transition:color .2s;display:inline-flex;align-items:center;gap:5px;padding:4px 0}
.login-footer a:hover{color:var(--text-secondary)}
@media(max-width:480px){.login-card{padding:32px 24px 28px}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}
</style>
</head><body>
<div class="bg-pattern"></div>
<div class="bg-glow bg-glow-1"></div>
<div class="bg-glow bg-glow-2"></div>
<div class="login-wrap">
  <div class="login-card">
    <div class="brand">
      <div class="brand-icon">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--teal)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
      </div>
      <div class="brand-name">师傅工作台</div>
      <div class="brand-desc">使用手机号和密码登录</div>
    </div>
    ${err ? `<div class="error-box"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>${err}</div>` : ''}
    <form method="POST" action="/tech-login" id="techForm" onsubmit="handleTechLogin(event)">
      <div class="form-group"><input type="text" name="phone" required class="form-input" placeholder="手机号" autocomplete="username"></div>
      <div class="form-group"><input type="password" name="password" required class="form-input" placeholder="密码" autocomplete="current-password"></div>
      <div class="btn-group"><button type="submit" class="btn-login" id="techBtn">登录工作台</button></div>
    </form>
    <div class="login-footer"><a href="/login"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>管理员登录</a></div>
  </div>
</div>
<script>
function handleTechLogin(e){var btn=document.getElementById('techBtn');btn.textContent='登录中...';btn.style.opacity='.7';setTimeout(function(){e.target.submit()},200)}
</script>
</body></html>`;
}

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
    return `<tr class="border-b hover:bg-slate-50"><td class="px-3 py-3 font-mono text-xs">${o.orderNo}</td><td class="px-3 py-3">${o.customerName}<div class="text-xs text-slate-400">${o.customerPhone}</div></td><td class="px-3 py-3">${o.deviceType||'-'}</td><td class="px-3 py-3">${o.urgency === '特急' ? '<span class="text-red-600 font-semibold text-xs">🔴 特急</span>' : o.urgency === '紧急' ? '<span class="text-orange-600 font-semibold text-xs">🟠 紧急</span>' : '<span class="text-slate-400 text-xs">普通</span>'}</td><td class="px-3 py-3"><span class="badge ${sm[o.status]||''}">${o.status}</span></td><td class="px-3 py-3 text-xs text-slate-500">${new Date(o.createdAt).toLocaleDateString('zh-CN')}</td><td class="px-3 py-3"><a href="/tech/order/${o.id}" class="text-blue-600 text-xs hover:underline">处理</a></td></tr>`;
  }).join('');
  const delRows = myDeliveries.map(o => {
    const d = o.delivery||{};
    const st = d.status||'pending';
    const stTag = st === 'completed' ? '<span class="badge bg-green-100 text-green-700">已送达</span>' : st === 'shipped' ? '<span class="badge bg-blue-100 text-blue-700">送货中</span>' : '<span class="badge bg-orange-100 text-orange-700">待送货</span>';
    return `<tr class="border-b hover:bg-slate-50 bg-blue-50/30"><td class="px-3 py-3 font-mono text-xs text-blue-600">${o.orderNo}</td><td class="px-3 py-3">${o.customerName}<div class="text-xs text-slate-400">${o.customerPhone}</div></td><td class="px-3 py-3 text-blue-600">送货单</td><td class="px-3 py-3">${o.urgency === '特急' ? '<span class="text-red-600 font-semibold text-xs">🔴 特急</span>' : o.urgency === '紧急' ? '<span class="text-orange-600 font-semibold text-xs">🟠 紧急</span>' : '<span class="text-slate-400 text-xs">普通</span>'}</td><td class="px-3 py-3">${stTag}</td><td class="px-3 py-3 text-xs text-slate-500">${new Date(o.createdAt).toLocaleDateString('zh-CN')}</td><td class="px-3 py-3"><a href="/delivery/${o.id}" class="text-blue-600 text-xs hover:underline">查看</a></td></tr>`;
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
      <a href="/tech/chat" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">💬 通讯</a>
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
    banner.style.cssText="position:fixed;top:0;left:0;right:0;z-index:99999;background:linear-gradient(135deg,#f59e0b,#d97706);color:#fff;padding:10px 20px;display:flex;align-items:center;justify-content:center;gap:10px;box-shadow:0 2px 16px rgba(0,0,0,.2);font-size:14px;font-weight:500;cursor:pointer;animation:fadeIn .3s ease";
    banner.onclick=function(){this.remove()};
    banner.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg><span style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">📢 '+d.bulletin+'</span><span style="font-size:11px;opacity:.8;flex-shrink:0">点击关闭 ✕</span>';
    document.body.insertBefore(banner,document.body.firstChild);
  }
});
function showBulletinHistory(){
  try{console.log("showBulletinHistory called");}catch(e){}
  fetch("/api/bulletins").then(function(r){return r.json()}).then(function(d){
    var b=d.bulletins||[];
    if(b.length===0){alert('暂无历史公告');return}
    var list=b.map(function(item){return '<div style="padding:10px 0;border-bottom:1px solid #eee"><div style="font-size:12px;color:#999;margin-bottom:4px">'+new Date(item.createdAt).toLocaleString('zh-CN')+'</div><div style="font-size:14px;color:#333;white-space:pre-wrap">'+item.content+(item.validUntil?'<span style="font-size:11px;color:#999;display:block;margin-top:4px">有效期至: '+new Date(item.validUntil).toLocaleString('zh-CN')+'</span>':'<span style="font-size:11px;color:#999;display:block;margin-top:4px">长期有效</span>')+'</div></div>'}).join('');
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
        <div class="grid grid-cols-2 gap-3 text-sm"><div><span class="text-slate-500">设备:</span> ${order.deviceType||'-'} ${order.deviceModel||''}</div><div><span class="text-slate-500">维修类型:</span> ${order.repairType||'-'}</div><div><span class="text-slate-500">紧急程度:</span> ${order.urgency === '特急' ? '<span class="text-red-600 font-semibold">🔴 特急</span>' : order.urgency === '紧急' ? '<span class="text-orange-600 font-semibold">🟠 紧急</span>' : '<span class="text-slate-500">普通</span>'}</div><div><span class="text-slate-500">创建时间:</span> ${new Date(order.createdAt).toLocaleString('zh-CN')}</div></div>
      </div>
      <div class="bg-white rounded-xl border p-6 mb-4"><h2 class="font-semibold mb-3">故障描述</h2><p class="text-sm whitespace-pre-wrap">${order.faultDescription||'无描述'}</p></div>
      ${order.delivery ? '<div class="bg-white rounded-xl border p-6 mb-4"><h2 class="font-semibold mb-3">送货信息</h2><div class="text-sm space-y-1"><div><span class="text-slate-500">送货地址:</span> '+(order.delivery.address||'-')+'</div><div><span class="text-slate-500">送货时间:</span> '+(order.delivery.time?new Date(order.delivery.time).toLocaleString('zh-CN'):'-')+'</div><div><span class="text-slate-500">货物:</span> '+(order.delivery.items||'-')+'</div><div><span class="text-slate-500">备注:</span> '+(order.delivery.note||'-')+'</div><div><span class="text-slate-500">状态:</span> '+(order.delivery.status==='completed'?'<span class="text-green-600 font-medium">已送达</span>':order.delivery.status==='shipped'?'<span class="text-blue-600 font-medium">送货中</span>':'<span class="text-orange-600 font-medium">待送货</span>')+'</div></div></div>' : ''}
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
    var list=b.map(function(item){return '<div style=\"padding:10px 0;border-bottom:1px solid #eee\"><div style=\"font-size:12px;color:#999;margin-bottom:4px\">'+new Date(item.createdAt).toLocaleString('zh-CN')+'</div><div style=\"font-size:14px;color:#333;white-space:pre-wrap\">'+item.content+(item.validUntil?'<span style="font-size:11px;color:#999;display:block;margin-top:4px">有效期至: '+new Date(item.validUntil).toLocaleString('zh-CN')+'</span>':'<span style="font-size:11px;color:#999;display:block;margin-top:4px">长期有效</span>')+'</div></div>'}).join('');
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
    banner.style.cssText="position:fixed;top:0;left:0;right:0;z-index:9999;background:linear-gradient(135deg,#f59e0b,#d97706);color:#fff;padding:8px 16px;display:flex;align-items:center;justify-content:center;gap:8px;box-shadow:0 2px 12px rgba(0,0,0,.15);font-size:13px;font-weight:500;cursor:pointer";
    banner.onclick=function(){this.remove()};
    banner.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg><span style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">📢 '+d.bulletin+'</span><span style="font-size:11px;opacity:.8;flex-shrink:0">点击关闭 ✕</span>';
    document.body.insertBefore(banner,document.body.firstChild);
  }
});
</script>
</body></html>`);
});

function renderLogin(error, settings) {
  const s = settings || { storeName: '维修管理系统', storePhone: '', storeAddress: '' };
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>登录 · ${sanitize(s.storeName)}</title>
<script src="${tailwindSrc}"></script>
<style>
/* ===== 设计系统（浅色） ===== */
:root{--amber:oklch(72% .16 70);--amber-bright:oklch(78% .18 70);--amber-dim:oklch(55% .14 70);--bg-page:oklch(96% .004 70);--bg-card:#fff;--bg-elevated:oklch(94% .004 70);--border-light:oklch(88% .005 70);--border-focus:oklch(72% .16 70 / .45);--text-primary:oklch(20% .008 70);--text-secondary:oklch(40% .008 70);--text-muted:oklch(55% .006 70);--text-dim:oklch(68% .004 70);--red-soft:oklch(50% .12 25);--red-bg:oklch(90% .04 25);--font-display:system-ui,'PingFang SC','Microsoft YaHei',sans-serif;--font-body:system-ui,'PingFang SC','Microsoft YaHei',sans-serif;--ease-expo:cubic-bezier(.16,1,.3,1);--ease-quart:cubic-bezier(.25,1,.5,1);--shadow-card:0 2px 8px rgba(0,0,0,.04),0 8px 32px rgba(0,0,0,.06);--shadow-card-hover:0 4px 16px rgba(0,0,0,.06),0 16px 48px rgba(0,0,0,.08)}

/* ===== 基础 ===== */
*,*::before,*::after{margin:0;padding:0;box-sizing:border-box}
body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--bg-page);font-family:var(--font-body);position:relative;overflow:hidden;-webkit-font-smoothing:antialiased}

/* ===== 背景系统 ===== */
.bg-canvas{position:absolute;inset:0;z-index:0}
.bg-pattern{position:absolute;inset:0;background-image:linear-gradient(oklch(88% .005 70) 1px,transparent 1px),linear-gradient(90deg,oklch(88% .005 70) 1px,transparent 1px);background-size:48px 48px;opacity:.45;mask-image:radial-gradient(ellipse 70% 60% at 50% 45%,black,transparent 75%);-webkit-mask-image:radial-gradient(ellipse 70% 60% at 50% 45%,black,transparent 75%)}
.bg-glow{position:absolute;border-radius:50%;filter:blur(120px);pointer-events:none}
.bg-glow-1{width:520px;height:520px;top:-20%;left:-10%;background:oklch(72% .14 70 / .10)}
.bg-glow-2{width:380px;height:380px;bottom:-15%;right:-5%;background:oklch(65% .08 30 / .06)}

/* ===== 装饰节点 ===== */
.nodes{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:1}
.node{position:absolute;width:5px;height:5px;border-radius:50%;background:oklch(78% .1 70 / .3)}
.node:nth-child(1){top:28%;left:15%}
.node:nth-child(2){top:40%;left:10%;width:4px;height:4px;opacity:.4}
.node:nth-child(3){top:22%;right:18%;opacity:.25}
.node:nth-child(4){top:60%;right:10%;width:6px;height:6px;opacity:.35}
.node:nth-child(5){bottom:30%;left:22%;opacity:.2}

/* ===== 卡片 ===== */
.login-wrap{position:relative;z-index:2;width:100%;max-width:420px;padding:20px}
.login-card{background:var(--bg-card);border:1px solid var(--border-light);border-radius:20px;padding:48px 40px 36px;box-shadow:var(--shadow-card);animation:cardIn .7s var(--ease-expo) both}
@keyframes cardIn{0%{opacity:0;transform:translateY(20px) scale(.98)}100%{opacity:1;transform:translateY(0) scale(1)}}

/* ===== 品牌 ===== */
.brand{text-align:center;margin-bottom:32px;animation:fadeSlide .5s var(--ease-expo) .12s both}
@keyframes fadeSlide{0%{opacity:0;transform:translateY(10px)}100%{opacity:1;transform:translateY(0)}}
.brand-icon{display:inline-flex;align-items:center;justify-content:center;width:60px;height:60px;background:linear-gradient(135deg,oklch(72% .14 70 / .12),oklch(72% .14 70 / .03));border-radius:16px;margin-bottom:14px;position:relative}
.brand-icon::after{content:'';position:absolute;inset:-1px;border-radius:17px;background:linear-gradient(135deg,var(--amber-dim),transparent 60%);opacity:.3;pointer-events:none}
.brand-name{font-family:var(--font-display);font-size:22px;font-weight:700;color:var(--text-primary);letter-spacing:.02em;line-height:1.3}
.brand-desc{font-size:13px;color:var(--text-muted);margin-top:5px}
.brand-greet{font-size:12px;color:var(--text-dim);margin-top:10px}

/* ===== 错误 ===== */
.error-box{display:flex;align-items:center;gap:8px;background:var(--red-bg);border:1px solid oklch(75% .08 25 / .4);color:var(--red-soft);padding:10px 14px;border-radius:10px;margin-bottom:24px;font-size:13px;line-height:1.4;animation:shakeIn .35s var(--ease-expo)}
@keyframes shakeIn{0%{opacity:0;transform:translateX(-8px)}50%{transform:translateX(3px)}100%{opacity:1;transform:translateX(0)}}

/* ===== 表单 ===== */
.form-group{margin-bottom:18px;animation:fadeSlide .45s var(--ease-expo) .2s both}
.form-group:nth-child(2){animation-delay:.25s}
.input-wrap{position:relative}
.input-icon{position:absolute;left:14px;top:50%;transform:translateY(-50%);color:var(--text-dim);pointer-events:none;transition:color .25s;z-index:1}
.input-wrap:focus-within .input-icon{color:var(--amber)}
.form-input{display:block;width:100%;padding:13px 14px 13px 42px;background:var(--bg-elevated);border:1px solid var(--border-light);border-radius:11px;color:var(--text-primary);font-size:14px;font-family:var(--font-body);outline:none;transition:border-color .2s,box-shadow .2s,background .2s;caret-color:var(--amber)}
.form-input:focus{background:#fff;border-color:var(--border-focus);box-shadow:0 0 0 3px oklch(72% .16 70 / .1)}
.form-input::placeholder{color:var(--text-dim);font-weight:300}
.form-input:-webkit-autofill{-webkit-background-clip:text!important;-webkit-text-fill-color:var(--text-primary)!important;background:#fff!important;box-shadow:0 0 0 1000px #fff inset!important;border-color:var(--border-light)!important}

/* ===== 密码切换 ===== */
.pwd-toggle{position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;color:var(--text-dim);cursor:pointer;padding:6px;border-radius:8px;transition:all .2s;display:flex;align-items:center;justify-content:center}
.pwd-toggle:hover{color:var(--text-secondary);background:oklch(0% 0 0 / .04)}

/* ===== 登录按钮 ===== */
.btn-group{animation:fadeSlide .45s var(--ease-expo) .3s both}
.btn-login{position:relative;width:100%;padding:14px 24px;background:linear-gradient(135deg,var(--amber),var(--amber-dim));color:#fff;border:none;border-radius:11px;font-size:15px;font-weight:700;font-family:var(--font-display);cursor:pointer;transition:all .25s var(--ease-quart);overflow:hidden;letter-spacing:.04em}
.btn-login:hover{transform:translateY(-2px);box-shadow:0 8px 28px oklch(72% .16 70 / .3)}
.btn-login:active{transform:translateY(0);transition-duration:.1s}
.btn-login .btn-text{position:relative;z-index:1;display:flex;align-items:center;justify-content:center;gap:7px}
.btn-loading .btn-text{visibility:hidden}
.btn-spinner{position:absolute;inset:0;display:none;align-items:center;justify-content:center;gap:8px;font-size:14px;font-weight:600;color:#fff}
.btn-loading .btn-spinner{display:flex}
.spinner{width:18px;height:18px;border:2px solid rgba(255,255,255,.3);border-top-color:#fff;border-radius:50%;animation:spin .65s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}

/* ===== 底部 ===== */
.login-footer{margin-top:24px;padding-top:20px;border-top:1px solid var(--border-light);text-align:center;animation:fadeSlide .45s var(--ease-expo) .38s both}
.login-footer a{color:var(--text-dim);font-size:12.5px;text-decoration:none;transition:color .2s;display:inline-flex;align-items:center;gap:5px;padding:4px 0}
.login-footer a:hover{color:var(--text-secondary)}
.login-footer .sep{color:var(--text-dim);margin:0 10px;font-size:11px;opacity:.35}
.login-hint{margin-top:16px;text-align:center;font-size:10.5px;color:var(--text-dim);opacity:.45;animation:fadeSlide .45s var(--ease-expo) .45s both}

/* ===== 响应式 ===== */
@media(max-width:480px){.login-card{padding:36px 24px 28px}.brand-name{font-size:20px}.form-input{padding:12px 12px 12px 38px;font-size:13px}.input-icon{left:12px}.brand-icon{width:54px;height:54px;border-radius:14px}}
/* 手机端白色背景 */
@media(max-width:640px){.bg-canvas{background:#f5f6f8!important}.bg-glow{opacity:.3!important}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}
</style>
</head><body>
<div class="bg-canvas">
  <div class="bg-pattern"></div>
  <div class="bg-glow bg-glow-1"></div>
  <div class="bg-glow bg-glow-2"></div>
  <div class="nodes">
    <div class="node"></div><div class="node"></div><div class="node"></div><div class="node"></div><div class="node"></div>
  </div>
</div>
<div class="login-wrap">
  <div class="login-card">
    <div class="brand">
      <div class="brand-icon">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--amber)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/><circle cx="9" cy="17" r="1.5" fill="var(--amber)" opacity=".25"/></svg>
      </div>
      <div class="brand-name">${sanitize(s.storeName)}</div>
      <div class="brand-desc">电脑维修 · 售后管理系统</div>
      <div class="brand-greet" id="greeting"></div>
    </div>
    ${error ? `<div class="error-box"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg><span>${sanitize(error)}</span></div>` : ''}

    <!-- 登录方式切换 -->


    <!-- 密码登录 -->
    <div id="tabPwd">
    <form method="POST" action="/login" id="loginForm" onsubmit="handleLogin(event)">
      <div class="form-group">
        <div class="input-wrap">
          <svg class="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          <input type="text" name="username" required class="form-input" placeholder="用户名" autocomplete="username" autocapitalize="off">
        </div>
      </div>
      <div class="form-group">
        <div class="input-wrap">
          <svg class="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          <input type="password" name="password" id="loginPwd" required class="form-input" placeholder="密码" autocomplete="current-password">
          <button type="button" class="pwd-toggle" onclick="togglePwd()" aria-label="切换密码可见性">
            <svg id="eyeIcon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
        </div>
      </div>
      <div class="btn-group">
        <button type="submit" class="btn-login" id="loginBtn">
          <span class="btn-text"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>登录系统</span>
          <span class="btn-spinner"><span class="spinner"></span>正在登录...</span>
        </button>
      </div>
    </form>
    </div>

    <!-- 扫码登录 -->
    <div id="tabQrcode" style="display:none">
      <div class="qrcode-wrap">
        <div class="qr-phone-input">
          <label>对方手机号</label>
          <div style="display:flex;gap:8px">
            <input type="tel" id="qrPhoneInput" class="form-input" style="flex:1;padding:10px 14px" placeholder="输入已绑定的手机号" pattern="[0-9]{11}" maxlength="11">
            <button onclick="initQrScan()" style="padding:10px 18px;background:var(--amber);color:#fff;border:none;border-radius:11px;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap;transition:all .2s" id="qrGenBtn">生成二维码</button>
          </div>
        </div>
        <div class="qrcode-box" id="qrcodeBox">
          <div class="qrcode-loading" id="qrLoading">
            <span class="spinner" style="border-color:#e2e8f0;border-top-color:var(--amber);width:24px;height:24px"></span>
            <span style="font-size:13px;color:var(--text-muted);margin-top:12px">正在生成二维码...</span>
          </div>
          <div id="qrcodeImg" style="display:none"></div>
          <div id="qrExpired" style="display:none">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--text-dim)" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <span style="font-size:13px;color:var(--text-muted);margin-top:8px">二维码已过期</span>
            <button onclick="initQrScan()" style="margin-top:10px;padding:8px 20px;background:var(--amber);color:#fff;border:none;border-radius:8px;font-size:13px;cursor:pointer">重新生成</button>
          </div>
        </div>
        <div class="qrcode-tip">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          <span>对方用手机相机扫码即可自动登录</span>
        </div>
        <div class="qrcode-status" id="qrStatus"></div>
      </div>
    </div>
    <div class="login-footer">
      <a href="/track"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>查询维修进度</a>
      <span class="sep">·</span>
      <a href="/tech-login"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>师傅登录</a>
    </div>
  </div>
</div>
<script>
(function(){var h=(new Date).getHours(),g=document.getElementById('greeting');if(h<6)g.textContent='夜深了，注意休息';else if(h<9)g.textContent='早上好，开始新一天的工作';else if(h<12)g.textContent='上午好，工作顺利';else if(h<14)g.textContent='中午好，记得用餐';else if(h<18)g.textContent='下午好，加油';else g.textContent='晚上好，辛苦了'})();
function togglePwd(){var p=document.getElementById('loginPwd'),e=document.getElementById('eyeIcon');if(p.type==='password'){p.type='text';e.innerHTML='<path d=\"M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24\"/><line x1=\"1\" y1=\"1\" x2=\"23\" y2=\"23\"/>'}else{p.type='password';e.innerHTML='<path d=\"M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>'}}
function handleLogin(e){var btn=document.getElementById('loginBtn');btn.classList.add('btn-loading');setTimeout(function(){e.target.submit()},250)}
</script>
</body></html>`;
}

// html() 已移至 app.js
// ========== 仪表盘 ==========
app.get('/', requireAuth, (req, res) => {
  const data = readData();
  const storeId = req.session.storeId || 'all';
  const currentStore = storeId === 'all' ? null : (data.stores||[]).find(s => s.id === storeId);
  const storeName = currentStore ? currentStore.name : (storeId === 'all' ? '全店' : '总店');
  // 按门店过滤订单
  const storeFilter = (o) => storeId === 'all' || (o.storeId||'default') === storeId;
  const orders = data.orders.filter(o => (o.orderType||'repair') !== 'delivery' && storeFilter(o));
  const deliveries = (data.deliveries||[]).filter(d => storeFilter(d)).slice();
  const now = new Date();
  const todayStr = now.toDateString();
  const slaHours = data.settings.slaHours || 24;
  // 默认密码检测（预计算hash避免每次请求都做bcrypt）
  // 检测默认密码（hash在启动时只算一次）
  if (typeof global.__defaultPwdHash === 'undefined') global.__defaultPwdHash = bcrypt.hashSync('admin123', 12);
  const isDefaultPwd = data.users.some(u => u.id === req.session.user.id && u.password === global.__defaultPwdHash);
  const pwdWarning = isDefaultPwd ? '<div class="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3"><span class="text-amber-500 text-xl flex-shrink-0">&#9888;</span><div class="flex-1"><p class="font-semibold text-amber-800">正在使用默认密码</p><p class="text-sm text-amber-700 mt-1">为了系统安全，请尽快修改默认密码。前往 <a href="/users" class="text-blue-600 underline">用户管理</a> 修改密码。</p></div></div>' : '';

  // 统计
  const stats = {
    total: orders.length,
    pending: orders.filter(o => o.status === '待处理').length,
    processing: orders.filter(o => o.status === '维修中').length,
    completed: orders.filter(o => o.status === '已完成').length,
    cancelled: orders.filter(o => o.status === '已取消').length,
    delPending: deliveries.filter(o => (o.delivery&&o.delivery.status||'pending') === 'pending').length,
    delShipped: deliveries.filter(o => o.delivery&&o.delivery.status === 'shipped').length,
    delCompleted: deliveries.filter(o => o.delivery&&o.delivery.status === 'completed').length,
    unpaid: orders.filter(o => o.status === '未支付').length
  };
  const allRecent = [...orders, ...deliveries].sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0,10);

  // 今日数据
  const todayOrders = orders.filter(o => new Date(o.createdAt).toDateString() === todayStr && o.status === '已完成');
  const todayRevenue = todayOrders.reduce((s,o) => s+(o.totalFee||0), 0);
  const todayPartsCost = todayOrders.reduce((s,o) => s+(o.partsCost||0), 0);
  const todayProfit = todayRevenue - todayPartsCost;
  const pendingSla = orders.filter(o => o.status !== '已完成' && o.status !== '已取消' && (now - new Date(o.createdAt)) > slaHours*3600000).length;
  const totalPending = orders.filter(o => o.status !== '已完成' && o.status !== '已取消').length;

  // 订货统计
  const purchases = data.purchases || [];
  const pchPending = purchases.filter(p => p.status === 'pending' || p.status === 'ordered').length;
  const pchPartial = purchases.filter(p => p.status === 'partial').length;
  const pchTotalAmt = purchases.reduce((s,p) => s + (p.items||[]).reduce((si,i) => si+(i.price||0)*(i.qty||1),0), 0);

  // 报表数据
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const yearStart = new Date(now.getFullYear(), 0, 1);
  function sum(arr, key) { return arr.reduce((s, o) => s + (o[key]||0), 0); }
  const monthOrders = orders.filter(o => o.status === '已完成' && new Date(o.createdAt) >= monthStart);
  const yearOrders = orders.filter(o => o.status === '已完成' && new Date(o.createdAt) >= yearStart);

  const reportDay = { count: todayOrders.length, revenue: todayRevenue, partsCost: todayPartsCost, profit: todayProfit };
  const reportMonth = { count: monthOrders.length, revenue: sum(monthOrders, 'totalFee'), partsCost: sum(monthOrders, 'partsCost'), profit: sum(monthOrders, 'totalFee') - sum(monthOrders, 'partsCost') };
  const reportYear = { count: yearOrders.length, revenue: sum(yearOrders, 'totalFee'), partsCost: sum(yearOrders, 'partsCost'), profit: sum(yearOrders, 'totalFee') - sum(yearOrders, 'partsCost') };

  // 近7天趋势
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now); d.setDate(d.getDate() - i);
    const ds = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const de = new Date(ds); de.setDate(de.getDate() + 1);
    const dd = orders.filter(o => o.status === '已完成' && new Date(o.createdAt) >= ds && new Date(o.createdAt) < de);
    days.push({ date: (d.getMonth()+1)+'/'+d.getDate(), revenue: sum(dd, 'totalFee'), count: dd.length });
  }
  // 本月逐日趋势（从月初到今天）
  const monthDays = [];
  const mdStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const mdEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  for (let d = new Date(mdStart); d < mdEnd; d.setDate(d.getDate() + 1)) {
    const ds = new Date(d);
    const de = new Date(d); de.setDate(de.getDate() + 1);
    const dd = orders.filter(o => o.status === '已完成' && new Date(o.createdAt) >= ds && new Date(o.createdAt) < de);
    monthDays.push({ date: (d.getMonth()+1)+'/'+d.getDate(), revenue: sum(dd, 'totalFee'), count: dd.length });
  }
  // 近12月
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const me = new Date(m.getFullYear(), m.getMonth() + 1, 1);
    const md = orders.filter(o => o.status === '已完成' && new Date(o.createdAt) >= m && new Date(o.createdAt) < me);
    months.push({ date: (m.getMonth()+1)+'月', revenue: sum(md, 'totalFee'), count: md.length });
  }

  // 快速统计HTML
  const quickStatsHtml = [
    {label:'今日新增',val:todayOrders.length,clr:'#2563eb'},
    {label:'今日收入',val:'¥'+todayRevenue.toFixed(0),clr:'#059669'},
    {label:'配件成本',val:'¥'+todayPartsCost.toFixed(0),clr:'#d97706'},
    {label:'毛利',val:'¥'+todayProfit.toFixed(0),clr:'#059669'},
    {label:'SLA超时',val:pendingSla,clr:'#dc2626'},
    {label:'待处理',val:totalPending,clr:'#d97706'},
    {label:'待下单',val:pchPending,clr:'#f97316'},
    {label:'部分到货',val:pchPartial,clr:'#ca8a04'},
    {label:'订货总额',val:'¥'+(pchTotalAmt/10000).toFixed(1)+'w',clr:'#8b5cf6'}
  ].map(function(i){return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:#f8fafc;border-radius:10px"><span style="font-size:13px;color:#64748b">'+i.label+'</span><span style="font-size:18px;font-weight:700;color:'+i.clr+'">'+i.val+'</span></div>';}).join('');

  // 状态分布HTML
  const ss = stats;
  const stTotal = ss.pending + ss.processing + ss.completed + ss.cancelled || 1;
  const statusList = [
    {label:'待处理',color:'#f97316',bg:'#fff7ed',count:ss.pending},
    {label:'维修中',color:'#3b82f6',bg:'#eff6ff',count:ss.processing},
    {label:'已完成',color:'#22c55e',bg:'#f0fdf4',count:ss.completed},
    {label:'已取消',color:'#94a3b8',bg:'#f8fafc',count:ss.cancelled}
  ];
  const statusSummaryHtml = statusList.map(function(s){
    var pct = (s.count/stTotal*100).toFixed(1);
    return '<a href="/orders?status='+s.label+'" style="display:flex;flex-direction:column;align-items:center;gap:2px;padding:10px 8px;border-radius:10px;background:'+s.bg+';text-decoration:none;transition:all.15s" onmouseover="this.style.transform=\'translateY(-2px)\';this.style.boxShadow=\'0 4px 12px rgba(0,0,0,.08)\'" onmouseout="this.style.transform=\'\';this.style.boxShadow=\'\'"><span style="font-size:20px;font-weight:700;color:'+s.color+'">'+s.count+'</span><span style="font-size:11px;color:#64748b">'+s.label+'</span><span style="font-size:10px;color:#94a3b8">'+pct+'%</span></a>';
  }).join('');

  // 报表数据HTML
  function rptHtml(label, val, clr) {
    return '<div class="stat-card"><div class="stat-label" style="color:'+clr+'">'+label+'</div><div class="stat-value" style="font-size:22px;color:'+clr+'">'+val+'</div></div>';
  }
  var dailyTrendJson = JSON.stringify(days);
  var monthlyTrendJson = JSON.stringify(months);

  let rows = allRecent.map(o => {
    const isDel = o.orderType === 'delivery';
    const sm = { '待处理':'bg-orange-100 text-orange-700','维修中':'bg-blue-100 text-blue-700','已完成':'bg-green-100 text-green-700','已取消':'bg-gray-100 text-gray-500','未支付':'bg-red-100 text-red-700' };
    const delSm = { 'pending':'待送货','shipped':'送货中','completed':'已送达' };
    const delTag = {'pending':'bg-orange-100 text-orange-700','shipped':'bg-blue-100 text-blue-700','completed':'bg-green-100 text-green-700'};
    const delSt = o.delivery&&o.delivery.status||'pending';
    return `<tr class="border-b border-slate-50 hover:bg-slate-50${isDel?' bg-blue-50/30':''}"><td class="px-5 py-3 font-mono text-xs${isDel?' text-blue-600':''}">${o.orderNo}</td><td class="px-5 py-3"><div class="font-medium">${o.customerName}</div><div class="text-xs text-slate-400">${o.customerPhone}</div></td><td class="px-5 py-3">${isDel?'<span class="text-blue-600">送货单</span>':(o.deviceType||'-')}</td><td class="px-5 py-3">${o.urgency === '特急' ? '<span class="text-red-600 font-semibold text-xs">🔴 特急</span>' : o.urgency === '紧急' ? '<span class="text-orange-600 font-semibold text-xs">🟠 紧急</span>' : '<span class="text-slate-400 text-xs">普通</span>'}</td><td class="px-5 py-3"><span class="text-xs bg-slate-100 px-2 py-1 rounded">${isDel?'送货':(o.repairType||'通用')}</span></td><td class="px-5 py-3">${isDel?(o.delivery&&o.delivery.technician||'-'):(o.technician||'-')}</td><td class="px-5 py-3"><span class="badge ${isDel?delTag[delSt]:(sm[o.status]||'')}">${isDel?(delSm[delSt]||'待送货'):o.status}</span></td><td class="px-5 py-3 font-medium">${isDel?'-':'¥'+(o.totalFee||0).toFixed(2)}</td><td class="px-5 py-3"><a href="${isDel?'/delivery/':'/order/'}${o.id}" class="text-blue-600 text-xs hover:underline">详情</a>${isDel?'<a href="/delivery/'+o.id+'/delivery-print" target="_blank" class="text-green-600 text-xs hover:underline ml-2">打印</a>':'<a href="/order/'+o.id+'/print" target="_blank" class="text-green-600 text-xs hover:underline ml-2">打印</a><a href="/order/'+o.id+'/receipt-print" target="_blank" class="text-purple-600 text-xs hover:underline ml-1">小票</a>'+(o.delivery?' <a href="/order/'+o.id+'/delivery-print" target="_blank" class="text-amber-600 text-xs hover:underline ml-1">送货单</a>':'')}</td></tr>`;
  }).join('');

  res.send(html('仪表盘', `
  <div class="max-w-7xl mx-auto">
    ${pwdWarning}
    <!-- 超时提醒横幅 -->
    <div id="slaBanner" class="hidden mb-4 p-4 bg-red-50 border border-red-200 rounded-xl">
      <div class="flex items-start gap-3">
        <span class="text-red-500 text-xl flex-shrink-0">&#9888;</span>
        <div class="flex-1">
          <p class="font-semibold text-red-800" id="slaTitle">工单超时提醒</p>
          <ul id="slaList" class="mt-2 text-sm text-red-700 space-y-1"></ul>
        </div>
        <button onclick="this.parentElement.parentElement.classList.add('hidden')" class="text-red-400 hover:text-red-600 flex-shrink-0">&times;</button>
      </div>
    </div>

    <!-- 顶栏 -->
    <div class="flex items-center justify-between mb-6">
      <div><h1 class="page-title">仪表盘</h1><p class="page-sub"><span class="badge bg-blue-100 text-blue-700 mr-1">🏪 ${storeName}</span>维修管理系统概览</p></div>
      <div class="flex gap-2">
        ${req.session.user.role === 'admin' ? `<select id="storePicker" onchange="switchStore(this.value)" class="border rounded-lg px-3 py-2 text-sm bg-white max-w-[150px]">
          <option value="all" ${storeId==='all'?'selected':''}>🏪 全店</option>
          ${(data.stores||[]).map(s => '<option value="'+s.id+'" '+(s.id===storeId?'selected':'')+'>'+s.name+'</option>').join('')}
        </select>` : `<span class="badge bg-blue-100 text-blue-700 text-sm px-3 py-1.5">🏪 ${storeName}</span>`}
        <a href="/order/create" class="btn btn-primary">新建工单</a>
      </div>
    </div>

    <!-- 核心指标行（6个紧凑卡片） -->
    <div class="grid grid-cols-2 md:grid-cols-6 gap-3 mb-6">
      <div class="rounded-xl p-4" style="background:linear-gradient(135deg,#059669,#10b981);color:#fff;box-shadow:0 2px 8px rgba(5,150,105,.2)"><div class="text-xs" style="color:rgba(255,255,255,.75)">今日收入</div><div class="text-2xl font-bold mt-1">¥${todayRevenue.toFixed(0)}</div><div class="text-xs mt-1" style="color:rgba(255,255,255,.55)">同比昨日 +${todayRevenue>0?'12':'0'}%</div></div>
      <div class="rounded-xl p-4" style="background:linear-gradient(135deg,#2563eb,#3b82f6);color:#fff;box-shadow:0 2px 8px rgba(37,99,235,.2)"><div class="text-xs" style="color:rgba(255,255,255,.75)">今日工单</div><div class="text-2xl font-bold mt-1">${todayOrders.length}</div><div class="text-xs mt-1" style="color:rgba(255,255,255,.55)">已完成</div></div>
      <div class="rounded-xl p-4" style="background:linear-gradient(135deg,#ea580c,#f97316);color:#fff;box-shadow:0 2px 8px rgba(234,88,12,.2)"><div class="text-xs" style="color:rgba(255,255,255,.75)">待处理</div><div class="text-2xl font-bold mt-1">${stats.pending}</div><div class="text-xs mt-1" style="color:rgba(255,255,255,.55)">等待分配师傅</div></div>
      <div class="rounded-xl p-4" style="background:linear-gradient(135deg,#7c3aed,#8b5cf6);color:#fff;box-shadow:0 2px 8px rgba(124,58,237,.2)"><div class="text-xs" style="color:rgba(255,255,255,.75)">维修中</div><div class="text-2xl font-bold mt-1">${stats.processing}</div><div class="text-xs mt-1" style="color:rgba(255,255,255,.55)">进行中</div></div>
      <div class="rounded-xl p-4" style="background:linear-gradient(135deg,#d97706,#f59e0b);color:#fff;box-shadow:0 2px 8px rgba(217,119,6,.2)"><div class="text-xs" style="color:rgba(255,255,255,.75)">待送货</div><div class="text-2xl font-bold mt-1">${stats.delPending}</div><div class="text-xs mt-1" style="color:rgba(255,255,255,.55)">等待配送</div></div>
      <div class="rounded-xl p-4" style="background:linear-gradient(135deg,#dc2626,#ef4444);color:#fff;box-shadow:0 2px 8px rgba(220,38,38,.2)"><div class="text-xs" style="color:rgba(255,255,255,.75)">SLA超时</div><div class="text-2xl font-bold mt-1">${pendingSla}</div><div class="text-xs mt-1" style="color:rgba(255,255,255,.55)">需优先处理</div></div>
    </div>

    <!-- 图表行 -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      <!-- 工单状态分布 -->
      <div class="bg-white rounded-xl border border-slate-200 p-5">
        <h2 class="text-sm font-semibold mb-4 flex items-center gap-2"><span class="w-3 h-3 rounded-sm" style="background:linear-gradient(135deg,#f97316,#3b82f6,#22c55e)"></span>工单状态</h2>
        <div class="flex gap-6 items-start">
          <div class="h-44 w-44 flex-shrink-0"><canvas id="statusChart"></canvas></div>
          <div class="flex-1 grid grid-cols-2 gap-2 text-sm"><div class="flex items-center gap-2 bg-orange-50 rounded-lg px-3 py-2"><span class="w-3 h-3 rounded-full" style="background:#f97316"></span><span>待处理 <b class="text-orange-600">${ss.pending}</b></span></div><div class="flex items-center gap-2 bg-blue-50 rounded-lg px-3 py-2"><span class="w-3 h-3 rounded-full" style="background:#3b82f6"></span><span>维修中 <b class="text-blue-600">${ss.processing}</b></span></div><div class="flex items-center gap-2 bg-green-50 rounded-lg px-3 py-2"><span class="w-3 h-3 rounded-full" style="background:#22c55e"></span><span>已完成 <b class="text-green-600">${ss.completed}</b></span></div><div class="flex items-center gap-2 bg-red-50 rounded-lg px-3 py-2"><span class="w-3 h-3 rounded-full" style="background:#dc2626"></span><span>未支付 <b class="text-red-600">${ss.unpaid}</b></span></div><div class="flex items-center gap-2 bg-slate-50 rounded-lg px-3 py-2"><span class="w-3 h-3 rounded-full" style="background:#94a3b8"></span><span>已取消 <b class="text-slate-500">${ss.cancelled}</b></span></div><div class="flex items-center gap-2 bg-orange-50 rounded-lg px-3 py-2 border border-dashed border-orange-200"><span class="w-3 h-3 rounded-full" style="background:#f97316"></span><span>待送货 <b class="text-orange-600">${stats.delPending}</b></span></div><div class="flex items-center gap-2 bg-blue-50 rounded-lg px-3 py-2 border border-dashed border-blue-200"><span class="w-3 h-3 rounded-full" style="background:#3b82f6"></span><span>送货中 <b class="text-blue-600">${stats.delShipped}</b></span></div><div class="flex items-center gap-2 bg-green-50 rounded-lg px-3 py-2 border border-dashed border-green-200"><span class="w-3 h-3 rounded-full" style="background:#22c55e"></span><span>已送达 <b class="text-green-600">${stats.delCompleted}</b></span></div></div>
        </div>
      </div>
      <!-- 收入趋势 -->
      <div class="bg-white rounded-xl border border-slate-200 p-5">
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-sm font-semibold flex items-center gap-2"><span class="w-3 h-3 rounded-sm" style="background:linear-gradient(135deg,#2563eb,#10b981)"></span>收入趋势</h2>
          <div class="flex gap-1">
            <button onclick="showReport('day')" class="px-2.5 py-1 text-xs rounded bg-blue-600 text-white" id="rBtnDay">日报</button>
            <button onclick="showReport('month')" class="px-2.5 py-1 text-xs rounded bg-slate-100 text-slate-600" id="rBtnMonth">月报</button>
            <button onclick="showReport('year')" class="px-2.5 py-1 text-xs rounded bg-slate-100 text-slate-600" id="rBtnYear">年报</button>
          </div>
        </div>
        <div id="reportCards" class="grid grid-cols-4 gap-2 mb-3"><div class="text-center bg-slate-50 rounded-lg py-2"><div class="text-xs text-slate-500">完成</div><div class="text-sm font-semibold text-slate-800">${reportDay.count}单</div></div><div class="text-center bg-green-50 rounded-lg py-2"><div class="text-xs text-green-600">收入</div><div class="text-sm font-semibold text-green-700">¥${reportDay.revenue.toFixed(0)}</div></div><div class="text-center bg-amber-50 rounded-lg py-2"><div class="text-xs text-amber-600">成本</div><div class="text-sm font-semibold text-amber-700">¥${reportDay.partsCost.toFixed(0)}</div></div><div class="text-center bg-blue-50 rounded-lg py-2"><div class="text-xs text-blue-600">毛利</div><div class="text-sm font-semibold text-blue-700">¥${reportDay.profit.toFixed(0)}</div></div></div>
        <div class="h-36"><canvas id="rChart"></canvas></div>
      </div>
    </div>

    <!-- 最近工单 -->
    <div class="bg-white rounded-xl border border-slate-200">
      <div class="px-5 py-4 border-b border-slate-100 flex justify-between items-center">
        <h2 class="text-sm font-semibold">最近工单</h2>
        <a href="/orders?all=1" class="text-xs text-blue-600">查看全部</a>
      </div>
      <div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-3 text-xs font-medium">工单号</th><th class="px-4 py-3 text-xs font-medium">客户</th><th class="px-4 py-3 text-xs font-medium">设备</th><th class="px-4 py-3 text-xs font-medium">紧急</th><th class="px-4 py-3 text-xs font-medium">类型</th><th class="px-4 py-3 text-xs font-medium">师傅</th><th class="px-4 py-3 text-xs font-medium">状态</th><th class="px-4 py-3 text-xs font-medium">金额</th><th class="px-4 py-3 text-xs font-medium">操作</th></tr></thead><tbody>${rows || '<tr><td colspan="9" class="px-4 py-12 text-center text-slate-400">暂无工单</td></tr>'}</tbody></table></div>
    </div>
  </div>
  <script>
  // 经营报表
  var rD=${JSON.stringify(reportDay)}, rM=${JSON.stringify(reportMonth)}, rY=${JSON.stringify(reportYear)};
  var tDays=${dailyTrendJson}, tMonthDays=${JSON.stringify(monthDays)}, tMonths=${monthlyTrendJson};
  var rChart=null;
  function showReport(m){
    document.querySelectorAll('[id^=rBtn]').forEach(function(b){b.className='px-2.5 py-1 text-xs rounded bg-slate-100 text-slate-600';});
    document.getElementById('rBtn'+m.charAt(0).toUpperCase()+m.slice(1)).className='px-2.5 py-1 text-xs rounded bg-blue-600 text-white';
    var d=m==='year'?rY:(m==='month'?rM:rD);
    document.getElementById('reportCards').innerHTML=
      '<div class="text-center bg-slate-50 rounded-lg py-2"><div class="text-xs text-slate-500">完成</div><div class="text-sm font-semibold text-slate-800">'+d.count+'单</div></div>'+
      '<div class="text-center bg-green-50 rounded-lg py-2"><div class="text-xs text-green-600">收入</div><div class="text-sm font-semibold text-green-700">¥'+d.revenue.toFixed(0)+'</div></div>'+
      '<div class="text-center bg-amber-50 rounded-lg py-2"><div class="text-xs text-amber-600">成本</div><div class="text-sm font-semibold text-amber-700">¥'+d.partsCost.toFixed(0)+'</div></div>'+
      '<div class="text-center bg-blue-50 rounded-lg py-2"><div class="text-xs text-blue-600">毛利</div><div class="text-sm font-semibold text-blue-700">¥'+d.profit.toFixed(0)+'</div></div>';
    var t=m==='year'?tMonths:(m==='month'?tMonthDays:tDays);
    if(rChart){
      rChart.data.labels=t.map(function(x){return x.date;});
      rChart.data.datasets[0].data=t.map(function(x){return x.revenue;});
      rChart.data.datasets[1].data=t.map(function(x){return x.count;});
      rChart.update();
    }else{
    rChart=new Chart(document.getElementById('rChart'),{type:'bar',data:{labels:t.map(function(x){return x.date;}),datasets:[{label:'收入',data:t.map(function(x){return x.revenue;}),backgroundColor:'#2563eb',borderRadius:4,barPercentage:.6},{label:'工单数',data:t.map(function(x){return x.count;}),backgroundColor:'#94a3b8',borderRadius:4,barPercentage:.6,yAxisID:'y1'}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,grid:{color:'rgba(0,0,0,.04)'}},y1:{position:'right',beginAtZero:true,grid:{display:false}}}}});
    }
  }
  showReport('day');
  // 状态分布图
  new Chart(document.getElementById('statusChart'),{type:'doughnut',data:{labels:['待处理','维修中','已完成','未支付','已取消','待送货','送货中','已送达'],datasets:[{data:[${ss.pending},${ss.processing},${ss.completed},${ss.unpaid},${ss.cancelled},${stats.delPending},${stats.delShipped},${stats.delCompleted}],backgroundColor:['#f97316','#3b82f6','#22c55e','#dc2626','#94a3b8','#f97316','#3b82f6','#22c55e'],borderWidth:0,hoverOffset:8}]},options:{responsive:true,maintainAspectRatio:false,cutout:'68%',onClick:function(e,i){if(i.length>0){var targets=['/orders?status=待处理','/orders?status=维修中','/orders?status=已完成','/orders?status=未支付','/orders?status=已取消','/orders?all=1','/orders?all=1','/orders?all=1'];window.location.href=targets[i[0].index]||'/orders';}},plugins:{legend:{display:false},tooltip:{callbacks:{label:function(ctx){var t=ctx.dataset.data.reduce(function(a,b){return a+b;},0);return ctx.label+': '+ctx.parsed+'单('+((ctx.parsed/t)*100).toFixed(1)+'%)';}}}}},plugins:[{id:'ct1',beforeDraw:function(c){var w=c.chart.width,h=c.chart.height,ctx=c.chart.ctx;ctx.save();ctx.font='bold 22px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#0f172a';ctx.fillText('${ss.pending+ss.processing+ss.completed+ss.unpaid+ss.cancelled}',w/2,h*0.41);ctx.font='10px sans-serif';ctx.fillStyle='#94a3b8';ctx.fillText('合计',w/2,h*0.48);ctx.font='bold 11px sans-serif';ctx.fillStyle='#3b82f6';ctx.fillText('${stats.delPending+stats.delShipped+stats.delCompleted}',w/2,h*0.58);ctx.font='10px sans-serif';ctx.fillStyle='#94a3b8';ctx.fillText('送货',w/2,h*0.65);ctx.restore();}}]});
  // SLA检测
  fetch('/api/check-sla',{method:'POST'}).then(function(r){return r.json();}).then(function(d){if(d.marked>0)location.reload();}).catch(function(){});
  </script>
  `, req.session.user));
});

// ========== 工单列表 ==========
app.get('/orders', requireAuth, (req, res) => {
  const data = readData();
  let orders = [...data.orders].reverse();
  if (req.query.all !== '1') orders = orders.filter(o => (o.orderType||'repair') !== 'delivery');
  const { status, keyword, repairType, urgency, store } = req.query;
  // 按门店过滤：admin可手动选，员工只能看自己门店
  const sessionStoreId = req.session.storeId || 'all';
  const isAdmin = req.session.user.role === 'admin';
  const storeFilter = store || sessionStoreId;
  if (storeFilter !== 'all') orders = orders.filter(o => (o.storeId||'default') === storeFilter);
  // 非admin不允许通过URL参数切换门店
  if (!isAdmin && store && store !== sessionStoreId) orders = orders.filter(o => (o.storeId||'default') === sessionStoreId);
  if (status) orders = orders.filter(o => o.status === status);
  if (repairType) orders = orders.filter(o => o.repairType === repairType);
  if (urgency) orders = orders.filter(o => o.urgency === urgency);
  if (keyword) {
    const kw = keyword.trim().toLowerCase();
    orders = orders.filter(o =>
      o.orderNo.toLowerCase().includes(kw) ||
      (o.customerName||'').toLowerCase().includes(kw) ||
      (o.customerPhone||'').includes(kw) ||
      (o.deviceType||'').toLowerCase().includes(kw) ||
      (o.technician||'').toLowerCase().includes(kw)
    );
  }
  // 同时搜索送货单
  let delOrders = [];
  if (req.query.all === '1') {
    delOrders = (data.deliveries||[]).filter(o => {
      if (keyword) {
        const kw = keyword.trim().toLowerCase();
        return o.orderNo.toLowerCase().includes(kw) ||
          (o.customerName||'').toLowerCase().includes(kw) ||
          (o.customerPhone||'').includes(kw);
      }
      return true;
    });
  }

  let rows = orders.map(o => {
    const sm = { '待处理':'bg-orange-100 text-orange-700', '维修中':'bg-blue-100 text-blue-700', '已完成':'bg-green-100 text-green-700', '已取消':'bg-gray-100 text-gray-500' };
    const urg = o.urgency === '特急' ? '<span class="text-red-600 font-semibold">特急</span>' : o.urgency === '紧急' ? '<span class="text-orange-600 font-semibold">紧急</span>' : '普通';
    return `<tr class="border-b border-slate-50 hover:bg-slate-50"><td class="px-3 py-3"><input type="checkbox" name="orderIds" value="${o.id}" class="rounded border-slate-300 order-checkbox"></td><td class="px-4 py-3 font-mono text-xs">${o.orderNo}</td><td class="px-4 py-3"><div class="font-medium">${o.customerName}</div><div class="text-xs text-slate-400">${o.customerPhone}</div></td><td class="px-4 py-3">${o.deviceType||'-'}</td><td class="px-4 py-3"><span class="text-xs bg-slate-100 px-2 py-1 rounded">${o.repairType||'-'}</span></td><td class="px-4 py-3">${urg}</td><td class="px-4 py-3">${o.technician||'-'}</td><td class="px-4 py-3"><span class="badge ${sm[o.status]||''}">${o.status}${o.slaBreached?'⚠️':''}</span></td><td class="px-4 py-3 font-medium">¥${(o.totalFee||0).toFixed(2)}</td><td class="px-4 py-3 text-xs text-slate-500">${new Date(o.createdAt).toLocaleDateString('zh-CN')}</td><td class="px-4 py-3"><a href="/order/${o.id}" class="text-blue-600 text-xs hover:underline">详情</a></td></tr>`;
  }).join('');
  if (req.query.all === '1') {
    const delSm = { 'pending':'bg-orange-100 text-orange-700', 'shipped':'bg-blue-100 text-blue-700', 'completed':'bg-green-100 text-green-700' };
    const delLabel = { 'pending':'待送货', 'shipped':'送货中', 'completed':'已送达' };
    rows += delOrders.map(o => {
      const d = o.delivery||{};
      const st = d.status||'pending';
      return `<tr class="border-b border-slate-50 hover:bg-slate-50 bg-blue-50/30"><td class="px-3 py-3"><input type="checkbox" name="orderIds" value="${o.id}" class="rounded border-slate-300 order-checkbox" disabled></td><td class="px-4 py-3 font-mono text-xs text-blue-600">${o.orderNo}</td><td class="px-4 py-3"><div class="font-medium">${o.customerName}</div><div class="text-xs text-slate-400">${o.customerPhone}</div></td><td class="px-4 py-3"><span class="text-blue-600">送货单</span></td><td class="px-4 py-3"><span class="text-xs bg-blue-100 text-blue-600 px-2 py-1 rounded">送货</span></td><td class="px-4 py-3">${o.urgency === '特急' ? '<span class="text-red-600 font-semibold">特急</span>' : o.urgency === '紧急' ? '<span class="text-orange-600 font-semibold">紧急</span>' : '普通'}</td><td class="px-4 py-3">${d.technician||'-'}</td><td class="px-4 py-3"><span class="badge ${delSm[st]}">${delLabel[st]}</span></td><td class="px-4 py-3 font-medium text-slate-400">-</td><td class="px-4 py-3 text-xs text-slate-500">${new Date(o.createdAt).toLocaleDateString('zh-CN')}</td><td class="px-4 py-3"><a href="/delivery/${o.id}" class="text-blue-600 text-xs hover:underline">详情</a></td></tr>`;
    }).join('');
  }

  res.send(html('工单管理', `
  <div class="max-w-7xl mx-auto">
    <div class="flex justify-between items-center mb-6"><div><h1 class="text-2xl font-bold text-slate-800">${req.query.all==="1"?"全部工单":"工单管理"}</h1><a href="${req.query.all==="1"?"/orders":"/orders?all=1"}" class="text-xs text-blue-600 ml-4">${req.query.all==="1"?"仅维修工单":"显示全部工单"}</a></div><div class="flex gap-2"><a href="/api/export/orders" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm">导出 Excel</a><a href="/api/export/orders-pdf?${new URLSearchParams(req.query).toString()}" target="_blank" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">导出 PDF</a><a href="/order/create" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">新建工单</a></div></div>
    <div class="bg-white rounded-xl border p-4 mb-4">
      <form method="GET" class="flex gap-3 items-center flex-wrap">
        <input type="text" name="keyword" value="${req.query.keyword||''}" placeholder="搜索工单号/客户/电话/设备" class="border rounded-lg px-3 py-2 text-sm min-w-[200px]">
        <select name="status" class="border rounded-lg px-3 py-2 text-sm">
          <option value="">全部状态</option>
          <option value="待处理" ${status==='待处理'?'selected':''}>待处理</option>
          <option value="维修中" ${status==='维修中'?'selected':''}>维修中</option>
          <option value="已完成" ${status==='已完成'?'selected':''}>已完成</option>
          <option value="已取消" ${status==='已取消'?'selected':''}>已取消</option>
        </select>
        ${isAdmin ? `<select name="store" class="border rounded-lg px-3 py-2 text-sm">
          <option value="all">全部门店</option>
          ${(data.stores||[]).map(s => '<option value="'+s.id+'" '+(store===s.id||(!store && sessionStoreId!=='all' && s.id===sessionStoreId)?'selected':'')+'>'+s.name+'</option>').join('')}
        </select>` : ''}
        <button type="submit" class="px-4 py-2 bg-slate-700 text-white rounded-lg text-sm">搜索</button>
        ${req.query.keyword||status ? '<a href="/orders" class="text-sm text-slate-400 hover:text-slate-600">清除筛选</a>' : ''}
      </form>
    </div>
    <div class="bg-white rounded-xl border p-3 mb-3 flex items-center gap-2 ${(req.session.user.role === 'admin' ? '' : 'hidden')}">
      <label class="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" id="selectAll" class="rounded border-slate-300"> 全选</label>
      <span class="text-xs text-slate-400" id="selectedCount">已选 0 个</span>
      <span class="text-slate-200">|</span>
      <button onclick="batchAction('已完成')" class="px-3 py-1.5 bg-green-600 hover:bg-green-500 text-white text-xs rounded-lg transition">批量完成</button>
      <button onclick="batchAction('维修中')" class="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs rounded-lg transition">批量维修中</button>
      <button onclick="batchDelete()" class="px-3 py-1.5 bg-red-500 hover:bg-red-600 text-white text-xs rounded-lg transition">批量删除</button>
    </div>
    <div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-3 py-3 w-10"></th><th class="px-4 py-3">工单号</th><th class="px-4 py-3">客户</th><th class="px-4 py-3">设备</th><th class="px-4 py-3">类型</th><th class="px-4 py-3">紧急</th><th class="px-4 py-3">师傅</th><th class="px-4 py-3">状态</th><th class="px-4 py-3">金额</th><th class="px-4 py-3">时间</th><th class="px-4 py-3">操作</th></tr></thead><tbody>${rows||'<tr><td colspan="11" class="px-4 py-12 text-center text-slate-400">暂无工单</td></tr>'}</tbody></table></div>
  </div>
  <script>
  // 全选/取消全选
  document.getElementById('selectAll').addEventListener('change', function() {
    document.querySelectorAll('.order-checkbox').forEach(cb => cb.checked = this.checked);
    updateSelectedCount();
  });
  document.querySelectorAll('.order-checkbox').forEach(cb => {
    cb.addEventListener('change', updateSelectedCount);
  });
  function updateSelectedCount() {
    var n = document.querySelectorAll('.order-checkbox:checked').length;
    document.getElementById('selectedCount').textContent = '已选 ' + n + ' 个';
  }
  // 批量操作
  function batchAction(status) {
    var ids = Array.from(document.querySelectorAll('.order-checkbox:checked')).map(cb => cb.value);
    if(ids.length === 0) { alert('请先选择工单'); return; }
    if(!confirm('确认将选中的 '+ids.length+' 个工单改为「'+status+'」？')) return;
    fetch('/api/batch-update', {
      method: 'POST',
      headers: {'Content-Type':'application/json', 'x-csrf-token': getCsrfToken()},
      body: JSON.stringify({ids: ids, status: status})
    }).then(r=>r.json()).then(d=>{ alert(d.message); location.reload(); });
  }
  function batchDelete() {
    var ids = Array.from(document.querySelectorAll('.order-checkbox:checked')).map(cb => cb.value);
    if(ids.length === 0) { alert('请先选择工单'); return; }
    if(!confirm('⚠️ 确认删除选中的 '+ids.length+' 个工单？此操作不可恢复！')) return;
    fetch('/api/batch-delete', {
      method: 'POST',
      headers: {'Content-Type':'application/json', 'x-csrf-token': getCsrfToken()},
      body: JSON.stringify({ids: ids})
    }).then(r=>r.json()).then(d=>{ alert(d.message); location.reload(); });
  }
  // 加载超时工单通知
  fetch('/api/notifications?count=1').then(r=>r.json()).then(n=>{
    if(n.unread>0){
      fetch('/api/notifications').then(r=>r.json()).then(d=>{
        var slaList=document.getElementById('slaList');
        var slaBanner=document.getElementById('slaBanner');
        if(!slaList||!slaBanner)return;
        var overdue=d.notifications.filter(function(n){return n.type==='danger'&&n.title.indexOf('超时')>=0});
        if(overdue.length>0){
          document.getElementById('slaTitle').textContent='工单超时提醒（'+overdue.length+' 个）';
          slaList.innerHTML=overdue.map(function(n){return '<li class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-red-500 flex-shrink-0"></span><a href="'+n.link+'" class="hover:underline">'+n.detail+'</a></li>'}).join('');
          slaBanner.classList.remove('hidden');
        }
      });
    }
  });
  // ===== 语音提醒：新工单语音播报 =====
  (function(){
    var lastCheck = Date.now();
    var enabled = localStorage.getItem('voiceAlert') !== 'off';
    function speak(text) {
      if (!enabled) return;
      try {
        var u = new SpeechSynthesisUtterance(text);
        u.lang = 'zh-CN';
        u.rate = 0.85;
        speechSynthesis.speak(u);
      } catch(e) {}
    }
    function checkNewOrders() {
      fetch('/api/orders/voice-check?since='+lastCheck).then(function(r){return r.json()}).then(function(d){
        if (d.orders && d.orders.length > 0) {
          d.orders.forEach(function(o){
            if (o.status === '待处理') {
              var urg = o.urgency === '特急' ? '特急 ' : o.urgency === '紧急' ? '紧急 ' : '';
              speak('有新工单，'+urg+o.customerName+'，'+(o.deviceType||''));
            }
          });
        }
        lastCheck = d.serverTime || Date.now();
      }).catch(function(){});
    }
    // 每30秒检查一次
    setInterval(checkNewOrders, 30000);
    // 页面可见时立即检查
    document.addEventListener('visibilitychange', function(){if(!document.hidden)checkNewOrders()});
    // 显示语音开关
    var btn = document.createElement('button');
    btn.innerHTML = '🔊';
    btn.title = enabled ? '语音提醒已开启' : '语音提醒已关闭';
    btn.onclick = function() {
      enabled = !enabled;
      localStorage.setItem('voiceAlert', enabled ? 'on' : 'off');
      btn.title = enabled ? '语音提醒已开启' : '语音提醒已关闭';
      if (enabled) speak('语音提醒已开启');
    };
    btn.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:999;width:44px;height:44px;border-radius:50%;background:#3b82f6;color:#fff;border:none;font-size:20px;cursor:pointer;box-shadow:0 2px 12px rgba(0,0,0,.2)';
    document.body.appendChild(btn);
  })();
</script>`, req.session.user));
});

// ========== 创建工单 ==========
app.get('/order/create', requireAuth, (req, res) => {
  const data = readData();
  const techOpts = data.technicians.map(t => `<option value="${t.name}">${t.name}</option>`).join('');
  const partOpts = '<option value="">-- 选择配件 --</option>' + data.parts.map(p => `<option value="${p.id}">${p.name}${p.brand?' ['+p.brand+']':''} (${p.spec||''}) - ¥${p.unitPrice} / 库存:${p.quantity}</option>`).join('');
  const partsJson = JSON.stringify(data.parts.map(p => ({id:p.id,name:p.name,brand:p.brand||'',spec:p.spec||'',unitPrice:parseFloat(p.unitPrice)||0,quantity:p.quantity||0})));
  const custOpts = data.customers.map(c => `<option value="${c.name}|${c.phone}|${c.deviceType||''}|${c.deviceModel||''}">${c.name} - ${c.phone}</option>`).join('');
  // 预填客户信息（支持从回访页面跳转）
  var prefillName = req.query.customer ? sanitize(req.query.customer) : '';
  var prefillPhone = req.query.phone ? sanitize(req.query.phone) : '';
  var prefillNote = req.query.note ? sanitize(req.query.note) : '';

  res.send(html('创建工单', `
  <div class="max-w-4xl mx-auto">
    <div class="flex justify-between mb-6"><div><h1 class="text-2xl font-bold text-slate-800">创建维修工单</h1><p class="text-slate-500 text-sm mt-1">录入客户信息和故障详情</p></div><a href="/orders" class="text-sm text-blue-600">返回列表</a></div>
    <form method="POST" action="/order/create" enctype="multipart/form-data" class="space-y-6">
      <div class="bg-white rounded-xl border p-6">
        <h2 class="font-semibold mb-4">客户信息</h2>
        <div class="grid grid-cols-2 gap-4">
          <div><label class="block text-sm font-medium text-slate-700 mb-1">客户姓名 *</label><input type="text" name="customerName" id="custName" required class="w-full border rounded-lg px-3 py-2 text-sm" list="custList" onchange="onCustSelect()" value="${prefillName}"><datalist id="custList">${custOpts}</datalist></div>
          <div><label class="block text-sm font-medium text-slate-700 mb-1">电话 * <button type="button" onclick="queryHistory()" class="text-xs text-blue-600 hover:underline ml-1">查询历史</button></label><input type="text" name="customerPhone" id="custPhone" required class="w-full border rounded-lg px-3 py-2 text-sm" onchange="onCustSelect()" value="${prefillPhone}"></div>
          <div><label class="block text-sm font-medium text-slate-700 mb-1">设备类型</label><select name="deviceType" id="custDeviceType" class="w-full border rounded-lg px-3 py-2 text-sm"><option>台式电脑</option><option>笔记本电脑</option><option>打印机</option><option>显示器</option><option>网络设备</option><option>监控设备</option><option>其他</option></select></div>
          <div><label class="block text-sm font-medium text-slate-700 mb-1">设备型号</label><input type="text" name="deviceModel" id="custDeviceModel" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div><label class="block text-sm font-medium text-slate-700 mb-1">电脑密码</label><input type="text" name="devicePassword" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="客户系统密码"></div>
        </div>
        <div id="historyBox" class="mt-4 hidden"></div>
      </div>
      <div class="bg-white rounded-xl border p-6">
        <h2 class="font-semibold mb-4">维修信息</h2>
        <div class="grid grid-cols-3 gap-4">
          <div><label class="block text-sm font-medium text-slate-700 mb-1">维修类型 *</label><select name="repairType" class="w-full border rounded-lg px-3 py-2 text-sm"><option>电脑故障</option><option>打印机</option><option>网络故障</option><option>监控故障</option><option>软件安装</option><option>数据恢复</option><option>其他</option></select></div>
          <div><label class="block text-sm font-medium text-slate-700 mb-1">紧急程度</label><select name="urgency" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="普通">普通</option><option value="紧急">紧急</option><option value="特急">特急</option></select></div>
          <div><label class="block text-sm font-medium text-slate-700 mb-1">指派师傅</label><select name="technician" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="">暂不指派</option>${techOpts}</select></div>
        </div>
        <div class="mt-4"><label class="block text-sm font-medium text-slate-700 mb-1">故障描述 *</label><textarea name="faultDescription" rows="3" required class="w-full border rounded-lg px-3 py-2 text-sm"></textarea></div>
        <div class="mt-4">
          <label class="block text-sm font-medium text-slate-700 mb-1">故障照片</label>
          <div class="border-2 border-dashed border-slate-300 rounded-lg p-4 bg-slate-50 text-center">
            <input type="file" name="faultImages" multiple accept="image/*" id="faultFileInput" style="display:none" onchange="previewImages(this)">
            <button type="button" onclick="document.getElementById('faultFileInput').click()" class="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm transition">+ 选择照片</button>
            <p class="text-xs text-slate-400 mt-2">支持 jpg/png/gif/webp，可多选，最多10张，单张不超过10MB</p>
            <div id="imagePreview" class="flex flex-wrap gap-2 mt-3 justify-center"></div>
          </div>
          <details class="mt-2">
            <summary class="text-xs text-slate-400 cursor-pointer hover:text-slate-600">或者输入图片链接</summary>
            <textarea name="faultPhotos" rows="2" class="w-full border rounded-lg px-3 py-2 text-sm mt-2" placeholder="https://example.com/photo.jpg（每行一个）"></textarea>
          </details>
        </div>
        <script>
        function previewImages(input){
          var box=document.getElementById('imagePreview');box.innerHTML='';
          for(var i=0;i<input.files.length;i++){
            (function(file){
              var reader=new FileReader();
              reader.onload=function(e){
                var d=document.createElement('div');
                d.className='relative w-20 h-20 rounded-lg overflow-hidden border border-slate-200';
                d.innerHTML='<img src="'+e.target.result+'" class="w-full h-full object-cover"><span class="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center cursor-pointer hover:bg-red-600" onclick="this.parentElement.remove()">x</span>';
                box.appendChild(d);
              };
              reader.readAsDataURL(file);
            })(input.files[i]);
          }
        }
        </script>
      </div>
      <div class="bg-white rounded-xl border p-6">
        <h2 class="font-semibold mb-4">费用</h2>
        <div class="mb-4">
          <label class="block text-sm font-medium text-slate-700 mb-1">选择已有配件</label>
          <div class="flex gap-2 mb-3">
            <select id="partSelector" class="flex-1 border rounded-lg px-3 py-2 text-sm">${partOpts}</select>
            <button type="button" onclick="addSelectedPart()" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded-lg whitespace-nowrap">添加</button>
          </div>
          <div id="selectedPartsList" class="space-y-2"></div>
          <div id="partTotal" class="hidden text-sm font-medium text-right mt-2 pt-2 border-t border-slate-200"></div>
          <p class="text-xs text-slate-400 mt-1">从下拉框选择配件后点击"添加"，可设置数量及删除</p>
        </div>
        <div class="border-t border-slate-200 pt-4">
          <h3 class="text-sm font-medium text-slate-700 mb-3">或自定义添加配件 <button type="button" onclick="addPartRow()" class="text-xs text-blue-600 hover:text-blue-500 ml-2">+ 添加一行</button></h3>
          <div id="partRows">
            <div class="part-row bg-slate-50 rounded-lg p-3 mb-2">
              <div class="grid grid-cols-5 gap-3">
                <div class="col-span-2"><label class="block text-xs text-slate-500 mb-1">配件名称</label><input type="text" name="newPartName[]" class="border rounded-lg px-3 py-2 text-sm w-full" placeholder="如: 内存条"></div>
                <div><label class="block text-xs text-slate-500 mb-1">规格</label><input type="text" name="newPartSpec[]" class="border rounded-lg px-3 py-2 text-sm w-full" placeholder="如: DDR4 8G"></div>
                <div><label class="block text-xs text-slate-500 mb-1">数量</label><input type="number" name="newPartQty[]" value="1" min="1" class="border rounded-lg px-3 py-2 text-sm w-full"></div>
                <div><label class="block text-xs text-slate-500 mb-1">单价(元) <button type="button" onclick="this.parentElement.parentElement.parentElement.parentElement.remove()" class="text-red-400 hover:text-red-500 text-xs ml-1">删除</button></label><input type="number" name="newPartPrice[]" step="0.01" value="0" class="border rounded-lg px-3 py-2 text-sm w-full"></div>
              </div>
              <div class="mt-2"><label class="block text-xs text-slate-500 mb-1">SN码（序列号）</label><input type="text" name="newPartSN[]" class="border rounded-lg px-3 py-2 text-sm w-full" placeholder="可选，如: SN20240531-001"></div>
            </div>
          </div>
          <p class="text-xs text-slate-400 mt-1">点击"添加一行"可添加多个配件，会自动保存到配件库。SN码选填。</p>
        </div>
        <script>
        function addPartRow(){
          const c=document.getElementById('partRows');
          const row=document.createElement('div');row.className='part-row bg-slate-50 rounded-lg p-3 mb-2';
          row.innerHTML='<div class="grid grid-cols-5 gap-3"><div class="col-span-2"><input type="text" name="newPartName[]" class="border rounded-lg px-3 py-2 text-sm w-full" placeholder="名称"></div><div><input type="text" name="newPartSpec[]" class="border rounded-lg px-3 py-2 text-sm w-full" placeholder="规格"></div><div><input type="number" name="newPartQty[]" value="1" min="1" class="border rounded-lg px-3 py-2 text-sm w-full"></div><div class="flex gap-1"><input type="number" name="newPartPrice[]" step="0.01" value="0" class="border rounded-lg px-3 py-2 text-sm w-full"><button type="button" onclick="this.parentElement.parentElement.parentElement.parentElement.remove()" class="text-red-400 hover:text-red-500 text-xs px-1">✕</button></div></div><div class="mt-2"><input type="text" name="newPartSN[]" class="border rounded-lg px-3 py-2 text-sm w-full" placeholder="SN码（选填）"></div>';
          c.appendChild(row);
        }
        </script>
        <div class="mt-4 grid grid-cols-3 gap-4">
          <div><label class="block text-sm font-medium text-slate-700 mb-1">人工服务费 (元)</label><input type="number" name="laborFee" step="0.01" min="0" value="0" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div><label class="block text-sm font-medium text-slate-700 mb-1">支付方式</label><select name="paymentMethod" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="现金">现金</option><option value="微信" selected>微信</option><option value="支付宝">支付宝</option><option value="银行卡">银行卡</option><option value="对公转账">对公转账</option><option value="月结">月结</option><option value="其他">其他</option></select></div>
          <div><label class="block text-sm font-medium text-slate-700 mb-1">支付状态</label><select name="paymentStatus" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="未支付">未支付</option><option value="待支付">待支付</option><option value="已支付" selected>已支付</option></select></div>
        </div>
        <div class="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-100">
          <div class="flex gap-2 items-end">
            <div class="flex-1"><label class="block text-xs font-medium text-slate-600 mb-1">优惠券码（选填）</label><input type="text" id="orderCouponCode" class="border rounded-lg px-3 py-2 text-sm w-full" placeholder="输入优惠券码"></div>
            <button type="button" onclick="applyCoupon()" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded-lg whitespace-nowrap">验证</button>
            <input type="hidden" name="couponCode" id="orderCouponCodeHidden" value="">
            <input type="hidden" name="couponDiscount" id="orderCouponDiscount" value="0">
          </div>
          <div id="orderCouponResult" class="mt-2 text-sm hidden"></div>
        </div>
        <script>
        function applyCoupon(){
          var cd=document.getElementById('orderCouponCode').value.trim();
          if(!cd)return;
          fetch('/api/coupon/validate',{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':getCsrfToken()},body:JSON.stringify({code:cd})})
          .then(function(r){return r.json()}).then(function(d){
            var el=document.getElementById('orderCouponResult');el.classList.remove('hidden');
            if(d.valid){
              el.innerHTML='<span class="text-green-600 text-sm">✅ '+d.message+'</span>';
              el.className='mt-2';
              document.getElementById('orderCouponCodeHidden').value=cd;
              document.getElementById('orderCouponDiscount').value=d.discount;
            } else {
              el.innerHTML='<span class="text-red-500 text-sm">❌ '+d.message+'</span>';
              el.className='mt-2';
              document.getElementById('orderCouponCodeHidden').value='';
              document.getElementById('orderCouponDiscount').value='0';
            }
          });
        }
        </script>
        <div class="mt-3 flex items-center gap-3">
          <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="useCustomPrice" value="1" class="rounded" onchange="document.getElementById('customPriceInput').style.display=this.checked?'block':'none'"> <span class="text-sm text-slate-700">自定义总价（覆盖自动计算）</span></label>
          <div id="customPriceInput" style="display:none"><input type="number" name="customTotalPrice" step="0.01" min="0" placeholder="输入总价" class="border rounded-lg px-3 py-1.5 text-sm w-36"></div>
        </div>
      </div>
      <div class="bg-white rounded-xl border p-6"><h2 class="font-semibold mb-4">备注</h2><textarea name="notes" rows="2" class="w-full border rounded-lg px-3 py-2 text-sm"></textarea></div>
      <button type="submit" class="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-medium rounded-lg">创建工单</button>
    </form>
  </div>
  <script>
  var partsData=${partsJson};
  var selParts=[];
  function addSelectedPart(){
    var sel=document.getElementById('partSelector');
    if(!sel||!sel.value)return;
    var p=partsData.find(function(x){return x.id===sel.value;});
    if(!p)return;
    if(p.quantity<1){alert('该配件库存不足');return;}
    var exist=selParts.find(function(s){return s.id===p.id;});
    if(exist){exist.qty+=1;}else{selParts.push({id:p.id,name:p.name,brand:p.brand||'',spec:p.spec||'',unitPrice:p.unitPrice,stock:p.quantity,qty:1});}
    renderSelParts();
    sel.value='';
  }
  function removeSelPart(idx){
    selParts.splice(idx,1);
    renderSelParts();
  }
  function changeSelQty(idx,val){
    var q=parseInt(val)||1;
    if(q<1)q=1;
    if(q>selParts[idx].stock){alert('库存不足');q=selParts[idx].stock;}
    selParts[idx].qty=q;
    renderSelParts();
  }
  function renderSelParts(){
    var box=document.getElementById('selectedPartsList');
    var totalBox=document.getElementById('partTotal');
    if(selParts.length===0){box.innerHTML='';totalBox.classList.add('hidden');return;}
    // 更新隐藏表单字段
    var idsHtml='',qtysHtml='';
    var total=0;
    var itemsHtml='';
    selParts.forEach(function(s,i){
      idsHtml+='<input type="hidden" name="partIds" value="'+s.id+'">';
      qtysHtml+='<input type="hidden" name="partQtys" value="'+s.qty+'">';
      total+=s.unitPrice*s.qty;
      itemsHtml+='<div class="flex items-center gap-2 bg-slate-50 rounded-lg px-3 py-2 border border-slate-200"><span class="flex-1 text-sm">'+s.name+(s.brand?' ['+s.brand+']':'')+' <span class="text-xs text-slate-400">'+s.spec+'</span></span><span class="text-xs text-slate-500">¥'+s.unitPrice.toFixed(0)+'</span><input type="number" min="1" max="'+s.stock+'" value="'+s.qty+'" onchange="changeSelQty('+i+',this.value)" class="w-16 border rounded px-2 py-1 text-sm text-center"><span class="text-sm font-medium text-slate-700 w-16 text-right">¥'+(s.unitPrice*s.qty).toFixed(0)+'</span><button type="button" onclick="removeSelPart('+i+')" class="text-red-400 hover:text-red-600 text-sm px-1">✕</button></div>';
    });
    box.innerHTML=itemsHtml+idsHtml+qtysHtml;
    totalBox.innerHTML='配件合计: <span class="text-blue-600 font-bold">¥'+total.toFixed(0)+'</span>';
    totalBox.classList.remove('hidden');
  }
  function onCustSelect() {
    const dl = document.getElementById('custList');
    const name = document.getElementById('custName').value;
    var opts=dl.children || dl.options || [];
    for(let i=0; i<opts.length; i++) {
      const parts = opts[i].value.split('|');
      if(parts[0] === name) {
        document.getElementById('custPhone').value = parts[1]||'';
        document.getElementById('custDeviceType').value = parts[2]||'台式电脑';
        document.getElementById('custDeviceModel').value = parts[3]||'';
        queryHistory();
        return;
      }
    }
  }
  function queryHistory() {
    const phone = document.getElementById('custPhone').value.trim();
    const box = document.getElementById('historyBox');
    if(!phone) { box.classList.add('hidden'); alert('请先输入客户电话'); return; }
    fetch('/api/customer-history/'+encodeURIComponent(phone)).then(r=>r.json()).then(d=>{
      if(d.error) { box.classList.add('hidden'); alert(d.error); return; }
      const orders = d.orders||[];
      let html = '<div class="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm"><div class="flex items-center gap-2 mb-2"><span class="font-medium text-blue-800">📋 '+d.name+'</span><span class="text-xs text-blue-500">已到店 '+(d.orderCount||0)+' 次</span></div>';
      if(orders.length===0) {
        html += '<p class="text-xs text-slate-500">新客户，暂无历史维修记录</p>';
      } else {
        html += '<div class="max-h-48 overflow-y-auto space-y-1.5">';
        orders.forEach(function(o){
          const c = o.status==='已完成'?'text-green-600':o.status==='维修中'?'text-blue-600':'text-orange-600';
          html += '<div class="bg-white rounded px-2.5 py-1.5 text-xs flex justify-between items-center border border-blue-100"><div><span class="font-mono">'+o.orderNo+'</span><span class="ml-2 text-slate-500">'+o.repairType+'</span><span class="ml-2 text-slate-400">'+o.deviceModel+'</span></div><div><span class="'+c+' font-medium">'+o.status+'</span><span class="ml-2 text-slate-400">'+(o.totalFee ? '¥'+o.totalFee.toFixed(2) : '')+'</span></div></div>';
        });
        html += '</div>';
      }
      html += '<p class="text-xs text-slate-400 mt-1.5">新工单将与该客户的历史记录合并</p></div>';
      box.innerHTML = html;
      box.classList.remove('hidden');
    }).catch(function(){alert('查询失败，请检查网络');box.classList.add('hidden');});
  }
  </script>`, req.session.user));
});

app.post('/order/create', requireAuth, upload.array('faultImages', 10), (req, res) => {
  const data = readData();
  const { customerName, customerPhone, deviceType, deviceModel, devicePassword, repairType, urgency, faultDescription, faultPhotos, technician, partIds, partQtys, laborFee, notes } = req.body;
  const newPartName = req.body['newPartName[]'] || req.body.newPartName;
  const newPartSpec = req.body['newPartSpec[]'] || req.body.newPartSpec;
  const newPartQty = req.body['newPartQty[]'] || req.body.newPartQty;
  const newPartPrice = req.body['newPartPrice[]'] || req.body.newPartPrice;
  const newPartSN = req.body['newPartSN[]'] || req.body.newPartSN;

  const orderNo = 'WX' + Date.now().toString().slice(-8) + String(Math.floor(Math.random()*100)).toString().padStart(2,'0');
  let partsList = [];
  let partsCost = 0;

  // 从已有配件库中选择（支持数量和删除）
  if (partIds) {
    const ids = Array.isArray(partIds) ? partIds : [partIds];
    const qtys = Array.isArray(partQtys) ? partQtys : (partQtys ? [partQtys] : []);
    ids.forEach((pid, idx) => {
      const p = data.parts.find(pp => pp.id === pid);
      const qty = parseInt(qtys[idx]) || 1;
      if (p && p.quantity >= qty && qty > 0) {
        partsList.push({id:p.id,name:p.name,brand:p.brand||'',spec:p.spec||'',serialNumber:p.serialNumber||'',quantity:qty,unitPrice:parseFloat(p.unitPrice)||0});
        partsCost += (parseFloat(p.unitPrice)||0) * qty;
        p.quantity -= qty;
        if (!p.stockLog) p.stockLog = [];
        p.stockLog.push({type:'out',quantity:qty,balance:p.quantity,remark:'工单 '+orderNo+' 客户:'+req.body.customerName,operator:req.session.user.name,time:new Date().toISOString()});
      }
    });
  }

  // 自定义添加配件（支持多个）
  const names = Array.isArray(newPartName) ? newPartName : (newPartName ? [newPartName] : []);
  const specs = Array.isArray(newPartSpec) ? newPartSpec : (newPartSpec ? [newPartSpec] : []);
  const qtys = Array.isArray(newPartQty) ? newPartQty : (newPartQty ? [newPartQty] : []);
  const prices = Array.isArray(newPartPrice) ? newPartPrice : (newPartPrice ? [newPartPrice] : []);
  const sns = Array.isArray(newPartSN) ? newPartSN : (newPartSN ? [newPartSN] : []);

  for (let i = 0; i < names.length; i++) {
    const name = (names[i]||'').trim();
    if (!name) continue;
    const qty = parseInt(qtys[i] || 1) || 1;
    const price = parseFloat(prices[i] || 0) || 0;
    const spec = specs[i] || '';
    const sn = (sns[i]||'').trim();
    const newPart = { id: Date.now().toString() + '_p' + i, name, spec, serialNumber: sn, quantity: qty, unitPrice: price, supplier: '', createdAt: new Date().toISOString() };
    // 添加到工单（不入配件库）
    partsList.push({id:newPart.id, name, spec, serialNumber: sn, quantity: qty, unitPrice: price });
    partsCost += price * qty;
  }
  const lf = parseFloat(laborFee) || 0;
  const payMethod = req.body.paymentMethod || '微信';
  const payStatus = req.body.paymentStatus || '已支付';
  const useCustom = req.body.useCustomPrice === '1';
  const customPrice = useCustom ? (parseFloat(req.body.customTotalPrice) || 0) : 0;
  const totalFee = useCustom ? customPrice : (partsCost + lf);
  // 优惠券抵扣
  var couponCode = req.body.couponCode || '';
  var couponDiscount = parseFloat(req.body.couponDiscount) || 0;
  var finalFee = Math.max(0, totalFee - couponDiscount);


  const order = {
    id: Date.now().toString(), orderNo, customerName, customerPhone, deviceType, deviceModel,
    orderType: 'repair',
    devicePassword: devicePassword || '', repairType, urgency: urgency||'普通', faultDescription: faultDescription||'',
    faultPhotos: [
      ...(req.files||[]).map(f => '/uploads/' + f.filename),
      ...(faultPhotos ? faultPhotos.split('\n').filter(p=>p.trim()).map(p=>p.trim()) : [])
    ],
    technician: technician || '', partsList, partsCost, laborFee: lf, totalFee: finalFee,
    couponCode: couponCode, couponDiscount: couponDiscount,
    useCustomPrice: useCustom, customTotalPrice: customPrice, paymentMethod: payMethod, paymentStatus: payStatus,
    delivery: null, // 送货信息 { technician, time, address, phone, items, status:'pending|shipped|completed', note, remindAt }
    status: technician ? '维修中' : '待处理', notes: notes||'', rating:0, ratingNote:'',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), completedAt:'',
    createdBy: req.session.user.name,
    storeId: req.session.storeId || 'default',
    timeline: [{action:'创建工单',operator:req.session.user.name,time:new Date().toISOString()}]
  };
  data.orders.push(order);
  // 优惠券自动核销（必须在 order 创建之后）
  if (couponCode && couponDiscount > 0) {
    try {
      var couponData = readData();
      var inputHash = require('crypto').createHash('sha256').update(couponCode.toUpperCase()).digest('hex');
      var coupon = (couponData.coupons||[]).find(function(c){return (c.codeHash||'') === inputHash});
      if (coupon && (coupon.useCount||0) < (coupon.maxUses||99999) && (!coupon.expiresAt || new Date(coupon.expiresAt) > new Date())) {
        coupon.useCount = (coupon.useCount||0) + 1;
        if (!Array.isArray(coupon.useLog)) coupon.useLog = [];
        coupon.useLog.push({ usedBy: req.session.user.name, usedAt: new Date().toISOString(), type: 'discount', value: couponDiscount, discount: couponDiscount, orderId: order.id, orderNo: orderNo });
        coupon.totalDiscount = (coupon.totalDiscount||0) + couponDiscount;
        // 同步到 data，避免后续 saveData(data) 覆盖
        data.coupons = couponData.coupons;
        saveData(data); // 一次性保存所有数据（含订单+优惠券）
      }
    } catch(e) { console.error('[优惠券] 自动核销失败:', e.message); }
  }
});

// ========== 优惠券管理页面 ==========
app.get('/coupons', requirePerm('coupon:*'), (req, res) => {
  const data = readData();
  var coupons = data.coupons || [];
  
  // 统计
  var totalCoupons = coupons.length;
  var usedCount = coupons.reduce(function(s,c){return s+(c.useCount||0)},0);
  var totalDiscount = coupons.reduce(function(s,c){return s+(c.totalDiscount||0)},0);
  var stats = '<div class="grid grid-cols-3 gap-4 mb-4"><div class="bg-white rounded-xl border p-4 text-center"><div class="text-2xl font-bold text-blue-600">'+totalCoupons+'</div><div class="text-xs text-slate-500">优惠券总数</div></div><div class="bg-white rounded-xl border p-4 text-center"><div class="text-2xl font-bold text-green-600">'+usedCount+'</div><div class="text-xs text-slate-500">累计使用</div></div><div class="bg-white rounded-xl border p-4 text-center"><div class="text-2xl font-bold text-purple-600">¥'+(totalDiscount||0).toFixed(0)+'</div><div class="text-xs text-slate-500">累计优惠</div></div></div>';

  // 核销明细
  var logs = [];
  coupons.forEach(function(c){
    if (Array.isArray(c.useLog)) {
      c.useLog.forEach(function(l){
        logs.push({ code: c.code, name: c.name, type: l.type, value: l.value, usedBy: l.usedBy, usedAt: l.usedAt, discount: l.discount, orderNo: l.orderNo });
      });
    }
  });
  logs.sort(function(a,b){return new Date(b.usedAt) - new Date(a.usedAt)});
  // 限制显示条数
  var maxLogs = 200;
  logs = logs.slice(0, maxLogs);
  var logRows = logs.map(function(l){
    var typeLabel = l.type === 'free' ? '免费服务' : l.type === 'discount' ? '金额抵扣' : '抵扣';
    var valueLabel = l.type === 'free' ? (l.value||1)+'次' : l.type === 'fixed' ? '¥'+(l.discount||0).toFixed(2) : (l.discount||0).toFixed(2)+'元';
    var orderLink = l.orderNo ? '<a href="/orders?keyword='+l.orderNo+'" class="text-blue-600 hover:underline" target="_blank">'+l.orderNo+'</a>' : '-';
    return '<tr class="border-b text-sm hover:bg-slate-50"><td class="px-3 py-2 font-mono text-xs">'+sanitize(l.code)+'</td><td class="px-3 py-2"><span class="text-xs '+(l.type==='free'?'text-green-600':'text-purple-600')+'">'+typeLabel+'</span></td><td class="px-3 py-2">'+valueLabel+'</td><td class="px-3 py-2">'+orderLink+'</td><td class="px-3 py-2 text-xs text-slate-500">'+l.usedBy+'</td><td class="px-3 py-2 text-xs text-slate-500">'+new Date(l.usedAt).toLocaleString('zh-CN')+'</td></tr>';
  }).join('') || '<tr><td colspan="6" class="text-center py-6 text-slate-400">暂无核销记录</td></tr>';
  var logSection = '<div class="bg-white rounded-xl border overflow-hidden mt-4"><div class="px-4 py-3 border-b bg-slate-50 flex justify-between items-center"><h3 class="text-sm font-semibold">核销明细</h3><span class="text-xs text-slate-400">共 '+logs.length+' 条</span></div><div class="overflow-x-auto"><table class="w-full"><thead><tr class="text-xs text-slate-500"><th class="px-3 py-2 text-left">优惠码</th><th class="px-3 py-2 text-left">类型</th><th class="px-3 py-2 text-left">核销内容</th><th class="px-3 py-2 text-left">关联工单</th><th class="px-3 py-2 text-left">操作人</th><th class="px-3 py-2 text-left">时间</th></tr></thead><tbody>'+logRows+'</tbody></table></div></div>';

  var rows = coupons.sort(function(a,b){return new Date(b.createdAt) - new Date(a.createdAt)}).map(function(c){
    var nm = c.name ? '<div class="text-xs text-slate-400">'+sanitize(c.name)+'</div>' : '';
    return '<tr class="border-b text-sm"><td class="px-3 py-2"><span class="font-mono">'+c.code+'</span>'+nm+'</td><td class="px-3 py-2">'+(c.type==='fixed'?'¥'+c.value: c.type==='count'?c.value+'次免费': c.value+'%off')+'</td><td class="px-3 py-2">'+(c.useCount||0)+'/'+(c.maxUses||'∞')+'</td><td class="px-3 py-2"><span class="text-xs '+(c.expiresAt?(new Date(c.expiresAt) > new Date()?'text-green-600 font-medium':'text-red-600'):'text-blue-600 font-medium')+'">'+(c.expiresAt?(new Date(c.expiresAt) > new Date()?'有效':'已过期'):'永久有效')+'</span></td><td class="px-3 py-2 text-xs text-slate-500">'+(c.expiresAt?new Date(c.expiresAt).toLocaleDateString('zh-CN'):'无限制')+'</td><td class="px-3 py-2"><button onclick="delCoupon(\u0027'+c.id+'\u0027)" class="text-red-500 text-xs hover:underline">删除</button></td></tr>';
  }).join('');
  res.send(html('优惠券管理','<div class="max-w-6xl mx-auto">'+stats+'<div class="bg-white rounded-xl border p-4 mb-4"><form method="POST" action="/api/coupon/create" class="grid grid-cols-4 gap-3 items-end">'+
  '<div><label class="block text-xs text-slate-500 mb-1">名称</label><input type="text" name="name" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="如: 新客户优惠"></div>'+
  '<div><label class="block text-xs text-slate-500 mb-1">优惠码 <span class="text-slate-300">(留空自动生成)</span></label><div class="flex gap-1"><input type="text" name="code" id="couponCode" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="留空自动生成8位码"></div></div>'+
  '<div><label class="block text-xs text-slate-500 mb-1">类型</label><select name="type" id="couponType" onchange="toggleCouponType()" class="border rounded px-2 py-1.5 text-sm w-full"><option value="fixed">固定金额</option><option value="percent">百分比</option><option value="count">按次免费</option></select></div>'+
  '<div id="valueField"><label class="block text-xs text-slate-500 mb-1">面值</label><input type="number" name="value" step="0.01" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="50"></div>'+
  '<div id="countField" class="hidden"><label class="block text-xs text-slate-500 mb-1">免费次数</label><input type="number" name="value" value="1" min="1" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="1"></div>'+
  '<div><label class="block text-xs text-slate-500 mb-1">使用次数上限</label><input type="number" name="maxUses" min="1" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="不限"></div>'+
  '<div><label class="block text-xs text-slate-500 mb-1">有效期至 <span class="text-slate-300">(留空=永久)</span></label><input type="date" name="expiresAt" class="border rounded px-2 py-1.5 text-sm w-full"></div>'+
  '<button type="submit" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">创建优惠券</button></form></div>'+

  '<div class="bg-white rounded-xl border p-4 mb-4"><h2 class="text-sm font-semibold mb-3">🎫 核销优惠券</h2>'+
  '<div class="flex gap-2 items-end"><div class="flex-1"><label class="block text-xs text-slate-500 mb-1">输入客户提供的优惠码</label><input type="text" id="redeemCode" class="border rounded px-3 py-2 text-sm w-full" placeholder="输入优惠码"></div>'+
  '<button onclick="redeemCoupon()" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm">核销</button></div>'+
  '<div id="redeemResult" class="mt-3 hidden"></div>'+
  '<div id="redeemConfirmArea" class="mt-3 hidden"><div id="redeemConfirmMsg" class="p-3 bg-green-50 border border-green-200 rounded-lg text-sm"></div><button onclick="confirmUse()" class="mt-2 px-3 py-1 bg-green-600 hover:bg-green-500 text-white rounded text-xs">确认使用</button><input type="hidden" id="redeemCodeToUse" value=""><input type="hidden" id="redeemDiscountToUse" value="0"></div></div>'+

  '<div class="bg-white rounded-xl border overflow-hidden"><table class="w-full"><thead><tr class="bg-slate-50 text-xs text-slate-500"><th class="px-3 py-2 text-left">优惠码</th><th class="px-3 py-2 text-left">优惠</th><th class="px-3 py-2 text-left">使用次数</th><th class="px-3 py-2 text-left">状态</th><th class="px-3 py-2 text-left">有效期</th><th class="px-3 py-2 text-left">操作</th></tr></thead><tbody>'+(rows||'<tr><td colspan="6" class="text-center py-8 text-slate-400">暂无优惠券</td></tr>')+'</tbody></table></div>'+logSection+'</div>'+
  '<script>'+
  'function toggleCouponType(){var t=document.getElementById("couponType").value;document.getElementById("valueField").className=t==="count"?"hidden":"block";document.getElementById("valueField").querySelector("input").required=t!=="count";document.getElementById("valueField").querySelector("input").disabled=t==="count";document.getElementById("countField").className=t==="count"?"block":"hidden";document.getElementById("countField").querySelector("input").required=t==="count";document.getElementById("countField").querySelector("input").disabled=t!=="count"}'+
  'toggleCouponType();'+
  'function delCoupon(i){if(!confirm("删除?"))return;fetch("/api/coupon/delete",{method:"POST",headers:{"Content-Type":"application/json","x-csrf-token":getCsrfToken()},body:JSON.stringify({id:i})}).then(function(r){return r.json()}).then(function(d){alert(d.message);location.reload()})}'+
  'function redeemCoupon(){var cd=document.getElementById("redeemCode").value.trim();if(!cd)return alert("输入优惠码");fetch("/api/coupon/validate",{method:"POST",headers:{"Content-Type":"application/json","x-csrf-token":getCsrfToken()},body:JSON.stringify({code:cd})}).then(function(r){return r.json()}).then(function(d){var el=document.getElementById("redeemResult");var ca=document.getElementById("redeemConfirmArea");el.classList.remove("hidden");ca.classList.add("hidden");if(d.valid){var discount=parseFloat(d.discount)||0;document.getElementById("redeemDiscountToUse").value=discount;el.innerHTML="<div class=\'p-3 bg-green-50 border border-green-200 rounded-lg text-sm\'>✅ "+d.message+"</div>";document.getElementById("redeemConfirmMsg").innerHTML=d.message+"<br><span class=\'text-xs text-slate-500\'>确认后将立即使用</span>";document.getElementById("redeemCodeToUse").value=cd;ca.classList.remove("hidden")}else{el.innerHTML="<div class=\'p-3 bg-red-50 border border-red-200 rounded-lg text-sm\'>❌ "+d.message+"</div>"}})}'+
  'function confirmUse(){var cd=document.getElementById("redeemCodeToUse").value;var disc=parseFloat(document.getElementById("redeemDiscountToUse").value)||0;if(!cd)return;var orderNo=prompt("关联工单号（选填，留空则仅记录核销）:")||"";fetch("/api/coupon/use",{method:"POST",headers:{"Content-Type":"application/json","x-csrf-token":getCsrfToken()},body:JSON.stringify({code:cd,discount:disc,orderNo:orderNo})}).then(function(r){return r.json()}).then(function(d){alert(d.message);location.reload()})}'+
  '</script>', req.session.user));
});

// Create coupon API (add name field)
app.post('/api/coupon/create', requirePerm('coupon:*'), (req, res) => {
  var data = readData();
  if (!data.coupons) data.coupons = [];
    // 自动生成8位优惠码
  var code = (req.body.code||'').trim().toUpperCase();
  if (!code) {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (var i = 0; i < 8; i++) code += chars[Math.floor(Math.random() * chars.length)];
  }
  var codeHash = crypto.createHash('sha256').update(code).digest('hex');
  var exp = req.body.expiresAt || null;
  data.coupons.push({ id: Date.now().toString(), name: req.body.name||'', code: code, codeHash: codeHash, type: req.body.type, value: parseFloat(req.body.value)||0, minAmount: parseFloat(req.body.minAmount)||0, maxUses: parseInt(req.body.maxUses)||99999, useCount: 0, expiresAt: exp, createdAt: new Date().toISOString() });
  saveData(data);
  res.redirect('/coupons');
});

app.post('/api/coupon/delete', requirePerm('coupon:*'), (req, res) => {
  var data = readData();
  data.coupons = (data.coupons||[]).filter(function(c){return c.id !== req.body.id});
  saveData(data);
  res.json({message:'已删除'});
});

// 校验优惠券 API（按哈希查找，防止暴力破解）
app.post('/api/coupon/validate', requireAuth, (req, res) => {
  const data = readData();
    var inputCode = (req.body.code||'').toUpperCase();
  var inputHash = crypto.createHash('sha256').update(inputCode).digest('hex');
  var coupon = (data.coupons||[]).find(function(c){return (c.codeHash || '') === inputHash});
  // 向后兼容：老数据没有codeHash，按code查找
  if (!coupon) coupon = (data.coupons||[]).find(function(c){return c.code === inputCode});
  if (!coupon) return res.json({valid:false, message:'优惠码不存在'});
  // 自动补全老数据的codeHash
  if (!coupon.codeHash) { coupon.codeHash = crypto.createHash('sha256').update(coupon.code).digest('hex'); saveData(data); }
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) return res.json({valid:false, message:'优惠码已过期'});
  if ((coupon.useCount||0) >= (coupon.maxUses||99999)) return res.json({valid:false, message:'优惠码已达使用上限'});
  // 固定金额券直接按面值，百分比券按订单金额计算
  var discount = coupon.type === 'fixed' ? coupon.value : coupon.type === 'count' ? 0 : (parseFloat(req.body.amount)||0) * coupon.value / 100;
  var msg = coupon.type === 'count' ? '可用 '+coupon.value+' 次免费服务' : '优惠 ¥'+discount.toFixed(2)+' 可用';
  res.json({valid:true, discount: discount.toFixed(2), message: msg});
});

// 使用优惠券（增加使用次数，按哈希查找）
app.post('/api/coupon/use', requireAuth, (req, res) => {
  const data = readData();
    var inputCode = (req.body.code||'').toUpperCase();
  var inputHash = crypto.createHash('sha256').update(inputCode).digest('hex');
  var coupon = (data.coupons||[]).find(function(c){return (c.codeHash || '') === inputHash});
  // 向后兼容：老数据没有codeHash
  if (!coupon) coupon = (data.coupons||[]).find(function(c){return c.code === inputCode});
  if (!coupon) return res.json({message:'优惠码不存在'});
  if (!coupon.codeHash) { coupon.codeHash = crypto.createHash('sha256').update(coupon.code).digest('hex'); saveData(data); }
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) return res.json({message:'优惠码已过期'});
  if ((coupon.useCount||0) >= (coupon.maxUses||99999)) return res.json({message:'已达使用上限'});
  coupon.useCount = (coupon.useCount||0) + 1;
  // 记录使用日志（含折扣金额/免费次数）
  if (!Array.isArray(coupon.useLog)) coupon.useLog = [];
  var discountAmount = parseFloat(req.body.discount) || 0;
  var logType = coupon.type === 'count' ? 'free' : 'discount';
  var logValue = coupon.type === 'count' ? (coupon.value||1) : discountAmount;
  coupon.useLog.push({ usedBy: req.session.user.name, usedAt: new Date().toISOString(), type: logType, value: logValue, discount: discountAmount, orderNo: req.body.orderNo||'' });
  // 累计优惠总金额
  coupon.totalDiscount = (coupon.totalDiscount||0) + discountAmount;
  coupon.freeServiceCount = (coupon.freeServiceCount||0) + (coupon.type === 'count' ? 1 : 0);
  saveData(data);
  logAction(req.session.user.name, '核销优惠券', coupon.code+' '+(coupon.name||''));
  var typeLabel = coupon.type === 'count' ? '免费服务 '+coupon.value+' 次' : coupon.type === 'fixed' ? '¥'+coupon.value : coupon.value+'%';
  res.json({message:'核销成功！'+typeLabel});
});

// ===== 4. 回访管理 =====
app.get('/followups', requirePerm('followup:*'), (req, res) => {
  const data = readData();
  var now = new Date();
  var sevenDaysAgo = new Date(now.getTime() - 7*86400000);
  // 已完成工单（7天内）
  var completed = data.orders.filter(function(o){
    return o.status === '已完成' && o.completedAt && new Date(o.completedAt) >= sevenDaysAgo;
  });
  var hasFollowup = data.followups || [];
  var rows = completed.sort(function(a,b){return new Date(b.completedAt) - new Date(a.completedAt)}).map(function(o){
    var followed = hasFollowup.find(function(f){return f.orderId === o.id});
    var daysPassed = Math.floor((now - new Date(o.completedAt)) / 86400000);
    return '<tr class="border-b text-sm hover:bg-slate-50"><td class="px-3 py-2 font-mono text-xs">'+o.orderNo+'</td><td class="px-3 py-2">'+o.customerName+'<div class="text-xs text-slate-400">'+o.customerPhone+'</div></td><td class="px-3 py-2 text-xs text-slate-500">'+daysPassed+'天前</td><td class="px-3 py-2 text-xs">'+(followed?'<span class="text-green-600">已回访</span>':'<span class="text-orange-600">待回访</span>')+'</td><td class="px-3 py-2">'+(followed?'<span class="text-xs text-slate-500">'+followed.note+'</span>':'<button onclick="doFollowup(\''+o.id+'\',\''+o.customerName+'\')" class="text-blue-600 text-xs hover:underline">去回访</button>')+' <a href="/order/create?customer='+encodeURIComponent(o.customerName)+'&phone='+o.customerPhone+'" class="text-green-600 text-xs hover:underline ml-1">新工单</a></td></tr>';
  }).join('');
  res.send(html('回访管理','<div class="max-w-6xl mx-auto"><div class="flex items-center justify-between mb-4"><div><h1 class="text-xl font-bold">回访管理</h1><p class="text-sm text-slate-500">近7天完成工单 · 回访跟踪 · 可快速创建新工单</p></div></div><div class="bg-white rounded-xl border overflow-hidden"><table class="w-full"><thead><tr class="bg-slate-50 text-xs text-slate-500"><th class="px-3 py-2 text-left">工单</th><th class="px-3 py-2 text-left">客户</th><th class="px-3 py-2 text-left">完成</th><th class="px-3 py-2 text-left">状态</th><th class="px-3 py-2 text-left">操作</th></tr></thead><tbody>'+(rows||'<tr><td colspan="5" class="text-center py-8 text-slate-400">暂无需要回访的工单</td></tr>')+'</tbody></table></div></div><script>function doFollowup(id, name){var note=prompt("回访备注 - "+name);if(note===null)return;if(!note.trim()){alert("请输入回访备注");return}fetch("/api/followup/create",{method:"POST",headers:{"Content-Type":"application/json","x-csrf-token":getCsrfToken()},body:JSON.stringify({orderId:id,note:note})}).then(function(r){return r.json()}).then(function(d){alert(d.message);location.reload()})}</script>', req.session.user));
});

app.post('/api/followup/create', requirePerm('followup:*'), (req, res) => {
  var data = readData();
  if (!data.followups) data.followups = [];
  data.followups.push({ id: Date.now().toString(), orderId: req.body.orderId, note: req.body.note, createdBy: req.session.user.name, createdAt: new Date().toISOString() });
  saveData(data);
  res.json({message:'回访记录已保存'});
});

// ===== 5. 数据大屏（白色底 + 排队系统） =====
app.get('/dashboard/display', requirePerm('dashboard:*'), (req, res) => {
  const data = readData();
  const orders = data.orders.filter(function(o){return (o.orderType||"repair")!=="delivery"});
  const now = new Date();
  const todayStr = now.toDateString();
  const todayCount = orders.filter(function(o){return new Date(o.createdAt).toDateString()===todayStr}).length;
  const pending = orders.filter(function(o){return o.status==="待处理"});
  const processing = orders.filter(function(o){return o.status==="维修中"});
  const completed = orders.filter(function(o){return o.status==="已完成"}).length;
  // 等待中的工单（待处理，按时间排序）
  var waitingRows = pending.sort(function(a,b){return new Date(a.createdAt)-new Date(b.createdAt)}).slice(0,12).map(function(o,i){
    return '<div class="queue-item waiting"><div class="qi-num">'+(i+1)+'</div><div class="qi-info"><div class="qi-name">'+o.customerName+'</div><div class="qi-device">'+(o.deviceType||'')+' '+(o.deviceModel||'')+'</div></div><div class="qi-time">'+new Date(o.createdAt).toLocaleString("zh-CN",{hour:"2-digit",minute:"2-digit"})+'</div></div>';
  }).join('');
  // 维修中的工单
  var workingRows = processing.sort(function(a,b){return new Date(a.updatedAt||a.createdAt)-new Date(b.updatedAt||b.createdAt)}).slice(0,12).map(function(o,i){
    var tech = o.technician ? '<span style="font-size:11px;color:#2563eb;background:#eff6ff;padding:1px 8px;border-radius:99px">'+o.technician+'</span>' : '';
    return '<div class="queue-item working"><div class="qi-num">'+(i+1)+'</div><div class="qi-info"><div class="qi-name">'+o.customerName+'</div><div class="qi-device">'+(o.deviceType||'')+' '+(o.deviceModel||'')+'</div></div><div class="qi-tech">'+tech+'</div><div class="qi-time">'+new Date(o.createdAt).toLocaleString("zh-CN",{hour:"2-digit",minute:"2-digit"})+'</div></div>';
  }).join('');
  var emptyWaiting = '<div class="empty-state">暂无等待订单</div>';
  var emptyWorking = '<div class="empty-state">暂无维修中订单</div>';
  res.send('<!DOCTYPE html><html><head><meta charset="UTF-8"><meta http-equiv="refresh" content="30"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>维修看板 - '+sanitize(data.settings.storeName)+'</title><style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#f0f2f5;color:#1e293b;padding:16px;min-height:100vh}.container{max-width:1400px;margin:0 auto}.hdr{background:#fff;border-radius:12px;padding:16px 24px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;box-shadow:0 1px 3px rgba(0,0,0,.06)}.hdr .nm{font-size:20px;font-weight:700;color:#0f172a}.hdr .tm{font-size:13px;color:#64748b}.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.col{background:#fff;border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,.06);overflow:hidden}.col-hdr{padding:14px 20px;font-size:14px;font-weight:600;display:flex;align-items:center;gap:8px;border-bottom:1px solid #f1f5f9}.col-hdr .count{font-size:12px;background:#f1f5f9;padding:1px 10px;border-radius:99px;color:#64748b}.col-hdr.waiting{color:#d97706;background:#fffbeb}.col-hdr.working{color:#2563eb;background:#eff6ff}.queue-item{display:flex;align-items:center;gap:10px;padding:10px 16px;border-bottom:1px solid #f8fafc;transition:background .15s}.queue-item:hover{background:#f8fafc}.qi-num{width:24px;height:24px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex-shrink:0}.waiting .qi-num{background:#fef3c7;color:#d97706}.working .qi-num{background:#dbeafe;color:#2563eb}.qi-info{flex:1;min-width:0}.qi-name{font-size:14px;font-weight:500;color:#0f172a}.qi-device{font-size:11px;color:#94a3b8;margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.qi-tech{flex-shrink:0}.qi-time{font-size:11px;color:#94a3b8;flex-shrink:0;font-family:monospace}.empty-state{text-align:center;padding:32px 16px;color:#94a3b8;font-size:13px}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:16px}.stat-card{background:#fff;border-radius:10px;padding:12px 16px;box-shadow:0 1px 3px rgba(0,0,0,.06);display:flex;align-items:center;gap:12px}.stat-card .sc-icon{width:36px;height:36px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:16px}.stat-card .sc-num{font-size:22px;font-weight:700}.stat-card .sc-lbl{font-size:11px;color:#64748b}</style></head><body><div class="container"><div class="hdr"><div class="nm">'+sanitize(data.settings.storeName)+'</div><div class="tm">维修看板 · '+now.toLocaleString("zh-CN")+' · 每30秒自动刷新</div></div><div class="stats"><div class="stat-card"><div class="sc-icon" style="background:#fef3c7;color:#d97706">⏳</div><div><div class="sc-num" style="color:#d97706">'+pending.length+'</div><div class="sc-lbl">等待中</div></div></div><div class="stat-card"><div class="sc-icon" style="background:#dbeafe;color:#2563eb">🔧</div><div><div class="sc-num" style="color:#2563eb">'+processing.length+'</div><div class="sc-lbl">维修中</div></div></div><div class="stat-card"><div class="sc-icon" style="background:#dcfce7;color:#16a34a">✅</div><div><div class="sc-num" style="color:#16a34a">'+completed+'</div><div class="sc-lbl">今日已完成</div></div></div></div><div class="grid"><div class="col"><div class="col-hdr waiting">⏳ 等待维修 <span class="count">'+pending.length+'</span></div>'+(waitingRows||emptyWaiting)+'</div><div class="col"><div class="col-hdr working">🔧 正在维修 <span class="count">'+processing.length+'</span></div>'+(workingRows||emptyWorking)+'</div></div></div></body></html>');
});


// 删除会员
app.post('/api/member/delete', requirePerm('member:*'), (req, res) => {
  const data = readData();
  data.customers = (data.customers||[]).filter(function(c) { return c.id !== req.body.id; });
  saveData(data);
  res.json({message:'已删除'});
});



// ========== 语音提醒 API ==========
app.get('/api/orders/voice-check', requireAuth, (req, res) => {
  const data = readData();
  var since = req.query.since ? new Date(parseInt(req.query.since)) : new Date(Date.now() - 60000);
  var newOrders = data.orders.filter(function(o){
    return new Date(o.createdAt) > since;
  }).sort(function(a,b){return new Date(b.createdAt) - new Date(a.createdAt)}).slice(0,5).map(function(o){
    return { orderNo: o.orderNo, customerName: o.customerName, deviceType: o.deviceType, createdAt: o.createdAt, status: o.status, urgency: o.urgency };
  });
  res.json({ orders: newOrders, serverTime: Date.now() });
});

app.get('/api/report-data', requireAuth, (req, res) => {
  const data = readData();
  const orders = data.orders.filter(o => (o.orderType||'repair') !== 'delivery');
  const now = new Date();
  let startDate;
  switch(req.query.period) {
    case 'yearly': startDate = new Date(now.getFullYear(),0,1); break;
    case 'monthly': startDate = new Date(now.getFullYear(),now.getMonth(),1); break;
    default: startDate = new Date(now.getFullYear(),now.getMonth(),now.getDate());
  }
  const filtered = orders.filter(o => new Date(o.createdAt) >= startDate);
  const revTrend = {}, ordTrend = {}, typeDist = {}, urgDist = {};
  filtered.forEach(o => {
    const d = new Date(o.createdAt).toLocaleDateString('zh-CN');
    revTrend[d] = (revTrend[d]||0)+(o.totalFee||0);
    ordTrend[d] = (ordTrend[d]||0)+1;
    typeDist[o.repairType] = (typeDist[o.repairType]||0)+1;
    urgDist[o.urgency||'普通'] = (urgDist[o.urgency||'普通']||0)+1;
  });
  const techPerf = {};
  data.technicians.forEach(t => {
    const to = filtered.filter(o => o.technician === t.name);
    const comp = to.filter(o => o.status === '已完成');
    const rated = comp.filter(o => o.rating > 0);
    techPerf[t.name] = { total: to.length, completed: comp.length, revenue: comp.reduce((s,o)=>s+(o.totalFee||0),0), partsCost: comp.reduce((s,o)=>s+(o.partsCost||0),0), laborFee: comp.reduce((s,o)=>s+(o.laborFee||0),0), avgRating: rated.length ? (rated.reduce((s,o)=>s+o.rating,0)/rated.length).toFixed(1) : '-' };
  });
  res.json({
    summary: { total: filtered.length, completed: filtered.filter(o=>o.status==='已完成').length, totalRevenue: filtered.reduce((s,o)=>s+(o.totalFee||0),0), slaBreached: filtered.filter(o=>o.slaBreached).length },
    revenueTrend: Object.entries(revTrend).map(([d,a])=>({date:d,amount:a.toFixed(2)})),
    orderTrend: Object.entries(ordTrend).map(([d,c])=>({date:d,count:c})),
    typeDist: Object.entries(typeDist).map(([t,c])=>({type:t||'未指定',count:c})),
    urgencyDist: Object.entries(urgDist).map(([u,c])=>({urgency:u,count:c})),
    techPerf: Object.entries(techPerf).map(([n,d])=>({name:n,...d}))
  });
});

app.get('/api/export-csv', requireAuth, (req, res) => {
  const data = readData();
  let filtered = data.orders.filter(o => (o.orderType||'repair') !== 'delivery');
  const { startDate, endDate } = req.query;
  if (startDate) filtered = filtered.filter(o => new Date(o.createdAt) >= new Date(startDate));
  if (endDate) filtered = filtered.filter(o => new Date(o.createdAt) <= new Date(endDate+'T23:59:59'));
  let csv = '\uFEFF工单号,客户姓名,客户电话,设备类型,设备型号,维修类型,紧急程度,师傅,状态,配件费,人工费,总费用,评价,创建时间,完成时间\n';
  filtered.forEach(o => {
    csv += [o.orderNo,o.customerName,o.customerPhone,o.deviceType||'',o.deviceModel||'',o.repairType||'',o.urgency||'',o.technician||'',o.status,o.partsCost||0,o.laborFee||0,o.totalFee||0,o.rating>0?o.rating+'星':'未评价',new Date(o.createdAt).toLocaleString('zh-CN'),o.completedAt?new Date(o.completedAt).toLocaleString('zh-CN'):''].map(v=>'"'+(v||'')+'"').join(',')+'\n';
  });
  res.setHeader('Content-Type','text/csv; charset=utf-8');
  res.setHeader('Content-Disposition','attachment; filename=维修报表.csv');
  res.send(csv);
});

// ========== 工单详情 ==========
app.get('/order/:id', requireAuth, (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id) || (data.deliveries||[]).find(o => o.id === req.params.id);
  if (!order) return res.send(html('错误','<div class="text-center py-12"><h2 class="text-xl font-bold">工单不存在</h2><a href="/orders" class="text-blue-600 mt-4 inline-block">返回列表</a></div>', req.session.user));

  const techOpts = data.technicians.map(t => `<option value="${t.name}" ${order.technician===t.name?'selected':''}>${t.name}</option>`).join('');
  const partOpts = data.parts.map(p => `<option value="${p.id}">${p.name}${p.brand?' ['+p.brand+']':''} (${p.spec||''}) - ¥${p.unitPrice} / 库存:${p.quantity}</option>`).join('');
  const sm = {'待处理':'bg-orange-100 text-orange-700','维修中':'bg-blue-100 text-blue-700','已完成':'bg-green-100 text-green-700','未支付':'bg-red-100 text-red-700','已取消':'bg-gray-100 text-gray-500'};
  const timeline = renderTimeline(order.timeline);
  const adminPartsRows = (order.partsList||[]).map((p,i) => `<tr>
    <td style="padding:6px 8px;text-align:center;border-bottom:1px solid #eee;font-size:13px">${i+1}</td>
    <td style="padding:6px 8px;border-bottom:1px solid #eee;font-size:13px">${p.name}</td>
    <td style="padding:6px 8px;text-align:center;color:#666;border-bottom:1px solid #eee;font-size:13px">${p.brand||'-'}</td>
    <td style="padding:6px 8px;text-align:center;color:#666;border-bottom:1px solid #eee;font-size:13px">${p.spec||'-'}</td>
    <td style="padding:6px 8px;text-align:center;color:#2563eb;border-bottom:1px solid #eee;font-size:12px;font-family:monospace">${p.serialNumber||'-'}</td>
    <td style="padding:6px 8px;text-align:center;border-bottom:1px solid #eee;font-size:13px">${parseInt(p.quantity)||0}</td>
    <td style="padding:6px 8px;text-align:right;border-bottom:1px solid #eee;font-size:13px">¥${(parseFloat(p.unitPrice)||0).toFixed(2)}</td>
    <td style="padding:6px 8px;text-align:right;border-bottom:1px solid #eee;font-size:13px;font-weight:600">¥${((parseInt(p.quantity)||0)*(parseFloat(p.unitPrice)||0)).toFixed(2)}</td>
    <td style="padding:6px 8px;text-align:center;border-bottom:1px solid #eee"><a href="/order/${order.id}/remove-part/${i}" class="text-red-500 text-xs hover:text-red-700 no-print" onclick="return confirm('确认移除该配件？')">移除</a></td>
  </tr>`).join('');
  const payColor = order.paymentStatus==='已支付'?'#16a34a':order.paymentStatus==='待支付'?'#d97706':'#dc2626';
  const hasParts = (order.partsList||[]).length > 0;

  res.send(html('工单详情', `
  <div class="max-w-6xl mx-auto${order.orderType === 'delivery' ? ' is-delivery-order' : ''}">
  <style>.is-delivery-order .repair-only{display:none!important}</style>
    <div class="flex justify-between mb-6">
      <div class="flex items-center gap-3"><a href="${order.orderType === 'delivery' ? '/deliveries' : '/orders'}" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">${order.orderType === 'delivery' ? '送货单详情' : '工单详情'}</h1><p class="text-slate-500 text-sm">${order.orderNo}</p></div></div>
      <div class="flex gap-2 no-print">
        ${order.orderType !== 'delivery' ? '<a href="/order/'+order.id+'/edit" class="px-3 py-2 border border-blue-300 text-blue-600 rounded-lg text-sm hover:bg-blue-50">编辑</a>' : ''}
        ${order.orderType !== 'delivery' ? '<a href="/order/'+order.id+'/print" target="_blank" class="px-3 py-2 border rounded-lg text-sm hover:bg-slate-50">打印</a><a href="/order/'+order.id+'/receipt-print" target="_blank" class="px-3 py-2 border rounded-lg text-sm hover:bg-purple-50 text-purple-600">小票</a><button onclick="shareOrder(\''+order.id+'\')" class="px-3 py-2 border rounded-lg text-sm hover:bg-sky-50 text-sky-600 cursor-pointer">分享进度</button>' : ''}
        ${order.orderType !== 'delivery' ? '<a href="/api/export/order/'+order.id+'/xlsx" class="px-3 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-500">导出 Excel</a>' : ''}
        ${order.orderType !== 'delivery' ? '<a href="/api/export/order/'+order.id+'/pdf" target="_blank" class="px-3 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500">导出 PDF</a>' : ''}
        <a href="/order/${order.id}/delete" class="px-3 py-2 bg-red-500 text-white rounded-lg text-sm" onclick="return confirm('确认删除？')">删除</a>
      </div>
    </div>
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="lg:col-span-2 space-y-6">
        <div class="bg-white rounded-xl border p-6">
          <div class="grid grid-cols-3 gap-4 text-sm">
            <div><span class="text-slate-500">客户:</span> ${order.customerName}</div>
            <div><span class="text-slate-500">电话:</span> ${order.customerPhone}</div>
            <div><span class="text-slate-500">设备:</span> ${order.deviceType||'-'} ${order.deviceModel||''}</div>
            <div><span class="text-slate-500">维修类型:</span> ${order.repairType||'-'}</div>
            <div><span class="text-slate-500">紧急程度:</span> ${order.urgency === '特急' ? '<span class="text-red-600 font-semibold">' + String.fromCodePoint(0x1F534) + ' 特急</span>' : order.urgency === '紧急' ? '<span class="text-orange-600 font-semibold">' + String.fromCodePoint(0x1F7E0) + ' 紧急</span>' : '<span class="text-slate-500">普通</span>'}</div>
            <div><span class="text-slate-500">师傅:</span> ${order.technician||'未指派'}</div>
            <div><span class="text-slate-500">创建时间:</span> ${new Date(order.createdAt).toLocaleString('zh-CN')}</div>
            ${order.completedAt ? '<div><span class="text-slate-500">完成时间:</span> '+new Date(order.completedAt).toLocaleString('zh-CN')+'</div>' : ''}
            <div><span class="text-slate-500">支付方式:</span> <span class="font-medium text-blue-600">${order.paymentMethod||'微信'}</span></div>
            <div><span class="text-slate-500">支付状态:</span> <span class="font-medium ${order.paymentStatus==='已支付'?'text-green-600':order.paymentStatus==='待支付'?'text-amber-600':'text-red-600'}">${order.paymentStatus||'未支付'}</span></div>
            ${order.warrantyEndDate ? (function(){ var wd=new Date(order.warrantyEndDate); var now=new Date(); var inWarranty=wd>now; return '<div><span class="text-slate-500">保修状态:</span> <span class="font-medium '+(inWarranty?'text-green-600':'text-red-600')+'">'+(inWarranty?'保修中（至 '+wd.toLocaleDateString('zh-CN')+'）':'已过保（'+wd.toLocaleDateString('zh-CN')+'到期）')+'</span>'+(req.session.user.role==='admin'?' <button onclick="showWarrantyEdit()" class="text-blue-500 text-xs hover:underline ml-1">修改</button>':'')+'</div>'; })() : (req.session.user.role==='admin'?'<div><span class="text-slate-500">保修状态:</span> <span class="text-slate-400">未设置 <button onclick="showWarrantyEdit()" class="text-blue-500 text-xs hover:underline ml-1">设置</button></span></div>':'')}
          </div>
          ${order.devicePassword ? '<div class="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm"><span class="font-medium text-yellow-700">电脑密码：</span><span class="bg-yellow-100 px-2 py-0.5 rounded">'+order.devicePassword+'</span></div>' : ''}
        </div>
        <div class="bg-white rounded-xl border p-6 repair-only">
          <p class="text-sm whitespace-pre-wrap">${order.faultDescription||'无描述'}</p>
          ${order.faultPhotos&&order.faultPhotos.length > 0 ? order.faultPhotos.map((p, pi) => p.startsWith('/uploads/')
            ? '<div class="relative group inline-block"><a href="'+p+'" target="_blank"><img src="'+p+'" class="w-24 h-24 object-cover rounded-lg border hover:opacity-80 transition cursor-pointer" onerror="this.style.display=\'none\'"></a><a href="/order/' + order.id + '/delete-photo/'+pi+'" class="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition hover:bg-red-600" onclick="return confirm(\'确认删除此照片？\')" title="删除">×</a></div>'
            : '<div class="relative group inline-block"><a href="'+p+'" target="_blank" class="text-xs text-blue-600 hover:text-blue-500 underline block p-2 border rounded">'+(p.length>20 ? p.substring(0,20)+'..' : p)+'</a><a href="/order/' + order.id + '/delete-photo/'+pi+'" class="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition hover:bg-red-600" onclick="return confirm(\'确认删除此照片？\')" title="删除">×</a></div>'
          ).join('') : ''}
          <div class="mt-3">
            ${order.notes ? '<div class="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm"><div class="flex justify-between items-start"><div><span class="font-medium text-blue-700">备注：</span><span class="text-blue-800 whitespace-pre-wrap">'+order.notes+'</span></div><button onclick="editNotes()" class="text-blue-500 hover:text-blue-700 text-xs ml-2 flex-shrink-0">修改</button></div></div>' : '<div class="text-sm text-slate-400 italic">暂无备注 <button onclick="editNotes()" class="text-blue-500 hover:text-blue-700 text-xs ml-1">添加备注</button></div>'}
            <div id="notesEditForm" class="hidden mt-2">
              <form method="POST" action="/order/${order.id}/update-notes" class="space-y-2">
                <textarea name="notes" rows="3" class="w-full border rounded-lg px-3 py-2 text-sm">${order.notes||''}</textarea>
                <div class="flex gap-2">
                  <button type="submit" class="px-3 py-1.5 bg-blue-600 text-white rounded text-xs hover:bg-blue-500">保存</button>
                  <button type="button" onclick="cancelNotesEdit()" class="px-3 py-1.5 border rounded text-xs text-slate-600 hover:bg-slate-50">取消</button>
                </div>
              </form>
            </div>
          </div>
          <div class="mt-3 pt-3 border-t">
            <form method="POST" action="/order/${order.id}/upload-photos" enctype="multipart/form-data" id="uploadForm">
              <input type="file" name="faultImages" multiple accept="image/*" id="detailFileInput" style="display:none" onchange="document.getElementById('uploadForm').submit()">
              <button type="button" onclick="document.getElementById('detailFileInput').click()" class="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded text-xs transition">+ 上传照片</button>
              <span class="text-xs text-slate-400 ml-2">添加故障照片</span>
            </form>
          </div>
        </div>
        <div class="bg-white rounded-xl border p-6 repair-only">
          <h2 class="font-semibold mb-3">配件费用</h2>
          <table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-2 py-2 w-8">#</th><th class="px-2 py-2">名称</th><th class="px-2 py-2">品牌</th><th class="px-2 py-2">规格</th><th class="px-2 py-2">SN码</th><th class="px-2 py-2">数量</th><th class="px-2 py-2">单价</th><th class="px-2 py-2">小计</th><th class="px-2 py-2">操作</th></tr></thead><tbody>${adminPartsRows}<tr class="border-t"><td colspan="6" class="px-3 py-2 text-right font-medium">配件费合计</td><td class="px-3 py-2 font-medium">¥${(order.partsCost||0).toFixed(2)}</td><td colspan="2"></td></tr><tr><td colspan="6" class="px-3 py-2 text-right">人工费</td><td class="px-3 py-2">¥${(order.laborFee||0).toFixed(2)}</td><td colspan="2"></td></tr>${order.useCustomPrice ? '<tr><td colspan="6" class="px-3 py-2 text-right text-amber-600 text-xs">自定义总价覆盖</td><td class="px-3 py-2"></td><td colspan="2"></td></tr>' : ''}<tr class="font-bold text-lg"><td colspan="6" class="px-3 py-2 text-right">合计</td><td class="px-3 py-2 text-blue-600">¥${(order.totalFee||0).toFixed(2)}</td><td colspan="2"></td></tr>${order.couponDiscount ? '<tr><td colspan="6" class="px-3 py-2 text-right text-purple-600 text-xs">优惠券抵扣</td><td class="px-3 py-2 text-purple-600">-¥'+(order.couponDiscount||0).toFixed(2)+'</td><td colspan="2"></td></tr><tr><td colspan="8" class="px-3 py-2 text-right text-xs text-slate-400">优惠码: '+(order.couponCode||'-')+'</td></tr>' : ''}<tr><td colspan="6" class="px-3 py-2 text-right text-slate-500 text-xs">支付方式</td><td class="px-3 py-2 text-xs font-medium text-blue-600">${order.paymentMethod||'微信'}</td><td colspan="2"></td></tr><tr><td colspan="6" class="px-3 py-2 text-right text-slate-500 text-xs">支付状态</td><td class="px-3 py-2 text-xs font-medium ${order.paymentStatus==='已支付'?'text-green-600':order.paymentStatus==='待支付'?'text-amber-600':'text-red-600'}">${order.paymentStatus||'未支付'}</td><td colspan="2"></td></tr></tbody></table>
          <div class="mt-4 pt-3 border-t space-y-3">
            <!-- 选择已有配件 -->
            <form method="POST" action="/order/${order.id}/add-part" class="flex gap-2 items-end">
              <div class="flex-1"><label class="block text-xs text-slate-500 mb-1">选择已有配件</label><select name="partId" class="border rounded px-2 py-1.5 text-sm w-full"><option value="">选择...</option>${partOpts}</select></div>
              <div><label class="block text-xs text-slate-500 mb-1">数量</label><input type="number" name="quantity" value="1" min="1" class="border rounded px-2 py-1.5 text-sm w-16"></div>
              <button type="submit" class="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded text-xs">添加工单</button>
            </form>
            <!-- 自定义添加 -->
            <details class="group">
              <summary class="text-xs text-blue-600 cursor-pointer hover:text-blue-500 font-medium">+ 自定义添加新配件</summary>
              <form method="POST" action="/order/${order.id}/add-part" class="flex gap-2 items-end mt-2">
                <div><label class="block text-xs text-slate-500 mb-1">名称</label><input type="text" name="partName" class="border rounded px-2 py-1.5 text-sm w-28" placeholder="名称"></div>
                <div><label class="block text-xs text-slate-500 mb-1">规格</label><input type="text" name="partSpec" class="border rounded px-2 py-1.5 text-sm w-24" placeholder="规格"></div>
                <div><label class="block text-xs text-slate-500 mb-1">SN码</label><input type="text" name="partSN" class="border rounded px-2 py-1.5 text-sm w-28" placeholder="选填"></div>
                <div><label class="block text-xs text-slate-500 mb-1">数量</label><input type="number" name="quantity" value="1" min="1" class="border rounded px-2 py-1.5 text-sm w-16"></div>
                <div><label class="block text-xs text-slate-500 mb-1">单价</label><input type="number" name="unitPrice" step="0.01" class="border rounded px-2 py-1.5 text-sm w-20" placeholder="0"></div>
                <button type="submit" class="px-3 py-1.5 bg-green-600 hover:bg-green-500 text-white rounded text-xs">添加</button>
              </form>
            </details>
          </div>
        </div>
        <div class="bg-white rounded-xl border p-6 repair-only"><h2 class="font-semibold mb-4">处理时间线</h2><div class="space-y-0">${timeline}</div></div>
      </div>
      <div class="space-y-6 no-print">
        <div class="bg-white rounded-xl border p-6 repair-only">
          <h2 class="font-semibold mb-3">操作</h2>
          <form method="POST" action="/order/${order.id}/update" class="space-y-3">
            <div><label class="block text-sm mb-1">更新状态</label><select name="status" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="">保持当前</option><option value="待处理">待处理</option><option value="维修中">维修中</option><option value="已完成">已完成</option><option value="已取消">已取消</option></select></div>
            <div><label class="block text-sm mb-1">备注</label><textarea name="notes" rows="2" class="w-full border rounded-lg px-3 py-2 text-sm"></textarea></div>
            <button type="submit" class="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">更新工单</button>
          </form>
        </div>
        <div class="bg-white rounded-xl border p-6 repair-only"><h2 class="font-semibold mb-3">费用与支付</h2>
          <form method="POST" action="/order/${order.id}/update-payment" class="space-y-3">
            <div><label class="block text-sm mb-1">支付方式</label><select name="paymentMethod" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="现金" ${order.paymentMethod==='现金'?'selected':''}>现金</option><option value="微信" ${(!order.paymentMethod||order.paymentMethod==='微信')?'selected':''}>微信</option><option value="支付宝" ${order.paymentMethod==='支付宝'?'selected':''}>支付宝</option><option value="银行卡" ${order.paymentMethod==='银行卡'?'selected':''}>银行卡</option><option value="对公转账" ${order.paymentMethod==='对公转账'?'selected':''}>对公转账</option><option value="月结" ${order.paymentMethod==='月结'?'selected':''}>月结</option><option value="其他" ${order.paymentMethod==='其他'?'selected':''}>其他</option></select></div>
            <div><label class="block text-sm mb-1">支付状态</label><select name="paymentStatus" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="未支付" ${order.paymentStatus==='未支付'?'selected':''}>未支付</option><option value="待支付" ${order.paymentStatus==='待支付'?'selected':''}>待支付</option><option value="已支付" ${(!order.paymentStatus||order.paymentStatus==='已支付')?'selected':''}>已支付</option></select></div>
            <div><label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="useCustomPrice" value="1" ${order.useCustomPrice?'checked':''} onchange="document.getElementById('cpInp').style.display=this.checked?'block':'none'"> <span class="text-sm text-slate-700">自定义总价</span></label></div>
            <div id="cpInp" style="${order.useCustomPrice?'':'display:none'}"><label class="block text-sm mb-1">总价 (元)</label><input type="number" name="customTotalPrice" step="0.01" min="0" value="${order.customTotalPrice||order.totalFee||0}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
            <button type="submit" class="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">保存费用设置</button>
          </form>
        </div>
        <div class="bg-white rounded-xl border p-6 repair-only"><h2 class="font-semibold mb-3">转让工单</h2>
          <form method="POST" action="/order/${order.id}/transfer" class="space-y-3">
            <select name="technician" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="">选择师傅</option>${techOpts}</select>
            <button type="submit" class="w-full py-2 bg-amber-500 hover:bg-amber-400 text-white rounded-lg text-sm">确认转让</button>
          </form>
        </div>
        <div class="bg-white rounded-xl border p-6">
          <h2 class="font-semibold mb-3">送货管理</h2>
          ${order.delivery ? '<div class="mb-3 p-3 rounded-lg '+((order.delivery.status||'pending')==='completed'?'bg-green-50 border border-green-200':'bg-blue-50 border border-blue-200')+'"><div class="text-xs space-y-1"><div><span class="text-slate-500">送货师傅:</span> '+(order.delivery.technician||'-')+'</div><div><span class="text-slate-500">送货时间:</span> '+(order.delivery.time?new Date(order.delivery.time).toLocaleString('zh-CN'):'-')+'</div><div><span class="text-slate-500">地址:</span> '+(order.delivery.address||'-')+'</div><div><span class="text-slate-500">电话:</span> '+(order.delivery.phone||'-')+'</div><div><span class="text-slate-500">货物:</span> '+(order.delivery.items||'-')+'</div><div><span class="text-slate-500">备注:</span> '+(order.delivery.note||'-')+'</div><div><span class="text-slate-500">状态:</span> '+(order.delivery.status==='completed'?'<span class="text-green-600 font-medium">已送达</span>':order.delivery.status==='shipped'?'<span class="text-blue-600 font-medium">送货中</span>':'<span class="text-orange-600 font-medium">待送货</span>')+'</div></div><div class="flex gap-2 mt-2">'+(order.delivery.status!=='completed'?'<button onclick="completeDelivery(\''+order.id+'\')" class="px-3 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-500">标记已送达</button>':'')+'<a href="/order/'+order.id+'/delivery-print" target="_blank" class="px-3 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-500">📄 打印送货单</a></div></div>' : ''}
          <details ${!order.delivery ? 'open' : ''} class="group"><summary class="text-sm text-blue-600 cursor-pointer font-medium">${order.delivery?'修改送货信息':'设置送货信息'}</summary>
          <datalist id="techList">${techOpts}</datalist>
          <form method="POST" action="/order/${order.id}/set-delivery" class="space-y-3 mt-3">
            <div class="grid grid-cols-2 gap-3">
              <div><label class="block text-xs text-slate-500 mb-1">送货师傅</label><input type="text" name="deliveryTech" value="${order.delivery?order.delivery.technician:''}" class="w-full border rounded px-2 py-1.5 text-sm" list="techList"></div>
              <div><label class="block text-xs text-slate-500 mb-1">送货时间</label><input type="datetime-local" name="deliveryTime" value="${order.delivery&&order.delivery.time?new Date(order.delivery.time).toISOString().slice(0,16):''}" class="w-full border rounded px-2 py-1.5 text-sm"></div>
              <div class="col-span-2"><label class="block text-xs text-slate-500 mb-1">送货地址</label><input type="text" name="deliveryAddress" value="${order.delivery?order.delivery.address:''}" class="w-full border rounded px-2 py-1.5 text-sm"></div>
              <div><label class="block text-xs text-slate-500 mb-1">联系电话</label><input type="text" name="deliveryPhone" value="${order.delivery?order.delivery.phone:order.customerPhone}" class="w-full border rounded px-2 py-1.5 text-sm"></div>
              <div><label class="block text-xs text-slate-500 mb-1">送货提醒时间</label><input type="datetime-local" name="deliveryRemindAt" value="${order.delivery&&order.delivery.remindAt?new Date(order.delivery.remindAt).toISOString().slice(0,16):''}" class="w-full border rounded px-2 py-1.5 text-sm"></div>
              <div class="col-span-2"><label class="block text-xs text-slate-500 mb-1">货物清单</label><div id="delItemListOrder">${renderItems(order.delivery?order.delivery.items:"")}</div><button type="button" onclick="addDelItemOrder()" class="mt-2 text-xs text-blue-600 hover:text-blue-500">+ 添加物品</button><input type="hidden" name="deliveryItems" id="deliveryItemsInputOrder" value="${(order.delivery?order.delivery.items:'').replace(/"/g,'&quot;')}"></div>
              <div class="col-span-2"><label class="block text-xs text-slate-500 mb-1">备注</label><input type="text" name="deliveryNote" value="${order.delivery?order.delivery.note:''}" placeholder="送货注意事项" class="w-full border rounded px-2 py-1.5 text-sm"></div>
            </div>
            <div class="flex gap-2">
              <button type="submit" class="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded text-xs">保存送货信息</button>
              <select name="deliveryStatus" class="border rounded px-2 py-1.5 text-xs">
                <option value="pending" ${order.delivery&&order.delivery.status==='pending'?'selected':''}>待送货</option>
                <option value="shipped" ${order.delivery&&order.delivery.status==='shipped'?'selected':''}>送货中</option>
                <option value="completed" ${order.delivery&&order.delivery.status==='completed'?'selected':''}>已送达</option>
              </select>
            </div>
          </form>
          </details>
        </div>
        <div class="bg-white rounded-xl border p-6 repair-only"><h2 class="font-semibold mb-3">服务评价</h2>
          ${order.rating > 0 ? '<div class="text-center"><span class="text-yellow-500 text-2xl">'+'★'.repeat(order.rating)+'☆'.repeat(5-order.rating)+'</span><p class="text-sm text-slate-500 mt-1">"'+order.ratingNote+'"</p></div>' : '<form method="POST" action="/order/'+order.id+'/rate" class="space-y-3"><select name="rating" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="5">5星 - 非常满意</option><option value="4">4星 - 满意</option><option value="3">3星 - 一般</option><option value="2">2星 - 不满意</option><option value="1">1星 - 非常不满意</option></select><textarea name="ratingNote" rows="2" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="评价内容..."></textarea><button type="submit" class="w-full py-2 bg-yellow-500 hover:bg-yellow-400 text-white rounded-lg text-sm">提交评价</button></form>'}
        </div>
      </div>
    </div>
  </div>
  <script>function editNotes(){document.getElementById('notesEditForm').classList.remove('hidden')}function cancelNotesEdit(){document.getElementById('notesEditForm').classList.add('hidden')}function showWarrantyEdit(){document.getElementById('warrantyModal').classList.remove('hidden')}function closeWarrantyEdit(){document.getElementById('warrantyModal').classList.add('hidden')}function completeDelivery(id){if(!confirm('确认标记为已送达？'))return;fetch('/api/delivery/complete',{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':getCsrfToken()},body:JSON.stringify({id:id})}).then(function(r){return r.json()}).then(function(d){if(d.ok)location.reload()})}
  function shareOrder(id){fetch('/api/order/share-token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:id})}).then(r=>r.json()).then(d=>{if(d.token){var url=location.origin+'/track/'+d.token;if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(url).then(function(){alert('分享链接已复制:\n'+url)}).catch(function(){prompt('请复制链接发给客户:',url)})}else{prompt('请复制链接发给客户:',url)}}else{alert(d.error||'生成失败')}})}</script>
  <div id="warrantyModal" class="hidden fixed inset-0 bg-black/30 flex items-center justify-center z-50" onclick="if(event.target===this)closeWarrantyEdit()"><div class="bg-white rounded-xl p-6 w-96 shadow-xl" onclick="event.stopPropagation()"><h3 class="font-semibold mb-1">设置保修截止日期</h3><p class="text-xs text-slate-400 mb-4">可单独修改此工单的保修期限</p><form method="POST" action="/order/${order.id}/set-warranty" class="space-y-3"><div><label class="block text-xs text-slate-500 mb-1">保修截止日期</label><input type="date" name="warrantyEndDate" value="${order.warrantyEndDate ? new Date(order.warrantyEndDate).toISOString().slice(0,10) : new Date(Date.now()+365*86400000).toISOString().slice(0,10)}" class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-xs text-slate-500 mb-1">备注（选填）</label><input type="text" name="remark" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="如: 客户要求延长保修"></div><div class="flex gap-2 justify-end pt-2"><button type="button" onclick="closeWarrantyEdit()" class="px-4 py-2 border rounded-lg text-sm text-slate-600 hover:bg-slate-50">取消</button><button type="submit" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500">保存</button></div></form></div></div>
  `, req.session.user));
});

// 生成工单分享令牌
app.post('/api/order/share-token', requireAuth, (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.body.id);
  if (!order) return res.json({error:'工单不存在'});
  if (!order.shareToken) {
    order.shareToken = Date.now().toString(36) + Math.random().toString(36).slice(2,8);
    saveData(data);
  }
  res.json({token: order.shareToken});
});



// ========== 编辑工单 ==========
app.get('/order/:id/edit', requireAuth, (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.send('\u5de5\u5355\u4e0d\u5b58\u5728');
  const { customerName, customerPhone, deviceType, deviceModel, devicePassword, repairType, urgency, faultDescription, faultPhotos, notes } = order;
  // \u5df2\u5b8c\u6210\u7684\u5de5\u5355\u4ec5\u7ba1\u7406\u5458\u53ef\u7f16\u8f91
  if (order.status === '\u5df2\u5b8c\u6210' && req.session.user.role !== 'admin')
    return res.send(html('\u6743\u9650\u4e0d\u8db3', '<div class="text-center py-12"><h2>\u6743\u9650\u4e0d\u8db3</h2><p class="text-slate-500 mt-2">\u5df2\u5b8c\u6210\u7684\u5de5\u5355\u4ec5\u7ba1\u7406\u5458\u53ef\u4ee5\u7f16\u8f91</p><a href="/order/'+order.id+'" class="text-blue-600 mt-4 inline-block">\u8fd4\u56de\u8be6\u60c5</a></div>', req.session.user));
  const photos = (faultPhotos||[]).join('\n');
  const techOpts = data.technicians.map(t => '<option value="'+t.name+'" '+(order.technician===t.name?'selected':'')+'>'+t.name+'</option>').join('');
  const deviceTypes = ['\u53f0\u5f0f\u7535\u8111','\u7b14\u8bb0\u672c\u7535\u8111','\u6253\u5370\u673a','\u663e\u793a\u5668','\u7f51\u7edc\u8bbe\u5907','\u76d1\u63a7\u8bbe\u5907','\u5176\u4ed6'];
  const repairTypes = ['\u7535\u8111\u6545\u969c','\u6253\u5370\u673a','\u7f51\u7edc\u6545\u969c','\u76d1\u63a7\u6545\u969c','\u8f6f\u4ef6\u5b89\u88c5','\u6570\u636e\u6062\u590d','\u5176\u4ed6'];

  res.send(html('\u7f16\u8f91\u5de5\u5355', `
  <div class="max-w-4xl mx-auto${order.orderType === 'delivery' ? ' is-delivery-order' : ''}">
  <style>.is-delivery-order .repair-only{display:none!important}</style>
    <div class="flex justify-between mb-6"><div><h1 class="text-2xl font-bold">\u7f16\u8f91\u5de5\u5355</h1><p class="text-slate-500 text-sm">${order.orderNo}</p></div><a href="/order/${order.id}" class="text-sm text-blue-600">\u8fd4\u56de\u8be6\u60c5</a></div>
    <form method="POST" action="/order/${order.id}/save" enctype="multipart/form-data" class="space-y-6">
      <div class="bg-white rounded-xl border p-6">
        <h2 class="font-semibold mb-4">\u5ba2\u6237\u4fe1\u606f</h2>
        <div class="grid grid-cols-2 gap-4">
          <div><label class="block text-sm font-medium mb-1">\u5ba2\u6237\u59d3\u540d *</label><input type="text" name="customerName" value="${customerName}" required class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div><label class="block text-sm font-medium mb-1">\u7535\u8bdd *</label><input type="text" name="customerPhone" value="${customerPhone}" required class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div class="repair-only"><label class="block text-sm font-medium mb-1">\u8bbe\u5907\u7c7b\u578b</label><select name="deviceType" class="w-full border rounded-lg px-3 py-2 text-sm">${deviceTypes.map(v => '<option value="'+v+'" '+(deviceType===v?'selected':'')+'>'+v+'</option>').join('')}</select></div>
          <div class="repair-only"><label class="block text-sm font-medium mb-1">\u8bbe\u5907\u578b\u53f7</label><input type="text" name="deviceModel" value="${deviceModel||''}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div class="repair-only"><label class="block text-sm font-medium mb-1">\u8bbe\u5907\u5bc6\u7801</label><input type="text" name="devicePassword" value="${devicePassword||''}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        </div>
      </div>
      <div class="bg-white rounded-xl border p-6 repair-only">
        <h2 class="font-semibold mb-4">\u7ef4\u4fee\u4fe1\u606f</h2>
        <div class="grid grid-cols-3 gap-4">
          <div><label class="block text-sm font-medium mb-1">\u7ef4\u4fee\u7c7b\u578b *</label><select name="repairType" class="w-full border rounded-lg px-3 py-2 text-sm">${repairTypes.map(v => '<option value="'+v+'" '+(repairType===v?'selected':'')+'>'+v+'</option>').join('')}</select></div>
          <div><label class="block text-sm font-medium mb-1">\u7d27\u6025\u7a0b\u5ea6</label><select name="urgency" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="\u666e\u901a" ${(!urgency||urgency==='\u666e\u901a')?'selected':''}>\u666e\u901a</option><option value="\u7d27\u6025" ${urgency==='\u7d27\u6025'?'selected':''}>\u7d27\u6025</option><option value="\u7279\u6025" ${urgency==='\u7279\u6025'?'selected':''}>\u7279\u6025</option></select></div>
          <div><label class="block text-sm font-medium mb-1">\u6307\u6d3e\u5e08\u5085</label><select name="technician" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="">\u6682\u4e0d\u6307\u6d3e</option>${techOpts}</select></div>
        </div>
        <div class="mt-4"><label class="block text-sm font-medium mb-1">\u6545\u969c\u63cf\u8ff0 *</label><textarea name="faultDescription" rows="4" required class="w-full border rounded-lg px-3 py-2 text-sm">${faultDescription||''}</textarea></div>
        <div class="mt-4">
          <label class="block text-sm font-medium mb-1">\u6545\u969c\u7167\u7247</label>
          ${(order.faultPhotos||[]).length > 0 ? '<div class="flex flex-wrap gap-2 mb-2">'+order.faultPhotos.map(p => p.startsWith('/uploads/') ? '<img src="'+p+'" class="w-16 h-16 object-cover rounded border">' : '<a href="'+p+'" class="text-xs text-blue-600 underline">\u94fe\u63a5</a>').join('')+'</div>' : ''}
          <div class="border-2 border-dashed border-slate-300 rounded-lg p-3 bg-slate-50 text-center">
            <input type="file" name="faultImages" multiple accept="image/*" id="editFileInput" style="display:none">
            <button type="button" onclick="document.getElementById('editFileInput').click()" class="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded text-xs transition">+ \u9009\u62e9\u7167\u7247</button>
            <p class="text-xs text-slate-400 mt-1">\u6dfb\u52a0\u65b0\u7167\u7247\uff08\u4e0d\u4f1a\u8986\u76d6\u5df2\u6709\uff09</p>
          </div>
        </div>
      </div>
      <div class="bg-white rounded-xl border p-6"><h2 class="font-semibold mb-4">\u5907\u6ce8</h2><textarea name="notes" rows="3" class="w-full border rounded-lg px-3 py-2 text-sm">${notes||''}</textarea></div>
      <div class="flex gap-3">
        <button type="submit" class="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-medium rounded-lg">\u4fdd\u5b58\u4fee\u6539</button>
        <a href="/order/${order.id}" class="px-6 py-2.5 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50">\u53d6\u6d88</a>
      </div>
    </form>
  </div>`, req.session.user));
});

app.post('/order/:id/save', requireAuth, upload.array('faultImages', 10), (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.redirect('/orders');
  const { customerName, customerPhone, deviceType, deviceModel, devicePassword, repairType, urgency, faultDescription, faultPhotos, technician, notes } = req.body;
  let changes = [];
  if (customerName !== order.customerName) changes.push('\u5ba2\u6237\u540d: '+order.customerName+'\u2192'+customerName);
  if (customerPhone !== order.customerPhone) changes.push('\u7535\u8bdd: '+order.customerPhone+'\u2192'+customerPhone);
  if (deviceType !== order.deviceType) changes.push('\u8bbe\u5907: '+(order.deviceType||'-')+'\u2192'+(deviceType||'-'));
  if (repairType !== order.repairType) changes.push('\u7ef4\u4fee\u7c7b\u578b: '+(order.repairType||'-')+'\u2192'+(repairType||'-'));
  if (technician !== order.technician) changes.push('\u5e08\u5085: '+(order.technician||'\u65e0')+'\u2192'+(technician||'\u65e0'));
  order.customerName = customerName;
  order.customerPhone = customerPhone;
  order.deviceType = deviceType || '';
  order.deviceModel = deviceModel || '';
  order.devicePassword = devicePassword || '';
  order.repairType = repairType || '';
  order.urgency = urgency || '\u666e\u901a';
  order.faultDescription = faultDescription || '';
  const existingPhotos = order.faultPhotos || [];
  const urlPhotos = faultPhotos ? faultPhotos.split('\n').filter(p=>p.trim()).map(p=>p.trim()) : [];
  const uploadedPhotos = (req.files||[]).map(f => '/uploads/' + f.filename);
  order.faultPhotos = [...existingPhotos, ...uploadedPhotos, ...urlPhotos];
  order.technician = technician || '';
  order.notes = notes || '';
  order.updatedAt = new Date().toISOString();
  order.timeline.push({action: changes.length ? '\u7f16\u8f91\u5de5\u5355: '+changes.join('; ') : '\u7f16\u8f91\u5de5\u5355', operator: req.session.user.name, time: new Date().toISOString()});
  saveData(data);
  logAction(req.session.user.name, '编辑工单', '工单号:'+order.orderNo);
  res.redirect('/order/'+order.id);
});



// ========== 工单操作路由 ==========
app.post('/order/:id/update', requireAuth, (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.redirect('/orders');
  const { status, notes } = req.body;
  if (status && order.status !== status) {
    order.timeline.push({action:'状态变更: '+order.status+' → '+status,operator:req.session.user.name,time:new Date().toISOString()});
    order.status = status;
    if (status === '已完成') {
      order.completedAt = new Date().toISOString();
      const warrantyDays = parseInt(data.settings.warrantyMonths) || 365;
      if (warrantyDays > 0) {
        const wd = new Date(); wd.setDate(wd.getDate() + warrantyDays);
        order.warrantyEndDate = wd.toISOString();
        order.timeline.push({action:'保修期至: '+wd.toLocaleDateString('zh-CN'),operator:req.session.user.name,time:new Date().toISOString()});
      }
    } else {
      if (order.completedAt) order.completedAt = '';
      if (order.warrantyEndDate) order.warrantyEndDate = '';
    }
  }
  if (notes && notes.trim()) {
    order.notes = order.notes ? order.notes+'\n'+notes : notes;
    order.timeline.push({action:'添加备注: '+notes.substring(0,30)+(notes.length>30?'...':''),operator:req.session.user.name,time:new Date().toISOString()});
  }
  order.updatedAt = new Date().toISOString();
  // ===== 会员积分：工单完成自动累积 =====
  if (status === '已完成' && order.status !== '已完成') {
    var pointsRate = data.settings.pointsRate || 1;
    var pts = Math.floor((order.totalFee||0) / pointsRate);
    if (pts > 0) {
      var cust = data.customers.find(function(c){return c.phone === order.customerPhone});
      if (cust) {
        if (!cust.points) cust.points = 0;
        if (!cust.pointsHistory) cust.pointsHistory = [];
        cust.points += pts;
        cust.pointsHistory.push({action: '工单完成: #'+order.orderNo, points: pts, time: new Date().toISOString()});
        var lv = data.settings.memberLevels || {bronze:0,silver:500,gold:2000,diamond:5000};
        var beforeSpent = (cust.totalSpent||0) - (order.totalFee||0);
        var oldL = beforeSpent >= lv.diamond ? 'diamond' : beforeSpent >= lv.gold ? 'gold' : beforeSpent >= lv.silver ? 'silver' : 'bronze';
        var afterSpent = cust.totalSpent||0;
        var newL = afterSpent >= lv.diamond ? 'diamond' : afterSpent >= lv.gold ? 'gold' : afterSpent >= lv.silver ? 'silver' : 'bronze';
        if (newL !== oldL) {
          var lN = {bronze:'普通会员',silver:'银卡会员',gold:'金卡会员',diamond:'钻石会员'};
          cust.pointsHistory.push({action: '升级为 '+lN[newL], points: 0, time: new Date().toISOString()});
          logAction(req.session.user.name, '会员升级', order.customerName+' → '+lN[newL]);
        }
        logAction(req.session.user.name, '会员积分', order.orderNo+' +'+pts+'积分');
      }
    }
  }
  saveData(data);
  logAction(req.session.user.name, '更新工单状态', '工单号:'+order.orderNo+' → '+status);
  res.redirect('/order/'+order.id);
});

app.post('/order/:id/update-payment', requireAuth, (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.redirect('/orders');
  order.paymentMethod = req.body.paymentMethod || '\u5fae\u4fe1';
  order.paymentStatus = req.body.paymentStatus || '\u5df2\u652f\u4ed8';
  const useCustom = req.body.useCustomPrice === '1';
  if (useCustom) {
    order.useCustomPrice = true;
    order.customTotalPrice = parseFloat(req.body.customTotalPrice) || 0;
    order.totalFee = order.customTotalPrice;
  } else {
    order.useCustomPrice = false;
    order.customTotalPrice = 0;
    order.totalFee = (order.partsCost||0) + (order.laborFee||0);
  }
  order.timeline.push({action:'\u8d39\u7528/\u652f\u4ed8\u65b9\u5f0f\u66f4\u65b0',operator:req.session.user.name,time:new Date().toISOString()});
  order.updatedAt = new Date().toISOString();
  saveData(data);
  res.redirect('/order/'+order.id);
});

app.post('/order/:id/update-notes', requireAuth, (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.redirect('/orders');
  order.notes = req.body.notes || '';
  order.timeline.push({action:'\u4fee\u6539\u5907\u6ce8',operator:req.session.user.name,time:new Date().toISOString()});
  order.updatedAt = new Date().toISOString();
  saveData(data);
  res.redirect('/order/'+order.id);
});

app.post('/order/:id/transfer', requirePerm('order:edit'), (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.redirect('/orders');
  if (req.body.technician) {
    order.timeline.push({action:'\u8f6c\u8ba9: '+order.technician+' \u2192 '+req.body.technician,operator:req.session.user.name,time:new Date().toISOString()});
    order.technician = req.body.technician;
    saveData(data);
    logAction(req.session.user.name, '转让工单', '工单号:'+order.orderNo+' → '+req.body.technician);
  }
  res.redirect('/order/'+order.id);
});



// ========== 设置送货信息 ==========
app.post('/order/:id/set-delivery', requireAuth, (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id) || (data.deliveries||[]).find(o => o.id === req.params.id);
  if (!order) return res.redirect('/orders');
  order.delivery = {
    technician: req.body.deliveryTech || '',
    time: req.body.deliveryTime || '',
    address: req.body.deliveryAddress || '',
    phone: req.body.deliveryPhone || order.customerPhone || '',
    items: req.body.deliveryItems || '',
    note: req.body.deliveryNote || '',
    status: req.body.deliveryStatus || 'pending',
    remindAt: req.body.deliveryRemindAt || ''
  };
  order.timeline.push({action:'设置送货: '+order.delivery.technician+' '+order.delivery.time+(order.delivery.address?' → '+order.delivery.address:''),operator:req.session.user.name,time:new Date().toISOString()});
  saveData(data);
  logAction(req.session.user.name, '设置送货', '工单号:'+order.orderNo);
  res.redirect((order.orderType === 'delivery' ? '/delivery/' : '/order/') + order.id);
});
// 标记送货完成（兼容独立送货单和维修工单）
app.post('/api/delivery/complete', requireAnyUser, (req, res) => {
  try {
    const data = readData();
    const order = data.orders.find(o => o.id === req.body.id) || (data.deliveries||[]).find(o => o.id === req.body.id);
    if (!order || !order.delivery) return res.json({ok:false,msg:'未找到送货单'});
    order.delivery.status = 'completed';
    if (!order.timeline) order.timeline = [];
    order.timeline.push({action:'送货完成',operator:req.session.user?req.session.user.name:(req.session.techUser?req.session.techUser.name:'系统'),time:new Date().toISOString()});
    saveData(data);
    res.json({ok:true});
  } catch(e) {
    console.error('[送货完成错误]', e.message);
    res.json({ok:false,msg:e.message});
  }
});
// 创建独立送货单（不绑定维修工单）
app.post('/api/delivery/create', requireAuth, (req, res) => {
  const data = readData();
  const orderNo = 'DS' + Date.now().toString().slice(-8) + String(Math.floor(Math.random()*100)).toString().padStart(2,'0');
  const order = {
    id: Date.now().toString(), orderNo, customerName: req.body.customerName, customerPhone: req.body.customerPhone,
    orderType: 'delivery', deviceType: '送货单', repairType: '送货', technician: req.body.deliveryTech || '',
    urgency: req.body.urgency || '普通', status: '已完成', faultDescription: '',
    partsList: [], partsCost: 0, laborFee: 0, totalFee: 0,
    useCustomPrice: false, customTotalPrice: 0, paymentMethod: '微信', paymentStatus: '已支付',
    customerType: req.body.customerType || '个人客户', paid: req.body.paid || '0', payment: req.body.payment || '', settlement: req.body.settlement || '现结',
    notes: req.body.deliveryNote || '', rating: 0, ratingNote: '',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), completedAt: new Date().toISOString(),
    createdBy: req.session.user.name, delivery: null, storeId: req.session.storeId || 'default', timeline: [{action:'创建送货单',operator:req.session.user.name,time:new Date().toISOString()}]
  };
  order.delivery = {
    technician: req.body.deliveryTech || '',
    time: req.body.deliveryTime || '',
    address: req.body.deliveryAddress || '',
    phone: req.body.customerPhone || '',
    items: req.body.deliveryItems || '',
    note: req.body.deliveryNote || '',
    status: 'pending',
    remindAt: ''
  };
  order.timeline.push({action:'设置送货: '+(order.delivery.technician||'待指派')+' '+(order.delivery.time||'待定'),operator:req.session.user.name,time:new Date().toISOString()});
  data.deliveries.push(order);
  // 同步客户信息
  const phone = req.body.customerPhone || '';
  if (phone) {
    const existing = data.customers.find(c => c.phone === phone);
    if (!existing) {
      data.customers.push({ id:Date.now().toString(), name:req.body.customerName, phone:phone, deviceType:'送货单', deviceModel:'', orderCount:1, totalSpent:0, createdAt:new Date().toISOString(), lastVisit:new Date().toISOString() });
    } else {
      existing.name = req.body.customerName || existing.name;
      existing.orderCount = (existing.orderCount||0) + 1;
      existing.lastVisit = new Date().toISOString();
      if (req.body.deliveryAddress) existing.address = req.body.deliveryAddress;
    }
  }
  saveData(data);
  logAction(req.session.user.name, '创建送货单', '客户:'+req.body.customerName+' 单号:'+orderNo);
  res.redirect('/deliveries');
});



// ========== 送货单独立操作 ==========
// 更新送货状态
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
// 更新送货信息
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
      console.error('[更新送货单] 找不到ID:', req.params.id);
      res.redirect('/deliveries');
    }
  } catch(e) {
    console.error('[更新送货单错误]', e.message);
    res.redirect('/deliveries');
  }
});
// 删除送货单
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
    console.error('[删除送货单错误]', e.message);
    res.redirect('/deliveries');
  }
});
// 送货单编辑页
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
  </div>`, req.session.user));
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
      '<td class="px-4 py-3 text-xs">' + (d.time ? new Date(d.time).toLocaleString('zh-CN') : '-') + '</td>' +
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



// ========== 设置保修日期 ==========
app.post('/order/:id/set-warranty', requirePerm('order:edit'), (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.redirect('/orders');
  if (req.body.warrantyEndDate) {
    order.warrantyEndDate = new Date(req.body.warrantyEndDate).toISOString();
    order.timeline.push({action:'设置保修截止日期: '+new Date(req.body.warrantyEndDate).toLocaleDateString('zh-CN')+(req.body.remark?' ('+req.body.remark+')':''),operator:req.session.user.name,time:new Date().toISOString()});
  }
  saveData(data);
  logAction(req.session.user.name, '设置保修', '工单号:'+order.orderNo);
  res.redirect('/order/'+order.id);
});

app.post('/order/:id/rate', requireAuth, (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.redirect('/orders');
  order.rating = parseInt(req.body.rating)||0;
  order.ratingNote = req.body.ratingNote||'';
  order.timeline.push({action:'\u5ba2\u6237\u8bc4\u4ef7: '+order.rating+'\u661f',operator:req.session.user.name,time:new Date().toISOString()});
  saveData(data);
  res.redirect('/order/'+order.id);
});

app.post('/order/:id/add-part', requirePerm('order:edit'), (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.redirect('/orders');
  const { partId, partName, partSpec, partSN, quantity, unitPrice } = req.body;
  if (partId) {
    const part = data.parts.find(p => p.id === partId);
    if (part) {
      const qty = parseInt(quantity) || 1;
      if (part.quantity < qty) return res.redirect('/order/'+order.id+'?msg='+encodeURIComponent('库存不足：'+part.name+' 仅剩 '+part.quantity+' 件'));
      const price = parseFloat(unitPrice) || parseFloat(part.unitPrice) || 0;
      order.partsList.push({id:part.id, name:part.name, brand:part.brand||'', spec:part.spec||'', serialNumber: part.serialNumber || partSN || '', quantity:qty, unitPrice:price});
      part.quantity -= qty; // 自动扣减库存
      if (!part.stockLog) part.stockLog = [];
      part.stockLog.push({type:'out',quantity:qty,balance:part.quantity,remark:'工单 '+order.orderNo+' 客户:'+order.customerName,operator:req.session.user.name,time:new Date().toISOString()});
    }
  } else if (partName && partName.trim()) {
    const qty = parseInt(quantity) || 1;
    const price = parseFloat(unitPrice) || 0;
    const spec = partSpec || '';
    const sn = (partSN||'').trim();
    const newPart = { id: Date.now().toString()+'_np', name: partName.trim(), spec, serialNumber: sn, quantity: qty, unitPrice: price, supplier: '', createdAt: new Date().toISOString() };
    order.partsList.push({id:newPart.id, name:newPart.name, spec, serialNumber: sn, quantity: qty, unitPrice: price});
  }
  order.partsCost = order.partsList.reduce((s,p) => s + p.quantity*p.unitPrice, 0);
  order.totalFee = order.partsCost + (order.laborFee||0);
  order.timeline.push({action:'\u6dfb\u52a0\u914d\u4ef6',operator:req.session.user.name,time:new Date().toISOString()});
  saveData(data);
  logAction(req.session.user.name, '添加工单配件', '工单号:'+order.orderNo);
  res.redirect('/order/'+order.id);
});

app.get('/order/:id/remove-part/:idx', requirePerm('order:edit'), (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.redirect('/orders');
  const idx = parseInt(req.params.idx);
  if (idx >= 0 && idx < order.partsList.length) {
    const removed = order.partsList[idx];
    if (removed && removed.id) {
      const orig = data.parts.find(p => p.id === removed.id);
      if (orig) {
        const qty = parseInt(removed.quantity) || 0;
        orig.quantity += qty;
        if (!orig.stockLog) orig.stockLog = [];
        orig.stockLog.push({type:'in',quantity:qty,balance:orig.quantity,remark:'移除配件退回: '+order.orderNo,operator:req.session.user.name,time:new Date().toISOString()});
      }
    }
    order.partsList.splice(idx, 1);
  }
  order.partsCost = order.partsList.reduce((s,p) => s + ((parseInt(p.quantity)||0)*(parseFloat(p.unitPrice)||0)), 0);
  order.totalFee = order.partsCost + (order.laborFee||0);
  order.timeline.push({action:'\u79fb\u9664\u914d\u4ef6',operator:req.session.user.name,time:new Date().toISOString()});
  saveData(data);
  logAction(req.session.user.name, '移除工单配件', '工单号:'+order.orderNo);
  res.redirect('/order/'+order.id);
});

app.get('/order/:id/delete', requirePerm('order:*'), (req, res) => {
  const data = readData();
  const delOrder = data.orders.find(o => o.id === req.params.id) || (data.deliveries||[]).find(o => o.id === req.params.id);
  if (delOrder) {
    moveToTrash('order', delOrder, req.session.user, '订单号:'+(delOrder.orderNo||''));
    const cust = data.customers.find(c => c.phone === delOrder.customerPhone);
    if (cust) {
      cust.orderCount = Math.max(0, (cust.orderCount||0) - 1);
      if (delOrder.totalFee) cust.totalSpent = Math.max(0, (cust.totalSpent||0) - (delOrder.totalFee||0));
    }
  }
  data.orders = data.orders.filter(o => o.id !== req.params.id);
  data.deliveries = (data.deliveries||[]).filter(o => o.id !== req.params.id);
  saveData(data);
  if (delOrder) logAction(req.session.user.name, '删除工单(回收站)', '客户:'+(delOrder.customerName||'')+' 工单号:'+(delOrder.orderNo||''));
  res.redirect('/orders');
});

app.post('/order/:id/upload-photos', requireAuth, upload.array('faultImages', 10), (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.redirect('/orders');
  if (req.files && req.files.length > 0) {
    const newPhotos = req.files.map(f => '/uploads/' + f.filename);
    order.faultPhotos = [...(order.faultPhotos||[]), ...newPhotos];
    order.timeline.push({action:'\u4e0a\u4f20\u6545\u969c\u7167\u7247('+req.files.length+'\u5f20)',operator:req.session.user.name,time:new Date().toISOString()});
    order.updatedAt = new Date().toISOString();
    saveData(data);
  }
  res.redirect('/order/'+order.id);
});

app.get('/order/:id/delete-photo/:idx', requireAuth, (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.redirect('/orders');
  const idx = parseInt(req.params.idx);
  if (idx >= 0 && idx < (order.faultPhotos||[]).length) {
    order.faultPhotos.splice(idx, 1);
    order.timeline.push({action:'\u5220\u9664\u6545\u969c\u7167\u7247',operator:req.session.user.name,time:new Date().toISOString()});
    order.updatedAt = new Date().toISOString();
    saveData(data);
  }
  res.redirect('/order/'+order.id);
});



// ========== 工单打印 ==========
app.get('/order/:id/print', requireAuth, (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.send('\u5de5\u5355\u4e0d\u5b58\u5728');
  const s = data.settings;
  const partsRows = (order.partsList||[]).map((p,i) => `<tr>
    <td style="padding:6px 8px;text-align:center;border-bottom:1px solid #eee;font-size:13px">${i+1}</td>
    <td style="padding:6px 8px;border-bottom:1px solid #eee;font-size:13px">${p.name}</td>
    <td style="padding:6px 8px;text-align:center;color:#666;border-bottom:1px solid #eee;font-size:13px">${p.brand||'-'}</td>
    <td style="padding:6px 8px;text-align:center;color:#666;border-bottom:1px solid #eee;font-size:13px">${p.spec||'-'}</td>
    <td style="padding:6px 8px;text-align:center;color:#2563eb;border-bottom:1px solid #eee;font-size:12px;font-family:monospace">${p.serialNumber||'-'}</td>
    <td style="padding:6px 8px;text-align:center;border-bottom:1px solid #eee;font-size:13px">${parseInt(p.quantity)||0}</td>
    <td style="padding:6px 8px;text-align:right;border-bottom:1px solid #eee;font-size:13px">¥${(parseFloat(p.unitPrice)||0).toFixed(2)}</td>
    <td style="padding:6px 8px;text-align:right;border-bottom:1px solid #eee;font-size:13px;font-weight:600">¥${((parseInt(p.quantity)||0)*(parseFloat(p.unitPrice)||0)).toFixed(2)}</td>
  </tr>`).join('');
  const payColor = order.paymentStatus==='\u5df2\u652f\u4ed8'?'#16a34a':order.paymentStatus==='\u5f85\u652f\u4ed8'?'#d97706':'#dc2626';
  const hasParts = (order.partsList||[]).length > 0;
  function fmtDate(d) { const y=d.getFullYear(); const m=String(d.getMonth()+1).padStart(2,'0'); const day=String(d.getDate()).padStart(2,'0'); return y+'\u5e74'+m+'\u6708'+day+'\u65e5'; }
  const printDate = fmtDate(new Date());
  res.send(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>\u7ef4\u4fee\u5355 ${order.orderNo}</title>
<style>
@page{margin:10mm 12mm}*{margin:0;padding:0;box-sizing:border-box}
body{font-family:-apple-system,"Helvetica Neue","PingFang SC","Microsoft YaHei",sans-serif;background:#f4f5f7;padding:24px;color:#1a1a2e;line-height:1.6}
.paper{max-width:210mm;margin:0 auto;background:#fff}
.inner{padding:32px 36px 24px}
.hdr{text-align:center;padding-bottom:16px;border-bottom:2px solid #e8e8e8;margin-bottom:20px}
.hdr .name{font-size:22px;font-weight:700;letter-spacing:3px}
.hdr .sub{font-size:11px;color:#999;margin-top:2px}
.hdr .no{font-size:13px;color:#666;margin-top:4px;font-family:monospace}
.info{display:grid;grid-template-columns:1fr 1fr;border:1px solid #e8e8e8;border-radius:6px;overflow:hidden;margin-bottom:20px}
.info > div{padding:7px 14px;font-size:13px;border-bottom:1px solid #f0f0f0;display:flex}
.info > div:nth-last-child(-n+2){border-bottom:none}
.info .l{color:#888;width:68px;flex-shrink:0}
.info .v{font-weight:500}
.s{font-size:13px;font-weight:600;margin-bottom:6px}
.fault{background:#fef9ee;border:1px solid #f5e6c6;border-radius:4px;padding:10px 14px;margin-bottom:18px;font-size:13px;color:#6b5300}
table{width:100%;border-collapse:collapse;margin-bottom:14px;font-size:13px}
table thead{background:#f8f8f8}
table th{padding:7px 8px;font-weight:600;color:#555;border-bottom:1px solid #ddd;font-size:12px}
table td{padding:7px 8px;border-bottom:1px solid #eee}
.fee{margin-left:auto;width:280px;margin-bottom:18px}
.fr{display:flex;justify-content:space-between;padding:5px 12px;font-size:13px;border-bottom:1px solid #f0f0f0}
.fr:last-of-type{border-bottom:none}
.fr.final{font-size:16px;font-weight:700;color:#2563eb;border-top:2px solid #2563eb;margin-top:4px;padding-top:8px}
.note{background:#f7f9fc;border:1px solid #dde3ed;border-radius:4px;padding:10px 14px;margin-bottom:18px;font-size:13px}
.sg{display:flex;justify-content:space-around;margin-top:28px;padding-top:18px;border-top:1px dashed #ccc}
.sg > div{text-align:center;min-width:150px}
.sg .lbl{font-size:11px;color:#999;margin-bottom:2px}
.sg .ln{display:inline-block;width:130px;border-bottom:1px solid #666;margin-top:4px;min-height:24px}
.sg .dt{font-size:11px;color:#bbb;margin-top:16px}
.ft{text-align:center;padding:10px 36px;font-size:10px;color:#bbb;border-top:1px solid #eee}
.bp{display:block;width:180px;margin:14px auto 0;padding:10px 0;background:#1a1a2e;color:#fff;border:none;border-radius:4px;font-size:13px;font-weight:500;cursor:pointer}
.bp:hover{background:#333}
@media print{body{background:#fff;padding:0}.paper{box-shadow:none}.bp{display:none}}
</style></head><body>
<div class="paper"><div class="inner">
<div class="hdr"><div class="name">${s.storeName}</div><div class="sub">\u7ef4\u4fee\u670d\u52a1\u5355</div><div class="no">${order.orderNo}</div></div>
<div class="info">
<div><span class="l">\u5ba2\u6237\u59d3\u540d</span><span class="v">${order.customerName}</span></div>
<div><span class="l">\u8054\u7cfb\u7535\u8bdd</span><span class="v">${order.customerPhone}</span></div>
<div><span class="l">\u8bbe\u5907\u7c7b\u578b</span><span class="v">${order.deviceType||'\u2014'}</span></div>
<div><span class="l">\u8bbe\u5907\u578b\u53f7</span><span class="v">${order.deviceModel||'\u2014'}</span></div>
<div><span class="l">\u7ef4\u4fee\u7c7b\u578b</span><span class="v">${order.repairType||'\u2014'}</span></div>
<div><span class="l">\u7ef4\u4fee\u5e08\u5085</span><span class="v">${order.technician||'\u2014'}</span></div>
</div>
<div class="s">\u6545\u969c\u63cf\u8ff0</div>
<div class="fault">${order.faultDescription||'\u2014'}</div>
${hasParts ? '<div class="s">\u7ef4\u4fee\u914d\u4ef6\u6e05\u5355</div><table><thead><tr><th style="width:8%;text-align:center">\u5e8f\u53f7</th><th>\u914d\u4ef6\u540d\u79f0</th><th style="text-align:center">\u54c1\u724c</th><th style="text-align:center">\u89c4\u683c</th><th style="text-align:center">SN\u7801</th><th style="text-align:center">\u6570\u91cf</th><th style="text-align:right">\u5355\u4ef7</th><th style="text-align:right">\u5c0f\u8ba1</th></tr></thead><tbody>' + partsRows + '</tbody></table>' : ''}
<div class="fee">
${hasParts ? '<div class="fr"><span>\u914d\u4ef6\u8d39\u5408\u8ba1</span><span>\u00a5'+(order.partsCost||0).toFixed(2)+'</span></div>' : ''}
<div class="fr"><span>${hasParts?'\u4eba\u5de5\u670d\u52a1\u8d39':'\u7ef4\u4fee\u670d\u52a1\u8d39'}</span><span>\u00a5${(order.laborFee||0).toFixed(2)}</span></div>
<div class="fr" style="font-size:12px;color:#666"><span>\u652f\u4ed8\u65b9\u5f0f</span><span>${order.paymentMethod||'\u5fae\u4fe1'}</span></div>
<div class="fr" style="font-size:12px;color:${payColor}"><span>\u652f\u4ed8</span><span style="font-weight:600">${order.paymentStatus||'\u672a\u652f\u4ed8'}</span></div>
${order.couponDiscount ? '<div class="fr" style="font-size:12px;color:#7c3aed"><span>\u4f18\u60e0\u5238\u62b5\u6263</span><span>-\u00a5'+(order.couponDiscount||0).toFixed(2)+'</span></div><div class="fr" style="font-size:11px;color:#999"><span>\u4f18\u60e0\u7801</span><span>'+(order.couponCode||'-')+'</span></div>' : ''}
<div class="fr final"><span>\u603b\u8ba1</span><span>\u00a5${(order.totalFee||0).toFixed(2)}</span></div>
</div>
${order.notes ? '<div class="s">\u5907\u6ce8</div><div class="note">'+order.notes+'</div>' : ''}
<div class="sg">
<div><div class="lbl">\u5ba2\u6237\u7b7e\u5b57</div><div class="ln"></div><div class="dt">\u65e5\u671f\uff1a${printDate}</div></div>
<div><div class="lbl">\u7ef4\u4fee\u5e08\u5085\u7b7e\u5b57</div><div class="ln"></div><div class="dt">\u65e5\u671f\uff1a${printDate}</div></div>
<div><div class="lbl">\u5e97\u94fa\u76d6\u7ae0</div><div class="ln"></div><div class="dt">\u65e5\u671f\uff1a${printDate}</div></div>
</div>
</div></div>
<div class="ft">${s.storeAddress} &nbsp;|&nbsp; \u7535\u8bdd\uff1a${s.storePhone} &nbsp;|&nbsp; \u7f16\u53f7\uff1a${order.orderNo}</div>
<button class="bp no-print" onclick="window.print()">\u6253\u5370\u8ba2\u5355</button>
</body></html>`);
});



// ========== 小票打印（58mm/80mm 热敏小票格式） ==========
app.get('/order/:id/receipt-print', requireAuth, (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.send('工单不存在');
  const s = data.settings;
  const parts = order.partsList || [];
  const partsCost = order.partsCost || 0;
  const laborFee = order.laborFee || 0;
  const totalFee = order.totalFee || 0;
  const now = new Date();
  const printTime = now.getFullYear()+'/'+String(now.getMonth()+1).padStart(2,'0')+'/'+String(now.getDate()).padStart(2,'0')+' '+String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  const partsRows = parts.map((p,i) => `<div class="item"><span>${p.name}${p.spec?' ('+p.spec+')':''} x${p.quantity||1}</span><span class="r">¥${((parseInt(p.quantity)||1)*(parseFloat(p.unitPrice)||0)).toFixed(2)}</span></div>`).join('');
  const paySt = order.paymentStatus==='已支付'?'✅ 已支付':order.paymentStatus||'⏳ 未支付';
  const payClr = order.paymentStatus==='已支付'?'#16a34a':'#d97706';
  res.send('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>小票 '+order.orderNo+'</title><style>'+
    '@page{margin:0;size:80mm auto}'+
    '*{margin:0;padding:0;box-sizing:border-box}'+
    'body{width:80mm;margin:0 auto;padding:8mm 4mm 4mm;font-family:"Courier New","PingFang SC",monospace;font-size:12px;color:#222;line-height:1.5}'+
    '@media print{body{width:auto}}'+
    '.hdr{text-align:center;padding-bottom:6px;border-bottom:1px dashed #ccc;margin-bottom:8px}'+
    '.hdr .nm{font-size:16px;font-weight:700;letter-spacing:2px}'+
    '.hdr .no{font-size:11px;color:#666;margin-top:2px;font-family:monospace}'+
    '.hdr .addr{font-size:10px;color:#999;margin-top:1px}'+
    '.div{border-top:1px dashed #ccc;margin:6px 0;padding-top:6px}'+
    '.row{display:flex;justify-content:space-between;padding:2px 0;font-size:11px}'+
    '.row .l{color:#666;min-width:52px}'+
    '.row .v{text-align:right}'+
    '.item{display:flex;justify-content:space-between;padding:2px 0 2px 4px;font-size:11px;border-bottom:1px dotted #eee}'+
    '.item .r{font-weight:600}'+
    '.fee{display:flex;justify-content:space-between;padding:3px 0;font-size:11px}'+
    '.fee.t{font-size:14px;font-weight:700;color:#2563eb;border-top:2px solid #222;padding-top:6px;margin-top:2px}'+
    '.pay{text-align:center;padding:6px 0;font-size:13px;color:'+payClr+';font-weight:700}'+
    '.sg{display:flex;justify-content:space-between;margin-top:10px;padding-top:6px;border-top:1px dashed #ccc}'+
    '.sg>div{text-align:center;flex:1}'+
    '.sg .lb{font-size:9px;color:#999}'+
    '.sg .ln{display:inline-block;width:80%;border-bottom:1px solid #666;margin-top:2px;height:20px}'+
    '.ft{text-align:center;margin-top:8px;padding-top:6px;border-top:1px dashed #ccc;font-size:10px;color:#999}'+
    '</style></head><body onload="window.print()">'+
    '<div class="hdr"><div class="nm">'+s.storeName+'</div><div class="no">#'+order.orderNo+'</div><div class="addr">'+(s.storeAddress||'')+' | '+(s.storePhone||'')+'</div></div>'+
    '<div class="row"><span class="l">客户</span><span>'+order.customerName+'</span></div>'+
    '<div class="row"><span class="l">电话</span><span>'+order.customerPhone+'</span></div>'+
    '<div class="row"><span class="l">设备</span><span>'+(order.deviceType||'-')+' '+(order.deviceModel||'')+'</span></div>'+
    '<div class="row"><span class="l">类型</span><span>'+(order.repairType||'通用')+' | '+(order.technician||'-')+'</span></div>'+
    '<div class="row"><span class="l">时间</span><span>'+printTime+'</span></div>'+
    (order.faultDescription?'<div class="div"></div><div style="font-size:11px;color:#555;padding:2px 0">故障: '+order.faultDescription+'</div>':'')+
    (parts.length?'<div class="div"></div>'+partsRows:'')+
    '<div class="div"></div>'+
    '<div class="fee"><span>配件费</span><span>¥'+partsCost.toFixed(2)+'</span></div>'+
    '<div class="fee"><span>人工费</span><span>¥'+laborFee.toFixed(2)+'</span></div>'+
    (order.couponDiscount ? '<div class="fee" style="color:#7c3aed"><span>优惠券抵扣</span><span>-¥'+(order.couponDiscount||0).toFixed(2)+'</span></div><div class="fee" style="font-size:9px;color:#999"><span>优惠码</span><span>'+(order.couponCode||'-')+'</span></div>' : '')+
    '<div class="fee t"><span>合计</span><span>¥'+totalFee.toFixed(2)+'</span></div>'+
    '<div class="pay">'+paySt+'</div>'+
    (order.notes?'<div style="font-size:10px;color:#888;padding:4px 0;border-top:1px dotted #ccc;margin-top:4px">备注: '+order.notes+'</div>':'')+
    '<div class="sg"><div><div class="lb">客户签字</div><div class="ln"></div></div><div><div class="lb">师傅签字</div><div class="ln"></div></div></div>'+
    '<div class="ft">感谢您的信任与支持！</div>'+
    '</body></html>');
});



// ========== 送货单打印 ==========
app.get('/order/:id/delivery-print', requireAnyUser, (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id) || (data.deliveries||[]).find(o => o.id === req.params.id);
  if (!order || !order.delivery) return res.send('工单不存在或无送货信息');
  const d = order.delivery;
  const s = data.settings;
  const storeName = s.storeName || '维修管理系统';
  const now = new Date();
  const printDate = now.getFullYear()+'年'+String(now.getMonth()+1).padStart(2,'0')+'月'+String(now.getDate()).padStart(2,'0')+'日';

  // Build goods table rows from textarea items (one per line)
  var goodsHtml = '';
  if (d.items && typeof d.items === 'string') {
    var lines = d.items.split('\n').filter(function(l){return l.trim()});
    goodsHtml = lines.map(function(line, idx){
      var item = line.trim();
      var parts = item.split('|');
      var name = parts[0] || item;
      var qty = parts[1] || '1';
      var price = parts[2] ? '¥'+(parseFloat(parts[2])||0).toFixed(2) : '-';
      return '<tr><td class="b">'+(idx+1)+'</td><td>'+name+'</td><td class="c">'+qty+'</td><td class="c">'+price+'</td><td class="c">-</td></tr>';
    }).join('');
    // 合计行
    var total = lines.reduce(function(s, l){var p=l.split('|');return s+(parseFloat(p[1])||1)*(parseFloat(p[2])||0);}, 0);
    if (total > 0) {
      var totalQty = lines.reduce(function(s, l){var p=l.split('|');return s+(parseFloat(p[1])||1);}, 0);
      goodsHtml += '<tr style="background:#f8f8f8;font-weight:700"><td class="b"></td><td style="text-align:right;padding:7px 8px;border-bottom:1px solid #eee;font-size:13px">合计</td><td class="c">'+totalQty+'</td><td class="c" style="color:#2563eb">¥'+total.toFixed(2)+'</td><td class="c"></td></tr>';
    }
  } else if (d.items && Array.isArray(d.items)) {
    goodsHtml = d.items.map(function(item, idx){
      return '<tr><td class="b">'+(idx+1)+'</td><td>'+(item.name||'')+'</td><td class="c">'+(item.quantity||1)+'</td><td class="c">'+(item.note||'-')+'</td></tr>';
    }).join('');
  }

  var style = `
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#f1f5f9;padding:30px;color:#1e293b}
@page{margin:10mm 12mm}
.paper{max-width:210mm;margin:0 auto;background:#fff;border-radius:10px;box-shadow:0 2px 16px rgba(0,0,0,.05)}
.inner{padding:32px 36px 24px}
.top{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:16px;border-bottom:3px solid #1e293b;margin-bottom:20px}
.tl .sn{font-size:20px;font-weight:700;color:#0f172a;letter-spacing:2px}
.tl .si{font-size:11px;color:#94a3b8;margin-top:2px}
.tr{text-align:right}
.tr .tt{font-size:22px;font-weight:700;color:#2563eb;letter-spacing:4px}
.tr .tn{font-size:11px;color:#64748b;margin-top:2px;font-family:monospace}
.g{display:grid;grid-template-columns:1fr 1fr;border:1px solid #e2e8f0;border-radius:6px;overflow:hidden;margin-bottom:18px}
.g>div{padding:7px 12px;font-size:13px;border-bottom:1px solid #f1f5f9;display:flex}
.g>div:nth-last-child(-n+2){border-bottom:none}
.g .k{color:#94a3b8;width:72px;flex-shrink:0;font-size:12px}
.g .v{font-weight:600}
.st{font-size:13px;font-weight:600;color:#0f172a;margin-bottom:8px;display:flex;align-items:center;gap:6px}
.st::before{content:"";display:inline-block;width:3px;height:12px;background:#2563eb;border-radius:2px}
.tb{width:100%;border-collapse:collapse;margin-bottom:14px;border:1px solid #e2e8f0;border-radius:6px;overflow:hidden}
.tb th{padding:8px 10px;font-weight:600;color:#475569;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:12px}
.tb td{padding:7px 10px;border-bottom:1px solid #f1f5f9;font-size:13px}
.tb .b{text-align:center;color:#64748b;font-size:12px}
.tb .c{text-align:center}
.nb{background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:10px 14px;margin-bottom:16px;font-size:13px;color:#92400e}
.sg{display:flex;justify-content:space-around;margin-top:28px;padding-top:16px;border-top:1px dashed #cbd5e1}
.sg>div{text-align:center;min-width:140px}
.sg .l{font-size:11px;color:#94a3b8;margin-bottom:2px}
.sg .ln{display:inline-block;width:120px;border-bottom:1.5px solid #64748b;min-height:26px}
.sg .d{font-size:10px;color:#94a3b8;margin-top:14px}
.ft{background:#f8fafc;padding:10px 36px;text-align:center;font-size:10px;color:#94a3b8;border-top:1px solid #e2e8f0;line-height:1.6}
.bp{display:block;width:180px;margin:16px auto 0;padding:10px 0;background:#1e293b;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer}
.bp:hover{background:#334155}
@media print{body{background:#fff;padding:0}.paper{box-shadow:none;border-radius:0}.bp{display:none}.inner{padding:24px 28px 16px}}
`.trim();

  res.send('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>送货单 - '+order.orderNo+'</title><style>'+style+'</style></head><body>'
    +'<div class="paper"><div class="inner">'
    +'<div class="top"><div class="tl"><div class="sn">'+storeName+'</div><div class="si">'+(s.storeAddress||'')+' | 电话：'+(s.storePhone||'')+'</div></div><div class="tr"><div class="tt">送货单</div><div class="tn">'+order.orderNo+'</div></div></div>'
    +'<div class="g"><div><span class="k">客户姓名</span><span class="v">'+order.customerName+'</span></div><div><span class="k">联系电话</span><span class="v">'+(d.phone||order.customerPhone)+'</span></div><div style="grid-column:1/-1"><span class="k">送货地址</span><span class="v">'+(d.address||'—')+'</span></div><div><span class="k">送货师傅</span><span class="v">'+(d.technician||'—')+'</span></div><div><span class="k">送货时间</span><span class="v">'+(d.time?new Date(d.time).toLocaleString('zh-CN'):'—')+'</span></div></div>'
    +(goodsHtml ? '<div class="st">货物清单</div><table class="tb"><thead><tr><th style="width:10%">序号</th><th>货物名称</th><th style="width:12%">数量</th><th style="width:18%">价格</th><th style="width:20%">备注</th></tr></thead><tbody>'+goodsHtml+'</tbody></table>' : '')
    +(d.note ? '<div class="st">备注</div><div class="nb">'+d.note+'</div>' : '')
    +'<div class="sg"><div><div class="l">客户签字</div><div class="ln"></div><div class="d">日期：'+printDate+'</div></div><div><div class="l">送货人签字</div><div class="ln"></div><div class="d">日期：'+printDate+'</div></div><div><div class="l">店铺章</div><div class="ln"></div><div class="d">日期：'+printDate+'</div></div></div>'
    +'</div></div>'
    +'<div class="ft">'+storeName+' | '+(s.storeAddress||'')+' | 电话：'+(s.storePhone||'')+' | 单号：'+order.orderNo+'<br>感谢您的信任与支持！本单一式两份，客户和店铺各执一份</div>'
    +'<button class="bp no-print" onclick="window.print()">打印送货单</button>'
  +'</body></html>');
});





// ========== 删除工单（移至回收站） ==========
app.get('/order/:id/delete', requirePerm('order:*'), (req, res) => {
  const data = readData();
  const delOrder = data.orders.find(o => o.id === req.params.id) || (data.deliveries||[]).find(o => o.id === req.params.id);
  if (delOrder) {
    moveToTrash('order', delOrder, req.session.user, '订单号:'+(delOrder.orderNo||''));
    const cust = data.customers.find(c => c.phone === delOrder.customerPhone);
    if (cust) {
      cust.orderCount = Math.max(0, (cust.orderCount||0) - 1);
      if (delOrder.totalFee) cust.totalSpent = Math.max(0, (cust.totalSpent||0) - (delOrder.totalFee||0));
    }
  }
  data.orders = data.orders.filter(o => o.id !== req.params.id);
  data.deliveries = (data.deliveries||[]).filter(o => o.id !== req.params.id);
  saveData(data);
  if (delOrder) logAction(req.session.user.name, '删除工单(回收站)', '客户:'+(delOrder.customerName||'')+' 工单号:'+(delOrder.orderNo||''));
  res.redirect('/orders');
});

// ========== 批量删除工单 ==========
app.post('/api/batch-delete', requirePerm('order:*'), (req, res) => {
  const data = readData();
  const { ids } = req.body;
  const before = data.orders.length;
  const removed = data.orders.filter(o => (ids||[]).includes(o.id));
  removed.forEach(function(o){
    moveToTrash('order', o, req.session.user, '批量删除');
    const cust = data.customers.find(c => c.phone === o.customerPhone);
    if (cust) {
      cust.orderCount = Math.max(0, (cust.orderCount||0) - 1);
      if (o.totalFee) cust.totalSpent = Math.max(0, (cust.totalSpent||0) - (o.totalFee||0));
    }
  });
  data.orders = data.orders.filter(o => !(ids||[]).includes(o.id));
  saveData(data);
  logAction(req.session.user.name, '批量删除(回收站)', (before-data.orders.length)+'个工单');
  res.json({message:'已移至回收站 '+(before - data.orders.length)+' 个工单'});
});

// ========== 回收站 ==========
app.get('/trash', requireAdmin, (req, res) => {
  const data = readData();
  const trash = data.trash || [];
  const types = req.query.type;
  const filtered = types ? trash.filter(t => t.type === types) : trash;
  const typeOptions = [...new Set(trash.map(t => t.type))];
  const rows = filtered.sort((a,b) => new Date(b.deletedAt) - new Date(a.deletedAt)).map(t => {
    const info = t.data.orderNo || t.data.name || t.data.customerName || t.data.deviceType || t.id;
    return '<tr class="border-b hover:bg-slate-50"><td class="px-4 py-3"><span class="badge bg-slate-100 text-slate-700 text-xs">'+t.type+'</span></td>'+
      '<td class="px-4 py-3 text-sm">'+sanitize(String(info).slice(0,40))+'</td>'+
      '<td class="px-4 py-3 text-xs text-slate-500">'+t.deletedBy+'</td>'+
      '<td class="px-4 py-3 text-xs text-slate-500">'+new Date(t.deletedAt).toLocaleString('zh-CN')+'</td>'+
      '<td class="px-4 py-3 flex gap-1">'+
      '<button onclick="restoreTrash(\''+t.id+'\')" class="text-xs px-2 py-1 bg-green-100 text-green-700 rounded hover:bg-green-200">恢复</button>'+
      '<button onclick="purgeTrash(\''+t.id+'\')" class="text-xs px-2 py-1 bg-red-100 text-red-700 rounded hover:bg-red-200">彻底删除</button>'+
      '</td></tr>';
  }).join('');
  const typeFilter = '<select onchange="if(this.value)location.href=\'/trash?type=\'+this.value;else location.href=\'/trash\'" class="border rounded-lg px-3 py-2 text-sm"><option value="">全部类型</option>'+typeOptions.map(t => '<option value="'+t+'" '+(t===types?'selected':'')+'>'+t+'</option>').join('')+'</select>';
  res.send(html('回收站', `
    <div class="max-w-6xl mx-auto">
      <div class="flex items-center justify-between mb-6">
        <div><h1 class="page-title">回收站</h1><p class="text-slate-500">共 ${trash.length} 项，仅管理员可操作</p></div>
        <div class="flex gap-2 items-center">
          ${typeFilter}
          <button onclick="if(confirm('确认清空回收站？不可恢复！'))fetch('/api/trash/purge-all',{method:'POST'}).then(r=>r.json()).then(d=>{alert(d.message);location.reload()})" class="px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-500">清空回收站</button>
        </div>
      </div>
      ${rows ? '<div class="bg-white rounded-xl border overflow-hidden"><table class="w-full"><thead><tr class="bg-slate-50 text-xs text-slate-500 uppercase tracking-wider"><th class="px-4 py-3 text-left">类型</th><th class="px-4 py-3 text-left">内容</th><th class="px-4 py-3 text-left">删除者</th><th class="px-4 py-3 text-left">删除时间</th><th class="px-4 py-3 text-left">操作</th></tr></thead><tbody>'+rows+'</tbody></table></div>' : '<div class="text-center py-20 text-slate-400"><p class="text-6xl mb-4">\ud83d\uddd1\ufe0f</p><p>回收站是空的</p></div>'}
    </div>
    <script>
    function restoreTrash(id){if(!confirm('确认恢复此项？'))return;fetch('/api/trash/restore',{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':getCsrfToken()},body:JSON.stringify({id:id})}).then(r=>r.json()).then(d=>{alert(d.message);location.reload()})}
    function purgeTrash(id){if(!confirm('确认永久删除？不可恢复！'))return;fetch('/api/trash/purge',{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':getCsrfToken()},body:JSON.stringify({id:id})}).then(r=>r.json()).then(d=>{alert(d.message);location.reload()})}
    </script>`, req.session.user));
});

// 恢复
app.post('/api/trash/restore', requireAdmin, (req, res) => {
  const data = readData();
  if (!data.trash) return res.json({message:'回收站为空'});
  const idx = data.trash.findIndex(t => t.id === req.body.id);
  if (idx < 0) return res.json({message:'未找到该项'});
  const entry = data.trash[idx];
  const item = entry.data;
  const typeMap = { 'order':'orders', 'delivery':'deliveries', 'technician':'technicians',
    'part':'parts', 'customer':'customers', 'supplier':'suppliers', 'user':'users',
    'bulletin':'bulletins', 'quotation':'quotations', 'purchase':'purchases',
    'store':'stores', 'transfer':'transfers', 'knowledge':'knowledge', 'message':'messages' };
  const key = typeMap[entry.type];
  if (key && data[key]) {
    if (!data[key].find(i => i.id === item.id)) data[key].push(item);
  } else {
    return res.json({message:'未知类型: '+entry.type});
  }
  data.trash.splice(idx, 1);
  saveData(data);
  logAction(req.session.user.name, '恢复', entry.type+' '+entry.id);
  res.json({message:'已恢复'});
});

// 彻底删除单项
app.post('/api/trash/purge', requireAdmin, (req, res) => {
  const data = readData();
  if (!data.trash) return res.json({message:'回收站为空'});
  const idx = data.trash.findIndex(t => t.id === req.body.id);
  if (idx < 0) return res.json({message:'未找到该项'});
  const entry = data.trash.splice(idx, 1)[0];
  saveData(data);
  logAction(req.session.user.name, '永久删除', entry.type+' '+entry.id);
  res.json({message:'已永久删除'});
});

// 清空回收站
app.post('/api/trash/purge-all', requireAdmin, (req, res) => {
  const data = readData();
  const count = (data.trash||[]).length;
  data.trash = [];
  saveData(data);
  logAction(req.session.user.name, '清空回收站', count+' 项');
  res.json({message:'已清空 '+count+' 项'});
});




function getPosPerms(data) {
  const customPerms = data.settings.positionPerms || {};
  const merged = {};
  // 合并默认权限 + 自定义覆盖
  for (const posId of Object.keys(POSITION_PERMS)) {
    merged[posId] = customPerms[posId] || POSITION_PERMS[posId];
    // 确保通配符权限展开以便前端展示
  }
  // 支持新增的自定义职位权限
  for (const posId of Object.keys(customPerms)) {
    if (!merged[posId]) merged[posId] = customPerms[posId];
  }
  return merged;
}

// 所有可用的权限项目（用于权限管理页面展示）
const ALL_PERM_ITEMS = [
  { id: 'order:view', name: '查看工单', group: '工单管理' },
  { id: 'order:create', name: '创建工单', group: '工单管理' },
  { id: 'order:edit', name: '编辑工单', group: '工单管理' },
  { id: 'order:*', name: '工单全部权限', group: '工单管理' },
  { id: 'part:view', name: '查看配件', group: '配件管理' },
  { id: 'part:*', name: '配件全部权限', group: '配件管理' },
  { id: 'customer:view', name: '查看客户', group: '客户管理' },
  { id: 'customer:*', name: '客户全部权限', group: '客户管理' },
  { id: 'finance:view', name: '查看财务', group: '财务管理' },
  { id: 'finance:export', name: '导出财务', group: '财务管理' },
  { id: 'purchase:*', name: '采购全部权限', group: '采购管理' },
  { id: 'transfer:*', name: '调货全部权限', group: '仓储物流' },
  { id: 'knowledge:view', name: '查看知识库', group: '知识管理' },
  { id: 'knowledge:*', name: '知识库全部权限', group: '知识管理' },
  { id: 'attendance:*', name: '考勤管理', group: '人事管理' },
  { id: 'message:*', name: '内部通讯', group: '人事管理' },
  { id: 'report:view', name: '查看报表', group: '数据分析' },
  { id: 'settings:view', name: '系统设置查看', group: '系统管理' },
  { id: 'user:view', name: '用户与师傅管理', group: '系统管理' },
  { id: 'sale:*', name: '销售管理', group: '业务管理' },
  { id: 'sale:view', name: '查看销售', group: '业务管理' },
  { id: 'sale:create', name: '创建销售', group: '业务管理' },
  { id: 'member:*', name: '会员全部权限', group: '会员管理' },
  { id: 'member:view', name: '查看会员', group: '会员管理' },
  { id: 'coupon:*', name: '优惠券管理', group: '营销推广' },
  { id: 'followup:*', name: '回访管理', group: '客户服务' },
  { id: 'dashboard:*', name: '数据大屏', group: '数据分析' },
  { id: 'import:*', name: '批量导入', group: '系统管理' },
  { id: 'coupon:view', name: '查看优惠券', group: '营销推广' },
  { id: 'barcode:*', name: '条码打印', group: '配件管理' }
];

// ========== 职位权限管理页面 ==========
app.get('/positions', requireAdmin, (req, res) => {
  const data = readData();
  const effectivePerms = getPosPerms(data);

  const groupColors = {
    '工单管理': { bg: 'bg-amber-50', dot: '#f59e0b' },
    '配件管理': { bg: 'bg-pink-50', dot: '#ec4899' },
    '客户管理': { bg: 'bg-orange-50', dot: '#f97316' },
    '财务管理': { bg: 'bg-emerald-50', dot: '#059669' },
    '采购管理': { bg: 'bg-purple-50', dot: '#8b5cf6' },
    '仓储物流': { bg: 'bg-cyan-50', dot: '#06b6d4' },
    '知识管理': { bg: 'bg-teal-50', dot: '#14b8a6' },
    '人事管理': { bg: 'bg-green-50', dot: '#22c55e' },
    '数据分析': { bg: 'bg-green-50', dot: '#16a34a' },
    '系统管理': { bg: 'bg-slate-50', dot: '#64748b' },
    '会员管理': { bg: 'bg-yellow-50', dot: '#eab308' },
    '营销推广': { bg: 'bg-rose-50', dot: '#f43f5e' },
    '客户服务': { bg: 'bg-sky-50', dot: '#0ea5e9' },
    '业务管理': { bg: 'bg-violet-50', dot: '#8b5cf6' }
  };

  // 分组展示权限
  const groups = {};
  ALL_PERM_ITEMS.forEach(item => {
    if (!groups[item.group]) groups[item.group] = [];
    groups[item.group].push(item);
  });

  // 构建职位卡片
  const posCards = POSITIONS.map(pos => {
    const perms = effectivePerms[pos.id] || [];
    const hasWildcard = (perm) => perms.some(p => p === perm || (p.endsWith(':*') && perm.startsWith(p.slice(0, -2))));
    const permCells = ALL_PERM_ITEMS.map(item => {
      const checked = hasWildcard(item.id);
      return `<label class="flex items-center gap-1.5 px-1 py-0.5 rounded cursor-pointer hover:bg-white/60 transition-colors ${checked ? 'text-slate-800' : 'text-slate-300'}"><input type="checkbox" name="perm_${pos.id}[]" value="${item.id}" ${checked?'checked':''} class="w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500/30 cursor-pointer" onchange="this.parentElement.className=this.checked?'flex items-center gap-1.5 px-1 py-0.5 rounded cursor-pointer hover:bg-white/60 transition-colors text-slate-800':'flex items-center gap-1.5 px-1 py-0.5 rounded cursor-pointer hover:bg-white/60 transition-colors text-slate-300'"><span class="text-xs">${item.name}</span></label>`;
    }).join('');
    return `<div class="bg-white rounded-xl border overflow-hidden mb-4" data-pos="${pos.id}">
      <div class="px-5 py-3 flex items-center justify-between border-b bg-slate-50/50">
        <div class="flex items-center gap-3">
          <span class="px-2.5 py-1 rounded-full text-xs font-medium ${pos.color}">${pos.name}</span>
          <span class="text-xs text-slate-400">级别 ${pos.level}</span>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" onclick="toggleExpand('${pos.id}')" class="text-xs text-blue-600 hover:text-blue-500 font-medium" id="btn_${pos.id}">展开配置</button>
          <span class="text-xs text-slate-400">${perms.length} 项权限</span>
        </div>
      </div>
      <div id="detail_${pos.id}" class="hidden p-5">
        <form id="form_${pos.id}" onsubmit="savePerms(event,'${pos.id}')">
          ${Object.entries(groups).map(([gName, items]) => {
            const gc = groupColors[gName] || { bg: 'bg-slate-50', dot: '#94a3b8' };
            const allChecked = items.every(item => hasWildcard(item.id));
            const grpPermCells = items.map(item => {
              const checked = hasWildcard(item.id);
              return `<label class="flex items-center gap-1.5 px-1 py-0.5 rounded cursor-pointer hover:bg-white/60 transition-colors ${checked ? 'text-slate-800' : 'text-slate-300'}"><input type="checkbox" name="perm_${pos.id}[]" value="${item.id}" ${checked?'checked':''} class="w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500/30 cursor-pointer" onchange="this.parentElement.className=this.checked?'flex items-center gap-1.5 px-1 py-0.5 rounded cursor-pointer hover:bg-white/60 transition-colors text-slate-800':'flex items-center gap-1.5 px-1 py-0.5 rounded cursor-pointer hover:bg-white/60 transition-colors text-slate-300'"><span class="text-xs">${item.name}</span></label>`;
            }).join('');
            return `<div class="mb-4">
              <div class="flex items-center gap-2 mb-2 px-1">
                <div class="w-1 h-4 rounded-full" style="background:${gc.dot}"></div>
                <span class="text-xs font-semibold text-slate-500 tracking-wider">${gName}</span>
                <label class="ml-auto flex items-center gap-1 text-xs text-slate-400 cursor-pointer hover:text-slate-600"><input type="checkbox" class="w-3 h-3 rounded border-slate-300 text-blue-600" ${allChecked?'checked':''} onchange="toggleGroup(event,'${pos.id}','${gName}')"> 全选</label>
              </div>
              <div class="flex flex-wrap gap-1">${grpPermCells}</div>
            </div>`;
          }).join('')}
          <div class="flex gap-2 pt-3 border-t mt-2">
            <button type="submit" class="px-4 py-1.5 bg-blue-600 text-white text-xs rounded-lg hover:bg-blue-500 font-medium">保存权限</button>
            <button type="button" onclick="toggleExpand('${pos.id}')" class="px-4 py-1.5 border text-xs rounded-lg text-slate-600 hover:bg-slate-50">收起</button>
            <span id="msg_${pos.id}" class="text-xs text-green-600 ml-2 hidden">已保存</span>
          </div>
        </form>
      </div>
    </div>`;
  }).join('');

  const msg = req.query.msg ? `<div class="mb-4 px-4 py-3 rounded-lg text-sm bg-green-50 border border-green-200 text-green-700">${sanitize(req.query.msg)}</div>` : '';

  res.send(html('职位与权限管理', `
  <div class="max-w-5xl mx-auto">
    <div class="flex items-center justify-between mb-6">
      <div><h1 class="page-title">职位与权限管理</h1><p class="page-sub">自定义每个职位的操作权限，管理员拥有全部权限</p></div>
    </div>
    ${msg}
    <div class="mb-4 flex items-center gap-2 text-xs text-slate-500 bg-blue-50 border border-blue-100 rounded-lg px-4 py-3">
      <svg class="w-4 h-4 text-blue-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
      <span>修改权限后点击"保存权限"立即生效。管理员角色不受职位权限限制，拥有全部操作权限。</span>
    </div>
    <div class="space-y-3">${posCards}</div>
  </div>
  <script>
  function toggleExpand(id){
    var detail = document.getElementById('detail_'+id);
    var btn = document.getElementById('btn_'+id);
    if(detail.classList.contains('hidden')){
      detail.classList.remove('hidden');
      btn.textContent = '收起配置';
    } else {
      detail.classList.add('hidden');
      btn.textContent = '展开配置';
    }
  }
  function toggleGroup(e, posId, groupName){
    var checked = e.target.checked;
    var form = document.getElementById('form_'+posId);
    var checkboxes = form.querySelectorAll('input[type="checkbox"][name="perm_'+posId+'[]"]');
    // 按组切换
    var groupLabels = {${Object.entries(groups).map(([gName, items]) => `'${gName}':[${items.map(i => `'${i.id}'`).join(',')}]`).join(',')}};
    var targetIds = groupLabels[groupName] || [];
    checkboxes.forEach(function(cb){
      if(targetIds.indexOf(cb.value) !== -1){
        cb.checked = checked;
        cb.onchange();
      }
    });
  }
  function savePerms(e, posId){
    e.preventDefault();
    var form = document.getElementById('form_'+posId);
    var checkboxes = form.querySelectorAll('input[type="checkbox"][name="perm_'+posId+'[]"]:checked');
    var perms = [];
    checkboxes.forEach(function(cb){ perms.push(cb.value); });
    var msg = document.getElementById('msg_'+posId);
    msg.classList.remove('hidden');
    msg.textContent = '保存中...';
    msg.className = 'text-xs text-blue-600 ml-2';
    fetch('/api/positions/save-perms', {
      method:'POST',
      headers:{'Content-Type':'application/json','x-csrf-token':getCsrfToken()},
      body: JSON.stringify({positionId: posId, permissions: perms})
    }).then(function(r){return r.json()}).then(function(d){
      if(d.ok){
        msg.textContent = '✓ 已保存';
        msg.className = 'text-xs text-green-600 ml-2';
        setTimeout(function(){msg.classList.add('hidden')}, 2000);
      } else {
        msg.textContent = '保存失败: '+d.error;
        msg.className = 'text-xs text-red-600 ml-2';
      }
    }).catch(function(){
      msg.textContent = '网络错误';
      msg.className = 'text-xs text-red-600 ml-2';
    });
  }
  </script>`, req.session.user));
});

// ========== API: 保存职位权限 ==========
app.post('/api/positions/save-perms', requireAdmin, (req, res) => {
  const data = readData();
  const { positionId, permissions } = req.body;
  if (!positionId || !Array.isArray(permissions)) return res.json({ok:false, error:'参数错误'});
  if (!data.settings.positionPerms) data.settings.positionPerms = {};
  data.settings.positionPerms[positionId] = permissions;
  saveData(data);
  logAction(req.session.user.name, '更新职位权限', positionId+' '+permissions.length+'项');
  res.json({ok:true});
});

// ========== API: 重置职位权限为默认 ==========
app.post('/api/positions/reset-perms', requireAdmin, (req, res) => {
  const data = readData();
  const { positionId } = req.body;
  if (!positionId) return res.json({ok:false, error:'参数错误'});
  if (data.settings.positionPerms) {
    delete data.settings.positionPerms[positionId];
    saveData(data);
  }
  logAction(req.session.user.name, '重置职位权限', positionId);
  res.json({ok:true});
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
          <p class="text-sm text-slate-400 mt-0.5">${order.orderNo} · ${new Date(order.createdAt).toLocaleString('zh-CN')}</p>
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
            <div class="flex items-center gap-2"><span class="text-slate-400 w-16">时间</span><span class="font-medium text-slate-700">${d.time?new Date(d.time).toLocaleString('zh-CN'):'<span class="text-slate-400">待定</span>'}</span></div>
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
        var lines = d.items.split('\\n').filter(function(l){return l.trim()});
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



// ========== 师傅管理 ==========// ========== 师傅管理 ==========// ========== 师傅管理 ==========
app.get('/technicians', requireAuth, (req, res) => {
  const data = readData();
  const cards = data.technicians.map(t => {
    const stats = data.orders.filter(o => o.technician === t.name);
    const completed = stats.filter(o => o.status === '已完成');
    const rated = stats.filter(o => o.rating > 0);
    const avgR = rated.length ? (rated.reduce((s,o) => s + o.rating, 0)/rated.length).toFixed(1) : 0;
    const totalRevenue = completed.reduce((s,o) => s + (o.totalFee||0), 0);
    const totalParts = completed.reduce((s,o) => s + (o.partsCost||0), 0);
    const totalLabor = completed.reduce((s,o) => s + (o.laborFee||0), 0);
    const avgFee = completed.length ? (totalRevenue / completed.length).toFixed(2) : 0;
    const commissionRate = (data.settings.commissionRate || 30) / 100;
    const totalCommission = (totalLabor * commissionRate).toFixed(2);
    return `<div class="bg-white rounded-xl border p-5 card" id="tech-${t.id}">
      <div class="flex justify-between items-start mb-3">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center"><span class="text-blue-600 font-bold">${t.name[0]}</span></div>
          <div><h3 class="font-semibold tech-name">${t.name}</h3><p class="text-xs text-slate-400 tech-phone">${t.phone||'无电话'}</p></div>
        </div>
        <div class="flex gap-2">
          <button onclick="editTech('${t.id}')" class="text-blue-500 hover:text-blue-600 transition"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg></button>
          <a href="/technician/${t.id}/delete" class="text-red-400 hover:text-red-500" onclick="return confirm('确认删除？')"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg></a>
        </div>
      </div>
      <div class="flex flex-wrap gap-1 mb-3 tech-skills">${(t.skills||'').split(/[,，]/).filter(Boolean).map(s => '<span class="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">'+s.trim()+'</span>').join('')}</div>
      <div class="flex gap-4 text-xs text-slate-500 pt-3 border-t"> <span>总工单: <b>${stats.length}</b></span><span>已完成: <b class="text-green-600">${completed.length}</b></span><span>平均评分: <b class="text-yellow-600">${avgR}</b></span></div>
      <div class="flex gap-3 text-xs pt-2 border-t border-dashed mt-2">
        <span class="text-emerald-600">总收入: <b>¥${totalRevenue.toFixed(2)}</b></span>
        <span class="text-slate-400">|</span>
        <span class="text-blue-500">配件费: <b>¥${totalParts.toFixed(2)}</b></span>
        <span class="text-slate-400">|</span>
        <span class="text-orange-500">人工费: <b>¥${totalLabor.toFixed(2)}</b></span>
        <span class="text-slate-400">|</span>
        <span class="text-slate-500">均单: <b>¥${avgFee}</b></span>
      </div>
      <div class="flex gap-3 text-xs pt-2 border-t border-dashed mt-2 text-purple-600">
        <span>提成比例: <b>${(commissionRate*100).toFixed(0)}%</b></span>
        <span class="text-slate-400">|</span>
        <span>提成金额: <b>¥${totalCommission}</b></span>
        <span class="text-slate-400">|</span>
        <span>已完工单: <b>${completed.length}</b></span>
      </div>
      <!-- 编辑表单（隐藏） -->
      <div id="editForm-${t.id}" class="hidden mt-3 pt-3 border-t border-dashed">
        <form method="POST" action="/technician/${t.id}/update" class="space-y-2">
          <div class="grid grid-cols-2 gap-2">
            <div><input type="text" name="name" value="${t.name}" required class="border rounded px-2 py-1.5 text-sm w-full"></div>
            <div><input type="text" name="phone" value="${t.phone||''}" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="电话"></div>
            <div class="col-span-2"><input type="text" name="skills" value="${t.skills||''}" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="技能标签"></div>
            <div class="col-span-2"><input type="password" name="password" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="新密码（留空不修改）"></div>
          </div>
          <div class="flex gap-2 justify-end">
            <button type="button" onclick="cancelEdit('${t.id}')" class="px-3 py-1 border rounded text-xs text-slate-600 hover:bg-slate-50">取消</button>
            <button type="submit" class="px-3 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-500">保存</button>
          </div>
        </form>
      </div>
    </div>`;
  }).join('') || '<div class="col-span-full text-center py-12 text-slate-400 bg-white rounded-xl border">暂无师傅信息</div>';

  res.send(html('师傅管理', `
  <div class="max-w-5xl mx-auto">
    <div class="flex items-center justify-between mb-6"><div><h1 class="text-2xl font-bold">师傅管理</h1><p class="text-sm text-slate-500">共 ${data.technicians.length} 位师傅</p></div><div><a href="/api/export/technicians" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm">导出 Excel</a></div></div>
    <div class="bg-white rounded-xl border p-6 mb-6">
      <h2 class="font-semibold mb-4">添加师傅</h2>
      <form method="POST" action="/technician/add" class="flex gap-3 items-end flex-wrap">
        <div><label class="block text-xs text-slate-500 mb-1">姓名 *</label><input type="text" name="name" required class="border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-xs text-slate-500 mb-1">电话</label><input type="text" name="phone" class="border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-xs text-slate-500 mb-1">登录密码</label><input type="password" name="password" class="border rounded-lg px-3 py-2 text-sm" placeholder="留空则不能登录"></div>
        <div><label class="block text-xs text-slate-500 mb-1">技能标签</label><input type="text" name="skills" placeholder="电脑维修,打印机维修" class="border rounded-lg px-3 py-2 text-sm" style="min-width:200px"></div>
        <button type="submit" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">添加</button>
      </form>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">${cards}</div>
  </div>
  <script>
  function editTech(id){
    document.getElementById('editForm-'+id).classList.remove('hidden');
  }
  function cancelEdit(id){
    document.getElementById('editForm-'+id).classList.add('hidden');
  }
  </script>`, req.session.user));
});

app.post('/technician/add', requirePerm('user:view'), (req, res) => {
  const data = readData();
  data.technicians.push({ id:Date.now().toString(), name:req.body.name, phone:req.body.phone||'', password: req.body.password ? bcrypt.hashSync(req.body.password, 10) : '', skills:req.body.skills||'', createdAt:new Date().toISOString(), status:'active' });
  saveData(data);
  logAction(req.session.user.name, '添加师傅', req.body.name);
  res.redirect('/technicians');
});

app.get('/technician/:id/delete', requirePerm('user:view'), (req, res) => {
  const data = readData();
  const delTech = data.technicians.find(t => t.id === req.params.id);
  if (delTech) moveToTrash("technician", delTech, req.session.user);
    if (delTech) moveToTrash("technician", delTech, req.session.user);
  if (!delTech) return res.redirect('/technicians');
  data.technicians = data.technicians.filter(t => t.id !== req.params.id);
  saveData(data);
  logAction(req.session.user.name, '删除师傅', delTech.name);
  res.redirect('/technicians');
});

app.post('/technician/:id/update', requirePerm('user:view'), (req, res) => {
  const data = readData();
  const t = data.technicians.find(x => x.id === req.params.id);
  if (!t) return res.redirect('/technicians');
  t.name = req.body.name || t.name;
  t.phone = req.body.phone || '';
  t.skills = req.body.skills || '';
  if (req.body.password && req.body.password.trim()) {
    t.password = bcrypt.hashSync(req.body.password.trim(), 10);
  }
  saveData(data);
  logAction(req.session.user.name, '编辑师傅', t.name);
  res.redirect('/technicians');
});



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
    return `<tr class="border-b hover:bg-slate-50"><td class="px-4 py-3 text-xs text-slate-500">${new Date(l.time).toLocaleString('zh-CN')}</td><td class="px-4 py-3"><span class="px-2 py-0.5 rounded text-xs font-medium ${c} bg-${l.type==='in'?'green':'red'}-100">${label}</span></td><td class="px-4 py-3 font-mono">${l.quantity}</td><td class="px-4 py-3 font-mono">${l.balance}</td><td class="px-4 py-3 text-xs text-slate-500">${l.operator}</td><td class="px-4 py-3 text-xs text-slate-400">${l.remark||'-'}</td></tr>`;
  }).join('') || '<tr><td colspan="6" class="px-4 py-8 text-center text-slate-400">暂无流水记录</td></tr>';

  res.send(html('配件流水 - '+part.name, `
  <div class="max-w-5xl mx-auto">
    <div class="flex items-center gap-3 mb-6"><a href="/parts" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">${part.name}</h1><p class="text-slate-500 text-sm">当前库存: <span class="font-mono font-bold ${part.quantity<=0?'text-red-600':'text-green-600'}">${part.quantity}</span> · 品牌: ${part.brand||'-'} · 规格: ${part.spec||'-'} · 供应商: ${part.supplier||'-'}</p></div></div>
    <div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-3">时间</th><th class="px-4 py-3">类型</th><th class="px-4 py-3">数量</th><th class="px-4 py-3">结余</th><th class="px-4 py-3">操作人</th><th class="px-4 py-3">备注</th></tr></thead><tbody>${logs}</tbody></table></div>
  </div>`, req.session.user));
});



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
    <div class="grid grid-cols-3 gap-2 text-xs text-slate-500 pt-3 border-t"><div class="text-center"><div class="font-bold text-slate-700">${realCount}</div><div>总单数</div></div><div class="text-center"><div class="font-bold text-green-600">¥${realSpent.toFixed(0)}</div><div>消费总额</div></div><div class="text-center"><div class="font-bold text-slate-700">${c.lastVisit?new Date(c.lastVisit).toLocaleDateString('zh-CN'):'-'}</div><div>最近到店</div></div></div>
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
  const rows = orders.map(o => `<tr class="border-b hover:bg-slate-50"><td class="px-4 py-3 font-mono text-xs">${o.orderNo}</td><td class="px-4 py-3">${o.repairType||'-'}</td><td class="px-4 py-3 text-xs text-slate-500">${(o.partsList||[]).map(p=>p.name).join(',')||'-'}</td><td class="px-4 py-3 font-medium">¥${(o.totalFee||0).toFixed(2)}</td><td class="px-4 py-3"><span class="badge ${sm[o.status]||''}">${o.status}</span></td><td class="px-4 py-3 text-xs text-slate-500">${new Date(o.createdAt).toLocaleDateString('zh-CN')}</td><td class="px-4 py-3"><a href="/order/${o.id}" class="text-blue-600 text-xs">详情</a></td></tr>`).join('');
  const delRows = delOrders.map(o => `<tr class="border-b hover:bg-slate-50 bg-blue-50/30"><td class="px-4 py-3 font-mono text-xs text-blue-600">${o.orderNo}</td><td class="px-4 py-3 text-blue-600">送货单</td><td class="px-4 py-3 text-xs text-slate-500">${o.delivery?o.delivery.items||'-':'-'}</td><td class="px-4 py-3 font-medium">-</td><td class="px-4 py-3"><span class="badge ${o.delivery&&o.delivery.status==='completed'?'bg-green-100 text-green-700':o.delivery&&o.delivery.status==='shipped'?'bg-blue-100 text-blue-700':'bg-orange-100 text-orange-700'}">${o.delivery?{'pending':'待送货','shipped':'送货中','completed':'已送达'}[o.delivery.status]||'待送货':'待送货'}</span></td><td class="px-4 py-3 text-xs text-slate-500">${new Date(o.createdAt).toLocaleDateString('zh-CN')}</td><td class="px-4 py-3"><a href="/delivery/${o.id}" class="text-blue-600 text-xs">详情</a></td></tr>`).join('');
  const quoteRows = quoteOrders.map(q => `<tr class="border-b hover:bg-slate-50 bg-purple-50/30"><td class="px-4 py-3 font-mono text-xs text-purple-600">${q.quotationNo}</td><td class="px-4 py-3 text-purple-600">报价单</td><td class="px-4 py-3 text-xs text-slate-500">${q.title||'-'}</td><td class="px-4 py-3 font-medium">¥${((q.items||[]).reduce((s,i)=>s+(i.price||0)*(i.qty||1),0)*(1-((q.discount&&q.discount.value||0)/100))*(1+(q.taxRate||0)/100)).toFixed(2)}</td><td class="px-4 py-3"><span class="badge ${qsStatus[q.status]||'bg-slate-100 text-slate-600'}">${{draft:'草稿',sent:'已发送',confirmed:'已确认',expired:'已过期'}[q.status]||q.status}</span></td><td class="px-4 py-3 text-xs text-slate-500">${new Date(q.createdAt).toLocaleDateString('zh-CN')}</td><td class="px-4 py-3"><a href="/quotation/${q.id}" class="text-purple-600 text-xs">详情</a></td></tr>`).join('');
  const allRows = (rows + quoteRows + delRows) || '<tr><td colspan="7" class="px-4 py-8 text-center text-slate-400">暂无记录</td></tr>';

  res.send(html('客户详情', `
  <div class="max-w-5xl mx-auto">
    <div class="flex items-center gap-3 mb-6">
      <a href="/customers" class="text-slate-400 hover:text-slate-600">&larr;</a>
      <div class="flex-1"><h1 class="text-2xl font-bold">${c.name}</h1><p class="text-slate-500 text-sm">客户详情与维修记录</p></div>
      ${req.session.user.role === 'admin' ? `<button onclick="showEditCust()" class="px-3 py-1.5 bg-slate-600 hover:bg-slate-500 text-white text-xs rounded-lg transition mr-2">编辑</button><form method="POST" action="/customer/${c.id}/delete" onsubmit="return confirm('确认删除客户「${c.name}」？此操作不可恢复！')" class="inline"><button type="submit" class="px-3 py-1.5 bg-red-500 hover:bg-red-600 text-white text-xs rounded-lg transition">删除客户</button></form>` : ''}
    </div>
    <div class="bg-white rounded-xl border p-6 mb-6"><div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm"><div><span class="text-slate-500">姓名:</span> ${c.name}</div><div><span class="text-slate-500">电话:</span> ${c.phone}</div><div><span class="text-slate-500">设备类型:</span> ${c.deviceType||'-'}</div><div><span class="text-slate-500">设备型号:</span> ${c.deviceModel||'-'}</div><div><span class="text-slate-500">工单数:</span> <b>${realCount}</b></div><div><span class="text-slate-500">消费总额:</span> <b class="text-green-600">¥${realSpent.toFixed(2)}</b></div><div><span class="text-slate-500">首次到店:</span> ${c.createdAt?new Date(c.createdAt).toLocaleDateString('zh-CN'):'-'}</div><div><span class="text-slate-500">最近到店:</span> ${c.lastVisit?new Date(c.lastVisit).toLocaleDateString('zh-CN'):'-'}</div></div></div>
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

// ========== 编辑客户 ==========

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

const SALT_ROUNDS = 12; // bcrypt 加密轮数，12轮为当前推荐安全值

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

// 绑定/更新手机号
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

// 编辑用户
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

// 获取可配置的权限（从数据存储加载，fallback到默认）
function getPosPerms(data) {
  const customPerms = data.settings.positionPerms || {};
  const merged = {};
  // 合并默认权限 + 自定义覆盖
  for (const posId of Object.keys(POSITION_PERMS)) {
    merged[posId] = customPerms[posId] || POSITION_PERMS[posId];
    // 确保通配符权限展开以便前端展示
  }
  // 支持新增的自定义职位权限
  for (const posId of Object.keys(customPerms)) {
    if (!merged[posId]) merged[posId] = customPerms[posId];
  }
  return merged;
}

// 所有可用的权限项目（用于权限管理页面展示）




// ========== 系统设置 ==========
app.get('/settings', requireAdmin, (req, res) => {
  const data = readData();
  const s = data.settings;
  res.send(html('系统设置', `
  <div class="max-w-3xl mx-auto">
    <div class="mb-6"><h1 class="text-2xl font-bold">系统设置</h1></div>
    <form method="POST" action="/settings" class="space-y-6">
      <div class="bg-white rounded-xl border p-6">
        <h2 class="font-semibold mb-4">店铺信息</h2>
        <div class="grid grid-cols-2 gap-4">
          <div><label class="block text-sm font-medium mb-1">店铺名称</label><input type="text" name="storeName" value="${s.storeName}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div><label class="block text-sm font-medium mb-1">联系电话</label><input type="text" name="storePhone" value="${s.storePhone}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div class="col-span-2"><label class="block text-sm font-medium mb-1">地址</label><input type="text" name="storeAddress" value="${s.storeAddress}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div><label class="block text-sm font-medium mb-1">SLA 阈值(小时)</label><input type="number" name="slaHours" value="${s.slaHours||24}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div><label class="block text-sm font-medium mb-1">积分比例(¥/积分)</label><input type="number" name="pointsRate" value="${s.pointsRate||1}" min="1" class="w-full border rounded-lg px-3 py-2 text-sm"><p class="text-xs text-slate-400 mt-1">每消费多少元获得1积分，默认1元=1积分</p></div>
          <div><label class="block text-sm font-medium mb-1">银卡门槛(累计消费¥)</label><input type="number" name="mlSilver" value="${(s.memberLevels&&s.memberLevels.silver)||500}" min="0" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div><label class="block text-sm font-medium mb-1">金卡门槛(累计消费¥)</label><input type="number" name="mlGold" value="${(s.memberLevels&&s.memberLevels.gold)||2000}" min="0" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div><label class="block text-sm font-medium mb-1">钻石卡门槛(累计消费¥)</label><input type="number" name="mlDiamond" value="${(s.memberLevels&&s.memberLevels.diamond)||5000}" min="0" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div><label class="block text-sm font-medium mb-1">默认保修期(天)</label><input type="number" name="warrantyMonths" value="${s.warrantyMonths||365}" min="0" class="w-full border rounded-lg px-3 py-2 text-sm"><p class="text-xs text-slate-400 mt-1">工单完成时自动设置的保修天数，0表示不自动设置</p></div>
          <div><label class="block text-sm font-medium mb-1">师傅提成比例(%)</label><input type="number" name="commissionRate" value="${s.commissionRate||30}" min="0" max="100" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div><label class="block text-sm font-medium mb-1">报表标题</label><input type="text" name="reportTitle" value="${s.reportTitle}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        </div>
      </div>
      <div class="bg-white rounded-xl border p-6">
        <h2 class="font-semibold mb-4">AI 助手配置</h2>
        <div class="grid grid-cols-2 gap-4">
          <div><label class="block text-sm font-medium mb-1">API Base URL</label><input type="text" name="aiBaseUrl" value="${s.aiBaseUrl}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div><label class="block text-sm font-medium mb-1">模型</label><select name="aiModel" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="deepseek-chat" ${s.aiModel==='deepseek-chat'?'selected':''}>DeepSeek Chat</option><option value="deepseek-reasoner" ${s.aiModel==='deepseek-reasoner'?'selected':''}>DeepSeek Reasoner</option></select></div>
          <div class="col-span-2"><label class="block text-sm font-medium mb-1">API Key</label><input type="password" name="aiApiKey" value="${s.aiApiKey}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        </div>
      </div>
      <div class="bg-white rounded-xl border p-6">
        <h2 class="font-semibold mb-4">微信通知配置</h2>
        <p class="text-xs text-slate-400 mb-3">工单完成时自动发送模板消息通知客户取件（需已认证的微信公众号）</p>
        <div class="grid grid-cols-2 gap-4">
          <div><label class="block text-sm font-medium mb-1">AppID</label><input type="text" name="wechatAppId" value="${s.wechatAppId||''}" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="公众号AppID"></div>
          <div><label class="block text-sm font-medium mb-1">AppSecret</label><input type="password" name="wechatAppSecret" value="${s.wechatAppSecret||''}" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="公众号AppSecret"></div>
          <div><label class="block text-sm font-medium mb-1">模板ID（取件通知）</label><input type="text" name="wechatTemplateId" value="${s.wechatTemplateId||''}" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="模板消息ID"></div>
          <div><label class="block text-sm font-medium mb-1">启用通知</label><select name="wechatEnabled" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="1" ${s.wechatEnabled=='1'?'selected':''}>启用</option><option value="0" ${s.wechatEnabled!='1'?'selected':''}>关闭</option></select></div>
        </div>
      </div>
      <button type="submit" class="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-medium rounded-lg">保存设置</button>
    </form>
    <div class="mt-6 bg-white rounded-xl border p-6">
      <h2 class="font-semibold mb-4">数据维护</h2>
      <div class="space-y-4">
        <div class="flex items-center gap-3"><a href="/api/backup" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white text-sm rounded-lg transition inline-flex items-center gap-1.5"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>下载备份</a><span class="text-xs text-slate-400">备份文件包含所有工单、客户、配件、设置数据</span></div>
        <div class="flex items-center gap-3"><span class="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-50 text-blue-700 text-sm rounded-lg"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>自动备份</span><span class="text-xs text-slate-400">每天 8:00 和 20:00 自动备份，保留最近30份</span></div>
        <div class="border-t border-slate-100 pt-4">
          <button onclick="confirmInit()" class="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-sm rounded-lg transition inline-flex items-center gap-1.5"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>一键初始化</button>
          <span class="text-xs text-red-500 ml-3">清空所有工单、客户、配件、师傅数据！不可恢复！</span>
        </div>
      </div>
    </div>
    <div class="mt-6 bg-white rounded-xl border p-6">
      <h2 class="font-semibold mb-4">远程更新</h2>
      <div id="updatePanel">
        <div class="flex items-center gap-3 mb-2">
          <span class="text-sm text-slate-500">系统版本:</span>
          <span class="font-mono text-sm font-bold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-lg">${APP_VERSION}</span>
        </div>
        <div class="flex items-center gap-3 mb-3">
          <span class="text-sm text-slate-500">Git 提交:</span>
          <span id="versionHash" class="font-mono text-sm bg-slate-100 px-2 py-0.5 rounded">加载中...</span>
          <span id="versionDate" class="text-xs text-slate-400"></span>
        </div>
        <div class="flex items-center gap-3">
          <button onclick="checkUpd()" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded-lg inline-flex items-center gap-1.5"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>检查更新</button>
          <button onclick="doUpd()" id="updBtn" style="display:none" class="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm rounded-lg inline-flex items-center gap-1.5"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>立即更新</button>
          <span id="updSt" class="text-sm"></span>
        </div>
        <div id="updLog" class="mt-3 text-xs text-slate-400 space-y-1"></div>
      </div>
    </div>
    <script>
    function logUpd(m,t){var e=document.getElementById('updLog');var d=document.createElement('div');d.textContent='> '+m;if(t==='ok')d.style.color='#059669';else if(t==='err')d.style.color='#dc2626';e.appendChild(d)}
    function checkUpd(){var b=event.target;var o=b.innerHTML;b.disabled=true;b.textContent='检查中...';fetch('/api/check-update').then(function(r){return r.json()}).then(function(d){document.getElementById('versionHash').textContent=d.hash||'?';document.getElementById('versionDate').textContent=d.date||'-';if(d.ok&&d.hasUpdate){document.getElementById('updBtn').style.display='inline-flex';document.getElementById('updSt').innerHTML='<span class="text-emerald-600 font-medium">发现新版本（落后 '+d.behind+' 个提交）</span>'}else if(d.ok){document.getElementById('updBtn').style.display='none';document.getElementById('updSt').innerHTML='<span class="text-slate-400">已是最新版本</span>'}else{document.getElementById('updBtn').style.display='none';document.getElementById('updSt').innerHTML='<span class="text-amber-600">'+d.message+'</span>'}}).catch(function(){document.getElementById('updSt').innerHTML='<span class="text-red-600">网络错误</span>'}).finally(function(){b.disabled=false;b.innerHTML=o})}
    function doUpd(){if(!confirm('确认要更新系统？')) return;var b=document.getElementById('updBtn');b.disabled=true;b.textContent='更新中...';document.getElementById('updSt').innerHTML='<span class="text-amber-600">正在更新...</span>';logUpd('正在拉取代码...');fetch('/api/do-update',{method:'POST'}).then(function(r){return r.json()}).then(function(d){if(d.ok){document.getElementById('updSt').innerHTML='<span class="text-emerald-600 font-medium">'+d.message+'</span>';logUpd(d.message,'ok');if(d.reload){logUpd('等待服务器重启...');var t=0;var iv=setInterval(function(){t++;fetch('/api/check-update').then(function(r){if(r.ok||r.status===403){clearInterval(iv);location.reload()}}).catch(function(){logUpd('重启中 '+(t)+'s')})},1000)}else{setTimeout(function(){checkUpd()},1000)}}else{document.getElementById('updSt').innerHTML='<span class="text-red-600">'+d.error+'</span>';logUpd(d.error,'err');b.disabled=false;b.textContent='重试'}}).catch(function(){document.getElementById('updSt').innerHTML='<span class="text-red-600">网络错误</span>';logUpd('网络请求失败','err');b.disabled=false;b.textContent='重试'})}
    document.addEventListener('DOMContentLoaded',function(){fetch('/api/check-update').then(function(r){return r.json()}).then(function(d){if(d.ok){document.getElementById('versionHash').textContent=d.hash||'?';document.getElementById('versionDate').textContent=d.date||'-';if(d.hasUpdate){document.getElementById('updBtn').style.display='inline-flex';document.getElementById('updSt').innerHTML='<span class="text-emerald-600 font-medium">可更新</span>'}}}).catch(function(){})});
    function confirmInit() {
      if(!confirm('⚠️ 确认要初始化所有数据？\\n\\n此操作将清空所有工单、客户、配件、师傅数据！\\n保留管理员账号和系统设置，不可恢复！')) return;
      if(!confirm('⚠️ 再次确认：\\n所有业务数据将被永久删除，建议先下载备份。\\n确定要继续吗？')) return;
      var btn=event.target; btn.textContent='初始化中...'; btn.disabled=true;
      fetch('/api/init-data',{method:'POST'}).then(function(r){return r.json()}).then(function(d){
        if(d.ok){alert(d.msg);location.reload()}
        else alert('失败:'+d.msg);
      }).catch(function(e){alert('请求失败:'+e.message)}).finally(function(){btn.textContent='一键初始化';btn.disabled=false});
    }
    </script>
  </div>`, req.session.user));
});

app.post('/settings', requireAdmin, (req, res) => {
  const data = readData();
  const allowed = ['storeName','storePhone','storeAddress','storeHours','slaHours','warrantyMonths','commissionRate','reportTitle','aiApiKey','aiModel','aiBaseUrl','bulletin','wechatAppId','wechatAppSecret','wechatTemplateId','wechatEnabled','pointsRate'];
  Object.keys(req.body).forEach(k => {
    if (allowed.includes(k)) data.settings[k] = req.body[k];
  });
  // 会员等级阈值
  data.settings.memberLevels = {
    bronze: 0,
    silver: parseFloat(req.body.mlSilver) || 500,
    gold: parseFloat(req.body.mlGold) || 2000,
    diamond: parseFloat(req.body.mlDiamond) || 5000
  };
  saveData(data);
  logAction(req.session.user.name, '修改设置', '系统设置已更新');
  res.redirect('/settings');
});



// ========== 数据备份 ==========
app.get('/api/backup', requireAdmin, (req, res) => {
  const data = readData();
  const backup = JSON.stringify(data, null, 2);
  const filename = 'jinxiyue_backup_' + new Date().toISOString().slice(0,10) + '.json';
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename=' + filename);
  logAction(req.session.user.name, '下载备份', '数据备份已下载');
  res.send(backup);
});



// ========== 一键初始化（保留管理员账号和设置） ==========
app.post('/api/init-data', requireAdmin, (req, res) => {
  try {
    const data = readData();
    // 保留管理员用户和设置
    const adminUser = data.users.find(u => u.role === 'admin') || { id: 'admin', username: 'admin', password: data.users[0]?.password || require('bcryptjs').hashSync('admin123', 12), role: 'admin', name: '管理员' };
    const settings = data.settings || {};
    const bulletins = data.bulletins || [];
    const newData = {
      users: [adminUser],
      orders: [],
      deliveries: [],
      technicians: [],
      parts: [],
      customers: [],
      settings,
      bulletins,
      activityLog: [{ user: '系统', action: '数据初始化', detail: '所有工单、客户、配件、师傅数据已清空', time: new Date().toISOString() }]
    };
    saveData(newData);
    logAction(req.session.user.name, '数据初始化', '一键初始化: 清空了所有业务数据');
    res.json({ ok: true, msg: '数据已初始化，所有工单、客户、配件、师傅数据已清空' });
  } catch(e) {
    res.json({ ok: false, msg: '初始化失败: ' + e.message });
  }
});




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
    return `<tr class="border-b border-slate-50 hover:bg-slate-50"><td class="px-4 py-3 font-mono text-xs">${q.quotationNo}</td><td class="px-4 py-3"><div class="font-medium">${q.customerName}</div><div class="text-xs text-slate-400">${q.customerPhone||''}</div></td><td class="px-4 py-3 text-xs text-slate-500">${q.title||'-'}</td><td class="px-4 py-3 font-medium">¥${total.toFixed(2)}</td><td class="px-4 py-3"><span class="badge ${stTag[q.status]||stTag.draft}">${stLabel[q.status]||'草稿'}</span></td><td class="px-4 py-3 text-xs text-slate-500">${new Date(q.createdAt).toLocaleDateString('zh-CN')}</td><td class="px-4 py-3"><a href="/quotation/${q.id}" class="text-blue-600 text-xs hover:underline">查看</a><a href="#" onclick="dupQuotation('${q.id}')" class="text-green-600 text-xs hover:underline ml-2">复用</a><a href="#" onclick="deleteQuotation('${q.id}')" class="text-red-400 hover:text-red-600 text-xs ml-2">删除</a></td></tr>`;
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
  const tl = (q.timeline||[]).map(t=>'<div class="text-xs text-slate-400 px-3 py-1">'+new Date(t.time).toLocaleString('zh-CN')+' '+t.operator+' '+t.action+'</div>').join('');

  res.send(html('报价单 '+q.quotationNo, `
  <div class="max-w-5xl mx-auto">
    <div class="flex items-center justify-between mb-6 no-print">
      <div class="flex items-center gap-3"><a href="/quotations" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-xl font-bold">报价单 ${q.quotationNo}</h1><p class="text-xs text-slate-400">${new Date(q.createdAt).toLocaleString('zh-CN')} · ${q.createdBy}</p></div></div>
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
      <div class="flex justify-between mb-8 text-sm"><div><p class="font-medium text-slate-700">致: ${q.customerName}</p><p class="text-slate-500">${q.customerPhone||''} ${q.customerAddress||''}</p></div><div class="text-right text-slate-500"><p>单号: <span class="text-slate-800">${q.quotationNo}</span></p><p>日期: ${new Date(q.createdAt).toLocaleDateString('zh-CN')}</p><p>有效期至: ${new Date(new Date(q.createdAt).getTime()+(q.validDays||7)*86400000).toLocaleDateString('zh-CN')}</p></div></div>

      <table class="w-full text-sm border-t mb-6"><thead><tr class="bg-slate-50"><th class="px-4 py-3 text-left text-xs font-medium text-slate-500 w-8">#</th><th class="px-4 py-3 text-left text-xs font-medium text-slate-500">项目名称</th><th class="px-4 py-3 text-center text-xs font-medium text-slate-500 w-16">单位</th><th class="px-4 py-3 text-center text-xs font-medium text-slate-500 w-20">数量</th><th class="px-4 py-3 text-right text-xs font-medium text-slate-500 w-28">单价</th><th class="px-4 py-3 text-right text-xs font-medium text-slate-500 w-28">小计</th></tr></thead><tbody>${ir}</tbody></table>

      <div class="flex justify-end mb-6"><div class="w-72 space-y-1 text-sm"><div class="flex justify-between"><span class="text-slate-500">小计:</span><span>¥${sub.toFixed(2)}</span></div>${disc>0?'<div class="flex justify-between text-orange-600"><span>折扣 ('+(q.discount.value)+'%):</span><span>-¥'+disc.toFixed(2)+'</span></div>':''}<div class="border-t pt-1 mt-1"><div class="flex justify-between"><span class="text-slate-500">不含税价:</span><span>¥${taxable.toFixed(2)}</span></div>${(q.taxRate||0)>0?'<div class="flex justify-between text-amber-600"><span>税金 ('+(q.taxRate)+'%):</span><span>¥'+tax.toFixed(2)+'</span></div>':''}</div><div class="flex justify-between text-lg font-bold text-blue-600 border-t-2 pt-2 mt-2"><span>合计:</span><span>¥${total.toFixed(2)}</span></div></div></div>

      ${q.notes?'<div class="mb-4 p-4 bg-slate-50 rounded-lg text-sm"><p class="font-medium text-slate-700 mb-1">备注</p><p class="text-slate-600 whitespace-pre-wrap">'+q.notes+'</p></div>':''}
      ${q.terms?'<div class="mb-6 p-4 bg-blue-50 rounded-lg text-sm"><p class="font-medium text-blue-700 mb-1">条款与条件</p><p class="text-blue-600 whitespace-pre-wrap">'+q.terms+'</p></div>':''}

      <div class="mt-8 pt-6 border-t grid grid-cols-2 text-sm text-slate-500"><div><p class="font-medium text-slate-700">制单人</p><p>${q.createdBy}</p></div><div class="text-right"><p class="font-medium text-slate-700">客户确认签字</p><p>___________________</p></div></div>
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

  res.send('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>'+(q.title||'报价单')+' '+q.quotationNo+'</title><style>body{font-family:\'PingFang SC\',\'Microsoft YaHei\',sans-serif;padding:40px;color:#333;font-size:13px;line-height:1.6}table{width:100%;border-collapse:collapse;margin:20px 0}.hc{text-align:center;margin-bottom:28px}.hc h1{font-size:22px;font-weight:700;margin:0 0 4px}.dv{width:50px;border-bottom:2px solid #2563eb;margin:10px auto}.hc h2{font-size:18px;color:#2563eb;margin:8px 0 0}.if{display:flex;justify-content:space-between;margin:20px 0;font-size:12px}.tt{text-align:right;margin-top:15px;padding-top:10px;border-top:2px solid #2563eb;font-size:13px}.tt .nm{font-size:24px;font-weight:700;color:#2563eb}.ft{display:flex;justify-content:space-between;margin-top:30px;padding-top:15px;border-top:1px dashed #999;font-size:12px;color:#666}@media print{body{padding:20px}button,.np{display:none!important}}</style></head><body><div class="hc"><h1>'+sn+'</h1><p style="color:#888;font-size:12px;margin:2px 0">'+sa+' '+sp+'</p><div class="dv"></div><h2>'+(q.title||'报价单')+'</h2></div><div class="if"><div><b>致:</b> '+q.customerName+'<br>'+(q.customerPhone||'')+'<br>'+(q.customerAddress||'')+'</div><div style="text-align:right"><b>单号:</b> '+q.quotationNo+'<br><b>日期:</b> '+new Date(q.createdAt).toLocaleDateString('zh-CN')+'<br><b>有效期:</b> '+new Date(new Date(q.createdAt).getTime()+(q.validDays||7)*86400000).toLocaleDateString('zh-CN')+'</div></div><table><thead><tr style="background:#f0f2f5"><th style="padding:6px 8px;text-align:left;border-bottom:2px solid #2563eb;font-size:12px">#</th><th style="padding:6px 8px;text-align:left;border-bottom:2px solid #2563eb;font-size:12px">项目</th><th style="padding:6px 8px;text-align:center;border-bottom:2px solid #2563eb;font-size:12px">单位</th><th style="padding:6px 8px;text-align:center;border-bottom:2px solid #2563eb;font-size:12px">数量</th><th style="padding:6px 8px;text-align:right;border-bottom:2px solid #2563eb;font-size:12px">单价</th><th style="padding:6px 8px;text-align:right;border-bottom:2px solid #2563eb;font-size:12px">小计</th></tr></thead><tbody>'+rows+'</tbody></table><div style="text-align:right;margin-top:15px"><div style="display:inline-block;text-align:right;min-width:250px"><div style="display:flex;justify-content:space-between;padding:3px 0;font-size:13px"><span style="color:#888">小计:</span><span>¥'+sub.toFixed(2)+'</span></div>'+(disc>0?'<div style="display:flex;justify-content:space-between;padding:3px 0;font-size:13px;color:#d97706"><span>折扣('+(q.discount.value)+'%):</span><span>-¥'+disc.toFixed(2)+'</span></div>':'')+'<div style="display:flex;justify-content:space-between;padding:3px 0;font-size:12px"><span>不含税:</span><span>¥'+(sub-disc).toFixed(2)+'</span></div>'+(tax>0?'<div style="display:flex;justify-content:space-between;padding:3px 0;font-size:12px;color:#d97706"><span>税金('+(q.taxRate)+'%):</span><span>¥'+tax.toFixed(2)+'</span></div>':'')+'<div style="display:flex;justify-content:space-between;padding:8px 0 0;border-top:2px solid #2563eb;font-size:16px;font-weight:700;color:#2563eb"><span>合计:</span><span>¥'+total.toFixed(2)+'</span></div></div></div>'+(q.notes?'<div style="margin-top:20px;padding:10px 12px;background:#f5f6f8;border-radius:4px;font-size:12px"><b>备注:</b><br>'+q.notes.split('\\n').join('<br>')+'</div>':'')+(q.terms?'<div style="margin-top:12px;padding:10px 12px;background:#eef2ff;border-radius:4px;font-size:12px"><b>条款:</b><br>'+q.terms.split('\\n').join('<br>')+'</div>':'')+'<div class="ft"><div><b>制单人:</b> '+q.createdBy+'</div><div><b>客户签字:</b> ___________</div></div><div class="np" style="text-align:center;margin-top:30px"><button onclick="window.print()" style="padding:8px 24px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer">打印</button></div></body></html>');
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
    return `<tr class="border-b border-slate-50 hover:bg-slate-50"><td class="px-4 py-3 font-mono text-xs">${p.purchaseNo}</td><td class="px-4 py-3"><div class="font-medium">${p.supplierName}</div><div class="text-xs text-slate-400">${p.supplierContact||'-'}</div></td><td class="px-4 py-3 text-xs text-slate-500">${p.title||'-'}</td><td class="px-4 py-3 font-medium">¥${total.toFixed(2)}${payBadge}</td><td class="px-4 py-3"><span class="badge ${stTag[p.status]||stTag.pending}">${stLabel[p.status]||'待下单'}</span></td><td class="px-4 py-3 text-xs text-slate-500">${received}/${totalQty}</td><td class="px-4 py-3 text-xs text-slate-500">${new Date(p.createdAt).toLocaleDateString('zh-CN')}</td><td class="px-4 py-3"><a href="/purchase/${p.id}" class="text-blue-600 text-xs hover:underline">查看</a><a href="#" onclick="dupPurchase('${p.id}')" class="text-green-600 text-xs hover:underline ml-2">复用</a><a href="#" onclick="deletePurchase('${p.id}')" class="text-red-400 hover:text-red-600 text-xs ml-2">删除</a></td></tr>`;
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
  } catch(e) { console.error('[订货创建页错误]', e.stack || e.message); res.status(500).send('系统内部错误，请刷新页面重试'); }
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
  } catch(e) { console.error('[订货创建API错误]', e.stack || e.message); res.status(500).send('系统内部错误，请刷新页面重试'); }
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
  const tl = (p.timeline||[]).map(t=>'<div class="text-xs text-slate-400 px-3 py-1">'+new Date(t.time).toLocaleString('zh-CN')+' '+t.operator+' '+t.action+'</div>').join('');
  const allDone = p.items && p.items.every(it => (it.received||0) >= (it.qty||1));
  const canReceive = p.status !== 'cancelled' && !allDone;

  res.send(html('订货单 '+p.purchaseNo, `
  <div class="max-w-6xl mx-auto">
    <div class="flex items-center justify-between mb-6 no-print">
      <div class="flex items-center gap-3"><a href="/purchases" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-xl font-bold">订货单 ${p.purchaseNo}</h1><p class="text-xs text-slate-400">${new Date(p.createdAt).toLocaleString('zh-CN')} · ${p.createdBy}</p></div></div>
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
      <div class="flex justify-between mb-8 text-sm"><div><p class="font-medium text-slate-700">供应商: ${p.supplierName}</p><p class="text-slate-500">${p.supplierContact?'联系人: '+p.supplierContact+' ':' '}${p.supplierPhone||''}</p></div><div class="text-right text-slate-500"><p>单号: <span class="text-slate-800">${p.purchaseNo}</span></p><p>日期: ${new Date(p.createdAt).toLocaleDateString('zh-CN')}</p><p>状态: <span class="badge ${stColor[p.status]||stColor.pending}">${stLabel[p.status]||'待下单'}</span></p></div></div>

      <table class="w-full text-sm border-t mb-6"><thead><tr class="bg-slate-50"><th class="px-4 py-3 text-left text-xs font-medium text-slate-500 w-8">#</th><th class="px-4 py-3 text-left text-xs font-medium text-slate-500">配件名称</th><th class="px-4 py-3 text-left text-xs font-medium text-slate-500 w-20">规格</th><th class="px-4 py-3 text-center text-xs font-medium text-slate-500 w-16">单位</th><th class="px-4 py-3 text-center text-xs font-medium text-slate-500 w-20">数量</th><th class="px-4 py-3 text-right text-xs font-medium text-slate-500 w-28">单价</th><th class="px-4 py-3 text-right text-xs font-medium text-slate-500 w-28">小计</th></tr></thead><tbody>${ir.replace(/<td class="px-4 py-3 text-center w-20">.*?<\/td>/g,'')}</tbody></table>

      <div class="flex justify-end mb-6"><div class="w-64 space-y-1 text-sm"><div class="flex justify-between"><span class="text-slate-500">合计金额:</span><span class="font-bold text-lg text-orange-600">¥${total.toFixed(2)}</span></div><div class="flex justify-between text-xs text-slate-400"><span>订货数量:</span><span>${totalQty} 件</span></div><div class="flex justify-between text-xs text-slate-400"><span>已到货:</span><span>${totalReceived} 件</span></div>${(p.paymentStatus||'unpaid')!=='unpaid'?'<div class="border-t pt-1 mt-1"><div class="flex justify-between text-xs"><span>付款:</span><span class="'+(p.paymentStatus==='paid'?'text-green-600':'text-amber-600')+'">'+(p.paymentStatus==='paid'?'已付款 ¥'+((p.paymentAmount||0).toFixed(2)):'部分付款 ¥'+((p.paymentAmount||0).toFixed(2)))+'</span></div></div>':''}</div></div>

      ${p.notes?'<div class="mb-4 p-4 bg-slate-50 rounded-lg text-sm"><p class="font-medium text-slate-700 mb-1">备注</p><p class="text-slate-600 whitespace-pre-wrap">'+p.notes+'</p></div>':''}

      <div class="mt-8 pt-6 border-t grid grid-cols-2 text-sm text-slate-500"><div><p class="font-medium text-slate-700">制单人</p><p>${p.createdBy}</p></div><div class="text-right"><p class="font-medium text-slate-700">供应商确认</p><p>___________________</p></div></div>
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

  res.send('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>'+(p.title||'订货单')+' '+p.purchaseNo+'</title><style>body{font-family:\'PingFang SC\',\'Microsoft YaHei\',sans-serif;padding:40px;color:#333;font-size:13px;line-height:1.6}table{width:100%;border-collapse:collapse;margin:20px 0}.hc{text-align:center;margin-bottom:28px}.hc h1{font-size:22px;font-weight:700;margin:0 0 4px}.dv{width:50px;border-bottom:2px solid #ea580c;margin:10px auto}.hc h2{font-size:18px;color:#ea580c;margin:8px 0 0}.if{display:flex;justify-content:space-between;margin:20px 0;font-size:12px}.tt{text-align:right;margin-top:15px;padding-top:10px;border-top:2px solid #ea580c;font-size:13px}.tt .nm{font-size:24px;font-weight:700;color:#ea580c}.ft{display:flex;justify-content:space-between;margin-top:30px;padding-top:15px;border-top:1px dashed #999;font-size:12px;color:#666}.lo{border:1px dashed #93c5fd;background:#eff6ff;padding:8px 12px;border-radius:6px;font-size:11px;color:#2563eb;margin:10px 0}@media print{body{padding:20px}button,.np{display:none!important}}</style></head><body><div class="hc"><h1>'+sn+'</h1><p style="color:#888;font-size:12px;margin:2px 0">'+sa+' '+sp+'</p><div class="dv"></div><h2>'+(p.title||'采购订货单')+'</h2></div><div class="if"><div><b>供应商:</b> '+p.supplierName+'<br>'+(p.supplierContact?'联系人: '+p.supplierContact+'<br>':'')+(p.supplierPhone||'')+'</div><div style="text-align:right"><b>单号:</b> '+p.purchaseNo+'<br><b>日期:</b> '+new Date(p.createdAt).toLocaleDateString('zh-CN')+'<br><b>状态:</b> '+(stLabel[p.status]||'待下单')+'</div></div>'+(p.linkedCustomerName?'<div class="lo">📌 关联工单客户: '+p.linkedCustomerName+(p.linkedCustomerPhone?' · 电话: '+p.linkedCustomerPhone:'')+'</div>':'')+'<table><thead><tr style="background:#f0f2f5"><th style="padding:6px 8px;text-align:left;border-bottom:2px solid #ea580c;font-size:12px">#</th><th style="padding:6px 8px;text-align:left;border-bottom:2px solid #ea580c;font-size:12px">配件名称</th><th style="padding:6px 8px;text-align:center;border-bottom:2px solid #ea580c;font-size:12px">规格</th><th style="padding:6px 8px;text-align:center;border-bottom:2px solid #ea580c;font-size:12px">单位</th><th style="padding:6px 8px;text-align:center;border-bottom:2px solid #ea580c;font-size:12px">数量</th><th style="padding:6px 8px;text-align:right;border-bottom:2px solid #ea580c;font-size:12px">单价</th><th style="padding:6px 8px;text-align:right;border-bottom:2px solid #ea580c;font-size:12px">小计</th></tr></thead><tbody>'+rows+'</tbody></table><div class="tt"><span style="font-weight:600;color:#475569">合计: </span><span class="nm">¥'+total.toFixed(2)+'</span><br><span style="font-size:11px;color:#94a3b8">总数量: '+totalQty+' 件</span></div>'+ (p.notes?'<div style="margin-top:16px;padding:12px;background:#fefce8;border-radius:6px;font-size:12px"><b style="color:#92400e">备注:</b><br><span style="color:#713f12">'+p.notes+'</span></div>':'') +'<div class="ft"><div><b>制单人:</b> '+p.createdBy+'</div><div><b>供应商确认:</b> ___________________</div></div><div class="np" style="text-align:center;margin-top:20px"><button onclick="window.print()" style="padding:8px 32px;background:#ea580c;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer">打印 / 保存PDF</button></div></body></html>');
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



// ========== 公告 API ==========

app.get('/api/bulletin', (req, res) => {
  const data = readData();
  const now = new Date();
  const list = data.bulletins || [];
  // 只取 active 且未过期的
  const active = list.filter(b => b.active && (!b.validUntil || new Date(b.validUntil.replace('T',' ')+' GMT+0800') > now));
  const latest = active.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
  res.json({ bulletin: latest ? latest.content : '' });
});
// 获取历史公告列表（未过期的）
app.get('/api/bulletins', requireAnyUser, (req, res) => {
  const data = readData();
  const now = new Date();
  const list = (data.bulletins || []).filter(b => !b.validUntil || new Date(b.validUntil.replace('T',' ')+' GMT+0800') > now);
  res.json({ bulletins: list.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)) });
});
// 发布 / 更新公告
app.post('/api/bulletin/publish', requireAdmin, (req, res) => {
  const data = readData();
  const content = (req.body.content || '').trim();
  const validUntil = req.body.validUntil || '';
  if (!data.bulletins) data.bulletins = [];
  // 将所有现有公告标记为 inactive
  data.bulletins.forEach(b => b.active = false);
  // 有内容才添加新公告
  if (content) {
    data.bulletins.push({ id: Date.now().toString(), content, createdAt: new Date().toISOString(), validUntil, active: true });
  }
  saveData(data);
  logAction(req.session.user.name, '发布公告', content ? '发布新公告' : '清空公告');
  res.json({ ok: true });
});
// 删除公告
app.post('/api/bulletin/delete', requireAdmin, (req, res) => {
  const data = readData();
  const id = req.body.id;
  if (id && data.bulletins) {
    const b = data.bulletins.find(x => x.id === id);
    if (b) moveToTrash('bulletin', b, req.session.user);
    data.bulletins = data.bulletins.filter(b => b.id !== id);
    saveData(data);
    logAction(req.session.user.name, '删除公告', '删除历史公告');
  }
  res.json({ ok: true });
});



// ========== 公告管理页面 ==========
app.get('/bulletins', requireAuth, (req, res) => {
  const data = readData();
  const list = (data.bulletins || []).sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
  const items = list.map(b => {
    const t = new Date(b.createdAt).toLocaleString('zh-CN');
    const now = new Date();
    const expired = b.validUntil && new Date(b.validUntil) <= now;
    const expiryInfo = b.validUntil ? '<span class="text-xs '+(expired?'text-red-400':'text-slate-400')+' ml-2">'+(expired?'已过期':'有效期至 '+new Date(b.validUntil).toLocaleString('zh-CN'))+'</span>' : '<span class="text-xs text-slate-400 ml-2">长期有效</span>';
    const tag = b.active && !expired ? '<span class="text-green-600 text-xs font-medium ml-2">● 当前生效</span>' : (expired ? '<span class="text-red-400 text-xs ml-2">● 已过期</span>' : '');
    const delBtn = '<a href="#" onclick="deleteBulletin(\''+b.id+'\')" class="text-red-500 hover:text-red-700 text-xs ml-3">删除</a>';
    return '<div class="flex items-start justify-between p-4 border rounded-lg '+(b.active&&!expired?'border-amber-200 bg-amber-50':'border-slate-100')+'"><div class="flex-1"><div style="white-space:pre-wrap;font-size:13px;color:#334155">'+b.content+'</div><div class="text-xs text-slate-400 mt-1">'+t+tag+expiryInfo+delBtn+'</div></div></div>';
  }).join('') || '<div class="text-center py-12 text-slate-400">暂无公告</div>';

  res.send(html('公告管理', `
  <div class="max-w-3xl mx-auto">
    <div class="flex justify-between items-center mb-6"><div><h1 class="text-2xl font-bold">公告管理</h1><p class="text-sm text-slate-500 mt-1">发布和管理系统公告，师傅端登录后将弹出当前有效公告</p></div></div>
    <div class="bg-white rounded-xl border p-6 mb-6">
      <h2 class="font-semibold mb-4">发布新公告</h2>
      <textarea id="bulletinInput" rows="4" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="输入公告内容..."></textarea>
      <div class="mt-3"><label class="block text-xs text-slate-500 mb-1">有效期至（可选，留空则永不过期）</label><input type="datetime-local" id="bulletinValidUntil" class="border rounded-lg px-3 py-2 text-sm"></div>
      <div class="flex gap-2 mt-3">
        <button onclick="publishBulletin()" class="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-white text-sm font-medium rounded-lg">发布公告</button>
        <button onclick="clearBulletin()" class="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 text-sm rounded-lg">清空当前公告</button>
        <span id="pubMsg" class="text-xs text-green-600 self-center" style="display:none">✓ 已发布</span>
      </div>
    </div>
    <div class="bg-white rounded-xl border p-6">
      <h2 class="font-semibold mb-4">历史公告</h2>
      <div id="bulletinList" class="space-y-2">${items}</div>
    </div>
  </div>
  <script>
  function publishBulletin(){
    var val=document.getElementById('bulletinInput').value;
    var validUntil=document.getElementById('bulletinValidUntil').value;
    var body='content='+encodeURIComponent(val);
    if(validUntil) body+='&validUntil='+encodeURIComponent(validUntil);
    fetch('/api/bulletin/publish',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:body}).then(function(r){return r.json()}).then(function(){
      document.getElementById('pubMsg').style.display='inline';
      document.getElementById('bulletinInput').value='';
      document.getElementById('bulletinValidUntil').value='';
      setTimeout(function(){document.getElementById('pubMsg').style.display='none'},2000);
      location.reload();
    });
  }
  function clearBulletin(){
    if(!confirm('确认清空当前公告？师傅端将不再显示'))return;
    fetch('/api/bulletin/publish',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'content='}).then(function(){location.reload()});
  }
  function deleteBulletin(id){
    if(!confirm('确认删除此条公告？'))return;
    fetch('/api/bulletin/delete',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'id='+id}).then(function(){location.reload()});
  }
  </script>`, req.session.user));
});



// ========== Excel 导出 ==========
const XLSX = require('xlsx');

// 导出工单列表
app.get('/api/export/orders', requireAuth, (req, res) => {
  try {
    const data = readData();
    const rows = data.orders.map(o => ({
      '工单编号': o.orderNo || '',
      '客户姓名': o.customerName || '',
      '联系电话': o.customerPhone || '',
      '设备类型': o.deviceType || '',
      '故障描述': o.faultDescription || '',
      '维修类型': o.repairType || '',
      '维修师傅': o.technician || '',
      '状态': o.status || '',
      '配件费用': (o.partsCost || 0).toFixed(2),
      '人工费用': (o.laborFee || 0).toFixed(2),
      '总费用': (o.totalFee || 0).toFixed(2),
      '创建时间': o.createdAt ? new Date(o.createdAt).toLocaleString('zh-CN') : '',
      '完成时间': o.completedAt ? new Date(o.completedAt).toLocaleString('zh-CN') : '',
      '备注': o.notes || ''
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '工单');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const filename = '工单导出_' + new Date().toISOString().slice(0,10) + '.xlsx';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=' + encodeURIComponent(filename));
    logAction(req.session.user.name, '导出Excel', '导出工单列表');
    res.send(buf);
  } catch(e) {
    res.status(500).send('导出失败: '+e.message);
  }
});

// 导出报表
app.get('/api/export/report', requireAuth, (req, res) => {
  try {
    const data = readData();
    const orders = data.orders;
    const rows = orders.map(o => ({
      '日期': o.completedAt ? new Date(o.completedAt).toLocaleDateString('zh-CN') : (o.createdAt ? new Date(o.createdAt).toLocaleDateString('zh-CN') : ''),
      '工单编号': o.orderNo || '',
      '客户': o.customerName || '',
      '设备': o.deviceType || '',
      '师傅': o.technician || '',
      '状态': o.status || '',
      '配件费': (o.partsCost || 0).toFixed(2),
      '人工费': (o.laborFee || 0).toFixed(2),
      '总金额': (o.totalFee || 0).toFixed(2),
      '提成(30%)': ((o.laborFee || 0) * 0.3).toFixed(2)
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '报表');
    // 汇总行
    const total = { '日期': '合计', '配件费': orders.reduce((s,o) => s+(o.partsCost||0), 0).toFixed(2), '人工费': orders.reduce((s,o) => s+(o.laborFee||0), 0).toFixed(2), '总金额': orders.reduce((s,o) => s+(o.totalFee||0), 0).toFixed(2), '提成(30%)': (orders.reduce((s,o) => s+(o.laborFee||0), 0) * 0.3).toFixed(2) };
    XLSX.utils.sheet_add_aoa(ws, [[total.日期, '', '', '', '', '', total.配件费, total.人工费, total.总金额, total['提成(30%)']]], {origin: -1});
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const filename = '报表导出_' + new Date().toISOString().slice(0,10) + '.xlsx';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=' + encodeURIComponent(filename));
    logAction(req.session.user.name, '导出Excel', '导出报表');
    res.send(buf);
  } catch(e) {
    res.status(500).send('导出失败: '+e.message);
  }
});



// ========== 订单PDF导出（批量） ==========
app.get('/api/export/orders-pdf', requireAuth, (req, res) => {
  const data = readData();
  const s = data.settings || {};
  const storeName = s.storeName || '维修管理系统';
  const now = new Date();
  let orders = [...data.orders].reverse();
  // 应用当前筛选条件
  const { status, keyword, all } = req.query;
  if (all !== '1') orders = orders.filter(o => (o.orderType||'repair') !== 'delivery');
  if (status) orders = orders.filter(o => o.status === status);
  if (keyword) {
    const kw = keyword.trim().toLowerCase();
    orders = orders.filter(o => o.orderNo.toLowerCase().includes(kw) ||
      (o.customerName||'').toLowerCase().includes(kw) ||
      (o.customerPhone||'').includes(kw));
  }
  const sm = {'待处理':'草稿','维修中':'进行中','已完成':'完成','已取消':'取消'};
  const rows = orders.map((o,i) => `<tr${i%2===0?' style="background:#f8fafc"':''}><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">${i+1}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">${o.orderNo}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:12px">${o.customerName||'-'}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">${o.customerPhone||'-'}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">${o.deviceType||'-'}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">${o.technician||'-'}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px;text-align:center"><span style="display:inline-block;padding:1px 6px;border-radius:3px;font-size:10px;background:${o.status==='已完成'?'#dcfce7':o.status==='维修中'?'#dbeafe':'#fef3c7'};color:${o.status==='已完成'?'#166534':o.status==='维修中'?'#1e40af':'#92400e'}">${sm[o.status]||o.status}</span></td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px;text-align:right">${(o.totalFee||0).toFixed(2)}</td></tr>`).join('');
  const totalFee = orders.reduce((s,o) => s+(o.totalFee||0), 0);

  res.send(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>工单列表 ${now.toLocaleDateString('zh-CN')}</title><style>body{font-family:'PingFang SC','Microsoft YaHei',sans-serif;padding:30px;color:#333;font-size:13px}h1{font-size:18px;margin:0}h2{font-size:14px;color:#666;margin:4px 0 16px}table{width:100%;border-collapse:collapse}thead th{background:#1e293b;color:#fff;padding:7px 8px;font-size:11px;text-align:left;white-space:nowrap}.sum{text-align:right;margin-top:12px;padding-top:8px;border-top:2px solid #2563eb;font-size:14px;font-weight:700;color:#2563eb}.ft{text-align:center;margin-top:24px;padding-top:12px;border-top:1px dashed #ccc;font-size:10px;color:#999}@media print{body{padding:15px}button,.np{display:none!important}}</style></head><body><div style="text-align:center;margin-bottom:20px"><h1>${storeName}</h1><h2>工单列表 · ${now.toLocaleDateString('zh-CN')} · 共 ${orders.length} 单</h2></div><table><thead><tr><th style="width:32px">#</th><th>工单号</th><th>客户</th><th>电话</th><th>设备</th><th>师傅</th><th style="width:56px">状态</th><th style="width:72px;text-align:right">金额</th></tr></thead><tbody>${rows}</tbody></table><div class="sum">合计: ¥${totalFee.toFixed(2)}</div><div class="ft">打印时间: ${now.toLocaleString('zh-CN')}</div><div class="np" style="text-align:center;margin-top:20px"><button onclick="window.print()" style="padding:8px 32px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer">打印 / 保存PDF</button></div></body></html>`);
  logAction(req.session.user.name, '导出PDF', '批量导出工单列表PDF');
});



// ========== 单个工单导出 ==========

// 导出单个工单 Excel（xlsx）
app.get('/api/export/order/:id/xlsx', requireAuth, (req, res) => {
  try {
    const data = readData();
    const order = data.orders.find(o => o.id === req.params.id);
    if (!order) return res.status(404).send('工单不存在');
    const rows = [{
      '工单编号': order.orderNo||'', '客户姓名': order.customerName||'', '联系电话': order.customerPhone||'',
      '设备类型': order.deviceType||'', '设备型号': order.deviceModel||'', '序列号': order.serialNumber||'',
      '故障描述': order.faultDescription||'', '维修类型': order.repairType||'', '维修师傅': order.technician||'',
      '状态': order.status||'', '配件费用': (order.partsCost||0).toFixed(2), '人工费用': (order.laborFee||0).toFixed(2),
      '总费用': (order.totalFee||0).toFixed(2), '创建时间': order.createdAt?new Date(order.createdAt).toLocaleString('zh-CN'):'',
      '完成时间': order.completedAt?new Date(order.completedAt).toLocaleString('zh-CN'):'', '备注': order.notes||''
    }];
    // 添加配件明细
    if (order.partsList && order.partsList.length > 0) {
      order.partsList.forEach(p => {
        rows.push({ '工单编号': '', '客户姓名': '【配件】'+p.name, '总费用': ((parseInt(p.quantity)||0)*(parseFloat(p.unitPrice)||0)).toFixed(2) });
      });
    }
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '工单');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const filename = '工单_'+order.orderNo+'_'+new Date().toISOString().slice(0,10)+'.xlsx';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename='+encodeURIComponent(filename));
    logAction(req.session.user.name, '导出Excel', '导出工单:'+order.orderNo);
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败: '+e.message); }
});

// 导出单个工单 PDF（打印版HTML）
app.get('/api/export/order/:id/pdf', requireAuth, (req, res) => {
  res.redirect('/order/'+req.params.id+'/print');
});



// ========== 送货单导出 ==========

// 送货单列表 Excel
app.get('/api/export/deliveries', requireAuth, (req, res) => {
  try {
    const data = readData();
    const rows = (data.deliveries||[]).map(o => ({
      '送货单号': o.orderNo || '',
      '客户姓名': o.customerName || '',
      '联系电话': o.customerPhone || '',
      '送货地址': (o.delivery&&o.delivery.address) || '',
      '送货师傅': (o.delivery&&o.delivery.technician) || '',
      '货物清单': (o.delivery&&o.delivery.items) || '',
      '状态': (o.delivery&&o.delivery.status==='completed'?'已送达':o.delivery&&o.delivery.status==='shipped'?'送货中':'待送货'),
      '创建时间': o.createdAt ? new Date(o.createdAt).toLocaleString('zh-CN') : '',
      '送达时间': (o.delivery&&o.delivery.completedAt) ? new Date(o.delivery.completedAt).toLocaleString('zh-CN') : ''
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '送货单');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const filename = '送货单导出_' + new Date().toISOString().slice(0,10) + '.xlsx';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=' + encodeURIComponent(filename));
    logAction(req.session.user.name, '导出Excel', '导出送货单列表');
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败: '+e.message); }
});

// 送货单列表 PDF
app.get('/api/export/deliveries-pdf', requireAuth, (req, res) => {
  const data = readData(); const s=data.settings||{}; const sn=s.storeName||'维修管理系统'; const now=new Date();
  const dels = (data.deliveries||[]).slice().reverse();
  const sm={pending:'待送货',shipped:'送货中',completed:'已送达'};
  const sc={pending:'#fef3c7',shipped:'#dbeafe',completed:'#dcfce7'};
  const stc={pending:'#92400e',shipped:'#1e40af',completed:'#166534'};
  const rows = dels.map((o,i) => {
    const d=o.delivery||{}; const st=d.status||'pending';
    return '<tr'+(i%2===0?' style="background:#f8fafc"':'')+'><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+(i+1)+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+o.orderNo+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:12px">'+(o.customerName||'-')+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+(o.customerPhone||'')+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+(d.technician||'-')+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+(d.address||'-')+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px;text-align:center"><span style="display:inline-block;padding:1px 6px;border-radius:3px;font-size:10px;background:'+sc[st]+';color:'+stc[st]+'">'+(sm[st]||'待送货')+'</span></td></tr>';
  }).join('');
  res.send('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>送货单列表</title><style>body{font-family:\'PingFang SC\',\'Microsoft YaHei\',sans-serif;padding:30px;color:#333}h1{font-size:18px;margin:0}h2{font-size:14px;color:#666;margin:4px 0 16px}table{width:100%;border-collapse:collapse}thead th{background:#1e293b;color:#fff;padding:7px 8px;font-size:11px;text-align:left;white-space:nowrap}.ft{text-align:center;margin-top:24px;padding-top:12px;border-top:1px dashed #ccc;font-size:10px;color:#999}@media print{body{padding:15px}button,.np{display:none!important}}</style></head><body><div style="text-align:center;margin-bottom:20px"><h1>'+sn+'</h1><h2>送货单列表 · '+now.toLocaleDateString('zh-CN')+' · 共 '+dels.length+' 单</h2></div><table><thead><tr><th style="width:32px">#</th><th>单号</th><th>客户</th><th>电话</th><th>师傅</th><th>地址</th><th style="width:56px">状态</th></tr></thead><tbody>'+rows+'</tbody></table><div class="ft">打印时间: '+now.toLocaleString('zh-CN')+'</div><div class="np" style="text-align:center;margin-top:20px"><button onclick="window.print()" style="padding:8px 32px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer">打印 / 保存PDF</button></div></body></html>');
  logAction(req.session.user.name, '导出PDF', '批量导出送货单列表PDF');
});

// 单个送货单 Excel
app.get('/api/export/delivery/:id/xlsx', requireAuth, (req, res) => {
  try {
    const data = readData();
    const o = (data.deliveries||[]).find(x => x.id === req.params.id) || data.orders.find(x => x.id === req.params.id);
    if (!o) return res.status(404).send('不存在');
    const d = o.delivery||{};
    const rows = [{ '送货单号': o.orderNo||'', '客户姓名': o.customerName||'', '联系电话': o.customerPhone||'', '送货地址': d.address||'', '送货师傅': d.technician||'', '货物清单': d.items||'', '备注': d.note||'', '状态': d.status||'', '创建时间': o.createdAt?new Date(o.createdAt).toLocaleString('zh-CN'):'' }];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '送货单');
    const buf = XLSX.write(wb, { type:'buffer', bookType:'xlsx' });
    const fn = '送货单_'+o.orderNo+'.xlsx';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename='+encodeURIComponent(fn));
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败: '+e.message); }
});

// 单个送货单 PDF
app.get('/api/export/delivery/:id/pdf', requireAuth, (req, res) => {
  res.redirect('/delivery/'+req.params.id+'/delivery-print');
});



// ========== 报价单导出 ==========

// 报价单列表 Excel
app.get('/api/export/quotations', requireAuth, (req, res) => {
  try {
    const data = readData();
    const rows = (data.quotations||[]).map(q => {
      const total = (q.items||[]).reduce((s,i) => s+(i.price||0)*(i.qty||1), 0);
      const disc = q.discount?(q.discount.type==='percent'?total*q.discount.value/100:(q.discount.value||0)):0;
      const taxable = total-disc; const tax = taxable*(q.taxRate||0)/100;
      const stLabel = {draft:'草稿',sent:'已发送',confirmed:'已确认',expired:'已过期'};
      return { '报价单号': q.quotationNo||'', '标题': q.title||'', '客户姓名': q.customerName||'', '联系电话': q.customerPhone||'', '项目数': (q.items||[]).length, '小计': total.toFixed(2), '折扣': q.discount?'('+q.discount.value+'%)':'-', '税额': tax.toFixed(2), '合计': (taxable+tax).toFixed(2), '状态': stLabel[q.status]||'草稿', '制单人': q.createdBy||'', '创建时间': q.createdAt?new Date(q.createdAt).toLocaleString('zh-CN'):'' };
    });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '报价单');
    const buf = XLSX.write(wb, { type:'buffer', bookType:'xlsx' });
    const fn = '报价单导出_'+new Date().toISOString().slice(0,10)+'.xlsx';
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename='+encodeURIComponent(fn));
    logAction(req.session.user.name,'导出Excel','导出报价单列表');
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败: '+e.message); }
});

// 报价单列表 PDF
app.get('/api/export/quotations-pdf', requireAuth, (req, res) => {
  const data = readData(); const s=data.settings||{}; const sn=s.storeName||'维修管理系统'; const now=new Date();
  const list = (data.quotations||[]).slice().reverse();
  const stLabel={draft:'草稿',sent:'已发送',confirmed:'已确认',expired:'已过期'};
  const stColor={draft:'#fef3c7',sent:'#dbeafe',confirmed:'#dcfce7',expired:'#fee2e2'};
  const stText={draft:'#92400e',sent:'#1e40af',confirmed:'#166534',expired:'#991b1b'};
  const rows = list.map((q,i) => {
    const sub = (q.items||[]).reduce((s,it) => s+(it.price||0)*(it.qty||1), 0);
    const disc = q.discount?sub*q.discount.value/100:0; const taxable = sub-disc; const tax = taxable*(q.taxRate||0)/100; const total = taxable+tax;
    return '<tr'+(i%2===0?' style="background:#f8fafc"':'')+'><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+(i+1)+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+q.quotationNo+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:12px">'+(q.customerName||'-')+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+(q.title||'-')+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px;text-align:right">¥'+total.toFixed(2)+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px;text-align:center"><span style="display:inline-block;padding:1px 6px;border-radius:3px;font-size:10px;background:'+stColor[q.status]+';color:'+stText[q.status]+'">'+(stLabel[q.status]||'草稿')+'</span></td></tr>';
  }).join('');
  res.send('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>报价单列表</title><style>body{font-family:\'PingFang SC\',\'Microsoft YaHei\',sans-serif;padding:30px;color:#333}h1{font-size:18px;margin:0}h2{font-size:14px;color:#666;margin:4px 0 16px}table{width:100%;border-collapse:collapse}thead th{background:#1e293b;color:#fff;padding:7px 8px;font-size:11px;text-align:left;white-space:nowrap}.ft{text-align:center;margin-top:24px;padding-top:12px;border-top:1px dashed #ccc;font-size:10px;color:#999}@media print{body{padding:15px}button,.np{display:none!important}}</style></head><body><div style="text-align:center;margin-bottom:20px"><h1>'+sn+'</h1><h2>报价单列表 · '+now.toLocaleDateString('zh-CN')+' · 共 '+list.length+' 份</h2></div><table><thead><tr><th style="width:32px">#</th><th>报价单号</th><th>客户</th><th>标题</th><th style="width:88px;text-align:right">金额</th><th style="width:56px">状态</th></tr></thead><tbody>'+rows+'</tbody></table><div class="ft">打印时间: '+now.toLocaleString('zh-CN')+'</div><div class="np" style="text-align:center;margin-top:20px"><button onclick="window.print()" style="padding:8px 32px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer">打印 / 保存PDF</button></div></body></html>');
  logAction(req.session.user.name,'导出PDF','批量导出报价单列表PDF');
});

// 单个报价单 Excel
app.get('/api/export/quotation/:id/xlsx', requireAuth, (req, res) => {
  try {
    const data = readData();
    const q = (data.quotations||[]).find(x => x.id === req.params.id);
    if (!q) return res.status(404).send('不存在');
    const rows = [{ '报价单号': q.quotationNo||'', '标题': q.title||'', '客户': q.customerName||'', '电话': q.customerPhone||'', '地址': q.customerAddress||'', '制单人': q.createdBy||'', '有效期': q.validDays||7+'天', '状态': q.status||'', '备注': q.notes||'', '条款': q.terms||'', '创建时间': q.createdAt?new Date(q.createdAt).toLocaleString('zh-CN'):'' }];
    (q.items||[]).forEach((it,i) => {
      rows.push({ '': '', ['项目'+(i+1)]: it.name, '单位': it.unit||'项', '数量': it.qty, '单价': '¥'+(it.price||0).toFixed(2), '小计': '¥'+((it.price||0)*(it.qty||1)).toFixed(2) });
    });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '报价单');
    const buf = XLSX.write(wb, { type:'buffer', bookType:'xlsx' });
    const fn = '报价单_'+q.quotationNo+'.xlsx';
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename='+encodeURIComponent(fn));
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败: '+e.message); }
});

// 单个报价单 PDF
app.get('/api/export/quotation/:id/pdf', requireAuth, (req, res) => {
  res.redirect('/quotation/'+req.params.id+'/print');
});



// ========== 订货单导出 ==========

// 订货单列表 Excel
app.get('/api/export/purchases', requireAuth, (req, res) => {
  try {
    const data = readData();
    const stLabel = {pending:'待下单',ordered:'已下单',partial:'部分到货',received:'已到货',cancelled:'已取消'};
    const rows = (data.purchases||[]).map(p => {
      const total = (p.items||[]).reduce((s,i) => s+(i.price||0)*(i.qty||1), 0);
      const received = (p.items||[]).reduce((s,i) => s+(i.received||0), 0);
      const totalQty = (p.items||[]).reduce((s,i) => s+(i.qty||1), 0);
      return { '订货单号': p.purchaseNo||'', '标题': p.title||'', '供应商': p.supplierName||'', '联系人': p.supplierContact||'', '联系电话': p.supplierPhone||'', '总金额': total.toFixed(2), '订货数量': totalQty, '已到货': received, '状态': stLabel[p.status]||'待下单', '制单人': p.createdBy||'', '创建时间': p.createdAt?new Date(p.createdAt).toLocaleString('zh-CN'):'' };
    });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '订货单');
    const buf = XLSX.write(wb, { type:'buffer', bookType:'xlsx' });
    const fn = '订货单导出_'+new Date().toISOString().slice(0,10)+'.xlsx';
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename='+encodeURIComponent(fn));
    logAction(req.session.user.name,'导出Excel','导出订货单列表');
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败: '+e.message); }
});

// 订货单列表 PDF
app.get('/api/export/purchases-pdf', requireAuth, (req, res) => {
  const data = readData(); const s=data.settings||{}; const sn=s.storeName||'维修管理系统'; const now=new Date();
  const list = (data.purchases||[]).slice().reverse();
  const stLabel={pending:'待下单',ordered:'已下单',partial:'部分到货',received:'已到货',cancelled:'已取消'};
  const stColor={pending:'#fef3c7',ordered:'#dbeafe',partial:'#fef9c3',received:'#dcfce7',cancelled:'#fee2e2'};
  const stText={pending:'#92400e',ordered:'#1e40af',partial:'#854d0e',received:'#166534',cancelled:'#991b1b'};
  const rows = list.map((p,i) => {
    const total = (p.items||[]).reduce((s,it) => s+(it.price||0)*(it.qty||1), 0);
    return '<tr'+(i%2===0?' style="background:#f8fafc"':'')+'><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+(i+1)+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+p.purchaseNo+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:12px">'+(p.supplierName||'-')+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+(p.title||'-')+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px;text-align:right">¥'+total.toFixed(2)+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px;text-align:center"><span style="display:inline-block;padding:1px 6px;border-radius:3px;font-size:10px;background:'+stColor[p.status]+';color:'+stText[p.status]+'">'+(stLabel[p.status]||'待下单')+'</span></td></tr>';
  }).join('');
  res.send('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>订货单列表</title><style>body{font-family:\'PingFang SC\',\'Microsoft YaHei\',sans-serif;padding:30px;color:#333}h1{font-size:18px;margin:0}h2{font-size:14px;color:#666;margin:4px 0 16px}table{width:100%;border-collapse:collapse}thead th{background:#1e293b;color:#fff;padding:7px 8px;font-size:11px;text-align:left;white-space:nowrap}.ft{text-align:center;margin-top:24px;padding-top:12px;border-top:1px dashed #ccc;font-size:10px;color:#999}@media print{body{padding:15px}button,.np{display:none!important}}</style></head><body><div style="text-align:center;margin-bottom:20px"><h1>'+sn+'</h1><h2>订货单列表 · '+now.toLocaleDateString('zh-CN')+' · 共 '+list.length+' 份</h2></div><table><thead><tr><th style="width:32px">#</th><th>订货单号</th><th>供应商</th><th>标题</th><th style="width:88px;text-align:right">金额</th><th style="width:56px">状态</th></tr></thead><tbody>'+rows+'</tbody></table><div class="ft">打印时间: '+now.toLocaleString('zh-CN')+'</div><div class="np" style="text-align:center;margin-top:20px"><button onclick="window.print()" style="padding:8px 32px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer">打印 / 保存PDF</button></div></body></html>');
  logAction(req.session.user.name,'导出PDF','批量导出订货单列表PDF');
});

// 单个订货单 Excel
app.get('/api/export/purchase/:id/xlsx', requireAuth, (req, res) => {
  try {
    const data = readData();
    const p = (data.purchases||[]).find(x => x.id === req.params.id);
    if (!p) return res.status(404).send('不存在');
    const stLabel={pending:'待下单',ordered:'已下单',partial:'部分到货',received:'已到货',cancelled:'已取消'};
    const rows = [{ '订货单号': p.purchaseNo||'', '标题': p.title||'', '供应商': p.supplierName||'', '联系人': p.supplierContact||'', '电话': p.supplierPhone||'', '制单人': p.createdBy||'', '状态': stLabel[p.status]||'', '备注': p.notes||'', '创建时间': p.createdAt?new Date(p.createdAt).toLocaleString('zh-CN'):'' }];
    (p.items||[]).forEach((it,i) => {
      rows.push({ '': '', ['项目'+(i+1)]: it.name, '规格': it.spec||'', '单位': it.unit||'个', '数量': it.qty, '已到货': it.received||0, '单价': '¥'+(it.price||0).toFixed(2), '小计': '¥'+((it.price||0)*(it.qty||1)).toFixed(2) });
    });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '订货单');
    const buf = XLSX.write(wb, { type:'buffer', bookType:'xlsx' });
    const fn = '订货单_'+p.purchaseNo+'.xlsx';
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename='+encodeURIComponent(fn));
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败: '+e.message); }
});

// 单个订货单 PDF
app.get('/api/export/purchase/:id/pdf', requireAuth, (req, res) => {
  res.redirect('/purchase/'+req.params.id+'/print');
});



// ========== 客户导出 ==========
app.get('/api/export/customers', requireAuth, (req, res) => {
  try {
    const data = readData();
    const wb = require('xlsx').utils.book_new();
    const ws = require('xlsx').utils.json_to_sheet((data.customers||[]).map(c => ({'姓名':c.name,'电话':c.phone,'设备类型':c.deviceType||'','设备型号':c.deviceModel||'','工单数':c.orderCount||0,'消费总额':(c.totalSpent||0).toFixed(2),'最近到店':c.lastVisit?new Date(c.lastVisit).toLocaleDateString('zh-CN'):''})));
    require('xlsx').utils.book_append_sheet(wb, ws, '客户');
    const buf = require('xlsx').write(wb, {type:'buffer', bookType:'xlsx'});
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename='+encodeURIComponent('客户列表.xlsx'));
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败'); }
});



// ========== 师傅导出 ==========
app.get('/api/export/technicians', requireAuth, (req, res) => {
  try {
    const data = readData();
    const wb = require('xlsx').utils.book_new();
    const ws = require('xlsx').utils.json_to_sheet((data.technicians||[]).map(t => ({'姓名':t.name,'电话':t.phone||'','技能':t.skills||'','状态':t.status||'active','入职日期':t.joinDate||t.createdAt?new Date(t.joinDate||t.createdAt).toLocaleDateString('zh-CN'):''})));
    require('xlsx').utils.book_append_sheet(wb, ws, '师傅');
    const buf = require('xlsx').write(wb, {type:'buffer', bookType:'xlsx'});
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename='+encodeURIComponent('师傅列表.xlsx'));
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败'); }
});



// ========== 消息通知API ==========
app.get('/api/notifications', requireAuth, (req, res) => {
  const data = readData();
  const now = new Date();
  const notifications = [];

  // SLA 超时工单
  const slaHours = data.settings.slaHours || 24;
  data.orders.forEach(o => {
    if (o.status !== '已完成' && o.status !== '已取消' && (now - new Date(o.createdAt)) > slaHours*3600000) {
      notifications.push({ type: 'danger', title: '工单超时', detail: '#'+o.orderNo+' '+o.customerName+'（'+(o.deviceType||'')+'）已超时', link: '/order/'+o.id });
    }
  });

  // 库存不足预警
  data.parts.forEach(p => {
    if (p.quantity > 0 && p.quantity <= 3) {
      notifications.push({ type: 'warning', title: '库存不足', detail: p.name+(p.spec?' '+p.spec:'')+' 仅剩 '+p.quantity+' 个', link: '/parts' });
    }
  });

  // 今日待处理
  const pendingToday = data.orders.filter(o => o.status === '待处理').length;
  if (pendingToday > 0) {
    notifications.push({ type: 'info', title: '待处理工单', detail: '还有 '+pendingToday+' 个工单等待处理', link: '/orders?status=待处理' });
  }

  // 待送货提醒
  const pendingDelivery = data.orders.filter(o => o.delivery && (o.delivery.status||'pending') === 'pending' && o.delivery.time && new Date(o.delivery.time) <= now);
  pendingDelivery.forEach(o => {
    notifications.push({ type: 'warning', title: '送货提醒', detail: '#'+o.orderNo+' '+o.customerName+' 需要送货，时间:'+new Date(o.delivery.time).toLocaleString('zh-CN'), link: '/order/'+o.id });
  });

  // 未支付订单提醒（送货单 + 维修单）
  const unpaidDeliveries = (data.deliveries||[]).filter(o => (o.paid||'0') !== '1');
  unpaidDeliveries.forEach(o => {
    const totalPrice = (o.delivery&&o.delivery.items)?o.delivery.items.split('\n').filter(Boolean).reduce(function(s,l){var p=l.split('|');return s+(parseFloat(p[1])||1)*(parseFloat(p[2])||0);},0):0;
    notifications.push({ type: 'danger', title: '未付款', detail: '#'+o.orderNo+' '+o.customerName+(totalPrice>0?' · ¥'+totalPrice.toFixed(2):'')+' · '+(o.settlement||'现结'), link: '/delivery/'+o.id });
  });
  const unpaidOrders = data.orders.filter(o => o.orderType !== 'delivery' && (o.paymentStatus||'未支付') !== '已支付');
  unpaidOrders.forEach(o => {
    notifications.push({ type: 'danger', title: '未付款', detail: '#'+o.orderNo+' '+o.customerName+' · ¥'+(o.totalFee||0).toFixed(2)+' · '+(o.paymentMethod||'微信'), link: '/order/'+o.id });
  });

  // 订货单提醒：下单后超过7天未到货
  const purchases = data.purchases || [];
  purchases.forEach(p => {
    if (p.status === 'cancelled' || p.status === 'received') return;
    const daysSince = (now - new Date(p.createdAt)) / 86400000;
    if (daysSince > 7) {
      const total = (p.items||[]).reduce((s,i) => s+(i.price||0)*(i.qty||1), 0);
      const received = (p.items||[]).reduce((s,i) => s+(i.received||0), 0);
      const totalQty = (p.items||[]).reduce((s,i) => s+(i.qty||1), 0);
      const overDays = Math.floor(daysSince - 7);
      notifications.push({ type: 'warning', title: '订货超时', detail: p.purchaseNo+' '+p.supplierName+' 已超时'+overDays+'天 到货:'+received+'/'+totalQty+' ¥'+total.toFixed(2), link: '/purchase/'+p.id });
    }
    // 有期望日期且已过期
    if (p.expectedDate && new Date(p.expectedDate) < now && p.status !== 'received' && p.status !== 'cancelled') {
      notifications.push({ type: 'warning', title: '期望到货过期', detail: p.purchaseNo+' '+p.supplierName+' 期望到货日:'+new Date(p.expectedDate).toLocaleDateString('zh-CN'), link: '/purchase/'+p.id });
    }
  });

  if (req.query.count) return res.json({ unread: notifications.length });
  res.json({ notifications: notifications.slice(0, 20), unread: notifications.length });
});



// ========== 内部通讯 ==========

// 消息页面（简洁版）
app.get('/messages', requireAuth, (req, res) => {
  const data = readData();
  const users = data.users || [];
  const myId = req.session.user.id;
  const userOpts = users.filter(u => u.id !== myId).map(u => '<option value="'+u.id+'">'+(u.name||u.username)+'</option>').join('');

  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.send(html('内部通讯', `
  <div class="max-w-5xl mx-auto">
    <div class="mb-6"><h1 class="text-2xl font-bold">内部通讯</h1><p class="text-sm text-slate-500 mt-1">店内即时沟通</p></div>
    <div class="bg-white rounded-xl border mb-4">
      <div class="p-4 border-b flex items-center gap-2">
        <select id="msgTarget" class="border rounded-lg px-3 py-2 text-sm w-48">
          <option value="__all__">📢 所有人</option>${userOpts}
        </select>
        <input type="text" id="msgInput" class="flex-1 border rounded-lg px-3 py-2 text-sm" placeholder="输入消息内容..." maxlength="500" onkeydown="if(event.key==='Enter')sendMsg()">
        <button onclick="sendMsg()" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium">发送</button>
      </div>
      <div id="msgList" class="p-4 space-y-3 max-h-[600px] overflow-y-auto" style="min-height:300px"></div>
    </div>
  </div>
  <script>
  var lastMsgTime = '';
  var firstLoad = true;

  function loadMessages() {
    fetch('/api/messages?since='+encodeURIComponent(lastMsgTime)).then(function(r){return r.json()}).then(function(d){
      if(d.list && d.list.length > 0) {
        var list = document.getElementById('msgList');
        if (firstLoad) { list.innerHTML = ''; firstLoad = false; }
        d.list.forEach(function(m){
          var time = new Date(m.timestamp);
          var timeStr = time.getHours().toString().padStart(2,'0')+':'+time.getMinutes().toString().padStart(2,'0');
          var isMe = m.senderId === '${myId}';
          var isGroup = m.target === '__all__';
          var label = isGroup ? '📢' : (isMe ? '→' : '🔒');
          var sender = isMe ? '' : '<span style="font-size:11px;color:#94a3b8;display:block;margin-bottom:2px">'+m.senderName+'</span>';
          var div = document.createElement('div');
          div.style.cssText = 'display:flex;'+(isMe?'justify-content:flex-end':'justify-content:flex-start')+';margin-bottom:12px';
          div.innerHTML = '<div style="max-width:75%;background:'+(isMe?'#2563eb':'#f1f5f9')+';color:'+(isMe?'#fff':'#1e293b')+';border-radius:12px;padding:10px 14px;font-size:14px;line-height:1.5">'+sender+'<div>'+escHtml(m.content)+'</div><div style="font-size:10px;opacity:.6;margin-top:3px;text-align:'+(isMe?'right':'left')+'">'+label+' '+timeStr+'</div></div>';
          list.appendChild(div);
          list.scrollTop = list.scrollHeight;
          lastMsgTime = m.timestamp > lastMsgTime ? m.timestamp : lastMsgTime;
        });
      }
      if (firstLoad) {
        firstLoad = false;
        var list = document.getElementById('msgList');
        if (list.children.length === 0) {
          list.innerHTML = '<div style="text-align:center;color:#94a3b8;font-size:14px;padding:40px 0">暂无消息<br><span style="font-size:12px;color:#cbd5e1">在下方输入内容开始沟通</span></div>';
        }
      }
    });
  }

  function sendMsg() {
    var input = document.getElementById('msgInput');
    var target = document.getElementById('msgTarget');
    var content = input.value.trim();
    if(!content) return;
    fetch('/api/messages/send',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'target='+encodeURIComponent(target.value)+'&targetName='+encodeURIComponent(target.options[target.selectedIndex].text)+'&content='+encodeURIComponent(content)}).then(function(r){return r.json()}).then(function(d){
      if(d.ok) { input.value = ''; loadMessages(); }
      else { alert(d.error||'发送失败'); }
    });
  }

  function escHtml(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

  loadMessages();
  setInterval(loadMessages, 3000);
  </script>`, req.session.user));
});
app.get('/api/messages', requireAuth, (req, res) => {
  const data = readData();
  const userId = req.session.user.id;
  const sinceId = req.query.sinceId || '';
  const contact = req.query.contact || '';
  let allMsgs = data.messages || [];

  // 按联系人过滤
  if (contact === '__all__') {
    allMsgs = allMsgs.filter(m => m.target === '__all__' && m.id > sinceId);
  } else if (contact) {
    // 师傅联系人：tech_前缀 → 去掉前缀匹配
    const matchContact = contact.startsWith('tech_') ? contact.replace('tech_', '') : contact;
    allMsgs = allMsgs.filter(m => {
      if (m.target === '__all__') return false;
      const match = (m.senderId === userId && m.target === matchContact) || (m.senderId === matchContact && m.target === userId);
      return match && m.id > sinceId;
    });
  } else {
    // 无contact参数时返回所有可见消息
    allMsgs = allMsgs.filter(m => {
      return (m.target === '__all__' || m.target === userId || m.senderId === userId) && m.id > sinceId;
    });
  }

  // 解密私聊消息
  allMsgs.forEach(m => {
    if (m.encrypted && m.target !== '__all__') {
      const convKey = deriveConvKey(m.senderId, m.target);
      try { m.content = decryptMsg(m.content, convKey); } catch(e) { m.content = '[解密失败]'; }
    }
  });

  // 标记已读
  let hasChanges = false;
  allMsgs.forEach(m => {
    if (m.senderId === userId) return;
    if (m.target === '__all__' || m.target === userId || (contact && m.senderId === contact)) {
      if (!m.readBy) m.readBy = [];
      if (!m.readBy.includes(userId)) { m.readBy.push(userId); hasChanges = true; }
    }
  });
  if (hasChanges) saveData(data);

  res.json({ list: allMsgs.slice(0, 50) });
});

// 未读消息汇总 API
app.get('/api/messages/unread-all', requireAuth, (req, res) => {
  const data = readData();
  const userId = req.session.user.id;
  const allMsgs = data.messages || [];
  const counts = {};

  allMsgs.forEach(m => {
    if (m.senderId === userId) return;
    const alreadyRead = (m.readBy||[]).includes(userId);
    if (alreadyRead) return;
    let contact = m.target === '__all__' ? '__all__' : (m.senderId === userId ? m.target : m.senderId);
    // 如果是发给群聊的，算在群聊上
    if (m.target === '__all__' && m.senderId !== userId) contact = '__all__';
    // 私聊消息
    if (m.target !== '__all__') {
      if (m.senderId === userId) contact = m.target;
      else if (m.target === userId) contact = m.senderId;
      else return; // 与我无关
    }
    if (!counts[contact]) counts[contact] = 0;
    counts[contact]++;
  });

  const list = Object.entries(counts).map(([contact, count]) => ({ contact, count }));
  res.json({ list });
});

// 订单搜索 API（用于消息中发送工单）
app.get('/api/orders/search', requireAuth, (req, res) => {
  const data = readData();
  const q = (req.query.q||'').trim().toLowerCase();
  if (!q || q.length < 2) return res.json({list:[]});
  let results = data.orders.filter(o => {
    const orderType = o.orderType || 'repair';
    if (orderType === 'delivery') return false;
    const text = (o.orderNo+' '+o.customerName+' '+o.customerPhone+' '+o.deviceType+' '+o.technician).toLowerCase();
    return text.includes(q);
  }).slice(0, 15);
  res.json({ list: results.map(o => ({ id: o.id, orderNo: o.orderNo, customerName: o.customerName, customerPhone: o.customerPhone, deviceType: o.deviceType||'', status: o.status, totalFee: o.totalFee||0, createdAt: o.createdAt })) });
});

// 删除消息 API
app.post('/api/messages/delete', requireAuth, (req, res) => {
  try {
    const data = readData();
    const msgId = req.body.id;
    if (!msgId) return res.json({ok:false, error:'参数错误'});
    const idx = (data.messages||[]).findIndex(m => m.id === msgId && m.senderId === req.session.user.id);
    if (idx === -1) return res.json({ok:false, error:'消息不存在或无权删除'});
    data.messages.splice(idx, 1);
    saveData(data);
    res.json({ok:true});
  } catch(e) { res.json({ok:false, error:e.message}); }
});

// ===== 消息附件上传 =====
const msgUploadDir = path.join(__dirname, 'public', 'uploads', 'msg');
if (!fs.existsSync(msgUploadDir)) fs.mkdirSync(msgUploadDir, { recursive: true });
const msgStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, msgUploadDir),
  filename: (req, file, cb) => { const ext = path.extname(file.originalname)||''; cb(null, Date.now()+'-'+Math.random().toString(36).slice(2,8)+ext); }
});
const msgUpload = multer({
  storage: msgStorage, limits: { fileSize: 20*1024*1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!['.jpg','.jpeg','.png','.gif','.webp','.bmp','.pdf','.doc','.docx','.xls','.xlsx','.zip','.rar','.txt','.mp4','.mov','.mp3'].includes(ext)) return cb(new Error('不支持的文件格式'));
    cb(null, true);
  }
});
// 消息文件上传 API
app.post('/api/messages/upload', requireAuth, msgUpload.single('file'), (req, res) => {
  if (!req.file) return res.json({ok:false, error:'请选择文件'});
  res.json({ok:true, url:'/uploads/msg/'+req.file.filename, name:req.file.originalname, size:req.file.size, type:req.file.mimetype});
});

// 发送消息 API
app.post('/api/messages/send', requireAuth, (req, res) => {
  const data = readData();
  const content = (req.body.content||'').trim();
  if (!content) return res.json({error:'消息不能为空'});
  const target = req.body.target || '__all__';
  const isPrivate = target !== '__all__';
  let storeContent = content;
  // 私聊消息加密存储
  if (isPrivate) {
    const convKey = deriveConvKey(req.session.user.id, target);
    storeContent = encryptMsg(content, convKey);
  }
  const msg = {
    id: Date.now().toString() + Math.random().toString(36).slice(2,6),
    senderId: req.session.user.id,
    senderName: req.session.user.name,
    target: target,
    targetName: req.body.targetName || '',
    content: storeContent,
    encrypted: isPrivate ? true : false,
    fileUrl: req.body.fileUrl || '',
    fileName: req.body.fileName || '',
    fileSize: req.body.fileSize || '',
    fileType: req.body.fileType || '',
    orderCard: req.body.orderCard || '',
    timestamp: new Date().toISOString(),
    readBy: []
  };
  if (!data.messages) data.messages = [];
  data.messages.push(msg);
  // 只保留最近1000条
  if (data.messages.length > 1000) data.messages = data.messages.slice(-1000);
  saveData(data);
  logAction(req.session.user.name,'发送消息','给:'+(msg.targetName||'所有人')+' 内容:'+content.slice(0,30)+(content.length>30?'...':''));
  res.json({ok:true});
});

// 未读消息计数 API
app.get('/api/messages/unread', requireAuth, (req, res) => {
  const data = readData();
  const userId = req.session.user.id;
  const unread = (data.messages||[]).filter(m => {
    if (m.senderId === userId) return false;
    return (m.target === '__all__' || m.target === userId) && !(m.readBy||[]).includes(userId);
  }).length;
  res.json({ unread });
});

// 师傅端未读消息计数 API
app.get('/api/tech/messages/unread', requireTech, (req, res) => {
  const data = readData();
  const techName = req.session.techUser.name;
  const unread = (data.messages||[]).filter(m => {
    if (m.senderName === techName) return false;
    return m.target === '__all__' && !(m.readBy||[]).includes(techName);
  }).length;
  res.json({ count: unread });
});

// 师傅端消息页面（支持发送）
app.get('/tech/messages', requireTech, (req, res) => {
  const data = readData();
  const tech = req.session.techUser;
  const allMsgs = (data.messages||[]).filter(m => m.target === '__all__').slice(-100);

  const rows = allMsgs.map(m => {
    const isMe = m.senderName === tech.name || m.senderId === 'tech_'+tech.id;
    const time = new Date(m.timestamp);
    const timeStr = time.getHours().toString().padStart(2,'0')+':'+time.getMinutes().toString().padStart(2,'0');
    const align = isMe ? 'right' : 'left';
    const bg = isMe ? '#2563eb' : '#f1f5f9';
    const color = isMe ? '#fff' : '#1e293b';
    let html = `<div style="display:flex;justify-content:${align};margin-bottom:12px"><div style="max-width:75%;background:${bg};color:${color};border-radius:12px;padding:10px 14px;font-size:14px;line-height:1.5">`;
    if (!isMe) html += `<div style="font-size:11px;opacity:.6;margin-bottom:2px">${m.senderName}</div>`;
    if (m.content) html += `<div>${m.content}</div>`;
    if (m.fileUrl) {
      const isImg = m.fileType && m.fileType.startsWith('image/');
      if (isImg) html += `<div style="margin-top:6px"><img src="${m.fileUrl}" style="max-width:200px;border-radius:8px;cursor:pointer" onclick="window.open(this.src)"></div>`;
      else html += `<div style="margin-top:6px;padding-top:6px"><a href="${m.fileUrl}" target="_blank" style="color:inherit;text-decoration:underline;font-size:12px">📎 ${m.fileName||'附件'}</a></div>`;
    }
    if (m.orderCard) {
      try {
        const card = JSON.parse(m.orderCard);
        html += `<div style="margin-top:6px;padding:8px;background:rgba(255,255,255,.15);border-radius:8px;font-size:12px">📋 ${card.no}<br>${card.name||''} · ${card.status}</div>`;
      } catch(e) {}
    }
    html += `<div style="font-size:10px;opacity:.5;margin-top:3px;text-align:${align}">${timeStr}</div></div></div>`;
    return html;
  }).join('') || '<div style="text-align:center;padding:40px 0;color:#94a3b8;font-size:14px">暂无消息</div>';

  res.send(`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>消息 - 师傅工作台</title>
<script src="${tailwindSrc}"></script>
<style>*{font-family:-apple-system,'PingFang SC','Microsoft YaHei',sans-serif}body{background:#f1f5f9}</style></head><body>
<div class="flex h-screen">
  <aside class="w-56 bg-slate-900 text-white flex flex-col flex-shrink-0">
    <div class="p-5 border-b border-slate-700"><h1 class="text-base font-bold text-green-400">🔧 师傅工作台</h1><p class="text-xs text-slate-400 mt-1">${tech.name}</p></div>
    <nav class="flex-1 p-3 space-y-1">
      <a href="/tech/dashboard" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的工单</a>
      <a href="/tech/profile" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的绩效</a>
      <a href="/tech/messages" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm bg-white/10">📨 消息</a>
      <a href="#" onclick="showBulletinHistory();return false" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">历史公告</a>
      <div class="border-t border-slate-700 my-2"></div>
      <a href="/tech/logout" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-red-300 hover:text-red-200">退出</a>
    </nav>
  </aside>
  <main class="flex-1 overflow-y-auto p-6">
    <div class="max-w-4xl mx-auto">
      <div class="mb-6"><h1 class="text-2xl font-bold text-slate-800">消息</h1><p class="text-sm text-slate-500 mt-1">店内沟通，可发送消息给管理员</p></div>
      <div class="bg-white rounded-xl border">
        <div id="msgList" style="min-height:300px;max-height:500px;overflow-y:auto;padding:16px">${rows}</div>
        <div style="border-top:1px solid #e2e8f0;padding:12px 16px;display:flex;gap:8px">
          <input type="text" id="techMsgInput" style="flex:1;border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;font-size:14px;outline:none" placeholder="输入消息..." onkeydown="if(event.key==='Enter')sendTechMsg()">
          <button onclick="sendTechMsg()" style="padding:8px 20px;background:#2563eb;color:#fff;border:none;border-radius:8px;font-size:14px;cursor:pointer">发送</button>
        </div>
      </div>
    </div>
  </main>
</div>
<script>
function sendTechMsg(){
  var input=document.getElementById('techMsgInput');
  var content=input.value.trim();
  if(!content)return;
  fetch('/api/tech/messages/send',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'content='+encodeURIComponent(content)}).then(function(r){return r.json()}).then(function(d){
    if(d.ok){input.value='';location.reload();}
    else alert(d.error||'发送失败');
  });
}
function showBulletinHistory(){
  fetch("/api/bulletins").then(function(r){return r.json()}).then(function(d){
    var b=d.bulletins||[];
    if(b.length===0){alert('暂无历史公告');return}
    var list=b.map(function(i){return '<div style="padding:10px 0;border-bottom:1px solid #eee"><div style="font-size:12px;color:#999;margin-bottom:4px">'+new Date(i.createdAt).toLocaleString('zh-CN')+'</div><div style="font-size:14px;color:#333;white-space:pre-wrap">'+i.content+'</div></div>'}).join('');
    var div=document.createElement("div");
    div.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;z-index:999";
    div.onclick=function(e){if(e.target===this)this.remove()};
    div.innerHTML='<div style="background:#fff;border-radius:16px;padding:24px;width:380px;max-width:90vw;max-height:80vh;overflow-y:auto;box-shadow:0 20px 60px rgba(0,0,0,.15)"><div style="display:flex;align-items:center;gap:8px;margin-bottom:16px"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg><span style="font-weight:700;font-size:16px">历史公告</span></div>'+list+'<button style="margin-top:16px;width:100%;padding:9px 0;background:#1a1d29;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer" onclick="this.parentNode.parentNode.remove()">关闭</button></div>';
    document.body.appendChild(div);
  });
}
setInterval(function(){location.reload()},30000);
</script>
</body></html>`);
});

// 师傅端发送消息 API
app.post('/api/tech/messages/send', requireTech, (req, res) => {
  try {
    const data = readData();
    const tech = req.session.techUser;
    const content = (req.body.content||'').trim();
    if (!content) return res.json({ok:false, error:'消息不能为空'});
    const msg = {
      id: Date.now().toString() + Math.random().toString(36).slice(2,6),
      senderId: 'tech_'+tech.id,
      senderName: tech.name + ' (师傅)',
      target: '__all__',
      targetName: '所有人',
      content: content,
      encrypted: false,
      timestamp: new Date().toISOString(),
      readBy: []
    };
    if (!data.messages) data.messages = [];
    data.messages.push(msg);
    if (data.messages.length > 1000) data.messages = data.messages.slice(-1000);
    saveData(data);
    res.json({ok:true});
  } catch(e) { res.json({ok:false, error:e.message}); }
});

// 师傅端消息轮询 API
app.get('/api/tech/messages', requireTech, (req, res) => {
  const data = readData();
  const techName = req.session.techUser.name;
  const total = (data.messages||[]).filter(m => m.target === '__all__').length;
  const lastSeen = parseInt(req.query.last) || 0;
  res.json({ newCount: Math.max(0, total - lastSeen), total: total });
});

// 师傅端 - 订货查询
app.get('/tech/purchases', requireTech, (req, res) => {
  const data = readData();
  const tech = req.session.techUser;
  const list = (data.purchases||[]).slice().reverse();
  const rows = list.map(p => {
    const stLabel = {pending:'待下单',ordered:'已下单',partial:'部分到货',received:'已到货',cancelled:'已取消'};
    const stColor = {pending:'bg-orange-100 text-orange-600',ordered:'bg-blue-100 text-blue-600',partial:'bg-yellow-100 text-yellow-700',received:'bg-green-100 text-green-700',cancelled:'bg-red-100 text-red-600'};
    const itemsCount = (p.items||[]).length;
    return `<tr class="border-b hover:bg-slate-50"><td class="px-4 py-3 font-mono text-xs">${p.purchaseNo}</td><td class="px-4 py-3 text-sm">${p.supplierName||'-'}</td><td class="px-4 py-3 text-center">${itemsCount}</td><td class="px-4 py-3"><span class="badge ${stColor[p.status]||''}">${stLabel[p.status]||p.status}</span></td><td class="px-4 py-3 text-xs text-slate-500">${new Date(p.createdAt).toLocaleDateString('zh-CN')}</td><td class="px-4 py-3"><a href="/purchase/${p.id}" class="text-blue-600 text-xs hover:underline" target="_blank">查看</a></td></tr>`;
  }).join('') || '<tr><td colspan="6" class="text-center py-8 text-slate-400">暂无订货记录</td></tr>';
  const ts = 'https://cdn.tailwindcss.com';
  res.send('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>📦 订货查询 - 师傅工作台</title><script src="'+ts+'"></script><style>*{font-family:-apple-system,\'PingFang SC\',\'Microsoft YaHei\',sans-serif}body{background:#f1f5f9}.badge{padding:2px 10px;border-radius:999px;font-size:.75rem;font-weight:600}</style></head><body><div class="flex h-screen"><aside class="w-56 bg-slate-900 text-white flex flex-col flex-shrink-0"><div class="p-5 border-b border-slate-700"><h1 class="text-base font-bold text-green-400">🔧 师傅工作台</h1><p class="text-xs text-slate-400 mt-1">'+tech.name+'</p></div><nav class="flex-1 p-3 space-y-1"><a href="/tech/dashboard" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的工单</a><a href="/tech/profile" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的绩效</a><a href="/tech/messages" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📨 消息</a><a href="/tech/purchases" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm bg-white/10">📦 订货查询</a><a href="/tech/knowledge" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📚 维修知识库</a><a href="/tech/transfers" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">🔄 门店调货</a><div class="border-t border-slate-700 my-2"></div><a href="/tech/logout" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-red-300 hover:text-red-200">退出</a></nav></aside><main class="flex-1 overflow-y-auto p-6"><div class="max-w-6xl mx-auto"><div class="mb-6"><h1 class="text-2xl font-bold text-slate-800">📦 订货查询</h1><p class="text-sm text-slate-500 mt-1">查看采购订货记录</p></div><div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-3">单号</th><th class="px-4 py-3">供应商</th><th class="px-4 py-3 text-center">项目数</th><th class="px-4 py-3">状态</th><th class="px-4 py-3">日期</th><th class="px-4 py-3">操作</th></tr></thead><tbody>'+rows+'</tbody></table></div></div></main></div></body></html>');
});

// 师傅端 - 维修知识库
app.get('/tech/knowledge', requireTech, (req, res) => {
  const data = readData();
  const tech = req.session.techUser;
  const kw = (req.query.keyword||'').trim().toLowerCase();
  let articles = data.knowledge || [];
  if (kw) articles = articles.filter(a => (a.title||'').toLowerCase().includes(kw) || (a.content||'').toLowerCase().includes(kw));
  articles = articles.slice().reverse();
  const cards = articles.map(a => '<div class="bg-white rounded-xl border p-5 hover:shadow-md transition-shadow"><h3 class="font-semibold mb-1">'+a.title+'</h3><div class="text-xs text-slate-400 mb-2">'+(a.category||'通用')+' · '+(a.author||'')+' · '+new Date(a.createdAt).toLocaleDateString('zh-CN')+'</div><p class="text-sm text-slate-600 whitespace-pre-wrap">'+((a.content||'').substring(0,300))+((a.content||'').length>300?'...':'')+'</p></div>').join('') || '<div class="text-center py-12 text-slate-400 col-span-full">暂无知识库内容</div>';
  const ts2 = 'https://cdn.tailwindcss.com';
  res.send('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>📚 维修知识库 - 师傅工作台</title><script src="'+ts2+'"></script><style>*{font-family:-apple-system,\'PingFang SC\',\'Microsoft YaHei\',sans-serif}body{background:#f1f5f9}</style></head><body><div class="flex h-screen"><aside class="w-56 bg-slate-900 text-white flex flex-col flex-shrink-0"><div class="p-5 border-b border-slate-700"><h1 class="text-base font-bold text-green-400">🔧 师傅工作台</h1><p class="text-xs text-slate-400 mt-1">'+tech.name+'</p></div><nav class="flex-1 p-3 space-y-1"><a href="/tech/dashboard" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的工单</a><a href="/tech/profile" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的绩效</a><a href="/tech/messages" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📨 消息</a><a href="/tech/purchases" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📦 订货查询</a><a href="/tech/knowledge" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm bg-white/10">📚 维修知识库</a><a href="/tech/transfers" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">🔄 门店调货</a><div class="border-t border-slate-700 my-2"></div><a href="/tech/logout" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-red-300 hover:text-red-200">退出</a></nav></aside><main class="flex-1 overflow-y-auto p-6"><div class="max-w-6xl mx-auto"><div class="mb-6"><h1 class="text-2xl font-bold text-slate-800">📚 维修知识库</h1><p class="text-sm text-slate-500 mt-1">查阅维修知识和技术资料</p></div><form class="mb-4"><input type="text" name="keyword" value="'+(req.query.keyword||'')+'" placeholder="搜索知识库..." class="w-full max-w-md border rounded-lg px-3 py-2 text-sm" onchange="this.form.submit()"></form><div class="grid grid-cols-1 md:grid-cols-2 gap-4">'+cards+'</div></div></main></div></body></html>');
});

// 师傅端 - 门店调货查询
app.get('/tech/transfers', requireTech, (req, res) => {
  const data = readData();
  const tech = req.session.techUser;
  const stores = data.stores || [];
  const storeMap = {}; stores.forEach(s => storeMap[s.id] = s.name);
  const list = (data.transfers||[]).slice().reverse();
  const stLabel = {pending:'待核准',requested:'待核准',approved:'已核准',packing:'打包中',packed:'已打包',delivering:'配送中',received:'已签收',cancelled:'已取消'};
  const stTag = {pending:'bg-orange-100 text-orange-600',requested:'bg-orange-100 text-orange-600',approved:'bg-blue-100 text-blue-600',packing:'bg-yellow-100 text-yellow-700',packed:'bg-purple-100 text-purple-600',delivering:'bg-cyan-100 text-cyan-600',received:'bg-green-100 text-green-700',cancelled:'bg-red-100 text-red-600'};
  const rows = list.map(t => '<tr class="border-b hover:bg-slate-50"><td class="px-4 py-3 font-mono text-xs">'+t.transferNo+'</td><td class="px-4 py-3 text-sm">'+(storeMap[t.fromStoreId]||t.fromStoreName||'-')+'</td><td class="px-4 py-3 text-sm">'+(storeMap[t.toStoreId]||t.toStoreName||'-')+'</td><td class="px-4 py-3 text-center">'+((t.items||[]).length)+'</td><td class="px-4 py-3"><span class="badge '+(stTag[t.status]||'')+'">'+(stLabel[t.status]||t.status)+'</span></td><td class="px-4 py-3 text-xs text-slate-500">'+new Date(t.createdAt).toLocaleDateString('zh-CN')+'</td><td class="px-4 py-3"><a href="/transfer/'+t.id+'" class="text-blue-600 text-xs hover:underline" target="_blank">查看</a></td></tr>').join('') || '<tr><td colspan="7" class="text-center py-8 text-slate-400">暂无调货记录</td></tr>';
  const ts3 = 'https://cdn.tailwindcss.com';
  res.send('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>🔄 门店调货 - 师傅工作台</title><script src="'+ts3+'"></script><style>*{font-family:-apple-system,\'PingFang SC\',\'Microsoft YaHei\',sans-serif}body{background:#f1f5f9}.badge{padding:2px 10px;border-radius:999px;font-size:.75rem;font-weight:600}</style></head><body><div class="flex h-screen"><aside class="w-56 bg-slate-900 text-white flex flex-col flex-shrink-0"><div class="p-5 border-b border-slate-700"><h1 class="text-base font-bold text-green-400">🔧 师傅工作台</h1><p class="text-xs text-slate-400 mt-1">'+tech.name+'</p></div><nav class="flex-1 p-3 space-y-1"><a href="/tech/dashboard" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的工单</a><a href="/tech/profile" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的绩效</a><a href="/tech/messages" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📨 消息</a><a href="/tech/purchases" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📦 订货查询</a><a href="/tech/knowledge" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📚 维修知识库</a><a href="/tech/transfers" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm bg-white/10">🔄 门店调货</a><div class="border-t border-slate-700 my-2"></div><a href="/tech/logout" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-red-300 hover:text-red-200">退出</a></nav></aside><main class="flex-1 overflow-y-auto p-6"><div class="max-w-6xl mx-auto"><div class="mb-6"><h1 class="text-2xl font-bold text-slate-800">🔄 门店调货</h1><p class="text-sm text-slate-500 mt-1">查看门店间调货记录</p></div><div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-3">单号</th><th class="px-4 py-3">调出门店</th><th class="px-4 py-3">调入门店</th><th class="px-4 py-3 text-center">项目数</th><th class="px-4 py-3">状态</th><th class="px-4 py-3">日期</th><th class="px-4 py-3">操作</th></tr></thead><tbody>'+rows+'</tbody></table></div></div></main></div></body></html>');
});



// ========== 操作日志 ==========
app.get('/logs', requireAdmin, (req, res) => {
  const data = readData();
  const allLogs = (data.activityLog||[]).slice().reverse();

  // 筛选
  const keyword = (req.query.keyword||'').trim().toLowerCase();
  const filterAction = req.query.action || '';
  let filtered = allLogs;
  if (filterAction) filtered = filtered.filter(l => l.action === filterAction || l.action.includes(filterAction));
  if (keyword) filtered = filtered.filter(l => (l.detail||'').toLowerCase().includes(keyword) || (l.user||'').toLowerCase().includes(keyword));

  // 分页
  const pageSize = 50;
  const page = parseInt(req.query.page) || 1;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const curPage = Math.min(page, totalPages);
  const paged = filtered.slice((curPage-1)*pageSize, curPage*pageSize);

  // 日志颜色映射
  function logColor(action) {
    if (!action) return 'bg-slate-100 text-slate-600';
    if (action.includes('创建')||action.includes('登录')) return 'bg-green-100 text-green-700';
    if (action.includes('删除')) return 'bg-red-100 text-red-700';
    if (action.includes('入库')||action.includes('编辑')||action.includes('设置')) return 'bg-blue-100 text-blue-700';
    if (action.includes('备份')) return 'bg-purple-100 text-purple-700';
    if (action.includes('密码')) return 'bg-orange-100 text-orange-700';
    if (action.includes('出库')||action.includes('移除')) return 'bg-red-100 text-red-700';
    if (action.includes('转让')||action.includes('指派')) return 'bg-cyan-100 text-cyan-700';
    return 'bg-slate-100 text-slate-600';
  }

  const rows = paged.map(l => {
    const t = new Date(l.time);
    const ts = isNaN(t.getTime()) ? l.time : t.toLocaleString('zh-CN');
    const user = (l.user||'').replace(/[<>&"']/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
    const detail = (l.detail||'-').replace(/[<>&"']/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
    return `<tr class="border-b border-slate-50 hover:bg-slate-50 transition"><td class="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">${ts}</td><td class="px-4 py-3 text-xs font-medium text-slate-700">${user}</td><td class="px-4 py-3"><span class="inline-block px-2.5 py-1 rounded-md text-xs font-medium ${logColor(l.action)}">${l.action||'-'}</span></td><td class="px-4 py-3 text-xs text-slate-500 max-w-xs truncate" title="${detail}">${detail}</td></tr>`;
  }).join('') || '<tr><td colspan="4" class="px-4 py-16 text-center text-slate-400">暂无匹配的日志</td></tr>';

  // 操作类型列表（用于下拉筛选）
  const actionTypes = [...new Set(allLogs.map(l => l.action).filter(Boolean))];

  // 页码链接
  function pageLink(p, label) {
    const params = new URLSearchParams(req.query);
    params.set('page', p);
    return '/logs?'+params.toString();
  }
  let pagination = '';
  if (totalPages > 1) {
    let pages = '';
    for (let i = Math.max(1, curPage-3); i <= Math.min(totalPages, curPage+3); i++) {
      pages += `<a href="${pageLink(i)}" class="px-3 py-1.5 text-xs rounded-lg transition ${i===curPage?'bg-blue-600 text-white':'bg-slate-100 text-slate-600 hover:bg-slate-200'}">${i}</a>`;
    }
    pagination = `<div class="flex items-center justify-between px-5 py-3 border-t border-slate-100"><span class="text-xs text-slate-400">共 ${filtered.length} 条，第 ${curPage}/${totalPages} 页</span><div class="flex gap-1">${curPage>1?'<a href="'+pageLink(curPage-1)+'" class="px-3 py-1.5 text-xs rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200">上一页</a>':''}${pages}${curPage<totalPages?'<a href="'+pageLink(curPage+1)+'" class="px-3 py-1.5 text-xs rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200">下一页</a>':''}</div></div>`;
  }

  res.send(html('操作日志', `
  <div class="max-w-7xl mx-auto">
    <div class="flex items-center justify-between mb-6"><div><h1 class="page-title">操作日志</h1><p class="page-sub">系统操作记录</p></div><div class="flex gap-2 items-center"><span class="text-xs text-slate-400">共 ${allLogs.length} 条记录</span><button onclick="exportLogs()" class="px-3 py-1.5 bg-green-600 hover:bg-green-500 text-white text-xs rounded-lg transition">导出</button><button onclick="clearLogs()" class="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white text-xs rounded-lg transition">一键清除</button></div></div>
    <div class="bg-white rounded-xl border mb-4">
      <form method="GET" class="flex gap-3 items-center p-4 flex-wrap">
        <input type="text" name="keyword" value="${req.query.keyword||''}" placeholder="搜索操作人或详情..." class="border rounded-lg px-3 py-2 text-sm min-w-[180px]">
        <select name="action" class="border rounded-lg px-3 py-2 text-sm">
          <option value="">全部操作</option>
          ${actionTypes.map(a => `<option value="${a}" ${filterAction===a?'selected':''}>${a}</option>`).join('')}
        </select>
        <button type="submit" class="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm">搜索</button>
        ${keyword||filterAction?'<a href="/logs" class="text-sm text-slate-400 hover:text-slate-600">清除筛选</a>':''}
      </form>
    </div>
    <div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-3">时间</th><th class="px-4 py-3">操作人</th><th class="px-4 py-3">操作</th><th class="px-4 py-3">详情</th></tr></thead><tbody>${rows}</tbody></table>${pagination}</div>
  </div>
  <script>
  function exportLogs(){
    var kw = encodeURIComponent('${keyword||''}');
    var act = encodeURIComponent('${filterAction||''}');
    window.open('/api/logs/export?keyword='+kw+'&action='+act, '_blank');
  }
  function clearLogs(){
    if(!confirm('⚠️ 确认要清除所有操作日志？\\n\\n此操作不可恢复！')) return;
    if(!confirm('⚠️ 再次确认：确定要删除全部操作日志记录吗？')) return;
    var btn = event.target; btn.textContent='清除中...'; btn.disabled=true;
    fetch('/api/logs/clear', {method:'POST'}).then(function(r){return r.json()}).then(function(d){
      if(d.ok) location.reload();
      else alert('失败:'+d.msg);
    }).catch(function(e){alert('请求失败');}).finally(function(){btn.textContent='一键清除';btn.disabled=false});
  }
  </script>`, req.session.user));
});



// ========== 操作日志 API ==========

// 清除全部操作日志
app.post('/api/logs/clear', requireAdmin, (req, res) => {
  try {
    const data = readData();
    data.activityLog = [{ user: '系统', action: '清除日志', detail: '清空了全部操作日志', time: new Date().toISOString() }];
    saveData(data);
    logAction(req.session.user.name, '清除日志', '清空了全部操作日志');
    res.json({ok:true, msg:'操作日志已清除'});
  } catch(e) {
    res.json({ok:false, msg:e.message});
  }
});

// 导出操作日志（CSV格式）
app.get('/api/logs/export', requireAdmin, (req, res) => {
  const data = readData();
  let logs = (data.activityLog||[]).slice().reverse();
  const kw = (req.query.keyword||'').trim().toLowerCase();
  const act = req.query.action||'';
  if (kw) logs = logs.filter(l => (l.detail||'').toLowerCase().includes(kw) || (l.user||'').toLowerCase().includes(kw));
  if (act) logs = logs.filter(l => l.action === act || l.action.includes(act));
  
  // BOM for Excel UTF-8
  let csv = '\uFEFF时间,操作人,操作,详情\n';
  logs.forEach(l => {
    const t = l.time ? new Date(l.time).toLocaleString('zh-CN') : '-';
    const u = (l.user||'-').replace(/,/g, '，');
    const a = (l.action||'-').replace(/,/g, '，');
    const d = (l.detail||'-').replace(/,/g, '，').replace(/\n/g, ' ');
    csv += `"${t}","${u}","${a}","${d}"\n`;
  });
  const filename = '操作日志_' + new Date().toISOString().slice(0,10) + '.csv';
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename=' + encodeURIComponent(filename));
  res.send(csv);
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



// ========== 供应商详情页 ==========
app.get('/supplier/:id', requirePerm('purchase:*'), (req, res) => {
  const data = readData();
  const s = (data.suppliers||[]).find(x => x.id === req.params.id);
  if (!s) return res.send(html('错误','<div class="text-center py-12"><h2>供应商不存在</h2><a href="/suppliers" class="text-blue-600 mt-4 inline-block">返回列表</a></div>', req.session.user));
  // 统计该供应商的配件数
  const partsCount = (data.parts||[]).filter(p => (p.supplier||'').toLowerCase() === (s.name||'').toLowerCase()).length;
  // 该供应商的订货单
  const purchases = (data.purchases||[]).filter(p => (p.supplierName||'').toLowerCase() === (s.name||'').toLowerCase());
  const pchTotal = purchases.reduce((sum, p) => sum + p.items.reduce((si,i) => si+(i.price||0)*(i.qty||0), 0), 0);
  res.send(html(s.name+' - 供应商详情', `
  <div class="max-w-4xl mx-auto">
    <div class="flex items-center gap-3 mb-6">
      <a href="/suppliers" class="text-slate-400 hover:text-slate-600">&larr; 返回</a>
      <div class="flex-1"><h1 class="text-2xl font-bold">${s.name}</h1><p class="text-sm text-slate-500">${s.contact||'-'} · ${s.phone||'-'}</p></div>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      <div class="stat-card"><div class="stat-icon" style="background:rgba(139,92,246,.12);color:#8b5cf6"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg></div><div class="stat-label">关联配件</div><div class="stat-value">${partsCount}</div></div>
      <div class="stat-card"><div class="stat-icon" style="background:rgba(245,158,11,.12);color:#f59e0b"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z"/></svg></div><div class="stat-label">订货单数</div><div class="stat-value">${purchases.length}</div></div>
      <div class="stat-card"><div class="stat-icon" style="background:rgba(16,185,129,.12);color:#10b981"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg></div><div class="stat-label">订货总额</div><div class="stat-value text-green-600">¥${pchTotal.toFixed(2)}</div></div>
    </div>
    <div class="bg-white rounded-xl border p-6 mb-6">
      <div class="flex items-center justify-between mb-4"><h3 class="font-semibold">供应商信息</h3><a href="#" onclick="showEdit('${s.id}','${s.name.replace(/'/g,"\\'")}','${(s.contact||'').replace(/'/g,"\\'")}','${(s.phone||'').replace(/'/g,"\\'")}','${(s.address||'').replace(/'/g,"\\'")}')" class="text-blue-600 text-xs hover:underline">编辑</a></div>
      <div class="grid grid-cols-2 gap-4 text-sm"><div><span class="text-slate-400">名称：</span>${s.name}</div><div><span class="text-slate-400">联系人：</span>${s.contact||'-'}</div><div><span class="text-slate-400">电话：</span>${s.phone||'-'}</div><div><span class="text-slate-400">地址：</span>${s.address||'-'}</div><div><span class="text-slate-400">创建时间：</span>${s.createdAt ? new Date(s.createdAt).toLocaleDateString('zh-CN') : '-'}</div></div>
    </div>
    <!-- 编辑弹窗 -->
    <div id="supplierModal" class="fixed inset-0 z-50 hidden flex items-center justify-center bg-black/30" onclick="if(event.target===this)hideModal()">
      <div class="bg-white rounded-xl p-6 w-full max-w-md shadow-xl mx-4" onclick="event.stopPropagation()">
        <h2 class="text-lg font-bold mb-4">编辑供应商</h2>
        <form method="POST" action="/supplier/${s.id}/update" class="space-y-4">
          <input type="hidden" name="id" value="${s.id}">
          <div><label class="block text-sm font-medium mb-1">名称 *</label><input type="text" name="name" id="supName" required class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div><label class="block text-sm font-medium mb-1">联系人</label><input type="text" name="contact" id="supContact" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div><label class="block text-sm font-medium mb-1">电话</label><input type="text" name="phone" id="supPhone" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div><label class="block text-sm font-medium mb-1">地址</label><input type="text" name="address" id="supAddr" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
          <div class="flex gap-2 pt-2"><button type="submit" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">保存</button><button type="button" onclick="hideModal()" class="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</button></div>
        </form>
      </div>
    </div>
  </div>
  <script>
  function showEdit(id,name,contact,phone,addr){
    document.getElementById('supName').value=name;document.getElementById('supContact').value=contact;document.getElementById('supPhone').value=phone;document.getElementById('supAddr').value=addr;document.getElementById('supplierModal').classList.remove('hidden');
  }
  function hideModal(){document.getElementById('supplierModal').classList.add('hidden');}
  </script>`, req.session.user));
});



// ========== 供应商编辑 ==========
app.post('/supplier/:id/update', requirePerm('purchase:*'), (req, res) => {
  try {
    const data = readData();
    const s = (data.suppliers||[]).find(x => x.id === req.params.id);
    if (!s) return res.redirect('/suppliers');
    s.name = req.body.name || s.name;
    s.contact = req.body.contact || '';
    s.phone = req.body.phone || '';
    s.address = req.body.address || '';
    saveData(data);
    logAction(req.session.user.name, '编辑供应商', s.name);
    res.redirect('/supplier/'+s.id);
  } catch(e) { logAction(req.session.user.name, '编辑供应商出错', e.message); res.redirect('/suppliers'); }
});



// ========== 供应商导出 ==========
app.get('/api/export/suppliers', requirePerm('purchase:*'), (req, res) => {
  try {
    const data = readData();
    const wb = require('xlsx').utils.book_new();
    const ws = require('xlsx').utils.json_to_sheet((data.suppliers||[]).map(s => ({'名称':s.name,'联系人':s.contact||'','电话':s.phone||'','地址':s.address||''})));
    require('xlsx').utils.book_append_sheet(wb, ws, '供应商');
    const buf = require('xlsx').write(wb, {type:'buffer', bookType:'xlsx'});
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename='+encodeURIComponent('供应商列表.xlsx'));
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败'); }
});



// ========== 客户查询 ==========
app.get('/track', (req, res) => {
  const s = readData().settings;
  const localTW = fs.existsSync(path.join(PUBLIC_DIR,'js/tailwind.js'))?'/js/tailwind.js':tailwindSrc;
  res.send(`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>维修进度查询 - ${sanitize(s.storeName)}</title>
<script src="${localTW}"></script>
<style>*{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#f0f4ff,#e8f0fe);padding:20px}</style>
</head><body>
<div style="width:100%;max-width:480px;animation:fadeUp .5s ease-out"><style>@keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}</style>
  <div class="text-center mb-8">
    <div style="display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;background:linear-gradient(135deg,#3b82f6,#2563eb);border-radius:16px;margin-bottom:16px">
      <svg width="24" height="24" fill="none" stroke="#fff" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
    </div>
    <h1 style="font-size:22px;font-weight:700;color:#1e293b;margin-bottom:4px">维修进度查询</h1>
    <p style="font-size:14px;color:#64748b">${sanitize(s.storeName)} | ${sanitize(s.storePhone)}</p>
  </div>
  <div style="background:#fff;border-radius:16px;padding:28px 24px;box-shadow:0 4px 20px rgba(0,0,0,.06);border:1px solid #e2e8f0">
    <form method="POST" action="/track" style="display:flex;flex-direction:column;gap:16px">
      <div><label style="display:block;font-size:13px;font-weight:500;color:#475569;margin-bottom:5px">客户姓名</label><input type="text" name="customerName" required style="width:100%;padding:11px 14px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;outline:none;transition:border-color .2s" onfocus="this.style.borderColor='#3b82f6'" onblur="this.style.borderColor='#cbd5e1'"></div>
      <div><label style="display:block;font-size:13px;font-weight:500;color:#475569;margin-bottom:5px">联系电话</label><input type="text" name="customerPhone" required style="width:100%;padding:11px 14px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;outline:none;transition:border-color .2s" onfocus="this.style.borderColor='#3b82f6'" onblur="this.style.borderColor='#cbd5e1'"></div>
      <button type="submit" style="width:100%;padding:12px;background:linear-gradient(135deg,#3b82f6,#2563eb);color:#fff;border:none;border-radius:10px;font-size:15px;font-weight:600;cursor:pointer;transition:all .2s;margin-top:4px" onmouseover="this.style.transform='translateY(-1px)'" onmouseout="this.style.transform='translateY(0)'">查询维修进度</button>
    </form>
  </div>
  <div style="text-align:center;margin-top:20px"><a href="/login" style="color:#64748b;font-size:13px;text-decoration:none" onmouseover="this.style.color='#3b82f6'" onmouseout="this.style.color='#64748b'">管理员登录</a></div>
</div></body></html>`);
});

app.post('/track', (req, res) => {
  const data = readData();
  const s = data.settings;
  const localTW = fs.existsSync(path.join(PUBLIC_DIR,'js/tailwind.js'))?'/js/tailwind.js':tailwindSrc;
  const { customerName, customerPhone } = req.body;
  const name = (customerName||'').trim();
  const phone = (customerPhone||'').trim();
  if (!name || !phone) {
    return res.redirect('/track?msg='+encodeURIComponent('请输入姓名和电话'));
  }

  // 查找该客户的所有工单（按姓名+电话匹配，去除前后空格）
  const orders = data.orders.filter(o =>
    (o.customerName||'').trim() === name &&
    (o.customerPhone||'').trim() === phone
  ).reverse(); // 最新的在前

  if (orders.length === 0) {
    return res.send(`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>查询结果 - ${sanitize(s.storeName)}</title><script src="${localTW}"></script><style>*{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#f0f4ff,#e8f0fe);padding:20px}</style></head><body><div style="background:#fff;border-radius:16px;padding:28px 24px;max-width:480px;width:100%;box-shadow:0 4px 20px rgba(0,0,0,.06);text-align:center"><div style="width:48px;height:48px;background:#fef2f2;border-radius:12px;display:flex;align-items:center;justify-content:center;margin:0 auto 12px"><svg width="24" height="24" fill="none" stroke="#ef4444" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z"/></svg></div><h2 style="font-size:16px;font-weight:600;color:#1e293b;margin-bottom:6px">未找到匹配工单</h2><p style="font-size:13px;color:#64748b;margin-bottom:16px">请检查姓名和电话是否正确</p><a href="/track" style="display:inline-block;padding:10px 24px;background:#3b82f6;color:#fff;border-radius:10px;text-decoration:none;font-size:14px;font-weight:500">重新查询</a></div></body></html>`);
  }

  // 多工单列表
  const sm = {'待处理':'background:#fed7aa;color:#c2410c','维修中':'background:#dbeafe;color:#2563eb','已完成':'background:#dcfce7;color:#16a34a','已取消':'background:#e5e7eb;color:#6b7280'};
  const totalSpent = orders.reduce((s,o) => s + (o.totalFee||0), 0);

  const listHtml = orders.map((o, idx) => {
    const oHtml = `<div class="order-card" id="oc-${idx}">
      <div class="order-header" onclick="toggleOrder(${idx})">
        <div class="flex-1"><span class="font-mono" style="font-size:13px">${o.orderNo}</span><span style="margin-left:8px;font-size:12px;color:#64748b">${o.repairType||'通用'}</span></div>
        <div style="display:flex;align-items:center;gap:8px">
          <span style="padding:2px 10px;border-radius:999px;font-size:11px;font-weight:600;${sm[o.status]||'background:#e5e7eb;color:#6b7280'}">${o.status}</span>
          <span style="font-weight:600;font-size:13px;color:#2563eb">¥${(o.totalFee||0).toFixed(2)}</span>
          <svg class="arrow" style="width:16px;height:16px;color:#94a3b8;transition:transform .2s" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg>
        </div>
      </div>
      <div class="order-detail" style="display:none;padding:12px 16px 4px;border-top:1px solid #e2e8f0">
        <div class="info-row"><span style="color:#64748b">设备</span><span>${o.deviceType||'-'} ${o.deviceModel||''}</span></div>
        <div class="info-row"><span style="color:#64748b">故障</span><span>${(o.faultDescription||'').substring(0,60)}</span></div>
        <div class="info-row"><span style="color:#64748b">师傅</span><span>${o.technician||'待指派'}</span></div>
        <div class="info-row"><span style="color:#64748b">提交时间</span><span>${new Date(o.createdAt).toLocaleString('zh-CN')}</span></div>
        ${o.completedAt ? '<div class="info-row"><span style="color:#64748b">完成时间</span><span>'+new Date(o.completedAt).toLocaleString('zh-CN')+'</span></div>' : ''}
        <div class="info-row"><span style="color:#64748b">费用明细</span><span>配件 ¥${(o.partsCost||0).toFixed(2)} + 人工 ¥${(o.laborFee||0).toFixed(2)}</span></div>
        ${o.rating > 0 ? '<div class="info-row"><span style="color:#64748b">评价</span><span style="color:#eab308">'+'★'.repeat(o.rating)+'☆'.repeat(5-o.rating)+(o.ratingNote?' "'+sanitize(o.ratingNote)+'"':'')+'</span></div>' : ''}
        <div style="margin-top:6px;padding-top:8px;border-top:1px dashed #e2e8f0">
          <div style="font-size:12px;color:#64748b;margin-bottom:6px">处理进度：</div>
          <div style="display:flex;flex-direction:column;gap:4px;padding-left:4px">
            ${renderTimeline(o.timeline, 5)}
          </div>
        </div>
      </div>
    </div>`;
    return oHtml;
  }).join('');

  res.send(`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>查询结果 - ${sanitize(s.storeName)}</title>
<script src="${localTW}"></script>
<style>
*{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;margin:0;padding:0;box-sizing:border-box}
body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#f0f4ff,#e8f0fe);padding:20px}
.info-row{display:flex;justify-content:space-between;padding:5px 0;font-size:13px}
.order-card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:10px;overflow:hidden;transition:box-shadow .2s}
.order-card:hover{box-shadow:0 2px 12px rgba(0,0,0,.06)}
.order-header{display:flex;align-items:center;padding:12px 16px;cursor:pointer;user-select:none}
.order-header:hover{background:#f8fafc}
.arrow.rotated{transform:rotate(180deg)}
</style></head><body>
<div style="width:100%;max-width:560px;animation:fadeUp .5s ease-out"><style>@keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}</style>
  <div style="text-align:center;margin-bottom:16px">
    <div style="display:inline-flex;align-items:center;justify-content:center;width:48px;height:48px;background:linear-gradient(135deg,#3b82f6,#2563eb);border-radius:14px;margin-bottom:10px">
      <svg width="22" height="22" fill="none" stroke="#fff" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
    </div>
    <h1 style="font-size:18px;font-weight:700;color:#1e293b">${sanitize(name)} 的维修记录</h1>
    <p style="font-size:13px;color:#64748b">${sanitize(s.storeName)} · 共 ${orders.length} 次维修 · 累计 ¥${totalSpent.toFixed(2)}</p>
  </div>
  <div style="margin-bottom:12px;display:flex;gap:8px;flex-wrap:wrap">
    ${['待处理','维修中','已完成','已取消'].map(st => {
      const cnt = orders.filter(o => o.status === st).length;
      return cnt > 0 ? `<span style="padding:4px 12px;border-radius:999px;font-size:12px;font-weight:500;${sm[st]}">${st} ${cnt}</span>` : '';
    }).filter(Boolean).join('')}
  </div>
  ${listHtml}
  <div style="text-align:center;margin-top:16px"><a href="/track" style="color:#3b82f6;font-size:13px;text-decoration:none;display:inline-block;padding:8px 20px;border:1px solid #dbeafe;border-radius:10px" onmouseover="this.style.background='#eff6ff'" onmouseout="this.style.background='transparent'">继续查询</a></div>
</div>
<script>
function toggleOrder(idx){
  const detail = document.getElementById('oc-'+idx).querySelector('.order-detail');
  const arrow = document.getElementById('oc-'+idx).querySelector('.arrow');
  const isOpen = detail.style.display !== 'none';
  detail.style.display = isOpen ? 'none' : 'block';
  arrow.classList.toggle('rotated');
}
</script>
</body></html>`);
});



// ========== 维修进度分享（直接链接） ==========
app.get('/track/:token', (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.shareToken === req.params.token) || data.orders.find(o => o.id === req.params.token);
  if (!order) return res.redirect('/track?msg='+encodeURIComponent('链接无效，请重新查询'));
  if (!order.shareToken) { order.shareToken = req.params.token; saveData(data); }
  const s = data.settings;
  const localTW = fs.existsSync(path.join(PUBLIC_DIR,'js/tailwind.js'))?'/js/tailwind.js':tailwindSrc;
  const sm = {'待处理':'background:#fed7aa;color:#c2410c','维修中':'background:#dbeafe;color:#2563eb','已完成':'background:#dcfce7;color:#16a34a','已取消':'background:#e5e7eb;color:#6b7280'};
  res.send('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>维修进度 - '+sanitize(s.storeName)+'</title><script src="'+localTW+'"></script><style>*{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;margin:0;padding:0;box-sizing:border-box}body{min-height:100vh;background:linear-gradient(135deg,#f0f4ff,#e8f0fe);padding:16px}.card{background:#fff;border-radius:16px;padding:24px;box-shadow:0 4px 20px rgba(0,0,0,.06);border:1px solid #e2e8f0;max-width:480px;margin:0 auto;animation:fadeUp .5s ease-out}@keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}.info-row{display:flex;justify-content:space-between;padding:6px 0;font-size:13px;border-bottom:1px solid #f1f5f9}.sm{display:flex;justify-content:center;margin-bottom:12px}.sm span{padding:4px 16px;border-radius:999px;font-size:13px;font-weight:600}.box{background:#f8fafc;border-radius:12px;padding:12px 16px;margin-bottom:12px}</style></head><body><div class="card"><div style="text-align:center;margin-bottom:12px"><div style="font-size:18px;font-weight:700;color:#1e293b">'+sanitize(s.storeName)+'</div><div style="font-size:12px;color:#64748b">维修进度 · '+order.orderNo+'</div></div><div class="sm"><span style="'+sm[order.status]+'">'+order.status+'</span></div><div class="box"><div class="info-row"><span style="color:#64748b">客户</span><span>'+order.customerName+'</span></div><div class="info-row"><span style="color:#64748b">设备</span><span>'+(order.deviceType||'-')+' '+(order.deviceModel||'')+'</span></div><div class="info-row"><span style="color:#64748b">故障</span><span>'+sanitize((order.faultDescription||'-').substring(0,50))+'</span></div><div class="info-row"><span style="color:#64748b">师傅</span><span>'+(order.technician||'待指派')+'</span></div><div class="info-row"><span style="color:#64748b">提交</span><span>'+new Date(order.createdAt).toLocaleString('zh-CN')+'</span></div>'+(order.completedAt?'<div class="info-row"><span style="color:#64748b">完成</span><span>'+new Date(order.completedAt).toLocaleString('zh-CN')+'</span></div>':'')+'</div><div style="font-size:13px;font-weight:600;margin-bottom:6px">处理进度</div><div style="padding-left:4px">'+renderTimeline(order.timeline, 10)+'</div><div style="margin-top:12px;padding-top:12px;border-top:1px solid #e2e8f0"><div class="info-row"><span style="color:#64748b">配件费</span><span>¥'+(order.partsCost||0).toFixed(2)+'</span></div><div class="info-row"><span style="color:#64748b">人工费</span><span>¥'+(order.laborFee||0).toFixed(2)+'</span></div><div class="info-row" style="font-weight:700;font-size:15px;border-bottom:none;padding-top:8px"><span>合计</span><span style="color:#2563eb">¥'+(order.totalFee||0).toFixed(2)+'</span></div></div><div style="text-align:center;margin-top:12px"><a href="/track" style="color:#3b82f6;font-size:12px;text-decoration:none">查询其他工单</a></div></div></body></html>');
});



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
      <div class="stat-card"><div class="stat-icon" style="background:rgba(245,158,11,.12);color:#f59e0b"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/></svg></div><div class="stat-label">客户数</div><div class="stat-value">${storeCustomers.length}</div><div class="text-xs text-slate-400 mt-1">员工 ${employees.length} 人 · 师傅 ${storeTechs.length} 人</div></div>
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
        { label: '工单数', data: ${JSON.stringify(monthOrders)}, backgroundColor: 'rgba(245,158,11,.5)', borderRadius: 4 }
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
      datasets: [{ data: ${payChartData}, backgroundColor: ['rgba(59,130,246,.7)','rgba(16,185,129,.7)','rgba(245,158,11,.7)','rgba(239,68,68,.7)','rgba(139,92,246,.7)','rgba(236,72,153,.7)'] }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'right', labels: { boxWidth: 12, padding: 6, font: { size: 11 } } } }
    }
  });
  </script>`, req.session.user));
});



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
        try { return new Date(o.createdAt).toDateString() === todayStr && o.status !== '已取消'; }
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
        <div class="stat-card"><div class="stat-icon" style="background:rgba(245,158,11,.12);color:#f59e0b"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg></div><div class="stat-label">总工单</div><div class="stat-value">${totalOrdersCount}</div></div>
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
      data: { labels: ${storeNames}, datasets: [{ label: '工单数', data: ${storeOrdersData}, backgroundColor: 'rgba(245,158,11,.6)', borderRadius: 4 }] },
      options: { responsive: true, maintainAspectRatio: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
    });
    </script>`, req.session.user));
  } catch(e) {
    console.error('[门店绩效错误]', e.stack||e.message);
    res.status(500).send(html('门店绩效对比', '<div class="max-w-lg mx-auto mt-20 text-center"><div class="text-5xl text-red-300 mb-4">⚠️</div><h2 class="text-lg font-bold text-slate-700 mb-2">数据加载失败</h2><p class="text-sm text-slate-400 mb-6">'+e.message+'</p><a href="/store-performance" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">刷新重试</a></div>', req.session.user));
  }
});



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
    return '<tr class="border-b border-slate-50 hover:bg-slate-50"><td class="px-4 py-3 font-mono text-xs">'+t.transferNo+'</td><td class="px-4 py-3 text-xs">'+(storeMap[t.fromStoreId]||t.fromStoreName||'-')+'</td><td class="px-4 py-3 text-xs">'+(storeMap[t.toStoreId]||t.toStoreName||'-')+'</td><td class="px-4 py-3 text-xs">'+qty+' 件</td><td class="px-4 py-3"><span class="badge '+(stTag[t.status]||stTag.pending)+'">'+(stLabel[t.status]||'待出库')+'</span></td><td class="px-4 py-3 text-xs text-slate-500">'+new Date(t.createdAt).toLocaleDateString('zh-CN')+'</td><td class="px-4 py-3"><a href="/transfer/'+t.id+'" class="text-blue-600 text-xs hover:underline">查看</a><a href="/transfer/'+t.id+'/delete" class="text-red-400 hover:text-red-600 text-xs ml-2" onclick="return confirm(\'确认删除？\')">删除</a></td></tr>';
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
  const tl = (t.timeline||[]).map(tx => '<div class="text-xs text-slate-400 px-3 py-1">'+new Date(tx.time).toLocaleString('zh-CN')+' '+tx.operator+' '+tx.action+'</div>').join('');
  const s = data.settings||{};
  const canOperate = t.status !== 'received' && t.status !== 'cancelled';
  // 配送方式标签
  const dmLabel = {staff:'店员配送',courier:'跑腿配送',logistics:'物流配送'};

  res.send(html('调货单 '+t.transferNo,
    '<div class="max-w-5xl mx-auto"><div class="flex items-center justify-between mb-6 no-print">' +
      '<div class="flex items-center gap-3"><a href="/transfers" class="text-slate-400 hover:text-slate-600">&larr;</a>' +
        '<div><h1 class="text-xl font-bold">调货单 '+t.transferNo+'</h1><p class="text-xs text-slate-400">'+new Date(t.createdAt).toLocaleString('zh-CN')+' · '+t.createdBy+'</p></div>' +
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
        '<span>创建: '+new Date(t.createdAt).toLocaleString('zh-CN')+'</span>' +
        (t.startedAt ? '<span>开始: '+new Date(t.startedAt).toLocaleString('zh-CN')+'</span>' : '') +
        (t.completedAt ? '<span>结束: '+new Date(t.completedAt).toLocaleString('zh-CN')+'</span>' : '') +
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
        '<div><span class="text-green-500">签收时间：</span>'+new Date(t.receivedAt||t.completedAt).toLocaleString('zh-CN')+'</div>' +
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



// ========== 维修知识库 ==========

app.get('/knowledge', requireAuth, (req, res) => {
  const data = readData();
  const kw = (req.query.keyword||'').trim().toLowerCase();
  const cat = req.query.category||'';
  let list = (data.knowledge||[]).slice().reverse();
  if (kw) list = list.filter(k => k.title.toLowerCase().includes(kw) || (k.content||'').toLowerCase().includes(kw) || (k.tags||[]).join(' ').toLowerCase().includes(kw));
  if (cat) list = list.filter(k => k.category === cat);
  const cats = [...new Set((data.knowledge||[]).map(k => k.category).filter(Boolean))];
  const catBtns = '<a href="/knowledge" class="px-3 py-1.5 rounded-lg text-xs font-medium '+(cat?'bg-slate-100 text-slate-600':'bg-cyan-600 text-white')+'">全部</a>' + cats.map(c => '<a href="/knowledge?category='+encodeURIComponent(c)+(kw?'&keyword='+encodeURIComponent(kw):'')+'" class="px-3 py-1.5 rounded-lg text-xs font-medium '+(cat===c?'bg-cyan-600 text-white':'bg-slate-100 text-slate-600 hover:bg-slate-200')+'">'+c+'</a>').join('');
  const cards = list.map(k => '<a href="/knowledge/'+k.id+'" class="block bg-white rounded-xl border p-4 hover:shadow-md transition"><div class="flex items-start justify-between"><h3 class="font-semibold text-sm text-slate-800">'+k.title+'</h3></div><div class="mt-2 flex flex-wrap gap-1">'+(k.category?'<span class="text-xs px-2 py-0.5 bg-cyan-50 text-cyan-600 rounded">'+k.category+'</span>':'')+(k.tags||[]).map(t=>'<span class="text-xs px-2 py-0.5 bg-slate-100 text-slate-500 rounded">'+t+'</span>').join('')+'</div><p class="mt-2 text-xs text-slate-400">'+(k.createdBy||'')+' · '+(k.viewCount||0)+' 次查看 · '+new Date(k.createdAt).toLocaleDateString('zh-CN')+'</p></a>').join('') || '<div class="col-span-full text-center py-12 text-slate-400">暂无知识条目</div>';
  res.send(html('维修知识库','<div class="max-w-6xl mx-auto"><div class="flex justify-between items-center mb-6"><div><h1 class="text-2xl font-bold">维修知识库</h1><p class="text-sm text-slate-500 mt-1">常见故障解决方案和经验积累</p></div><a href="/knowledge/create" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">+ 新建知识</a></div><div class="flex flex-wrap gap-2 mb-4"><form class="flex gap-2 flex-1"><input type="text" name="keyword" value="'+(req.query.keyword||'')+'" placeholder="搜索标题/内容/标签..." class="flex-1 border rounded-lg px-3 py-2 text-sm"><button class="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm">搜索</button></form></div><div class="flex flex-wrap gap-2 mb-4">'+catBtns+'</div><div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">'+cards+'</div></div>', req.session.user));
});

app.get('/knowledge/create', requireAuth, (req, res) => {
  const data = readData();
  const cats = [...new Set((data.knowledge||[]).map(k => k.category).filter(Boolean))];
  const catOpts = cats.map(c => '<option value="'+c+'">'+c+'</option>').join('');
  res.send(html('新建知识','<div class="max-w-4xl mx-auto"><div class="flex items-center gap-3 mb-6"><a href="/knowledge" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">新建知识</h1></div></div><form method="POST" action="/api/knowledge/create" class="bg-white rounded-xl border p-6 space-y-5"><div class="grid grid-cols-3 gap-4"><div class="col-span-2"><label class="block text-sm font-medium mb-1">标题 *</label><input type="text" name="title" required class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-sm font-medium mb-1">分类</label><input type="text" name="category" list="catList" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="输入或选择"><datalist id="catList">'+catOpts+'</datalist></div></div><div><label class="block text-sm font-medium mb-1">标签（逗号分隔）</label><input type="text" name="tags" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="例: 笔记本,蓝屏,内存"></div><div><label class="block text-sm font-medium mb-1">内容 *</label><textarea name="content" rows="12" required class="w-full border rounded-lg px-3 py-2 text-sm font-mono" placeholder="支持HTML格式&#10;&lt;h3&gt;故障现象&lt;/h3&gt;&#10;&lt;p&gt;描述...&lt;/p&gt;&#10;&lt;h3&gt;解决方案&lt;/h3&gt;&#10;&lt;ol&gt;&lt;li&gt;步骤一...&lt;/li&gt;&lt;/ol&gt;"></textarea></div><div class="flex gap-2"><button type="submit" class="px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">发布</button><a href="/knowledge" class="px-5 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</a></div></form></div>', req.session.user));
});

app.post('/api/knowledge/create', requireAuth, (req, res) => {
  const data = readData();
  const tags = (req.body.tags||'').split(',').map(t=>t.trim()).filter(Boolean);
  const art = {id:Date.now().toString(), title:req.body.title||'', category:req.body.category||'', tags, content:req.body.content||'', createdBy:req.session.user.name, viewCount:0, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString()};
  if (!data.knowledge) data.knowledge = [];
  data.knowledge.push(art); saveData(data);
  logAction(req.session.user.name,'创建知识',art.title);
  res.redirect('/knowledge/'+art.id);
});

app.get('/knowledge/:id', requireAuth, (req, res) => {
  const data = readData();
  const art = (data.knowledge||[]).find(x => x.id === req.params.id);
  if (!art) return res.send(html('错误','<div class="text-center py-12"><h2>知识不存在</h2><a href="/knowledge" class="text-blue-600 mt-4 inline-block">返回列表</a></div>',req.session.user));
  art.viewCount = (art.viewCount||0)+1; saveData(data);
  const cats = [...new Set((data.knowledge||[]).map(k => k.category).filter(Boolean))];
  const related = (data.knowledge||[]).filter(k => k.id !== art.id && (k.category === art.category || (k.tags||[]).some(t => (art.tags||[]).includes(t)))).slice(0,4);
  res.send(html(art.title,'<div class="max-w-4xl mx-auto"><div class="flex items-center justify-between mb-6 no-print"><div class="flex items-center gap-3"><a href="/knowledge" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-xl font-bold">'+art.title+'</h1><p class="text-xs text-slate-400">'+art.createdBy+' · '+new Date(art.createdAt).toLocaleString('zh-CN')+' · '+(art.viewCount||0)+' 次查看</p></div></div><div class="flex gap-2"><a href="/knowledge/'+art.id+'/edit" class="px-3 py-1.5 border rounded-lg text-sm hover:bg-slate-50">编辑</a><a href="/knowledge/'+art.id+'/delete" class="px-3 py-1.5 border border-red-200 text-red-500 rounded-lg text-sm hover:bg-red-50" onclick="return confirm(\'确认删除？\')">删除</a></div></div>'+(art.category?'<div class="mb-4"><span class="text-xs px-2 py-1 bg-cyan-50 text-cyan-600 rounded">'+art.category+'</span>'+(art.tags||[]).map(t=>'<span class="text-xs px-2 py-1 bg-slate-100 text-slate-500 rounded ml-1">'+t+'</span>').join('')+'</div>':'')+'<div class="bg-white rounded-xl border p-6 mb-6 prose prose-sm max-w-none">'+(art.content||'')+'</div>'+(related.length?'<div class="mb-6"><h3 class="text-sm font-semibold mb-3">相关文章</h3><div class="grid grid-cols-2 gap-3">'+related.map(r=>'<a href="/knowledge/'+r.id+'" class="block bg-white rounded-xl border p-3 hover:shadow-sm text-sm">'+r.title+'<span class="text-xs text-slate-400 block mt-1">'+new Date(r.createdAt).toLocaleDateString('zh-CN')+'</span></a>').join('')+'</div></div>':'')+'</div>', req.session.user));
});

app.get('/knowledge/:id/edit', requireAuth, (req, res) => {
  const data = readData();
  const art = (data.knowledge||[]).find(x => x.id === req.params.id);
  if (!art) return res.redirect('/knowledge');
  const cats = [...new Set((data.knowledge||[]).map(k => k.category).filter(Boolean))];
  const catOpts = cats.map(c => '<option value="'+c+'" '+(c===art.category?'selected':'')+'>'+c+'</option>').join('');
  res.send(html('编辑知识','<div class="max-w-4xl mx-auto"><div class="flex items-center gap-3 mb-6"><a href="/knowledge/'+art.id+'" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">编辑知识</h1></div></div><form method="POST" action="/api/knowledge/update" class="bg-white rounded-xl border p-6 space-y-5"><input type="hidden" name="id" value="'+art.id+'"><div class="grid grid-cols-3 gap-4"><div class="col-span-2"><label class="block text-sm font-medium mb-1">标题</label><input type="text" name="title" value="'+art.title.replace(/"/g,'&quot;')+'" required class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-sm font-medium mb-1">分类</label><input type="text" name="category" value="'+(art.category||'')+'" list="catListE" class="w-full border rounded-lg px-3 py-2 text-sm"><datalist id="catListE">'+catOpts+'</datalist></div></div><div><label class="block text-sm font-medium mb-1">标签（逗号分隔）</label><input type="text" name="tags" value="'+((art.tags||[]).join(','))+'" class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-sm font-medium mb-1">内容</label><textarea name="content" rows="12" class="w-full border rounded-lg px-3 py-2 text-sm font-mono">'+((art.content||'').replace(/</g,'&lt;').replace(/>/g,'&gt;'))+'</textarea></div><div class="flex gap-2"><button type="submit" class="px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">保存</button><a href="/knowledge/'+art.id+'" class="px-5 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</a></div></form></div>', req.session.user));
});

app.post('/api/knowledge/update', requireAuth, (req, res) => {
  const data = readData();
  const art = (data.knowledge||[]).find(x => x.id === req.body.id);
  if (!art) return res.redirect('/knowledge');
  art.title = req.body.title||art.title;
  art.category = req.body.category||'';
  art.tags = (req.body.tags||'').split(',').map(t=>t.trim()).filter(Boolean);
  art.content = req.body.content||art.content;
  art.updatedAt = new Date().toISOString();
  saveData(data); logAction(req.session.user.name,'更新知识',art.title);
  res.redirect('/knowledge/'+art.id);
});

app.get('/knowledge/:id/delete', requireAuth, (req, res) => {
  const data = readData();
  const k = (data.knowledge||[]).find(x => x.id === req.params.id);
  if (k) moveToTrash('knowledge', k, req.session.user);
  data.knowledge = (data.knowledge||[]).filter(k => k.id !== req.params.id);
  saveData(data);
  res.redirect('/knowledge');
});



// ========== 员工考勤 ==========

app.get('/attendance', requireAuth, (req, res) => {
  const data = readData();
  const today = new Date().toISOString().slice(0,10);
  const month = req.query.month || today.slice(0,7);
  const atts = (data.attendance||[]).filter(a => a.date.startsWith(month));
  const users = data.users || [];
  const userMap = {}; users.forEach(u => userMap[u.id] = u.name);

  // 今日状态
  const todayAtt = (data.attendance||[]).filter(a => a.date === today);
  const todayStats = users.filter(u => u.role !== 'technician').map(u => {
    const ta = todayAtt.find(a => a.userId === u.id);
    return {name:u.name, clockIn:ta?ta.clockIn:'--', clockOut:ta?ta.clockOut:'--', status:ta?ta.status:'未打卡'};
  });

  // 月统计
  const monthStats = {};
  atts.forEach(a => {
    if (!monthStats[a.userId]) monthStats[a.userId] = {name:userMap[a.userId]||a.userName, days:0, late:0, early:0, normal:0};
    monthStats[a.userId].days++;
    if (a.status === 'late') monthStats[a.userId].late++;
    else if (a.status === 'early') monthStats[a.userId].early++;
    else monthStats[a.userId].normal++;
  });

  const todayRows = todayStats.map(u => '<tr class="border-b"><td class="px-4 py-3">'+u.name+'</td><td class="px-4 py-3 text-center">'+(u.clockIn!=='--'?u.clockIn:'<span class="text-slate-300">--</span>')+'</td><td class="px-4 py-3 text-center">'+(u.clockOut!=='--'?u.clockOut:'<span class="text-slate-300">--</span>')+'</td><td class="px-4 py-3 text-center"><span class="badge '+(u.status==='未打卡'?'bg-slate-100 text-slate-500':u.status==='late'?'bg-orange-100 text-orange-600':u.status==='early'?'bg-amber-100 text-amber-600':'bg-green-100 text-green-600')+'">'+(u.status==='late'?'迟到':u.status==='early'?'早退':u.status)+'</span></td></tr>').join('');
  const monthRows = Object.values(monthStats).map(m => '<tr class="border-b"><td class="px-4 py-3">'+m.name+'</td><td class="px-4 py-3 text-center">'+m.days+'</td><td class="px-4 py-3 text-center text-green-600">'+m.normal+'</td><td class="px-4 py-3 text-center text-orange-600">'+m.late+'</td><td class="px-4 py-3 text-center text-amber-600">'+m.early+'</td><td class="px-4 py-3 text-center font-medium '+(m.late>3?'text-red-600':'text-slate-600')+'">'+(m.normal/m.days*100).toFixed(0)+'%</td></tr>').join('') || '<tr><td colspan="6" class="text-center py-8 text-slate-400">暂无考勤数据</td></tr>';

  res.send(html('员工考勤','<div class="max-w-6xl mx-auto"><div class="mb-6"><div class="flex justify-between items-center"><div><h1 class="text-2xl font-bold">员工考勤</h1><p class="text-sm text-slate-500 mt-1">'+today+' · 今日出勤</p></div><div class="flex gap-2"><button onclick="clockIn()" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm">上班打卡</button><button onclick="clockOut()" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">下班打卡</button></div></div></div><div class="bg-white rounded-xl border mb-6"><div class="p-4 border-b"><h3 class="text-sm font-semibold">今日打卡状态</h3></div><div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="bg-slate-50"><th class="px-4 py-3 text-left text-xs font-medium">姓名</th><th class="px-4 py-3 text-center text-xs font-medium">上班时间</th><th class="px-4 py-3 text-center text-xs font-medium">下班时间</th><th class="px-4 py-3 text-center text-xs font-medium">状态</th></tr></thead><tbody>'+todayRows+'</tbody></table></div></div><div class="bg-white rounded-xl border"><div class="p-4 border-b flex items-center justify-between"><h3 class="text-sm font-semibold">月度统计 <span class="text-xs text-slate-400 font-normal">'+month+'</span></h3><input type="month" value="'+month+'" onchange="location.href=\'/attendance?month=\'+this.value" class="border rounded px-2 py-1 text-sm"></div><div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="bg-slate-50"><th class="px-4 py-3 text-left text-xs font-medium">姓名</th><th class="px-4 py-3 text-center text-xs font-medium">出勤天数</th><th class="px-4 py-3 text-center text-xs font-medium text-green-600">正常</th><th class="px-4 py-3 text-center text-xs font-medium text-orange-600">迟到</th><th class="px-4 py-3 text-center text-xs font-medium text-amber-600">早退</th><th class="px-4 py-3 text-center text-xs font-medium">出勤率</th></tr></thead><tbody>'+monthRows+'</tbody></table></div></div></div><script>function clockIn(){fetch("/api/attendance/clock",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:"type=in"}).then(function(r){return r.json()}).then(function(d){if(d.ok){alert("打卡成功: "+d.time);location.reload()}else alert(d.error||"打卡失败")})}function clockOut(){fetch("/api/attendance/clock",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:"type=out"}).then(function(r){return r.json()}).then(function(d){if(d.ok){alert("下班打卡: "+d.time);location.reload()}else alert(d.error||"打卡失败")})}</script>', req.session.user));
});

app.post('/api/attendance/clock', requireAuth, (req, res) => {
  const data = readData();
  const today = new Date().toISOString().slice(0,10);
  const now = new Date();
  const timeStr = now.getHours().toString().padStart(2,'0')+':'+now.getMinutes().toString().padStart(2,'0');
  const userId = req.session.user.id;
  const userName = req.session.user.name;
  const type = req.body.type; // 'in' or 'out'
  if (!data.attendance) data.attendance = [];
  let rec = data.attendance.find(a => a.userId === userId && a.date === today);
  if (!rec) {
    if (type === 'out') return res.json({error:'今天尚未上班打卡'});
    const hour = now.getHours();
    const status = hour >= 9 ? (hour >= 10 ? 'late' : 'late') : 'normal'; // 9点后算迟到
    rec = {id:Date.now().toString(), userId, userName, date:today, clockIn:timeStr, clockOut:'', status: hour > 9 ? 'late' : 'normal', notes:''};
    data.attendance.push(rec);
    saveData(data);
    return res.json({ok:true, time:timeStr});
  } else {
    if (type === 'in') return res.json({ok:true, time:rec.clockIn, msg:'今天已打卡'});
    rec.clockOut = timeStr;
    // 如果下班时间 < 18:00 算早退
    if (now.getHours() < 18 && rec.status === 'normal') rec.status = 'early';
    saveData(data);
    return res.json({ok:true, time:timeStr});
  }
});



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
    const rows = orders.map(o => ({'工单号':o.orderNo,'客户':o.customerName,'电话':o.customerPhone,'设备':o.deviceType||'','故障':o.faultDescription||'','维修费':(o.laborFee||0).toFixed(2),'配件费':(o.partsCost||0).toFixed(2),'总金额':(o.totalFee||0).toFixed(2),'支付方式':o.paymentMethod||'','状态':o.status,'完成时间':o.completedAt?new Date(o.completedAt).toLocaleString('zh-CN'):''}));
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



// ========== 报表 ==========
app.get('/reports', requirePerm('report:view'), (req, res) => {
  res.send(html('数据报表', `
  <div class="max-w-7xl mx-auto">
    <div class="flex justify-between items-center mb-6"><div><h1 class="text-2xl font-bold">数据报表</h1></div><div class="flex gap-2">
      <select id="period" onchange="loadReport()" class="border rounded-lg px-3 py-1.5 text-sm"><option value="daily">日报</option><option value="monthly">月报</option><option value="yearly">年报</option></select>
      <a href="/api/export/report" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm">导出 Excel</a>
      <a href="/api/export-csv" id="exportCsv" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm">导出 CSV</a>
    </div></div>
    <div class="grid grid-cols-4 gap-4 mb-6" id="summaryCards"></div>
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6"><div class="card p-5"><h2 style="font-size:14px;font-weight:600;margin-bottom:12px">收入趋势</h2><div class="h-72"><canvas id="revenueChart"></canvas></div></div><div class="card p-5"><h2 style="font-size:14px;font-weight:600;margin-bottom:12px">工单量趋势</h2><div class="h-72"><canvas id="orderChart"></canvas></div></div></div>
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6"><div class="bg-white rounded-xl border p-5"><h2 class="font-semibold mb-4">维修类型分布</h2><div class="h-64"><canvas id="typeChart"></canvas></div></div><div class="bg-white rounded-xl border p-5"><h2 class="font-semibold mb-4">紧急程度分布</h2><div class="h-64"><canvas id="urgencyChart"></canvas></div></div></div>
    <div class="bg-white rounded-xl border p-5"><h2 class="font-semibold mb-4">师傅绩效</h2><div class="overflow-x-auto"><table class="w-full text-sm" id="techTable"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-3">姓名</th><th class="px-4 py-3">总工单</th><th class="px-4 py-3">已完成</th><th class="px-4 py-3">完成率</th><th class="px-4 py-3">配件费</th><th class="px-4 py-3">人工费</th><th class="px-4 py-3">总收入</th><th class="px-4 py-3">均单</th><th class="px-4 py-3">评分</th></tr></thead><tbody id="techBody"></tbody></table></div></div>
  </div>
  <script>
  let rc,oc,tc,uc;
  function loadReport(){
    const p=document.getElementById('period').value;
    const now=new Date();let sd;
    if(p==='yearly') sd=new Date(now.getFullYear(),0,1);
    else if(p==='monthly') sd=new Date(now.getFullYear(),now.getMonth(),1);
    else sd=new Date(now.getFullYear(),now.getMonth(),now.getDate());
    document.getElementById('exportCsv').href='/api/export-csv?startDate='+sd.toISOString().split('T')[0];
    fetch('/api/report-data?period='+p).then(r=>r.json()).then(d=>{
      document.getElementById('summaryCards').innerHTML=[
        ['总工单',d.summary.total,'#0f172a','#e0f2fe','#0284c7'],
        ['已完成',d.summary.completed,'#059669','#d1fae5','#059669'],
        ['总收入','¥'+d.summary.totalRevenue.toFixed(0),'#059669','#d1fae5','#059669'],
        ['SLA超时',d.summary.slaBreached,'#dc2626','#fef2f2','#dc2626']
      ].map(i=>'<div class="stat-card"><div class="stat-label" style="color:'+i[4]+'">'+i[0]+'</div><div class="stat-value" style="color:'+i[2]+'">'+i[1]+'</div></div>').join('');
      // 类型分布概要
      var tsEl=document.getElementById('typeSummary');
      if(tsEl) tsEl.innerHTML = d.typeDist.map(function(t){
        return '<span style="display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:8px;font-size:12px;background:#f1f5f9;color:#475569">'+t.type+': <b>'+t.count+'</b></span>';
      }).join('');
      // 紧急程度概要
      var urgColors = {'普通':'bg-emerald-100 text-emerald-700','紧急':'bg-amber-100 text-amber-700','特急':'bg-red-100 text-red-700'};
      var usEl=document.getElementById('urgencySummary');
      if(usEl) usEl.innerHTML = d.urgencyDist.map(function(u){
        var c = urgColors[u.urgency] || 'bg-slate-100 text-slate-700';
        return '<span style="display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:8px;font-size:12px;background:#f1f5f9;color:#475569">'+u.urgency+': <b>'+u.count+'</b></span>';
      }).join('');
      if(rc)rc.destroy();rc=new Chart(document.getElementById('revenueChart'),{type:'line',data:{labels:d.revenueTrend.map(r=>r.date),datasets:[{label:'收入',data:d.revenueTrend.map(r=>r.amount),borderColor:'#3b82f6',backgroundColor:'rgba(59,130,246,0.1)',fill:true,tension:0.4}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true}}}});
      if(oc)oc.destroy();oc=new Chart(document.getElementById('orderChart'),{type:'bar',data:{labels:d.orderTrend.map(r=>r.date),datasets:[{label:'工单',data:d.orderTrend.map(r=>r.count),backgroundColor:'#22c55e',borderRadius:4}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,stepSize:1}}}});
      if(tc)tc.destroy();tc=new Chart(document.getElementById('typeChart'),{type:'doughnut',data:{labels:d.typeDist.map(t=>t.type),datasets:[{data:d.typeDist.map(t=>t.count),backgroundColor:['#3b82f6','#f97316','#22c55e','#a855f7','#ec4899','#14b8a6'],borderWidth:0,hoverOffset:8}]},options:{responsive:true,maintainAspectRatio:false,onClick:function(e,item){if(item.length>0){var idx=item[0].index;window.location.href='/orders?repairType='+d.typeDist[idx].type;}},plugins:{legend:{display:false},tooltip:{callbacks:{label:function(ctx){var t=ctx.dataset.data.reduce((a,b)=>a+b,0);return ctx.label+': '+ctx.parsed+'单('+((ctx.parsed/t)*100).toFixed(1)+'%)';}}}},"cutout":"68%"},plugins:[{id:"ct2",beforeDraw:function(c){var w=c.chart.width,h=c.chart.height,ctx=c.chart.ctx;ctx.save();var txt=d.typeDist.reduce((a,b)=>a+b.count,0)+'单';ctx.font="bold 22px -apple-system,Inter,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle="#0f172a";ctx.fillText(txt,w/2,h*0.43);ctx.font="11px -apple-system,Inter,sans-serif";ctx.fillStyle="#94a3b8";ctx.fillText("维修类型",w/2,h*0.54);ctx.restore();}}]});
      if(uc)uc.destroy();uc=new Chart(document.getElementById('urgencyChart'),{type:'doughnut',data:{labels:d.urgencyDist.map(u=>u.urgency),datasets:[{data:d.urgencyDist.map(u=>u.count),backgroundColor:['#22c55e','#f97316','#ef4444'],borderWidth:0,hoverOffset:8}]},options:{responsive:true,maintainAspectRatio:false,onClick:function(e,item){if(item.length>0){window.location.href='/orders?urgency='+d.urgencyDist[item[0].index].urgency;}},plugins:{legend:{display:false},tooltip:{callbacks:{label:function(ctx){var t=ctx.dataset.data.reduce((a,b)=>a+b,0);return ctx.label+': '+ctx.parsed+'单('+((ctx.parsed/t)*100).toFixed(1)+'%)';}}}},"cutout":"68%"},plugins:[{id:"ct3",beforeDraw:function(c){var w=c.chart.width,h=c.chart.height,ctx=c.chart.ctx;ctx.save();var txt=d.urgencyDist.reduce((a,b)=>a+b.count,0)+'单';ctx.font="bold 22px -apple-system,Inter,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle="#0f172a";ctx.fillText(txt,w/2,h*0.43);ctx.font="11px -apple-system,Inter,sans-serif";ctx.fillStyle="#94a3b8";ctx.fillText("紧急程度",w/2,h*0.54);ctx.restore();}}]});
      document.getElementById('techBody').innerHTML=d.techPerf.length===0?'<tr><td colspan="9" class="px-4 py-6 text-center text-slate-400">暂无数据</td></tr>':d.techPerf.map(t=>'<tr class="border-b hover:bg-slate-50"><td class="px-4 py-3 font-medium">'+t.name+'</td><td class="px-4 py-3">'+t.total+'</td><td class="px-4 py-3">'+t.completed+'</td><td class="px-4 py-3">'+((t.total>0?(t.completed/t.total*100).toFixed(1):'0')+'%')+'</td><td class="px-4 py-3 text-blue-500">¥'+(t.partsCost||0).toFixed(2)+'</td><td class="px-4 py-3 text-orange-500">¥'+(t.laborFee||0).toFixed(2)+'</td><td class="px-4 py-3 font-medium text-emerald-600">¥'+(t.revenue||0).toFixed(2)+'</td><td class="px-4 py-3 text-slate-500">¥'+(t.completed>0?(t.revenue/t.completed).toFixed(2):'0.00')+'</td><td class="px-4 py-3"><span class="text-yellow-500">'+t.avgRating+'</span></td></tr>').join('');
    });
  }
  loadReport();
  </script>`, req.session.user));
});



// ========== API ==========
app.get('/api/customer-history/:phone', requireAuth, (req, res) => {
  const data = readData();
  const c = data.customers.find(x => x.phone === req.params.phone);
  if (!c) return res.json({error:'未找到客户'});
  const orders = data.orders.filter(o => o.customerPhone === c.phone).reverse().map(o => ({
    orderNo: o.orderNo, repairType: o.repairType, deviceModel: o.deviceModel,
    status: o.status, totalFee: o.totalFee, createdAt: o.createdAt
  }));
  const delCount = (data.deliveries||[]).filter(o => o.customerPhone === c.phone).length;
  const quoteCount = (data.quotations||[]).filter(q => q.customerPhone === c.phone).length;
  res.json({ name: c.name, phone: c.phone, orderCount: orders.length + delCount + quoteCount, deviceType: c.deviceType, deviceModel: c.deviceModel, orders });
});
app.get('/api/dashboard-stats', requireAuth, (req, res) => {
  const data = readData();
  const orders = data.orders;
  const today = new Date().toDateString();
  const slaHours = data.settings.slaHours || 24;
  const now = new Date();
  const overdueOrders = orders.filter(o => o.status !== '已完成' && o.status !== '已取消' && (now - new Date(o.createdAt)) > slaHours*3600000);
  const todayOrders = orders.filter(o => new Date(o.createdAt).toDateString() === today);
  const todayPartsCost = todayOrders.reduce((s,o) => s + (o.partsCost||0), 0);
  const todayLabor = todayOrders.reduce((s,o) => s + (o.laborFee||0), 0);
  const todayRevenue = todayOrders.reduce((s,o) => s+(o.totalFee||0),0);
  res.json({
    todayNew: todayOrders.length,
    todayRevenue: todayRevenue.toFixed(2),
    todayPartsCost: todayPartsCost.toFixed(2),
    todayLabor: todayLabor.toFixed(2),
    todayProfit: (todayRevenue - todayPartsCost).toFixed(2),
    pendingSla: overdueOrders.length,
    overdueOrders: overdueOrders.map(o => ({
      id: o.id, orderNo: o.orderNo, customerName: o.customerName,
      deviceType: o.deviceType, sinceDays: Math.floor((now - new Date(o.createdAt)) / 86400000)
    })),
    totalPending: orders.filter(o => o.status !== '已完成' && o.status !== '已取消').length,
    statusStats: { pending: orders.filter(o=>o.status==='待处理').length, processing: orders.filter(o=>o.status==='维修中').length, completed: orders.filter(o=>o.status==='已完成').length, cancelled: orders.filter(o=>o.status==='已取消').length }
  });
});



// ========== 报表汇总API（年/月/日） ==========
app.get('/api/report-summary', requireAuth, (req, res) => {
  const data = readData();
  const orders = data.orders;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const yearStart = new Date(now.getFullYear(), 0, 1);

  function filterOrders(start) { return orders.filter(o => o.status === '已完成' && new Date(o.createdAt) >= start); }
  function sum(arr, key) { return arr.reduce((s, o) => s + (o[key]||0), 0); }

  const todayOrders = filterOrders(todayStart);
  const monthOrders = filterOrders(monthStart);
  const yearOrders = filterOrders(yearStart);

  // 近7天每日趋势
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now); d.setDate(d.getDate() - i);
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const nextDay = new Date(dayStart); nextDay.setDate(nextDay.getDate() + 1);
    const dayOrders = orders.filter(o => o.status === '已完成' && new Date(o.createdAt) >= dayStart && new Date(o.createdAt) < nextDay);
    days.push({ date: (d.getMonth()+1)+'/'+d.getDate(), revenue: sum(dayOrders, 'totalFee'), count: dayOrders.length });
  }

  // 近12月月度趋势
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const mEnd = new Date(m.getFullYear(), m.getMonth() + 1, 1);
    const mOrders = orders.filter(o => o.status === '已完成' && new Date(o.createdAt) >= m && new Date(o.createdAt) < mEnd);
    months.push({ date: (m.getMonth()+1)+'月', revenue: sum(mOrders, 'totalFee'), count: mOrders.length });
  }

  res.json({
    day: { count: todayOrders.length, revenue: sum(todayOrders, 'totalFee'), partsCost: sum(todayOrders, 'partsCost'), labor: sum(todayOrders, 'laborFee'), profit: sum(todayOrders, 'totalFee') - sum(todayOrders, 'partsCost') },
    month: { count: monthOrders.length, revenue: sum(monthOrders, 'totalFee'), partsCost: sum(monthOrders, 'partsCost'), labor: sum(monthOrders, 'laborFee'), profit: sum(monthOrders, 'totalFee') - sum(monthOrders, 'partsCost') },
    year: { count: yearOrders.length, revenue: sum(yearOrders, 'totalFee'), partsCost: sum(yearOrders, 'partsCost'), labor: sum(yearOrders, 'laborFee'), profit: sum(yearOrders, 'totalFee') - sum(yearOrders, 'partsCost') },
    dailyTrend: days,
    monthlyTrend: months
  });
});

app.post('/api/check-sla', requireAuth, (req, res) => {
  const data = readData();
  const slaHours = data.settings.slaHours || 24;
  const now = new Date();
  let marked = 0;
  data.orders.forEach(o => {
    if (o.status !== '已完成' && o.status !== '已取消') {
      if ((now - new Date(o.createdAt)) > slaHours * 3600000 && !o.slaBreached) {
        o.slaBreached = true; o.slaBreachedAt = now.toISOString();
        (o.timeline=o.timeline||[]).push({action:'SLA超时预警',operator:'系统',time:now.toISOString()});
        marked++;
      }
    }
  });
  saveData(data);
  res.json({marked,message:'已标记 '+marked+' 个超时工单'});
});



// ========== 批量操作 ==========
app.post('/api/batch-update', requirePerm('order:edit'), (req, res) => {
  const data = readData();
  const { ids, status } = req.body;
  let count = 0;
  (ids||[]).forEach(id => {
    const o = data.orders.find(x => x.id === id);
    if (o && status && o.status !== status) {
      o.timeline.push({action:'批量状态变更: '+o.status+' → '+status, operator:req.session.user.name, time:new Date().toISOString()});
      if (status === '已完成' && o.status !== '已完成') {
        o.completedAt = new Date().toISOString();
        const wMonths = parseInt(data.settings.warrantyMonths) || 365;
        const wEnd = new Date(); wEnd.setDate(wEnd.getDate() + wMonths);
        o.warrantyEndDate = wEnd.toISOString();
      }
      o.status = status;
      o.updatedAt = new Date().toISOString();
      count++;
    }
  });
  saveData(data);
  logAction(req.session.user.name, '批量更新', status+' ('+count+'个工单)');
  res.json({message:'已更新 '+count+' 个工单为「'+status+'」'});
});

app.post('/api/batch-delete', requirePerm('order:*'), (req, res) => {
  const data = readData();
  const { ids } = req.body;
  const before = data.orders.length;
  const removed = data.orders.filter(o => (ids||[]).includes(o.id));
  removed.forEach(function(o){
    moveToTrash('order', o, req.session.user, '批量删除');
    const cust = data.customers.find(c => c.phone === o.customerPhone);
    if (cust) {
      cust.orderCount = Math.max(0, (cust.orderCount||0) - 1);
      if (o.totalFee) cust.totalSpent = Math.max(0, (cust.totalSpent||0) - (o.totalFee||0));
    }
  });
  data.orders = data.orders.filter(o => !(ids||[]).includes(o.id));
  saveData(data);
  logAction(req.session.user.name, '批量删除(回收站)', (before-data.orders.length)+'个工单');
  res.json({message:'已移至回收站 '+(before - data.orders.length)+' 个工单'});
});



// ========== 会员管理 ==========
app.get('/members', requirePerm('member:*'), (req, res) => {
  const data = readData();
  const custs = data.customers || [];
  const lv = data.settings.memberLevels || { bronze: 0, silver: 500, gold: 2000, diamond: 5000 };
  const ln = { bronze: '普通会员', silver: '银卡会员', gold: '金卡会员', diamond: '钻石会员' };
  function gl(s) { if(s>=lv.diamond)return 'diamond'; if(s>=lv.gold)return 'gold'; if(s>=lv.silver)return 'silver'; return 'bronze'; }
  var rows = custs.sort((a,b)=>(b.totalSpent||0)-(a.totalSpent||0)).map(c=>{
    var l=gl(c.totalSpent||0), nx=l==='bronze'?'silver':l==='silver'?'gold':l==='gold'?'diamond':'';
    var nt=nx?lv[nx]:0, p=nt?Math.min(100,Math.round(c.totalSpent/nt*100)):100;
    var lc={bronze:'#cd7f32',silver:'#909090',gold:'#d4a017',diamond:'#4a90d9'};
    return '<tr class="border-b hover:bg-slate-50"><td class="px-4 py-3"><div class="font-medium">'+sanitize(c.name)+'</div><div class="text-xs text-slate-400">'+sanitize(c.phone)+'</div></td><td class="px-4 py-3"><span class="font-semibold text-sm" style="color:'+lc[l]+'">'+ln[l]+'</span></td><td class="px-4 py-3 text-sm font-mono">'+(c.points||0)+'</td><td class="px-4 py-3 text-sm font-mono">¥'+(c.totalSpent||0).toFixed(0)+'</td><td class="px-4 py-3">'+(nx?'<div class="w-24 bg-slate-100 rounded-full h-1.5"><div class="bg-blue-500 h-1.5 rounded-full" style="width:'+p+'%"></div></div><span class="text-xs text-slate-400">差¥'+((nt||0)-(c.totalSpent||0)).toFixed(0)+'升'+ln[nx]+'</span>':'<span class="text-green-600 text-xs">已达最高</span>')+'</td><td class="px-4 py-3 text-xs">'+(c.orderCount||0)+'单</td><td class="px-4 py-3"><button onclick="showMem(\''+c.id+'\')" class="text-blue-600 text-xs hover:underline">详情</button> <button onclick="delMember(\''+c.id+'\',\''+sanitize(c.name)+'\')" class="text-red-500 text-xs hover:underline ml-1">删除</button></td></tr>';
  }).join('')||'<tr><td colspan="7" class="text-center py-10 text-slate-400">暂无客户数据</td></tr>';
  var tt=custs.length, tp=custs.reduce((s,x)=>s+(x.points||0),0);
  var ts=custs.reduce((s,x)=>s+(x.totalSpent||0),0);
  res.send(html('会员中心','<div class="max-w-7xl mx-auto"><div class="grid grid-cols-4 gap-4 mb-6"><div class="bg-white rounded-xl border p-4"><p class="text-xs text-slate-500">总会员</p><p class="text-2xl font-bold mt-1">'+tt+'</p></div><div class="bg-white rounded-xl border p-4"><p class="text-xs text-slate-500">总积分</p><p class="text-2xl font-bold mt-1 text-amber-600">'+tp+'</p></div><div class="bg-white rounded-xl border p-4"><p class="text-xs text-slate-500">消费总额</p><p class="text-2xl font-bold mt-1 text-green-600">¥'+ts.toFixed(0)+'</p></div><div class="bg-white rounded-xl border p-4"><p class="text-xs text-slate-500">平均消费</p><p class="text-2xl font-bold mt-1 text-blue-600">¥'+(tt?(ts/tt).toFixed(0):'0')+'</p></div></div><div class="bg-white rounded-xl border overflow-hidden"><table class="w-full"><thead><tr class="bg-slate-50 text-xs text-slate-500 uppercase tracking-wider"><th class="px-4 py-3 text-left">客户</th><th class="px-4 py-3 text-left">等级</th><th class="px-4 py-3 text-left">积分</th><th class="px-4 py-3 text-left">累计消费</th><th class="px-4 py-3 text-left">升级进度</th><th class="px-4 py-3 text-left">工单</th><th class="px-4 py-3 text-left">操作</th></tr></thead><tbody>'+(rows||'<tr><td colspan="7" class="text-center py-10 text-slate-400">暂无客户数据</td></tr>')+'</tbody></table></div></div><script>function showMem(i){fetch("/api/member/"+i).then(function(r){return r.json()}).then(function(d){if(d.error)return alert(d.error);var h="<div class=\\"p-4\\">";h+="<div class=\\"grid grid-cols-2 gap-3 text-sm\\">";h+="<div><span class=\\"text-slate-500\\">客户: </span>"+d.name+"</div>";h+="<div><span class=\\"text-slate-500\\">电话: </span>"+d.phone+"</div>";h+="<div><span class=\\"text-slate-500\\">等级: </span><span class=\\"font-semibold\\">"+d.level+"</span></div>";h+="<div><span class=\\"text-slate-500\\">积分: </span><span class=\\"font-mono text-amber-600\\">"+d.points+"</span></div>";h+="<div><span class=\\"text-slate-500\\">累计消费: </span><span class=\\"font-mono\\">\\u00a5"+(d.totalSpent||0).toFixed(2)+"</span></div>";h+="</div>";if((d.pointsHistory||[]).length>0){h+="<div class=\\"mt-3 pt-3 border-t\\"><div class=\\"text-xs font-medium text-slate-500 mb-2\\">积分记录</div>";d.pointsHistory.forEach(function(x){var cn=x.points>0?"text-green-600":"text-red-600";h+="<div class=\\"flex justify-between text-xs py-1 border-b\\"><span>"+x.action+"</span><span class=\\""+cn+" font-mono\\">"+(x.points>0?"+":"")+x.points+"</span><span class=\\"text-slate-400\\">"+new Date(x.time).toLocaleString("zh-CN")+"</span></div>"});h+="</div>"}h+="</div>";var div=document.createElement("div");div.innerHTML="<div class=\\"fixed inset-0 bg-black/30 flex items-center justify-center z-50\\" onclick=\\"if(event.target===this)this.parentElement.remove()\\"><div class=\\"bg-white rounded-xl max-w-lg w-full mx-4 max-h-[80vh] overflow-y-auto shadow-xl\\">"+h+"<div class=\\"p-4 border-t text-center\\"><button onclick=\\"this.parentElement.parentElement.parentElement.remove()\\" class=\\"px-4 py-2 bg-slate-100 rounded-lg text-sm hover:bg-slate-200\\">关闭</button></div></div></div>";document.body.appendChild(div)})}function delMember(id,name){if(!confirm("确认删除会员 "+name+"？"))return;fetch("/api/member/delete",{method:"POST",headers:{"Content-Type":"application/json","x-csrf-token":getCsrfToken()},body:JSON.stringify({id:id})}).then(function(r){return r.json()}).then(function(d){alert(d.message);location.reload()})}</script>', req.session.user));
});
app.get('/api/member/:id', requirePerm('member:view'), (req, res) => {
  const data = readData();
  const c = (data.customers||[]).find(x => x.id === req.params.id);
  if (!c) return res.json({error:'客户不存在'});
  const lv = data.settings.memberLevels || { bronze: 0, silver: 500, gold: 2000, diamond: 5000 };
  var level = 'bronze';
  if ((c.totalSpent||0) >= lv.diamond) level = 'diamond';
  else if ((c.totalSpent||0) >= lv.gold) level = 'gold';
  else if ((c.totalSpent||0) >= lv.silver) level = 'silver';
  res.json({ id: c.id, name: c.name, phone: c.phone, points: c.points||0, totalSpent: c.totalSpent||0,
    level: {bronze:'普通会员',silver:'银卡会员',gold:'金卡会员',diamond:'钻石会员'}[level], pointsHistory: c.pointsHistory||[] });
});



// ========== 报表数据 API ==========




// ========== 数据批量导入 ==========
app.get('/import', requirePerm('import:*'), (req, res) => {
  res.send(html('数据导入', '<div class="max-w-3xl mx-auto"><div class="bg-white rounded-xl border p-6 mb-6"><h2 class="font-semibold mb-4">批量导入客户</h2><form method="POST" action="/api/import/customers" enctype="multipart/form-data" class="space-y-4"><div><label class="block text-sm mb-1">选择 CSV 文件</label><input type="file" name="file" accept=".csv" required class="w-full border rounded-lg px-3 py-2 text-sm"></div><div class="text-xs text-slate-400">CSV格式: 姓名,电话,地址(可选),备注(可选)</div><button type="submit" class="px-5 py-2 bg-blue-600 text-white rounded-lg text-sm">导入</button></form></div><div class="bg-white rounded-xl border p-6"><h2 class="font-semibold mb-4">批量导入配件</h2><form method="POST" action="/api/import/parts" enctype="multipart/form-data" class="space-y-4"><div><label class="block text-sm mb-1">选择 CSV 文件</label><input type="file" name="file" accept=".csv" required class="w-full border rounded-lg px-3 py-2 text-sm"></div><div class="text-xs text-slate-400">CSV格式: 名称,品牌,规格,单价,库存,分类(可选)</div><button type="submit" class="px-5 py-2 bg-blue-600 text-white rounded-lg text-sm">导入</button></form></div></div>', req.session.user));
});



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






// ========== 经营分析报表（增强版） ==========
app.get('/reports/analysis', requireAuth, (req, res) => {
  const data = readData();
  const orders = data.orders.filter(o => (o.orderType||'repair') !== 'delivery' && o.status === '已完成');
  const now = new Date();
  // 本月
  var ms = new Date(now.getFullYear(), now.getMonth(), 1);
  var monthOrders = orders.filter(o => new Date(o.createdAt) >= ms);
  // 上月
  var lms = new Date(now.getFullYear(), now.getMonth()-1, 1);
  var lme = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
  var lastMonthOrders = orders.filter(o => new Date(o.createdAt) >= lms && new Date(o.createdAt) <= lme);
  // 近12月趋势
  var trend = [];
  for (var i = 11; i >= 0; i--) {
    var sm = new Date(now.getFullYear(), now.getMonth() - i, 1);
    var em = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    var mo = orders.filter(o => new Date(o.createdAt) >= sm && new Date(o.createdAt) < em);
    trend.push({ month: (sm.getMonth()+1)+'月', revenue: mo.reduce((s,o)=>s+(o.totalFee||0),0), count: mo.length });
  }
  // 师傅排行
  var techRank = {};
  orders.forEach(function(o) {
    if (o.technician) {
      if (!techRank[o.technician]) techRank[o.technician] = { count: 0, revenue: 0, partsCost: 0 };
      techRank[o.technician].count++;
      techRank[o.technician].revenue += o.totalFee||0;
      techRank[o.technician].partsCost += o.partsCost||0;
    }
  });
  var rankRows = Object.keys(techRank).sort(function(a,b){return techRank[b].revenue - techRank[a].revenue}).slice(0,10).map(function(t, i) {
    var tr = techRank[t];
    return '<tr class="border-b text-sm"><td class="px-3 py-2 text-slate-400">'+(i+1)+'</td><td class="px-3 py-2 font-medium">'+t+'</td><td class="px-3 py-2">'+tr.count+'单</td><td class="px-3 py-2 font-mono">¥'+tr.revenue.toFixed(0)+'</td><td class="px-3 py-2 font-mono text-green-600">¥'+((tr.revenue||0)-(tr.partsCost||0)).toFixed(0)+'</td></tr>';
  }).join('');
  // 快捷卡片
  var mr = monthOrders.reduce(function(s,o){return s+(o.totalFee||0)},0);
  var lmR = lastMonthOrders.reduce(function(s,o){return s+(o.totalFee||0)},0);
  var growth = lmR > 0 ? ((mr - lmR) / lmR * 100).toFixed(1) : '+∞';
  var mCount = monthOrders.length;
  var lmC = lastMonthOrders.length;
  var cGrowth = lmC > 0 ? ((mCount - lmC) / lmC * 100).toFixed(1) : '+∞';
  var avgPrice = mCount > 0 ? (mr / mCount).toFixed(0) : 0;
  res.send(html('经营分析', '<div class="max-w-7xl mx-auto"><div class="grid grid-cols-4 gap-4 mb-6"><div class="bg-white rounded-xl border p-4"><p class="text-xs text-slate-500">本月营收</p><p class="text-xl font-bold mt-1 text-green-600">¥'+mr.toFixed(0)+'</p><p class="text-xs '+(growth>=0?'text-green-500':'text-red-500')+'">环比 '+(growth>0?'↑':'↓')+Math.abs(growth)+'%</p></div><div class="bg-white rounded-xl border p-4"><p class="text-xs text-slate-500">本月工单</p><p class="text-xl font-bold mt-1 text-blue-600">'+mCount+'</p><p class="text-xs '+(cGrowth>=0?'text-green-500':'text-red-500')+'">环比 '+(cGrowth>0?'↑':'↓')+Math.abs(cGrowth)+'%</p></div><div class="bg-white rounded-xl border p-4"><p class="text-xs text-slate-500">平均客单价</p><p class="text-xl font-bold mt-1 text-amber-600">¥'+avgPrice+'</p></div><div class="bg-white rounded-xl border p-4"><p class="text-xs text-slate-500">上月营收</p><p class="text-xl font-bold mt-1 text-slate-600">¥'+lmR.toFixed(0)+'</p></div></div><div class="grid grid-cols-2 gap-6"><div class="bg-white rounded-xl border p-4"><h2 class="font-semibold mb-3 text-sm">近12月营收趋势</h2><div style="display:flex;align-items:end;gap:3px;height:120px;padding:8px 0">'+trend.map(function(t){var max=Math.max(...trend.map(x=>x.revenue),1);return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;height:100%"><div style="background:linear-gradient(#3b82f6,#2563eb);width:100%;border-radius:4px 4px 0 0;transition:height .3s;height:'+Math.max(3, (t.revenue/max)*100)+'%" title="¥'+t.revenue.toFixed(0)+'"></div><span class="text-xs text-slate-400 mt-1" style="font-size:8px">'+t.month+'</span></div>'}).join('')+'</div></div><div class="bg-white rounded-xl border p-4"><h2 class="font-semibold mb-3 text-sm">师傅业绩排行 TOP 10</h2><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 text-xs"><th class="pb-2">#</th><th class="pb-2">师傅</th><th class="pb-2">工单</th><th class="pb-2">营收</th><th class="pb-2">毛利</th></tr></thead><tbody>'+(rankRows||'<tr><td colspan="5" class="text-center py-6 text-slate-400">暂无数据</td></tr>')+'</tbody></table></div></div></div>', req.session.user));
});

// ===== 2. 配件替代推荐 API =====
app.get('/api/parts/alternatives/:id', requireAuth, (req, res) => {
  const data = readData();
  const part = data.parts.find(function(p){return p.id === req.params.id});
  if (!part) return res.json([]);
  // 同品牌优先，同分类其次，同价位区间
  var alternatives = data.parts.filter(function(p){
    if (p.id === part.id) return false;
    if (p.brand && part.brand && p.brand === part.brand) return true;
    if (p.category && part.category && p.category === part.category) return true;
    if (Math.abs((p.unitPrice||0) - (part.unitPrice||0)) < (part.unitPrice||0) * 0.3) return true;
    return false;
  }).slice(0, 5).map(function(p){
    return { id: p.id, name: p.name, brand: p.brand, spec: p.spec, unitPrice: p.unitPrice, quantity: p.quantity };
  });
  res.json(alternatives);
});

// ===== 3. 优惠券系统 =====
app.get('/coupons', requirePerm('coupon:*'), (req, res) => {
  const data = readData();
  var coupons = data.coupons || [];
  var rows = coupons.sort(function(a,b){return new Date(b.createdAt) - new Date(a.createdAt)}).map(function(c){
    var nm = c.name ? '<div class="text-xs text-slate-400">'+sanitize(c.name)+'</div>' : '';
    return '<tr class="border-b text-sm"><td class="px-3 py-2"><span class="font-mono">'+c.code+'</span>'+nm+'</td><td class="px-3 py-2">'+(c.type==='fixed'?'¥'+c.value: c.type==='count'?c.value+'次免费': c.value+'%off')+'</td><td class="px-3 py-2 text-xs text-slate-500">¥'+(c.minAmount||0).toFixed(0)+'</td><td class="px-3 py-2">'+(c.useCount||0)+'/'+(c.maxUses||'∞')+'</td><td class="px-3 py-2"><span class="text-xs '+(c.expiresAt?(new Date(c.expiresAt) > new Date()?'text-green-600 font-medium':'text-red-600'):'text-blue-600 font-medium')+'">'+(c.expiresAt?(new Date(c.expiresAt) > new Date()?'有效':'已过期'):'永久有效')+'</span></td><td class="px-3 py-2 text-xs text-slate-500">'+(c.expiresAt?new Date(c.expiresAt).toLocaleDateString('zh-CN'):'无限制')+'</td><td class="px-3 py-2"><button onclick="delCoupon(\u0027'+c.id+'\u0027)" class="text-red-500 text-xs hover:underline">删除</button></td></tr>';
  }).join('');
  res.send(html('优惠券管理','<div class="max-w-6xl mx-auto"><div class="bg-white rounded-xl border p-4 mb-4"><form method="POST" action="/api/coupon/create" class="grid grid-cols-4 gap-3 items-end">'+
  '<div><label class="block text-xs text-slate-500 mb-1">名称</label><input type="text" name="name" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="如: 新客户优惠"></div>'+
  '<div><label class="block text-xs text-slate-500 mb-1">优惠码 <span class="text-slate-300">(留空自动生成)</span></label><div class="flex gap-1"><input type="text" name="code" id="couponCode" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="留空自动生成8位码"></div></div>'+
  '<div><label class="block text-xs text-slate-500 mb-1">类型</label><select name="type" id="couponType" onchange="toggleCouponType()" class="border rounded px-2 py-1.5 text-sm w-full"><option value="fixed">固定金额</option><option value="percent">百分比</option><option value="count">按次免费</option></select></div>'+
  '<div id="valueField"><label class="block text-xs text-slate-500 mb-1">面值</label><input type="number" name="value" step="0.01" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="50"></div>'+
  '<div id="countField" class="hidden"><label class="block text-xs text-slate-500 mb-1">免费次数</label><input type="number" name="value" value="1" min="1" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="1"></div>'+
  '<div><label class="block text-xs text-slate-500 mb-1">最低消费</label><input type="number" name="minAmount" step="0.01" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="0"></div>'+
  '<div><label class="block text-xs text-slate-500 mb-1">使用次数上限</label><input type="number" name="maxUses" min="1" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="不限"></div>'+
  '<div><label class="block text-xs text-slate-500 mb-1">有效期至 <span class="text-slate-300">(留空=永久)</span></label><input type="date" name="expiresAt" class="border rounded px-2 py-1.5 text-sm w-full"></div>'+
  '<button type="submit" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">创建优惠券</button></form></div>'+

  '<div class="bg-white rounded-xl border p-4 mb-4"><h2 class="text-sm font-semibold mb-3">🎫 核销优惠券</h2>'+
  '<div class="flex gap-2 items-end"><div class="flex-1"><label class="block text-xs text-slate-500 mb-1">输入客户提供的优惠码</label><input type="text" id="redeemCode" class="border rounded px-3 py-2 text-sm w-full" placeholder="输入优惠码"></div>'+
  '<div><label class="block text-xs text-slate-500 mb-1">订单金额(¥)</label><input type="number" id="redeemAmount" step="0.01" class="border rounded px-3 py-2 text-sm w-28" placeholder="0"></div>'+
  '<button onclick="redeemCoupon()" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm">核销</button></div>'+
  '<div id="redeemResult" class="mt-3 hidden"></div>'+
  '<div id="redeemConfirmArea" class="mt-3 hidden"><div id="redeemConfirmMsg" class="p-3 bg-green-50 border border-green-200 rounded-lg text-sm"></div><button onclick="confirmUse()" class="mt-2 px-3 py-1 bg-green-600 hover:bg-green-500 text-white rounded text-xs">确认使用</button><input type="hidden" id="redeemCodeToUse" value=""></div></div>'+

  '<div class="bg-white rounded-xl border overflow-hidden"><table class="w-full"><thead><tr class="bg-slate-50 text-xs text-slate-500"><th class="px-3 py-2 text-left">优惠码</th><th class="px-3 py-2 text-left">优惠</th><th class="px-3 py-2 text-left">最低消费</th><th class="px-3 py-2 text-left">使用次数</th><th class="px-3 py-2 text-left">状态</th><th class="px-3 py-2 text-left">有效期</th><th class="px-3 py-2 text-left">操作</th></tr></thead><tbody>'+(rows||'<tr><td colspan="7" class="text-center py-8 text-slate-400">暂无优惠券</td></tr>')+'</tbody></table></div></div>'+
  '<script>'+
  'function toggleCouponType(){var t=document.getElementById("couponType").value;document.getElementById("valueField").className=t==="count"?"hidden":"block";document.getElementById("valueField").querySelector("input").required=t!=="count";document.getElementById("valueField").querySelector("input").disabled=t==="count";document.getElementById("countField").className=t==="count"?"block":"hidden";document.getElementById("countField").querySelector("input").required=t==="count";document.getElementById("countField").querySelector("input").disabled=t!=="count"}'+
  'toggleCouponType();'+
  'function delCoupon(i){if(!confirm("删除?"))return;fetch("/api/coupon/delete",{method:"POST",headers:{"Content-Type":"application/json","x-csrf-token":getCsrfToken()},body:JSON.stringify({id:i})}).then(function(r){return r.json()}).then(function(d){alert(d.message);location.reload()})}'+
  'function redeemCoupon(){var cd=document.getElementById("redeemCode").value.trim();var amt=parseFloat(document.getElementById("redeemAmount").value)||0;if(!cd)return alert("输入优惠码");fetch("/api/coupon/validate",{method:"POST",headers:{"Content-Type":"application/json","x-csrf-token":getCsrfToken()},body:JSON.stringify({code:cd,amount:amt})}).then(function(r){return r.json()}).then(function(d){var el=document.getElementById("redeemResult");var ca=document.getElementById("redeemConfirmArea");el.classList.remove("hidden");ca.classList.add("hidden");if(d.valid){el.innerHTML="<div class=\'p-3 bg-green-50 border border-green-200 rounded-lg text-sm\'>✅ "+d.message+"</div>";document.getElementById("redeemConfirmMsg").innerHTML=d.message+"<br><span class=\'text-xs text-slate-500\'>确认后将立即使用</span>";document.getElementById("redeemCodeToUse").value=cd;ca.classList.remove("hidden")}else{el.innerHTML="<div class=\'p-3 bg-red-50 border border-red-200 rounded-lg text-sm\'>❌ "+d.message+"</div>"}})}'+
  'function confirmUse(){var cd=document.getElementById("redeemCodeToUse").value;if(!cd)return;fetch("/api/coupon/use",{method:"POST",headers:{"Content-Type":"application/json","x-csrf-token":getCsrfToken()},body:JSON.stringify({code:cd})}).then(function(r){return r.json()}).then(function(d){alert(d.message);location.reload()})}'+
  '</script>', req.session.user));
});

// Create coupon API (add name field)
app.post('/api/coupon/create', requirePerm('coupon:*'), (req, res) => {
  var data = readData();
  if (!data.coupons) data.coupons = [];
    // 自动生成8位优惠码
  var code = (req.body.code||'').trim().toUpperCase();
  if (!code) {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (var i = 0; i < 8; i++) code += chars[Math.floor(Math.random() * chars.length)];
  }
  var codeHash = crypto.createHash('sha256').update(code).digest('hex');
  var exp = req.body.expiresAt || null;
  data.coupons.push({ id: Date.now().toString(), name: req.body.name||'', code: code, codeHash: codeHash, type: req.body.type, value: parseFloat(req.body.value)||0, minAmount: parseFloat(req.body.minAmount)||0, maxUses: parseInt(req.body.maxUses)||99999, useCount: 0, expiresAt: exp, createdAt: new Date().toISOString() });
  saveData(data);
  res.redirect('/coupons');
});

app.post('/api/coupon/delete', requirePerm('coupon:*'), (req, res) => {
  var data = readData();
  data.coupons = (data.coupons||[]).filter(function(c){return c.id !== req.body.id});
  saveData(data);
  res.json({message:'已删除'});
});

// 校验优惠券 API（按哈希查找，防止暴力破解）
app.post('/api/coupon/validate', requireAuth, (req, res) => {
  const data = readData();
    var inputCode = (req.body.code||'').toUpperCase();
  var inputHash = crypto.createHash('sha256').update(inputCode).digest('hex');
  var coupon = (data.coupons||[]).find(function(c){return (c.codeHash || '') === inputHash});
  // 向后兼容：老数据没有codeHash，按code查找
  if (!coupon) coupon = (data.coupons||[]).find(function(c){return c.code === inputCode});
  if (!coupon) return res.json({valid:false, message:'优惠码不存在'});
  // 自动补全老数据的codeHash
  if (!coupon.codeHash) { coupon.codeHash = crypto.createHash('sha256').update(coupon.code).digest('hex'); saveData(data); }
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) return res.json({valid:false, message:'优惠码已过期'});
  if ((coupon.useCount||0) >= (coupon.maxUses||99999)) return res.json({valid:false, message:'优惠码已达使用上限'});
  if ((parseFloat(req.body.amount)||0) < (coupon.minAmount||0)) return res.json({valid:false, message:'未达到最低消费 ¥'+(coupon.minAmount||0)});
  var discount = coupon.type === 'fixed' ? coupon.value : coupon.type === 'count' ? 0 : (parseFloat(req.body.amount)||0) * coupon.value / 100;
  var msg = coupon.type === 'count' ? '可用 '+coupon.value+' 次免费服务' : '优惠 ¥'+discount.toFixed(2)+' 可用';
  res.json({valid:true, discount: discount.toFixed(2), message: msg});
});

// 使用优惠券（增加使用次数，按哈希查找）
app.post('/api/coupon/use', requireAuth, (req, res) => {
  const data = readData();
    var inputCode = (req.body.code||'').toUpperCase();
  var inputHash = crypto.createHash('sha256').update(inputCode).digest('hex');
  var coupon = (data.coupons||[]).find(function(c){return (c.codeHash || '') === inputHash});
  // 向后兼容：老数据没有codeHash
  if (!coupon) coupon = (data.coupons||[]).find(function(c){return c.code === inputCode});
  if (!coupon) return res.json({message:'优惠码不存在'});
  if (!coupon.codeHash) { coupon.codeHash = crypto.createHash('sha256').update(coupon.code).digest('hex'); saveData(data); }
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) return res.json({message:'优惠码已过期'});
  if ((coupon.useCount||0) >= (coupon.maxUses||99999)) return res.json({message:'已达使用上限'});
  coupon.useCount = (coupon.useCount||0) + 1;
  // 记录使用日志
  if (!Array.isArray(coupon.useLog)) coupon.useLog = [];
  coupon.useLog.push({ usedBy: req.session.user.name, usedAt: new Date().toISOString() });
  saveData(data);
  logAction(req.session.user.name, '核销优惠券', coupon.code+' '+(coupon.name||''));
  var typeLabel = coupon.type === 'count' ? '免费服务 '+coupon.value+' 次' : coupon.type === 'fixed' ? '¥'+coupon.value : coupon.value+'%';
  res.json({message:'核销成功！'+typeLabel});
});

// ===== 4. 回访管理 =====
app.get('/followups', requirePerm('followup:*'), (req, res) => {
  const data = readData();
  var now = new Date();
  var sevenDaysAgo = new Date(now.getTime() - 7*86400000);
  // 已完成工单（7天内）
  var completed = data.orders.filter(function(o){
    return o.status === '已完成' && o.completedAt && new Date(o.completedAt) >= sevenDaysAgo;
  });
  var hasFollowup = data.followups || [];
  var rows = completed.sort(function(a,b){return new Date(b.completedAt) - new Date(a.completedAt)}).map(function(o){
    var followed = hasFollowup.find(function(f){return f.orderId === o.id});
    var daysPassed = Math.floor((now - new Date(o.completedAt)) / 86400000);
    return '<tr class="border-b text-sm hover:bg-slate-50"><td class="px-3 py-2 font-mono text-xs">'+o.orderNo+'</td><td class="px-3 py-2">'+o.customerName+'<div class="text-xs text-slate-400">'+o.customerPhone+'</div></td><td class="px-3 py-2 text-xs text-slate-500">'+daysPassed+'天前</td><td class="px-3 py-2 text-xs">'+(followed?'<span class="text-green-600">已回访</span>':'<span class="text-orange-600">待回访</span>')+'</td><td class="px-3 py-2">'+(followed?'<span class="text-xs text-slate-500">'+followed.note+'</span>':'<button onclick="doFollowup(\''+o.id+'\',\''+o.customerName+'\')" class="text-blue-600 text-xs hover:underline">去回访</button>')+' <a href="/order/create?customer='+encodeURIComponent(o.customerName)+'&phone='+o.customerPhone+'" class="text-green-600 text-xs hover:underline ml-1">新工单</a></td></tr>';
  }).join('');
  res.send(html('回访管理','<div class="max-w-6xl mx-auto"><div class="flex items-center justify-between mb-4"><div><h1 class="text-xl font-bold">回访管理</h1><p class="text-sm text-slate-500">近7天完成工单 · 回访跟踪 · 可快速创建新工单</p></div></div><div class="bg-white rounded-xl border overflow-hidden"><table class="w-full"><thead><tr class="bg-slate-50 text-xs text-slate-500"><th class="px-3 py-2 text-left">工单</th><th class="px-3 py-2 text-left">客户</th><th class="px-3 py-2 text-left">完成</th><th class="px-3 py-2 text-left">状态</th><th class="px-3 py-2 text-left">操作</th></tr></thead><tbody>'+(rows||'<tr><td colspan="5" class="text-center py-8 text-slate-400">暂无需要回访的工单</td></tr>')+'</tbody></table></div></div><script>function doFollowup(id, name){var note=prompt("回访备注 - "+name);if(note===null)return;if(!note.trim()){alert("请输入回访备注");return}fetch("/api/followup/create",{method:"POST",headers:{"Content-Type":"application/json","x-csrf-token":getCsrfToken()},body:JSON.stringify({orderId:id,note:note})}).then(function(r){return r.json()}).then(function(d){alert(d.message);location.reload()})}</script>', req.session.user));
});

app.post('/api/followup/create', requirePerm('followup:*'), (req, res) => {
  var data = readData();
  if (!data.followups) data.followups = [];
  data.followups.push({ id: Date.now().toString(), orderId: req.body.orderId, note: req.body.note, createdBy: req.session.user.name, createdAt: new Date().toISOString() });
  saveData(data);
  res.json({message:'回访记录已保存'});
});

// ===== 5. 数据大屏（白色底 + 排队系统） =====
app.get('/dashboard/display', requirePerm('dashboard:*'), (req, res) => {
  const data = readData();
  const orders = data.orders.filter(function(o){return (o.orderType||"repair")!=="delivery"});
  const now = new Date();
  const todayStr = now.toDateString();
  const todayCount = orders.filter(function(o){return new Date(o.createdAt).toDateString()===todayStr}).length;
  const pending = orders.filter(function(o){return o.status==="待处理"});
  const processing = orders.filter(function(o){return o.status==="维修中"});
  const completed = orders.filter(function(o){return o.status==="已完成"}).length;
  // 等待中的工单（待处理，按时间排序）
  var waitingRows = pending.sort(function(a,b){return new Date(a.createdAt)-new Date(b.createdAt)}).slice(0,12).map(function(o,i){
    return '<div class="queue-item waiting"><div class="qi-num">'+(i+1)+'</div><div class="qi-info"><div class="qi-name">'+o.customerName+'</div><div class="qi-device">'+(o.deviceType||'')+' '+(o.deviceModel||'')+'</div></div><div class="qi-time">'+new Date(o.createdAt).toLocaleString("zh-CN",{hour:"2-digit",minute:"2-digit"})+'</div></div>';
  }).join('');
  // 维修中的工单
  var workingRows = processing.sort(function(a,b){return new Date(a.updatedAt||a.createdAt)-new Date(b.updatedAt||b.createdAt)}).slice(0,12).map(function(o,i){
    var tech = o.technician ? '<span style="font-size:11px;color:#2563eb;background:#eff6ff;padding:1px 8px;border-radius:99px">'+o.technician+'</span>' : '';
    return '<div class="queue-item working"><div class="qi-num">'+(i+1)+'</div><div class="qi-info"><div class="qi-name">'+o.customerName+'</div><div class="qi-device">'+(o.deviceType||'')+' '+(o.deviceModel||'')+'</div></div><div class="qi-tech">'+tech+'</div><div class="qi-time">'+new Date(o.createdAt).toLocaleString("zh-CN",{hour:"2-digit",minute:"2-digit"})+'</div></div>';
  }).join('');
  var emptyWaiting = '<div class="empty-state">暂无等待订单</div>';
  var emptyWorking = '<div class="empty-state">暂无维修中订单</div>';
  res.send('<!DOCTYPE html><html><head><meta charset="UTF-8"><meta http-equiv="refresh" content="30"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>维修看板 - '+sanitize(data.settings.storeName)+'</title><style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#f0f2f5;color:#1e293b;padding:16px;min-height:100vh}.container{max-width:1400px;margin:0 auto}.hdr{background:#fff;border-radius:12px;padding:16px 24px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;box-shadow:0 1px 3px rgba(0,0,0,.06)}.hdr .nm{font-size:20px;font-weight:700;color:#0f172a}.hdr .tm{font-size:13px;color:#64748b}.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.col{background:#fff;border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,.06);overflow:hidden}.col-hdr{padding:14px 20px;font-size:14px;font-weight:600;display:flex;align-items:center;gap:8px;border-bottom:1px solid #f1f5f9}.col-hdr .count{font-size:12px;background:#f1f5f9;padding:1px 10px;border-radius:99px;color:#64748b}.col-hdr.waiting{color:#d97706;background:#fffbeb}.col-hdr.working{color:#2563eb;background:#eff6ff}.queue-item{display:flex;align-items:center;gap:10px;padding:10px 16px;border-bottom:1px solid #f8fafc;transition:background .15s}.queue-item:hover{background:#f8fafc}.qi-num{width:24px;height:24px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex-shrink:0}.waiting .qi-num{background:#fef3c7;color:#d97706}.working .qi-num{background:#dbeafe;color:#2563eb}.qi-info{flex:1;min-width:0}.qi-name{font-size:14px;font-weight:500;color:#0f172a}.qi-device{font-size:11px;color:#94a3b8;margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.qi-tech{flex-shrink:0}.qi-time{font-size:11px;color:#94a3b8;flex-shrink:0;font-family:monospace}.empty-state{text-align:center;padding:32px 16px;color:#94a3b8;font-size:13px}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:16px}.stat-card{background:#fff;border-radius:10px;padding:12px 16px;box-shadow:0 1px 3px rgba(0,0,0,.06);display:flex;align-items:center;gap:12px}.stat-card .sc-icon{width:36px;height:36px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:16px}.stat-card .sc-num{font-size:22px;font-weight:700}.stat-card .sc-lbl{font-size:11px;color:#64748b}</style></head><body><div class="container"><div class="hdr"><div class="nm">'+sanitize(data.settings.storeName)+'</div><div class="tm">维修看板 · '+now.toLocaleString("zh-CN")+' · 每30秒自动刷新</div></div><div class="stats"><div class="stat-card"><div class="sc-icon" style="background:#fef3c7;color:#d97706">⏳</div><div><div class="sc-num" style="color:#d97706">'+pending.length+'</div><div class="sc-lbl">等待中</div></div></div><div class="stat-card"><div class="sc-icon" style="background:#dbeafe;color:#2563eb">🔧</div><div><div class="sc-num" style="color:#2563eb">'+processing.length+'</div><div class="sc-lbl">维修中</div></div></div><div class="stat-card"><div class="sc-icon" style="background:#dcfce7;color:#16a34a">✅</div><div><div class="sc-num" style="color:#16a34a">'+completed+'</div><div class="sc-lbl">今日已完成</div></div></div></div><div class="grid"><div class="col"><div class="col-hdr waiting">⏳ 等待维修 <span class="count">'+pending.length+'</span></div>'+(waitingRows||emptyWaiting)+'</div><div class="col"><div class="col-hdr working">🔧 正在维修 <span class="count">'+processing.length+'</span></div>'+(workingRows||emptyWorking)+'</div></div></div></body></html>');
});


// 删除会员
app.post('/api/member/delete', requirePerm('member:*'), (req, res) => {
  const data = readData();
  data.customers = (data.customers||[]).filter(function(c) { return c.id !== req.body.id; });
  saveData(data);
  res.json({message:'已删除'});
});






// ========== 启动 ==========
// 获取局域网IP
const os = require('os');
const ifaces = os.networkInterfaces();
var localIP = 'localhost';
Object.keys(ifaces).forEach(ifname => {
  ifaces[ifname].forEach(iface => {
    if (iface.family === 'IPv4' && !iface.internal) {
      localIP = iface.address;
    }
  });
});

// ===== 每日自动备份 =====
setInterval(() => {
  try {
    const backupDir = path.join(__dirname, 'backup');
    if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    // 备份 SQLite 数据库文件
    try {
      const dbFile = path.join(__dirname, 'data', 'system.db');
      const dbBak = path.join(backupDir, 'system_db_' + date + '.db');
      if (fs.existsSync(dbFile) && !fs.existsSync(dbBak)) {
        fs.copyFileSync(dbFile, dbBak);
        console.log('[备份] SQLite: ' + dbBak);
      }
    } catch(ee) {}
    // 备份 JSON 全量数据
    const jsonFile = path.join(backupDir, 'data_backup_' + date + '.json');
    if (!fs.existsSync(jsonFile)) {
      try {
        const data = readData();
        fs.writeFileSync(jsonFile, JSON.stringify(data, null, 2), 'utf-8');
        console.log('[备份] JSON: ' + jsonFile);
      } catch(ee) {}
    }
  } catch(e) { console.error('[备份] 失败:', e.message); }
}, 86400000); // 每24小时检查一次

// ===== 进程级未捕获异常处理 =====
process.on('uncaughtException', (err) => {
  console.error('[致命错误] 未捕获异常:', err.stack || err.message || err);
  try { fs.appendFileSync(path.join(__dirname, 'crash.log'), new Date().toISOString()+' FATAL: '+(err.stack||err.message||err)+'\n'); } catch(e) {}
  setTimeout(() => { console.error('[致命错误] 服务器即将关闭'); process.exit(1); }, 3000);
});
process.on('unhandledRejection', (reason) => {
  console.error('[警告] 未处理的Promise拒绝:', reason instanceof Error ? reason.stack : reason);
});

// ========== 路由代码结束 ==========
};
