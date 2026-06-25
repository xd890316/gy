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

// ========== 报表 ==========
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
  const todayOrders = orders.filter(o => safeDateShort(o.createdAt) === today);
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




// ========== 经营分析报表（增强版） ==========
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


// ========== 报表数据 API ==========
// ========== 报表数据 API ==========






}; // end module.exports
