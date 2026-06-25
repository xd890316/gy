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


// ========== 优惠券管理页面 ==========
app.get('/coupons', requireAdmin, (req, res) => {
  const data = readData();
  var coupons = data.coupons || [];
  
  // 统计
  var totalCoupons = coupons.length;
  var usedCount = coupons.reduce(function(s,c){return s+(c.useCount||0)},0);
  var totalDiscount = coupons.reduce(function(s,c){return s+(c.totalDiscount||0)},0);
  var stats = '<div class="grid grid-cols-3 gap-4 mb-4"><div class="bg-white rounded-xl border p-4 text-center"><div class="text-2xl font-bold text-blue-600">'+totalCoupons+'</div><div class="text-xs text-slate-500">优惠券总数</div></div><div class="bg-white rounded-xl border p-4 text-center"><div class="text-2xl font-bold text-green-600">'+usedCount+'</div><div class="text-xs text-slate-500">累计使用</div></div><div class="bg-white rounded-xl border p-4 text-center"><div class="text-2xl font-bold text-purple-600">¥'+(totalDiscount||0).toFixed(0)+'</div><div class="text-xs text-slate-500">累计优惠</div></div></div>';

  // 核销明细
  var logs = [];
  coupons.forEach(function(c){
    if (Array.isArray(c.useLog)) {
      c.useLog.forEach(function(l){
        logs.push({ code: c.code, name: c.name, type: l.type, value: l.value, usedBy: l.usedBy, usedAt: l.usedAt, discount: l.discount, orderNo: l.orderNo });
      });
    }
  });
  logs.sort(function(a,b){return new Date(b.usedAt) - new Date(a.usedAt)});
  // 限制显示条数
  var maxLogs = 200;
  logs = logs.slice(0, maxLogs);
  var logRows = logs.map(function(l){
    var typeLabel = l.type === 'free' ? '免费服务' : '金额抵扣';
    var valueLabel = l.type === 'free' ? (l.value||1)+'次' : '¥'+(parseFloat(l.discount||0)).toFixed(2);
    var sourceLabel = l.source === 'sale' ? '📦 销售' : l.source === 'order' ? '🔧 维修' : l.source === 'manual' ? '✋ 手动' : '📦 销售';
    var orderLink = l.orderNo ? '<a href="/orders?keyword='+l.orderNo+'" class="text-blue-600 hover:underline" target="_blank">'+l.orderNo+'</a>' : '-';
    return '<tr class="border-b text-sm hover:bg-slate-50"><td class="px-3 py-2 font-mono text-xs">'+sanitize(l.code||'')+'</td><td class="px-3 py-2"><span class="text-xs '+(l.type==='free'?'text-green-600':'text-purple-600')+'">'+typeLabel+'</span></td><td class="px-3 py-2">'+valueLabel+'</td><td class="px-3 py-2 text-xs">'+sourceLabel+'</td><td class="px-3 py-2">'+orderLink+'</td><td class="px-3 py-2 text-xs text-slate-500">'+l.usedBy+'</td><td class="px-3 py-2 text-xs text-slate-500">'+safeDate(l.usedAt)+'</td></tr>';
  }).join('') || '<tr><td colspan="7" class="text-center py-6 text-slate-400">暂无核销记录</td></tr>';
  var logSection = '<div class="bg-white rounded-xl border overflow-hidden mt-4"><div class="px-4 py-3 border-b bg-slate-50 flex justify-between items-center"><h3 class="text-sm font-semibold">核销明细</h3><span class="text-xs text-slate-400">共 '+logs.length+' 条</span></div><div class="overflow-x-auto"><table class="w-full"><thead><tr class="text-xs text-slate-500"><th class="px-3 py-2 text-left">优惠码</th><th class="px-3 py-2 text-left">类型</th><th class="px-3 py-2 text-left">核销内容</th><th class="px-3 py-2 text-left">来源</th><th class="px-3 py-2 text-left">关联工单</th><th class="px-3 py-2 text-left">操作人</th><th class="px-3 py-2 text-left">时间</th></tr></thead><tbody>'+logRows+'</tbody></table></div></div>';

  var rows = coupons.sort(function(a,b){return new Date(b.createdAt) - new Date(a.createdAt)}).map(function(c){
    var nm = c.name ? '<div class="text-xs text-slate-400">'+sanitize(c.name)+'</div>' : '';
    var nt = normalizeCouponType(c.type);
    var typeDisplay = '';
    switch(nt) {
      case 'cash': typeDisplay = '<span class="text-green-700 font-medium">💰 现金券 ¥'+(c.value||0).toFixed(0)+'</span>'; break;
      case 'discount': typeDisplay = '<span class="text-orange-600 font-medium">🏷️ 折扣券 '+(c.value||0).toFixed(0)+'%off</span>'; break;
      case 'count': typeDisplay = '<span class="text-blue-600 font-medium">🔢 次数券 '+(c.value||0)+'次</span>'; break;
      case 'general': typeDisplay = '<span class="text-purple-600 font-medium">🎫 通用券 ¥'+(c.value||0).toFixed(0)+'</span>'; break;
      default: typeDisplay = '<span class="text-slate-600">'+(c.value||0)+'</span>';
    }
    return '<tr class="border-b text-sm hover:bg-slate-50"><td class="px-3 py-2"><span class="font-mono text-xs tracking-wider">'+c.code+'</span>'+nm+'</td><td class="px-3 py-2">'+typeDisplay+'</td><td class="px-3 py-2 text-center"><span class="text-xs '+( (c.useCount||0)>=(c.maxUses||99999) ? 'text-red-500 font-medium' : 'text-slate-600')+'">'+(c.useCount||0)+'/'+(c.maxUses||'∞')+'</span></td><td class="px-3 py-2"><span class="text-xs '+(c.expiresAt?(new Date(c.expiresAt) > new Date()?'text-green-600 font-medium':'text-red-600'):'text-blue-600 font-medium')+'">'+(c.expiresAt?(new Date(c.expiresAt) > new Date()?'有效':'已过期'):'永久有效')+'</span></td><td class="px-3 py-2 text-xs text-slate-500">'+(c.expiresAt?safeDateShort(c.expiresAt):'无限制')+'</td><td class="px-3 py-2"><button onclick="delCoupon(\u0027'+c.id+'\u0027)" class="text-red-500 text-xs hover:underline">删除</button></td></tr>';
  }).join('');
  res.send(html('优惠券管理','<div class="max-w-6xl mx-auto">'+stats+'<div class="bg-white rounded-xl border p-4 mb-4"><form method="POST" action="/api/coupon/create" class="grid grid-cols-4 gap-3 items-end">'+
  '<div><label class="block text-xs text-slate-500 mb-1">名称</label><input type="text" name="name" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="如: 新客户优惠"></div>'+
  '<div><label class="block text-xs text-slate-500 mb-1">优惠码 <span class="text-slate-300">(留空自动生成16位)</span></label><div class="flex gap-1"><input type="text" name="code" id="couponCode" class="border rounded px-2 py-1.5 text-sm w-full font-mono" placeholder="留空自动生成 XXXX-XXXX-XXXX-XXXX"></div></div>'+
  '<div><label class="block text-xs text-slate-500 mb-1">类型</label><select name="type" id="couponType" onchange="toggleCouponType()" class="border rounded px-2 py-1.5 text-sm w-full"><option value="cash">💰 现金券（固定金额）</option><option value="discount">🏷️ 折扣券（百分比）</option><option value="count">🔢 次数券（免费次数）</option><option value="general">🎫 通用券</option></select></div>'+
  '<div id="valueField"><label class="block text-xs text-slate-500 mb-1">面值</label><input type="number" name="value" step="0.01" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="50"></div>'+
  '<div id="countField" class="hidden"><label class="block text-xs text-slate-500 mb-1">免费次数</label><input type="number" name="value" value="1" min="1" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="1"></div>'+
  '<div id="pctField" class="hidden"><label class="block text-xs text-slate-500 mb-1">折扣百分比(%)</label><input type="number" name="value" step="1" min="1" max="99" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="10"></div>'+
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
  'function toggleCouponType(){var t=document.getElementById("couponType").value;var vf=document.getElementById("valueField");var cf=document.getElementById("countField");var pf=document.getElementById("pctField");vf.className=t==="count"||t==="discount"?"hidden":"block";cf.className=t==="count"?"block":"hidden";pf.className=t==="discount"?"block":"hidden";var vi=vf.querySelector("input");var ci=cf.querySelector("input");var pi=pf.querySelector("input");if(vi){vi.disabled=t!=="cash"&&t!=="general";vi.required=t==="cash"||t==="general"}if(ci){ci.disabled=t!=="count";ci.required=t==="count"}if(pi){pi.disabled=t!=="discount";pi.required=t==="discount"}}'+
  'toggleCouponType();'+
  'function delCoupon(i){if(!confirm("删除?"))return;fetch("/api/coupon/delete",{method:"POST",headers:{"Content-Type":"application/json","x-csrf-token":getCsrfToken()},body:JSON.stringify({id:i})}).then(function(r){return r.json()}).then(function(d){alert(d.message);location.reload()})}'+
  'function redeemCoupon(){var cd=document.getElementById("redeemCode").value.trim();if(!cd)return alert("输入优惠码");fetch("/api/coupon/validate",{method:"POST",headers:{"Content-Type":"application/json","x-csrf-token":getCsrfToken()},body:JSON.stringify({code:cd,amount:0})}).then(function(r){return r.json()}).then(function(d){var el=document.getElementById("redeemResult");var ca=document.getElementById("redeemConfirmArea");el.classList.remove("hidden");ca.classList.add("hidden");if(d.valid){var discount=parseFloat(d.discount)||0;document.getElementById("redeemDiscountToUse").value=discount;el.innerHTML="<div class=\'p-3 bg-green-50 border border-green-200 rounded-lg text-sm\'>✅ "+d.message+"</div>";document.getElementById("redeemConfirmMsg").innerHTML=d.message+"<br><span class=\'text-xs text-slate-500\'>确认后将立即使用（类型："+d.typeLabel+"）</span>";document.getElementById("redeemCodeToUse").value=cd;ca.classList.remove("hidden")}else{el.innerHTML="<div class=\'p-3 bg-red-50 border border-red-200 rounded-lg text-sm\'>❌ "+d.message+"</div>"}})}'+
  'function confirmUse(){var cd=document.getElementById("redeemCodeToUse").value;var disc=parseFloat(document.getElementById("redeemDiscountToUse").value)||0;if(!cd)return;var orderNo=prompt("关联工单号（选填，留空则仅记录核销）:")||"";fetch("/api/coupon/use",{method:"POST",headers:{"Content-Type":"application/json","x-csrf-token":getCsrfToken()},body:JSON.stringify({code:cd,discount:disc,orderNo:orderNo,source:"manual"})}).then(function(r){return r.json()}).then(function(d){alert(d.message);location.reload()})}'+
  '</script>', req.session.user));
});
app.post('/api/coupon/create', requireAdmin, (req, res) => {
  var data = readData();
  if (!data.coupons) data.coupons = [];
  // 自动生成16位加密优惠码
  var code = (req.body.code||'').trim().toUpperCase();
  if (!code) {
    code = generateCouponCode();
  }
  // 存储时去掉分隔符用于哈希校验
  var codeForHash = code.replace(/-/g, '');
  var codeHash = crypto.createHash('sha256').update(codeForHash).digest('hex');
  var exp = req.body.expiresAt || null;
  var type = normalizeCouponType(req.body.type);
  data.coupons.push({
    id: Date.now().toString(),
    name: req.body.name||'',
    code: code,
    codeHash: codeHash,
    type: type,
    value: parseFloat(req.body.value)||0,
    minAmount: parseFloat(req.body.minAmount)||0,
    maxUses: parseInt(req.body.maxUses)||99999,
    useCount: 0,
    useLog: [],
    totalDiscount: 0,
    freeServiceCount: 0,
    expiresAt: exp,
    createdAt: new Date().toISOString()
  });
  saveData(data);
  logAction(req.session.user.name, '创建优惠券', code+' ('+getCouponTypeLabel(type)+')');
  res.redirect('/coupons');
});
app.post('/api/coupon/delete', requireAdmin, (req, res) => {
  var data = readData();
  var coupon = (data.coupons||[]).find(function(c){return c.id === req.body.id});
  if (!coupon) return res.json({message:'优惠券不存在'});
  // 删除前记录操作日志，保留使用明细
  var useCount = (coupon.useCount||0);
  var totalDiscount = (coupon.totalDiscount||0);
  logAction(req.session.user.name, '删除优惠券', 
    coupon.code+' ('+(coupon.name||'')+') 已使用'+useCount+'次 累计优惠¥'+totalDiscount.toFixed(2));
  data.coupons = (data.coupons||[]).filter(function(c){return c.id !== req.body.id});
  saveData(data);
  res.json({message:'已删除'});
});
app.post('/api/coupon/validate', requireAuth, (req, res) => {
  const data = readData();
  var inputCode = (req.body.code||'').toUpperCase();
  var coupon = findCoupon(data, inputCode);
  if (!coupon) return res.json({valid:false, message:'优惠码不存在'});
  // 自动补全老数据的codeHash
  if (!coupon.codeHash) {
    coupon.codeHash = crypto.createHash('sha256').update((coupon.code||'').replace(/[^A-Z0-9]/g,'')).digest('hex');
    saveData(data);
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date())
    return res.json({valid:false, message:'优惠码已过期'});
  if ((coupon.useCount||0) >= (coupon.maxUses||99999))
    return res.json({valid:false, message:'优惠码已达使用上限'});

  var nt = normalizeCouponType(coupon.type);
  var orderAmount = parseFloat(req.body.amount) || 0;
  var discount = 0;
  var msg = '';

  switch(nt) {
    case 'cash':
      // 现金券：直接抵扣固定金额，不超过订单总额
      discount = Math.min(coupon.value || 0, orderAmount || 999999);
      msg = '现金券 ¥'+(coupon.value||0).toFixed(2)+'，可抵扣 ¥'+discount.toFixed(2);
      break;
    case 'discount':
      // 折扣券：按订单金额百分比计算
      discount = orderAmount * (coupon.value || 0) / 100;
      msg = '折扣券 '+(coupon.value||0).toFixed(0)+'%off，可抵扣 ¥'+discount.toFixed(2);
      break;
    case 'count':
      // 次数券：免单次费用，返回次数信息
      discount = 0; // 不直接抵扣金额，由业务侧判断
      msg = '次数券：可用 '+coupon.value+' 次免费服务（剩余 '+(coupon.maxUses - (coupon.useCount||0))+' 次）';
      break;
    case 'general':
      // 通用券：可作现金券也可作折扣券，取较大优惠
      var cashDiscount = Math.min(coupon.value || 0, orderAmount || 999999);
      var pctDiscount = orderAmount * (coupon.value || 0) / 100;
      discount = Math.max(cashDiscount, pctDiscount);
      msg = '通用券 ¥'+(coupon.value||0).toFixed(2)+'，可抵扣 ¥'+discount.toFixed(2);
      break;
    default:
      discount = coupon.value || 0;
      msg = '可抵扣 ¥'+discount.toFixed(2);
  }

  // 传递类型信息给前端
  res.json({
    valid: true,
    discount: discount.toFixed(2),
    type: nt,
    typeLabel: getCouponTypeLabel(coupon.type),
    value: coupon.value || 0,
    message: msg
  });
});
app.post('/api/coupon/use', requireAuth, (req, res) => {
  const data = readData();
  var inputCode = (req.body.code||'').toUpperCase();
  var coupon = findCoupon(data, inputCode);
  if (!coupon) return res.json({message:'优惠码不存在'});
  if (!coupon.codeHash) {
    coupon.codeHash = crypto.createHash('sha256').update((coupon.code||'').replace(/[^A-Z0-9]/g,'')).digest('hex');
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date())
    return res.json({message:'优惠码已过期'});
  if ((coupon.useCount||0) >= (coupon.maxUses||99999))
    return res.json({message:'已达使用上限'});

  coupon.useCount = (coupon.useCount||0) + 1;
  if (!Array.isArray(coupon.useLog)) coupon.useLog = [];

  var nt = normalizeCouponType(coupon.type);
  var discountAmount = parseFloat(req.body.discount) || 0;
  var logType, logValue;

  if (nt === 'count') {
    logType = 'free';
    logValue = coupon.value || 1;
  } else {
    logType = 'discount';
    logValue = discountAmount;
  }

  coupon.useLog.push({
    usedBy: req.session.user.name,
    usedAt: new Date().toISOString(),
    type: logType,
    value: logValue,
    discount: discountAmount,
    orderNo: req.body.orderNo||'',
    source: req.body.source||'manual' // manual/sale/order
  });

  coupon.totalDiscount = (coupon.totalDiscount||0) + discountAmount;
  coupon.freeServiceCount = (coupon.freeServiceCount||0) + (nt === 'count' ? 1 : 0);
  saveData(data);

  logAction(req.session.user.name, '核销优惠券', coupon.code+' '+(coupon.name||'')+' 抵扣¥'+discountAmount.toFixed(2));
  var typeLabel = getCouponTypeLabel(coupon.type);
  res.json({message:'核销成功！'+typeLabel+' '+(coupon.name||coupon.code)});
});


}; // end module.exports
