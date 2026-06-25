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
    return `<tr class="border-b border-slate-50 hover:bg-slate-50"><td class="px-3 py-3"><input type="checkbox" name="orderIds" value="${o.id}" class="rounded border-slate-300 order-checkbox"></td><td class="px-4 py-3 font-mono text-xs">${o.orderNo}</td><td class="px-4 py-3"><div class="font-medium">${o.customerName}</div><div class="text-xs text-slate-400">${o.customerPhone}</div></td><td class="px-4 py-3">${o.deviceType||'-'}</td><td class="px-4 py-3"><span class="text-xs bg-slate-100 px-2 py-1 rounded">${o.repairType||'-'}</span></td><td class="px-4 py-3">${urg}</td><td class="px-4 py-3">${o.technician||'-'}</td><td class="px-4 py-3"><span class="badge ${sm[o.status]||''}">${o.status}${o.slaBreached?'⚠️':''}</span></td><td class="px-4 py-3 font-medium">¥${(o.totalFee||0).toFixed(2)}</td><td class="px-4 py-3 text-xs text-slate-500">${safeDateShort(o.createdAt)}</td><td class="px-4 py-3"><a href="/order/${o.id}" class="text-blue-600 text-xs hover:underline">详情</a></td></tr>`;
  }).join('');
  if (req.query.all === '1') {
    const delSm = { 'pending':'bg-orange-100 text-orange-700', 'shipped':'bg-blue-100 text-blue-700', 'completed':'bg-green-100 text-green-700' };
    const delLabel = { 'pending':'待送货', 'shipped':'送货中', 'completed':'已送达' };
    rows += delOrders.map(o => {
      const d = o.delivery||{};
      const st = d.status||'pending';
      return `<tr class="border-b border-slate-50 hover:bg-slate-50 bg-blue-50/30"><td class="px-3 py-3"><input type="checkbox" name="orderIds" value="${o.id}" class="rounded border-slate-300 order-checkbox" disabled></td><td class="px-4 py-3 font-mono text-xs text-blue-600">${o.orderNo}</td><td class="px-4 py-3"><div class="font-medium">${o.customerName}</div><div class="text-xs text-slate-400">${o.customerPhone}</div></td><td class="px-4 py-3"><span class="text-blue-600">送货单</span></td><td class="px-4 py-3"><span class="text-xs bg-blue-100 text-blue-600 px-2 py-1 rounded">送货</span></td><td class="px-4 py-3">${o.urgency === '特急' ? '<span class="text-red-600 font-semibold">特急</span>' : o.urgency === '紧急' ? '<span class="text-orange-600 font-semibold">紧急</span>' : '普通'}</td><td class="px-4 py-3">${d.technician||'-'}</td><td class="px-4 py-3"><span class="badge ${delSm[st]}">${delLabel[st]}</span></td><td class="px-4 py-3 font-medium text-slate-400">-</td><td class="px-4 py-3 text-xs text-slate-500">${safeDateShort(o.createdAt)}</td><td class="px-4 py-3"><a href="/delivery/${o.id}" class="text-blue-600 text-xs hover:underline">详情</a></td></tr>`;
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
            <div class="flex-1"><label class="block text-xs font-medium text-slate-600 mb-1">优惠券码（选填，16位加密）</label><input type="text" id="orderCouponCode" class="border rounded-lg px-3 py-2 text-sm w-full font-mono" placeholder="输入优惠券码 XXXX-XXXX-XXXX-XXXX"></div>
            <button type="button" onclick="applyCoupon()" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded-lg whitespace-nowrap">验证</button>
            <input type="hidden" name="couponCode" id="orderCouponCodeHidden" value="">
            <input type="hidden" name="couponDiscount" id="orderCouponDiscount" value="0">
          </div>
          <div id="orderCouponResult" class="mt-2 text-sm hidden"></div>
          <div id="orderCouponApplied" class="mt-2 hidden p-3 bg-green-50 border border-green-200 rounded-lg flex justify-between items-center"><div><span class="text-sm font-medium text-green-700" id="orderCouponLabel"></span><span class="text-xs text-green-500 ml-2" id="orderCouponDesc"></span></div><div class="text-right"><span class="text-xs text-slate-500">折后费用</span><span class="text-lg font-bold text-blue-600 ml-2" id="orderFinalFee"></span></div></div>
        </div>
        <script>
        function applyCoupon(){
          var cd=document.getElementById('orderCouponCode').value.trim();
          if(!cd)return;
          // 计算当前工单预估总额
          var laborFee=parseFloat(document.querySelector('[name="laborFee"]').value)||0;
          var partTotal=parseFloat((document.getElementById('partTotal')?.textContent||'').replace(/[^0-9.]/g,''))||0;
          var estimatedAmount=laborFee+partTotal;
          fetch('/api/coupon/validate',{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':getCsrfToken()},body:JSON.stringify({code:cd,amount:estimatedAmount})})
          .then(function(r){return r.json()}).then(function(d){
            var el=document.getElementById('orderCouponResult');el.classList.remove('hidden');
            var ap=document.getElementById('orderCouponApplied');ap.classList.add('hidden');
            if(d.valid){
              var discount=parseFloat(d.discount)||0;
              var finalFee=Math.max(0,estimatedAmount-discount);
              el.innerHTML='<span class="text-green-600 text-sm">✅ '+d.message+'</span>';
              el.className='mt-2';
              document.getElementById('orderCouponCodeHidden').value=cd;
              document.getElementById('orderCouponDiscount').value=discount.toFixed(2);
              // 显示折后费用
              document.getElementById('orderCouponLabel').textContent='已应用: '+d.typeLabel;
              document.getElementById('orderCouponDesc').textContent='立减 ¥'+discount.toFixed(2);
              document.getElementById('orderFinalFee').textContent='¥'+finalFee.toFixed(2);
              ap.classList.remove('hidden');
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
      ...(faultPhotos ? faultPhotos.split('\\n').filter(p=>p.trim()).map(p=>p.trim()) : [])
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
  // 优惠券自动核销（使用同一个 data 对象，避免数据不一致）
  if (couponCode && couponDiscount > 0) {
    try {
      var inputCode = couponCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
      var inputHash = require('crypto').createHash('sha256').update(inputCode).digest('hex');
      var coupon = (data.coupons||[]).find(function(c){return (c.codeHash||'') === inputHash});
      if (!coupon) coupon = (data.coupons||[]).find(function(c){return (c.code||'').replace(/[^A-Z0-9]/g,'') === inputCode});
      if (coupon && (coupon.useCount||0) < (coupon.maxUses||99999) && (!coupon.expiresAt || new Date(coupon.expiresAt) > new Date())) {
        coupon.useCount = (coupon.useCount||0) + 1;
        if (!Array.isArray(coupon.useLog)) coupon.useLog = [];
        var nt = (coupon.type === 'fixed' ? 'cash' : coupon.type === 'percent' ? 'discount' : coupon.type);
        coupon.useLog.push({ usedBy: req.session.user.name, usedAt: new Date().toISOString(), type: nt === 'count' ? 'free' : 'discount', value: couponDiscount, discount: couponDiscount, orderId: order.id, orderNo: orderNo, source: 'order' });
        coupon.totalDiscount = (coupon.totalDiscount||0) + couponDiscount;
        coupon.freeServiceCount = (coupon.freeServiceCount||0) + (nt === 'count' ? 1 : 0);
      }
    } catch(e) { log.error('[优惠券] 自动核销失败:', e.message); }
  }
  savePartial(data, ['orders', 'parts', 'coupons']);
  logAction(req.session.user.name, '创建工单', orderNo+' 客户:'+customerName);
  res.redirect('/order/'+order.id);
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
    const d = safeDateShort(o.createdAt);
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
    csv += [o.orderNo,o.customerName,o.customerPhone,o.deviceType||'',o.deviceModel||'',o.repairType||'',o.urgency||'',o.technician||'',o.status,o.partsCost||0,o.laborFee||0,o.totalFee||0,o.rating>0?o.rating+'星':'未评价',safeDate(o.createdAt),o.completedAt?safeDate(o.completedAt):''].map(v=>'"'+(v||'')+'"').join(',')+'\n';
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
  const payColor = order.paymentStatus==='已支付'?'#16a34a':order.paymentStatus==='待支付'?'#2563eb':'#dc2626';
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
            <div><span class="text-slate-500">创建时间:</span> ${safeDate(order.createdAt)}</div>
            ${order.completedAt ? '<div><span class="text-slate-500">完成时间:</span> '+safeDate(order.completedAt)+'</div>' : ''}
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
          ${order.delivery ? '<div class="mb-3 p-3 rounded-lg '+((order.delivery.status||'pending')==='completed'?'bg-green-50 border border-green-200':'bg-blue-50 border border-blue-200')+'"><div class="text-xs space-y-1"><div><span class="text-slate-500">送货师傅:</span> '+(order.delivery.technician||'-')+'</div><div><span class="text-slate-500">送货时间:</span> '+(order.delivery.time?safeDate(order.delivery.time):'-')+'</div><div><span class="text-slate-500">地址:</span> '+(order.delivery.address||'-')+'</div><div><span class="text-slate-500">电话:</span> '+(order.delivery.phone||'-')+'</div><div><span class="text-slate-500">货物:</span> '+(order.delivery.items||'-')+'</div><div><span class="text-slate-500">备注:</span> '+(order.delivery.note||'-')+'</div><div><span class="text-slate-500">状态:</span> '+(order.delivery.status==='completed'?'<span class="text-green-600 font-medium">已送达</span>':order.delivery.status==='shipped'?'<span class="text-blue-600 font-medium">送货中</span>':'<span class="text-orange-600 font-medium">待送货</span>')+'</div></div><div class="flex gap-2 mt-2">'+(order.delivery.status!=='completed'?'<button onclick="completeDelivery(\''+order.id+'\')" class="px-3 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-500">标记已送达</button>':'')+'<a href="/order/'+order.id+'/delivery-print" target="_blank" class="px-3 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-500">📄 打印送货单</a></div></div>' : ''}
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
  function shareOrder(id){fetch('/api/order/share-token',{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':getCsrfToken()},body:JSON.stringify({id:id})}).then(r=>r.json()).then(d=>{if(d.token){var url=location.origin+'/track/'+d.token;if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(url).then(function(){alert('分享链接已复制:\n'+url)}).catch(function(){prompt('请复制链接发给客户:',url)})}else{prompt('请复制链接发给客户:',url)}}else{alert(d.error||'生成失败')}})}</script>
  <div id="warrantyModal" class="hidden fixed inset-0 bg-black/30 flex items-center justify-center z-50" onclick="if(event.target===this)closeWarrantyEdit()"><div class="bg-white rounded-xl p-6 w-96 shadow-xl" onclick="event.stopPropagation()"><h3 class="font-semibold mb-1">设置保修截止日期</h3><p class="text-xs text-slate-400 mb-4">可单独修改此工单的保修期限</p><form method="POST" action="/order/${order.id}/set-warranty" class="space-y-3"><div><label class="block text-xs text-slate-500 mb-1">保修截止日期</label><input type="date" name="warrantyEndDate" value="${order.warrantyEndDate ? new Date(order.warrantyEndDate).toISOString().slice(0,10) : new Date(Date.now()+365*86400000).toISOString().slice(0,10)}" class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-xs text-slate-500 mb-1">备注（选填）</label><input type="text" name="remark" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="如: 客户要求延长保修"></div><div class="flex gap-2 justify-end pt-2"><button type="button" onclick="closeWarrantyEdit()" class="px-4 py-2 border rounded-lg text-sm text-slate-600 hover:bg-slate-50">取消</button><button type="submit" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500">保存</button></div></form></div></div>
  `, req.session.user));
});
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
  const urlPhotos = faultPhotos ? faultPhotos.split('\\n').filter(p=>p.trim()).map(p=>p.trim()) : [];
  const uploadedPhotos = (req.files||[]).map(f => '/uploads/' + f.filename);
  order.faultPhotos = [...existingPhotos, ...uploadedPhotos, ...urlPhotos];
  order.technician = technician || '';
  order.notes = notes || '';
  order.updatedAt = new Date().toISOString();
  if (!order.timeline) order.timeline = [];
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
    if (!order.timeline) order.timeline = [];
    order.timeline.push({action:'状态变更: '+order.status+' → '+status,operator:req.session.user.name,time:new Date().toISOString()});
    order.status = status;
    if (status === '已完成') {
      order.completedAt = new Date().toISOString();
      const warrantyDays = parseInt(data.settings.warrantyMonths) || 365;
      if (warrantyDays > 0) {
        const wd = new Date(); wd.setDate(wd.getDate() + warrantyDays);
        order.warrantyEndDate = wd.toISOString();
        if (!order.timeline) order.timeline = [];
        order.timeline.push({action:'保修期至: '+wd.toLocaleDateString('zh-CN'),operator:req.session.user.name,time:new Date().toISOString()});
      }
    } else {
      if (order.completedAt) order.completedAt = '';
      if (order.warrantyEndDate) order.warrantyEndDate = '';
    }
  }
  if (notes && notes.trim()) {
    order.notes = order.notes ? order.notes+'\n'+notes : notes;
    if (!order.timeline) order.timeline = [];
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
  savePartial(data, ['orders', 'customers']);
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
  if (!order.timeline) order.timeline = [];
  order.timeline.push({action:'\u8d39\u7528/\u652f\u4ed8\u65b9\u5f0f\u66f4\u65b0',operator:req.session.user.name,time:new Date().toISOString()});
  order.updatedAt = new Date().toISOString();
  savePartial(data, ['orders']);
  res.redirect('/order/'+order.id);
});
app.post('/order/:id/update-notes', requireAuth, (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.redirect('/orders');
  order.notes = req.body.notes || '';
  if (!order.timeline) order.timeline = [];
  order.timeline.push({action:'\u4fee\u6539\u5907\u6ce8',operator:req.session.user.name,time:new Date().toISOString()});
  order.updatedAt = new Date().toISOString();
  savePartial(data, ['orders']);
  res.redirect('/order/'+order.id);
});
app.post('/order/:id/transfer', requirePerm('order:edit'), (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.redirect('/orders');
  if (req.body.technician) {
    if (!order.timeline) order.timeline = [];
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
  if (!order.timeline) order.timeline = [];
  order.timeline.push({action:'设置送货: '+order.delivery.technician+' '+order.delivery.time+(order.delivery.address?' → '+order.delivery.address:''),operator:req.session.user.name,time:new Date().toISOString()});
  saveData(data);
  logAction(req.session.user.name, '设置送货', '工单号:'+order.orderNo);
  res.redirect((order.orderType === 'delivery' ? '/delivery/' : '/order/') + order.id);
});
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
    log.error('[送货完成错误]', e.message);
    res.json({ok:false,msg:e.message});
  }
});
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
  if (!order.timeline) order.timeline = [];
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

// ========== 设置保修日期 ==========
app.post('/order/:id/set-warranty', requirePerm('order:edit'), (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.redirect('/orders');
  if (req.body.warrantyEndDate) {
    order.warrantyEndDate = new Date(req.body.warrantyEndDate).toISOString();
    if (!order.timeline) order.timeline = [];
    order.timeline.push({action:'设置保修截止日期: '+safeDateShort(req.body.warrantyEndDate)+(req.body.remark?' ('+req.body.remark+')':''),operator:req.session.user.name,time:new Date().toISOString()});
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
  if (!order.timeline) order.timeline = [];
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
  if (!order.timeline) order.timeline = [];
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
  if (!order.timeline) order.timeline = [];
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
    if (!order.timeline) order.timeline = [];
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
    if (!order.timeline) order.timeline = [];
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
  const payColor = order.paymentStatus==='\u5df2\u652f\u4ed8'?'#16a34a':order.paymentStatus==='\u5f85\u652f\u4ed8'?'#2563eb':'#dc2626';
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
  const payClr = order.paymentStatus==='已支付'?'#16a34a':'#2563eb';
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
    var lines = d.items.split('\\n').filter(function(l){return l.trim()});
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
    +'<div class="g"><div><span class="k">客户姓名</span><span class="v">'+order.customerName+'</span></div><div><span class="k">联系电话</span><span class="v">'+(d.phone||order.customerPhone)+'</span></div><div style="grid-column:1/-1"><span class="k">送货地址</span><span class="v">'+(d.address||'—')+'</span></div><div><span class="k">送货师傅</span><span class="v">'+(d.technician||'—')+'</span></div><div><span class="k">送货时间</span><span class="v">'+(d.time?safeDate(d.time):'—')+'</span></div></div>'
    +(goodsHtml ? '<div class="st">货物清单</div><table class="tb"><thead><tr><th style="width:10%">序号</th><th>货物名称</th><th style="width:12%">数量</th><th style="width:18%">价格</th><th style="width:20%">备注</th></tr></thead><tbody>'+goodsHtml+'</tbody></table>' : '')
    +(d.note ? '<div class="st">备注</div><div class="nb">'+d.note+'</div>' : '')
    +'<div class="sg"><div><div class="l">客户签字</div><div class="ln"></div><div class="d">日期：'+printDate+'</div></div><div><div class="l">送货人签字</div><div class="ln"></div><div class="d">日期：'+printDate+'</div></div><div><div class="l">店铺章</div><div class="ln"></div><div class="d">日期：'+printDate+'</div></div></div>'
    +'</div></div>'
    +'<div class="ft">'+storeName+' | '+(s.storeAddress||'')+' | 电话：'+(s.storePhone||'')+' | 单号：'+order.orderNo+'<br>感谢您的信任与支持！本单一式两份，客户和店铺各执一份</div>'
    +'<button class="bp no-print" onclick="window.print()">打印送货单</button>'
  +'</body></html>');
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


}; // end module.exports
