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

// ========== 系统设置 ==========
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





// ========== 操作日志（由 admin.js 处理）
// ========== 操作日志 API（由 admin.js 处理）





}; // end module.exports
