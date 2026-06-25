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

// ========== 员工考勤 ==========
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





}; // end module.exports
