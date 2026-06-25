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

// ========== 会员管理 ==========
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
  res.send(html('会员中心','<div class="max-w-7xl mx-auto"><div class="grid grid-cols-4 gap-4 mb-6"><div class="bg-white rounded-xl border p-4"><p class="text-xs text-slate-500">总会员</p><p class="text-2xl font-bold mt-1">'+tt+'</p></div><div class="bg-white rounded-xl border p-4"><p class="text-xs text-slate-500">总积分</p><p class="text-2xl font-bold mt-1 text-amber-600">'+tp+'</p></div><div class="bg-white rounded-xl border p-4"><p class="text-xs text-slate-500">消费总额</p><p class="text-2xl font-bold mt-1 text-green-600">¥'+ts.toFixed(0)+'</p></div><div class="bg-white rounded-xl border p-4"><p class="text-xs text-slate-500">平均消费</p><p class="text-2xl font-bold mt-1 text-blue-600">¥'+(tt?(ts/tt).toFixed(0):'0')+'</p></div></div><div class="bg-white rounded-xl border overflow-hidden"><table class="w-full"><thead><tr class="bg-slate-50 text-xs text-slate-500 uppercase tracking-wider"><th class="px-4 py-3 text-left">客户</th><th class="px-4 py-3 text-left">等级</th><th class="px-4 py-3 text-left">积分</th><th class="px-4 py-3 text-left">累计消费</th><th class="px-4 py-3 text-left">升级进度</th><th class="px-4 py-3 text-left">工单</th><th class="px-4 py-3 text-left">操作</th></tr></thead><tbody>'+(rows||'<tr><td colspan="7" class="text-center py-10 text-slate-400">暂无客户数据</td></tr>')+'</tbody></table></div></div><script>function showMem(i){fetch("/api/member/"+i).then(function(r){return r.json()}).then(function(d){if(d.error)return alert(d.error);var h="<div class=\\"p-4\\">";h+="<div class=\\"grid grid-cols-2 gap-3 text-sm\\">";h+="<div><span class=\\"text-slate-500\\">客户: </span>"+d.name+"</div>";h+="<div><span class=\\"text-slate-500\\">电话: </span>"+d.phone+"</div>";h+="<div><span class=\\"text-slate-500\\">等级: </span><span class=\\"font-semibold\\">"+d.level+"</span></div>";h+="<div><span class=\\"text-slate-500\\">积分: </span><span class=\\"font-mono text-amber-600\\">"+d.points+"</span></div>";h+="<div><span class=\\"text-slate-500\\">累计消费: </span><span class=\\"font-mono\\">\\u00a5"+(d.totalSpent||0).toFixed(2)+"</span></div>";h+="</div>";if((d.pointsHistory||[]).length>0){h+="<div class=\\"mt-3 pt-3 border-t\\"><div class=\\"text-xs font-medium text-slate-500 mb-2\\">积分记录</div>";d.pointsHistory.forEach(function(x){var cn=x.points>0?"text-green-600":"text-red-600";h+="<div class=\\"flex justify-between text-xs py-1 border-b\\"><span>"+x.action+"</span><span class=\\""+cn+" font-mono\\">"+(x.points>0?"+":"")+x.points+"</span><span class=\\"text-slate-400\\">"+safeDate(x.time)+"</span></div>"});h+="</div>"}h+="</div>";var div=document.createElement("div");div.innerHTML="<div class=\\"fixed inset-0 bg-black/30 flex items-center justify-center z-50\\" onclick=\\"if(event.target===this)this.parentElement.remove()\\"><div class=\\"bg-white rounded-xl max-w-lg w-full mx-4 max-h-[80vh] overflow-y-auto shadow-xl\\">"+h+"<div class=\\"p-4 border-t text-center\\"><button onclick=\\"this.parentElement.parentElement.parentElement.remove()\\" class=\\"px-4 py-2 bg-slate-100 rounded-lg text-sm hover:bg-slate-200\\">关闭</button></div></div></div>";document.body.appendChild(div)})}function delMember(id,name){if(!confirm("确认删除会员 "+name+"？"))return;fetch("/api/member/delete",{method:"POST",headers:{"Content-Type":"application/json","x-csrf-token":getCsrfToken()},body:JSON.stringify({id:id})}).then(function(r){return r.json()}).then(function(d){alert(d.message);location.reload()})}</script>', req.session.user));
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





}; // end module.exports
