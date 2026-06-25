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

// ===== 提取路由 =====


// ========== 回收站 ==========
app.get('/trash', requireAdmin, (req, res) => {
  const data = readData();
  const trash = data.trash || [];
  const types = req.query.type;
  const filtered = types ? trash.filter(t => t.type === types) : trash;
  const typeOptions = [...new Set(trash.map(t => t.type))];
  const typeLabels = {
    'order': '工单', 'part': '配件', 'customer': '客户', 'supplier': '供应商',
    'technician': '技师', 'user': '用户', 'bulletin': '公告', 'knowledge': '知识库',
    'delivery': '送货单', 'purchase': '订货单', 'quotation': '报价单',
    'transfer': '调货单', 'store': '门店', 'sale': '销售单'
  };
  const rows = filtered.sort((a,b) => new Date(b.deletedAt) - new Date(a.deletedAt)).map(t => {
    const info = t.data.orderNo || t.data.name || t.data.customerName || t.data.deviceType || t.id;
    const typeLabel = typeLabels[t.type] || t.type;
    return '<tr class="border-b hover:bg-slate-50"><td class="px-4 py-3"><span class="badge bg-slate-100 text-slate-700 text-xs">'+typeLabel+'</span></td>'+
      '<td class="px-4 py-3 text-sm">'+sanitize(String(info).slice(0,40))+'</td>'+
      '<td class="px-4 py-3 text-xs text-slate-500">'+t.deletedBy+'</td>'+
      '<td class="px-4 py-3 text-xs text-slate-500">'+safeDate(t.deletedAt)+'</td>'+
      '<td class="px-4 py-3 flex gap-1">'+
      '<button onclick="restoreTrash(\''+t.id+'\')" class="text-xs px-2 py-1 bg-green-100 text-green-700 rounded hover:bg-green-200">恢复</button>'+
      '<button onclick="purgeTrash(\''+t.id+'\')" class="text-xs px-2 py-1 bg-red-100 text-red-700 rounded hover:bg-red-200">彻底删除</button>'+
      '</td></tr>';
  }).join('');
  const typeFilter = '<select onchange="if(this.value)location.href=\'/trash?type=\'+this.value;else location.href=\'/trash\'" class="border rounded-lg px-3 py-2 text-sm"><option value="">全部类型</option>'+typeOptions.map(t => '<option value="'+t+'" '+(t===types?'selected':'')+'>'+(typeLabels[t]||t)+'</option>').join('')+'</select>';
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
app.post('/api/trash/purge-all', requireAdmin, (req, res) => {
  const data = readData();
  const count = (data.trash||[]).length;
  data.trash = [];
  saveData(data);
  logAction(req.session.user.name, '清空回收站', count+' 项');
  res.json({message:'已清空 '+count+' 项'});
});

// ========== 职位权限管理页面 ==========
app.get('/positions', requireAdmin, (req, res) => {
  const data = readData();
  const effectivePerms = getPosPerms(data);

  const groupColors = {
    '工单管理': { bg: 'bg-amber-50', dot: '#3b82f6' },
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

// ========== 师傅管理 ==========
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
    const ts = !l.time ? '-' : (() => { try { return new Date(l.time).toLocaleString('zh-CN'); } catch(e) { return l.time; } })();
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
    const t = l.time ? safeDate(l.time) : '-';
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


}; // end module.exports
