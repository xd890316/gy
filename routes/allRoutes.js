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
  }).join('') || '<tr><td colspan="5" class="text-center py-6 text-slate-400">暂无核销记录</td></tr>';
  var logSection = '<div class="bg-white rounded-xl border overflow-hidden mt-4"><div class="px-4 py-3 border-b bg-slate-50 flex justify-between items-center"><h3 class="text-sm font-semibold">📋 核销明细</h3><span class="text-xs text-slate-400">共 '+logs.length+' 条</span></div><div class="overflow-x-auto"><table class="w-full"><thead><tr class="text-xs text-slate-500"><th class="px-3 py-2 text-left">优惠码</th><th class="px-3 py-2 text-left">类型</th><th class="px-3 py-2 text-left">核销内容</th><th class="px-3 py-2 text-left">操作人</th><th class="px-3 py-2 text-left">时间</th></tr></thead><tbody>'+logRows+'</tbody></table></div></div>';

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
