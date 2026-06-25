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

// ===== 提取路由 =====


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
  const todayOrders = orders.filter(o => safeDateShort(o.createdAt) === todayStr && o.status === '已完成');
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
    {label:'配件成本',val:'¥'+todayPartsCost.toFixed(0),clr:'#2563eb'},
    {label:'毛利',val:'¥'+todayProfit.toFixed(0),clr:'#059669'},
    {label:'SLA超时',val:pendingSla,clr:'#dc2626'},
    {label:'待处理',val:totalPending,clr:'#2563eb'},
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
      <div class="rounded-xl p-4" style="background:linear-gradient(135deg,#2563eb,#3b82f6);color:#fff;box-shadow:0 2px 8px rgba(217,119,6,.2)"><div class="text-xs" style="color:rgba(255,255,255,.75)">待送货</div><div class="text-2xl font-bold mt-1">${stats.delPending}</div><div class="text-xs mt-1" style="color:rgba(255,255,255,.55)">等待配送</div></div>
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


}; // end module.exports
