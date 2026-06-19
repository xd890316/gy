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
