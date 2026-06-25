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

// ========== 公告 API ==========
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
// ========== 公告管理页面 ==========
app.get('/bulletins', requireAuth, (req, res) => {
  const data = readData();
  const list = (data.bulletins || []).sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
  const items = list.map(b => {
    const t = safeDate(b.createdAt);
    const now = new Date();
    const expired = b.validUntil && new Date(b.validUntil) <= now;
    const expiryInfo = b.validUntil ? '<span class="text-xs '+(expired?'text-red-400':'text-slate-400')+' ml-2">'+(expired?'已过期':'有效期至 '+safeDate(b.validUntil))+'</span>' : '<span class="text-xs text-slate-400 ml-2">长期有效</span>';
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





}; // end module.exports
