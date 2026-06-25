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

// ========== 登录页面渲染 ==========
function renderLogin(error, settings) {
  const s = settings || { storeName: '维修管理系统', storePhone: '', storeAddress: '' };
  const errorHtml = error ? '<div class="error-box"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg><span>'+sanitize(error)+'</span></div>' : '';
  return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>登录 · '+sanitize(s.storeName)+'</title>\n'+
'<script src="'+tailwindSrc+'"></script>\n'+
'<style>\n'+
':root{--blue:#3b82f6;--blue-light:#60a5fa;--blue-dark:#2563eb;--blue-glow:rgba(59,130,246,.22);--text-main:#1e293b;--text-sub:#64748b;--text-dim:#94a3b8;--text-light:rgba(255,255,255,.75);--border-sub:#e2e8f0;--bg-form:#f8fafc;--red-soft:#dc2626;--red-bg:#fef2f2;--ease-expo:cubic-bezier(.16,1,.3,1);--ease-spring:cubic-bezier(.34,1.56,.64,1);--font-sys:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif}\n'+
'*,*::before,*::after{margin:0;padding:0;box-sizing:border-box}\n'+
'html,body{height:100%;overflow:hidden}\n'+
'body{font-family:var(--font-sys);-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}\n'+
'.login-shell{display:flex;height:100vh;width:100vw;position:relative}\n'+
'.brand-panel{display:none;position:relative;overflow:hidden;flex-shrink:0}\n'+
'@media(min-width:1024px){.brand-panel{display:flex;width:46%;flex-direction:column;justify-content:center;padding:80px 64px;background:linear-gradient(160deg,#0a1628 0%,#0f1f3a 30%,#132544 55%,#0f1f3a 75%,#0a1628 100%)}}\n'+
'.brand-panel::before{content:"";position:absolute;inset:0;background:radial-gradient(ellipse 80% 60% at 30% 50%,rgba(59,130,246,.06) 0%,transparent 70%),radial-gradient(ellipse 60% 50% at 70% 20%,rgba(59,130,246,.04) 0%,transparent 60%);pointer-events:none}\n'+
'.brand-grid{position:absolute;inset:0;opacity:.04;background-image:linear-gradient(rgba(255,255,255,.3) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.3) 1px,transparent 1px);background-size:60px 60px;mask-image:radial-gradient(ellipse 70% 60% at 40% 50%,black 30%,transparent 80%);-webkit-mask-image:radial-gradient(ellipse 70% 60% at 40% 50%,black 30%,transparent 80%)}\n'+
'.brand-orb{position:absolute;border-radius:50%;filter:blur(100px);pointer-events:none}\n'+
'.brand-orb-1{width:420px;height:420px;top:-10%;left:-5%;background:rgba(59,130,246,.08);animation:orbFloat1 18s ease-in-out infinite}\n'+
'.brand-orb-2{width:280px;height:280px;bottom:10%;right:5%;background:rgba(59,130,246,.05);animation:orbFloat2 22s ease-in-out infinite}\n'+
'.brand-orb-3{width:180px;height:180px;top:40%;left:60%;background:rgba(59,130,246,.04);animation:orbFloat3 15s ease-in-out infinite}\n'+
'@keyframes orbFloat1{0%,100%{transform:translate(0,0) scale(1)}33%{transform:translate(30px,-20px) scale(1.1)}66%{transform:translate(-15px,25px) scale(.95)}}\n'+
'@keyframes orbFloat2{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(-25px,-15px) scale(1.15)}}\n'+
'@keyframes orbFloat3{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(20px,20px) scale(1.2)}}\n'+
'.geo-line{position:absolute;pointer-events:none;opacity:.06}\n'+
'.geo-line-1{top:18%;left:8%;width:120px;height:1px;background:linear-gradient(90deg,transparent,rgba(59,130,246,.8),transparent);transform:rotate(-15deg)}\n'+
'.geo-line-2{top:62%;right:12%;width:160px;height:1px;background:linear-gradient(90deg,transparent,rgba(59,130,246,.6),transparent);transform:rotate(8deg)}\n'+
'.geo-line-3{bottom:25%;left:15%;width:90px;height:1px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.4),transparent);transform:rotate(-25deg)}\n'+
'.geo-shape{position:absolute;pointer-events:none;border:1px solid rgba(59,130,246,.12);border-radius:4px}\n'+
'.geo-shape-1{top:22%;right:20%;width:48px;height:48px;animation:shapeDrift1 20s linear infinite}\n'+
'.geo-shape-2{top:55%;left:18%;width:32px;height:32px;animation:shapeDrift2 16s linear infinite;border-radius:2px}\n'+
'.geo-shape-3{bottom:20%;right:30%;width:56px;height:56px;border-radius:50%;border-color:rgba(255,255,255,.06);animation:shapeDrift3 24s linear infinite}\n'+
'@keyframes shapeDrift1{0%{transform:translate(0,0) rotate(0deg)}50%{transform:translate(-40px,-20px) rotate(180deg)}100%{transform:translate(0,0) rotate(360deg)}}\n'+
'@keyframes shapeDrift2{0%{transform:translate(0,0) rotate(0deg)}50%{transform:translate(30px,30px) rotate(-90deg)}100%{transform:translate(0,0) rotate(-360deg)}}\n'+
'@keyframes shapeDrift3{0%{transform:translate(0,0) scale(1)}33%{transform:translate(-20px,-15px) scale(1.2)}66%{transform:translate(10px,20px) scale(.85)}100%{transform:translate(0,0) scale(1)}}\n'+
'.brand-content{position:relative;z-index:2;animation:brandReveal .9s var(--ease-expo) both}\n'+
'@keyframes brandReveal{0%{opacity:0;transform:translateX(-30px)}100%{opacity:1;transform:translateX(0)}}\n'+
'.brand-logo-icon{display:inline-flex;align-items:center;justify-content:center;width:64px;height:64px;background:linear-gradient(135deg,rgba(59,130,246,.15),rgba(59,130,246,.04));border:1px solid rgba(59,130,246,.2);border-radius:18px;margin-bottom:28px;position:relative}\n'+
'.brand-logo-icon::after{content:"";position:absolute;inset:-2px;border-radius:20px;background:linear-gradient(135deg,rgba(59,130,246,.5),transparent 50%);opacity:.4;pointer-events:none;z-index:-1}\n'+
'.brand-title{font-size:36px;font-weight:800;color:#fff;letter-spacing:.03em;line-height:1.15;margin-bottom:12px}\n'+
'.brand-title span{background:linear-gradient(135deg,#60a5fa,#3b82f6,#2563eb);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}\n'+
'.brand-desc{font-size:16px;color:rgba(255,255,255,.88);line-height:1.6;max-width:340px;margin-bottom:40px}\n'+
'.brand-features{display:flex;flex-direction:column;gap:14px}\n'+
'.brand-feature{display:flex;align-items:center;gap:12px;color:rgba(255,255,255,.78);font-size:14px}\n'+
'.brand-feature-icon{display:flex;align-items:center;justify-content:center;width:28px;height:28px;background:rgba(59,130,246,.1);border-radius:8px;flex-shrink:0}\n'+
'.brand-version{position:absolute;bottom:40px;left:64px;color:rgba(255,255,255,.45);font-size:12px;letter-spacing:.06em}\n'+
'.mobile-brand{display:flex;align-items:center;gap:12px;padding:20px 24px;background:linear-gradient(135deg,#0a1628,#132544);position:relative;overflow:hidden;flex-shrink:0}\n'+
'.mobile-brand::after{content:"";position:absolute;bottom:0;left:0;right:0;height:2px;background:linear-gradient(90deg,transparent,var(--blue),transparent);opacity:.4}\n'+
'@media(min-width:1024px){.mobile-brand{display:none}}\n'+
'.mobile-brand-icon{display:flex;align-items:center;justify-content:center;width:40px;height:40px;background:rgba(59,130,246,.15);border-radius:12px;flex-shrink:0}\n'+
'.mobile-brand-name{font-size:18px;font-weight:700;color:#fff;letter-spacing:.02em}\n'+
'.mobile-brand-sub{font-size:12px;color:rgba(255,255,255,.68);margin-top:1px}\n'+
'.form-panel{flex:1;display:flex;align-items:center;justify-content:center;background:#fff;position:relative;overflow-y:auto;padding:24px}\n'+
'@media(min-width:1024px){.form-panel{padding:60px}}\n'+
'.form-panel::before{content:"";position:absolute;top:0;left:0;right:0;height:200px;background:linear-gradient(180deg,rgba(59,130,246,.03),transparent);pointer-events:none}\n'+
'.form-panel-inner{width:100%;max-width:420px;position:relative;z-index:1}\n'+
'.form-header{margin-bottom:36px;animation:fadeUp .6s var(--ease-expo) both}\n'+
'@keyframes fadeUp{0%{opacity:0;transform:translateY(12px)}100%{opacity:1;transform:translateY(0)}}\n'+
'.form-header-label{font-size:12px;font-weight:600;color:var(--blue);text-transform:uppercase;letter-spacing:.12em;margin-bottom:10px}\n'+
'.form-header-title{font-size:28px;font-weight:700;color:var(--text-main);letter-spacing:.01em;line-height:1.2}\n'+
'.form-header-sub{font-size:14px;color:var(--text-sub);margin-top:6px}\n'+
'.error-box{display:flex;align-items:center;gap:10px;background:var(--red-bg);border:1px solid rgba(220,38,38,.25);color:var(--red-soft);padding:12px 16px;border-radius:12px;margin-bottom:24px;font-size:13px;line-height:1.4;animation:shakeIn .4s var(--ease-expo)}\n'+
'@keyframes shakeIn{0%{opacity:0;transform:translateX(-10px)}40%{transform:translateX(4px)}70%{transform:translateX(-2px)}100%{opacity:1;transform:translateX(0)}}\n'+
'.greeting{font-size:13px;color:var(--text-dim);margin-bottom:20px;animation:fadeUp .6s var(--ease-expo) .08s both}\n'+
'.form-group{margin-bottom:18px;animation:fadeUp .5s var(--ease-expo) .15s both}\n'+
'.form-group:nth-child(2){animation-delay:.22s}\n'+
'.input-wrap{position:relative}\n'+
'.input-icon{position:absolute;left:16px;top:50%;transform:translateY(-50%);color:var(--text-dim);pointer-events:none;transition:color .25s;z-index:1}\n'+
'.input-wrap:focus-within .input-icon{color:var(--blue)}\n'+
'.form-input{display:block;width:100%;padding:15px 16px 15px 46px;background:var(--bg-form);border:1.5px solid var(--border-sub);border-radius:14px;color:var(--text-main);font-size:15px;font-family:var(--font-sys);outline:none;transition:all .25s var(--ease-expo);caret-color:var(--blue)}\n'+
'.form-input:focus{background:#fff;border-color:var(--blue);box-shadow:0 0 0 4px rgba(59,130,246,.08),0 2px 8px rgba(0,0,0,.04)}\n'+
'.form-input::placeholder{color:var(--text-dim);font-weight:400}\n'+
'.pwd-toggle{position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:none;color:var(--text-dim);cursor:pointer;padding:8px;border-radius:10px;transition:all .2s;display:flex;align-items:center;justify-content:center}\n'+
'.pwd-toggle:hover{color:var(--text-main);background:rgba(0,0,0,.04)}\n'+
'.btn-group{margin-top:8px;animation:fadeUp .5s var(--ease-expo) .3s both}\n'+
'.btn-login{position:relative;width:100%;padding:16px 24px;background:linear-gradient(135deg,#3b82f6,#2563eb);color:#fff;border:none;border-radius:14px;font-size:16px;font-weight:700;font-family:var(--font-sys);cursor:pointer;transition:all .3s var(--ease-expo);overflow:hidden;letter-spacing:.04em;box-shadow:0 4px 16px rgba(59,130,246,.25)}\n'+
'.btn-login:hover{transform:translateY(-2px);box-shadow:0 8px 32px rgba(59,130,246,.35)}\n'+
'.btn-login:active{transform:translateY(0) scale(.98);transition-duration:.1s}\n'+
'.btn-login .btn-text{position:relative;z-index:1;display:flex;align-items:center;justify-content:center;gap:8px}\n'+
'.btn-login .btn-ripple{position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.15),transparent);transform:translateX(-100%);animation:btnShimmer 3s infinite}\n'+
'@keyframes btnShimmer{100%{transform:translateX(100%)}}\n'+
'.btn-loading .btn-text{visibility:hidden}\n'+
'.btn-loading .btn-ripple{display:none}\n'+
'.btn-spinner-wrap{position:absolute;inset:0;display:none;align-items:center;justify-content:center;gap:8px;font-size:15px;font-weight:600;color:#fff}\n'+
'.btn-loading .btn-spinner-wrap{display:flex}\n'+
'.spinner{width:20px;height:20px;border:2.5px solid rgba(255,255,255,.25);border-top-color:#fff;border-radius:50%;animation:spin .7s linear infinite}\n'+
'@keyframes spin{to{transform:rotate(360deg)}}\n'+
'.login-footer{margin-top:28px;padding-top:20px;border-top:1px solid var(--border-sub);text-align:center;animation:fadeUp .5s var(--ease-expo) .4s both}\n'+
'.login-footer a{color:var(--text-dim);font-size:13px;text-decoration:none;transition:all .2s;display:inline-flex;align-items:center;gap:6px;padding:6px 4px}\n'+
'.login-footer a:hover{color:var(--blue-dark)}\n'+
'.login-footer .sep{color:var(--border-sub);margin:0 12px;font-size:12px}\n'+
'@media(max-width:1023px){.login-shell{flex-direction:column}.form-panel{flex:1;align-items:flex-start;padding-top:32px}.form-panel-inner{max-width:100%}.form-header-title{font-size:24px}}\n'+
'@media(max-width:480px){.form-panel{padding:20px 16px}.form-header{margin-bottom:28px}.form-header-title{font-size:22px}.form-input{padding:14px 14px 14px 42px;font-size:14px;border-radius:12px}.input-icon{left:14px}.btn-login{padding:15px 20px;font-size:15px;border-radius:12px}}\n'+
'@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}\n'+
'</style></head><body><div class="login-shell">\n'+
'<div class="brand-panel"><div class="brand-grid"></div><div class="brand-orb brand-orb-1"></div><div class="brand-orb brand-orb-2"></div><div class="brand-orb brand-orb-3"></div><div class="geo-line geo-line-1"></div><div class="geo-line geo-line-2"></div><div class="geo-line geo-line-3"></div><div class="geo-shape geo-shape-1"></div><div class="geo-shape geo-shape-2"></div><div class="geo-shape geo-shape-3"></div><div class="brand-content"><div class="brand-logo-icon"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg></div><div class="brand-title"><span>'+sanitize(s.storeName)+'</span></div><div class="brand-desc">专业的电脑维修与售后管理平台，一站式管理工单、配件、客户与数据报表</div><div class="brand-features"><div class="brand-feature"><div class="brand-feature-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(59,130,246,.7)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div>工单全流程跟踪</div><div class="brand-feature"><div class="brand-feature-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(59,130,246,.7)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div>智能配件库存管理</div><div class="brand-feature"><div class="brand-feature-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(59,130,246,.7)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div>实时数据报表分析</div></div></div><div class="brand-version">V2.0 · Repair OS</div></div>\n'+
'<div class="mobile-brand"><div class="mobile-brand-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg></div><div><div class="mobile-brand-name">'+sanitize(s.storeName)+'</div><div class="mobile-brand-sub">电脑维修 · 售后管理系统</div></div></div>\n'+
'<div class="form-panel"><div class="form-panel-inner"><div class="form-header"><div class="form-header-label">Welcome Back</div><div class="form-header-title">登录管理系统</div><div class="form-header-sub" id="greeting"></div></div>'+
errorHtml+
'<form method="POST" action="/login" id="loginForm" onsubmit="handleLogin(event)"><div class="form-group"><div class="input-wrap"><svg class="input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg><input type="text" name="username" required class="form-input" placeholder="请输入用户名" autocomplete="username" autocapitalize="off"></div></div><div class="form-group"><div class="input-wrap"><svg class="input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg><input type="password" name="password" id="loginPwd" required class="form-input" placeholder="请输入密码" autocomplete="current-password"><button type="button" class="pwd-toggle" onclick="togglePwd()" aria-label="切换密码可见性"><svg id="eyeIcon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg></button></div></div><div class="btn-group"><button type="submit" class="btn-login" id="loginBtn"><span class="btn-text"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>登 录 系 统</span><span class="btn-spinner-wrap"><span class="spinner"></span>验证中...</span><span class="btn-ripple"></span></button></div></form>\n'+
'<div class="login-footer"><a href="/track"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>查询维修进度</a><span class="sep">·</span><a href="/tech-login"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>师傅登录</a></div></div></div></div>\n'+
'<script>(function(){var h=(new Date).getHours(),g=document.getElementById("greeting");if(h<6)g.textContent="夜深了，请注意休息";else if(h<9)g.textContent="早上好，开启元气满满的一天";else if(h<12)g.textContent="上午好，祝工作顺利";else if(h<14)g.textContent="中午好，记得按时用餐";else if(h<18)g.textContent="下午好，继续加油";else g.textContent="晚上好，今天辛苦了"})();\n'+
'function togglePwd(){var p=document.getElementById("loginPwd"),e=document.getElementById("eyeIcon");if(p.type==="password"){p.type="text";e.innerHTML="<path d=\\"M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24\\"/><line x1=\\"1\\" y1=\\"1\\" x2=\\"23\\" y2=\\"23\\"/>"}else{p.type="password";e.innerHTML="<path d=\\"M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z\\"/><circle cx=\\"12\\" cy=\\"12\\" r=\\"3\\"/>"}}\n'+
'function handleLogin(e){var btn=document.getElementById("loginBtn"),txt=btn.querySelector(".btn-text");btn.classList.add("btn-loading");setTimeout(function(){e.target.submit()},300)}\n'+
'</script></body></html>';
}

// ===== 提取路由 =====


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


}; // end module.exports
