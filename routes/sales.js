// 销售管理模块 - 通过 require('./routes/sales')(app, helpers) 加载
module.exports = function(app, H) {

// 使用 app.js 注入的辅助函数
const { requirePerm, readData, saveData, logAction, html } = H;
const crypto = require('crypto');

// 销售列表
app.get('/sales', requirePerm('sale:view'), function(req, res) {
  const data = readData();
  const sales = data.sales || [];
  const kw = (req.query.keyword||'').trim();
  let list = sales.slice().reverse();
  if (kw) list = list.filter(function(s){return (s.saleNo||'').includes(kw) || (s.customerName||'').includes(kw) || (s.customerPhone||'').includes(kw)});
  var rows = list.map(function(s) {
    var itemsCount = (s.items||[]).length;
    var totalQty = (s.items||[]).reduce(function(a,b){return a+(b.qty||0)},0);
    return '<tr class="border-b hover:bg-slate-50"><td class="px-4 py-3 font-mono text-xs text-blue-600">'+s.saleNo+'</td><td class="px-4 py-3">'+s.customerName+'<div class="text-xs text-slate-400">'+(s.customerPhone||'')+'</div></td><td class="px-4 py-3 text-center">'+itemsCount+'项/'+totalQty+'件</td><td class="px-4 py-3 text-right font-medium">¥'+(s.totalAmount||0).toFixed(2)+'</td><td class="px-4 py-3 text-right text-green-600 text-xs">¥'+(s.totalProfit||0).toFixed(2)+'</td><td class="px-4 py-3 text-xs text-slate-500">'+(s.payment||'-')+'</td><td class="px-4 py-3 text-xs text-slate-500">'+new Date(s.createdAt).toLocaleDateString('zh-CN')+'</td><td class="px-4 py-3"><a href="/sale/'+s.id+'" class="text-blue-600 text-xs hover:underline">查看</a></td></tr>';
  }).join('') || '<tr><td colspan="8" class="px-4 py-12 text-center text-slate-400">暂无销售记录</td></tr>';
  res.send(html('销售列表', '<div class="max-w-7xl mx-auto"><div class="flex justify-between items-center mb-6"><div><h1 class="text-2xl font-bold">销售列表</h1><p class="text-sm text-slate-500 mt-1">销售出库与收银管理</p></div><div class="flex gap-2"><a href="/sale/create" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">+ 新建销售</a><a href="/api/sales/report" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm">销售报表</a></div></div>'+(kw?'<div class="mb-4"><span class="text-xs text-slate-500">搜索: '+kw+'</span><a href="/sales" class="text-xs text-blue-600 ml-2">清除</a></div>':'')+'<div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-3">单号</th><th class="px-4 py-3">客户</th><th class="px-4 py-3 text-center">商品</th><th class="px-4 py-3 text-right">金额</th><th class="px-4 py-3 text-right">利润</th><th class="px-4 py-3">支付</th><th class="px-4 py-3">日期</th><th class="px-4 py-3">操作</th></tr></thead><tbody>'+rows+'</tbody></table></div></div>', req.session.user));
});

// 新建销售页面
app.get('/sale/create', requirePerm('sale:create'), function(req, res) {
  const data = readData();
  const parts = (data.parts||[]).filter(function(p){return (p.quantity||0)>0});
  var ptOpts = parts.map(function(p){return '<option value="'+p.id+'|'+p.name+'|'+(p.spec||'')+'|'+(p.unit||'个')+'|'+(p.unitPrice||0)+'|'+(p.costPrice||0)+'">'+p.name+(p.spec?' ('+p.spec+')':'')+' - ¥'+p.unitPrice+' / 库存:'+p.quantity+'</option>'}).join('');
  var custOpts = (data.customers||[]).map(function(c){return '<option value="'+c.name+'|'+(c.phone||'')+'">'+c.name+' - '+c.phone+'</option>'}).join('');
  var h = '<div class="max-w-5xl mx-auto"><div class="flex items-center gap-3 mb-6"><a href="/sales" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">新建销售单</h1><p class="text-sm text-slate-500">销售出库 · 自动扣减库存</p></div></div>';
  h += '<form method="POST" action="/api/sale/create" class="bg-white rounded-xl border p-6 space-y-5">';
  h += '<div class="grid grid-cols-2 gap-4"><div><label class="block text-sm font-medium mb-1">客户姓名 *</label><input type="text" name="customerName" required list="custList" class="w-full border rounded-lg px-3 py-2 text-sm"><datalist id="custList">'+custOpts+'</datalist></div><div><label class="block text-sm font-medium mb-1">联系电话</label><input type="text" name="customerPhone" class="w-full border rounded-lg px-3 py-2 text-sm"></div></div>';
  h += '<div><label class="block text-sm font-medium mb-2">销售商品</label>';
  h += '<div class="mb-3 p-3 bg-blue-50 border border-blue-200 rounded-lg"><div class="flex items-center gap-2 mb-2"><span class="w-2 h-2 rounded-full bg-blue-500"></span><span class="text-sm font-medium text-blue-700">从配件库选择</span></div><div class="flex gap-2"><select class="border rounded-lg px-3 py-2 text-sm flex-1" onchange="fillPart(this)"><option value="">-- 选择商品 --</option>'+ptOpts+'</select></div></div>';
  h += '<div class="mb-3 p-3 bg-green-50 border border-green-200 rounded-lg"><div class="flex items-center gap-2 mb-2"><span class="w-2 h-2 rounded-full bg-green-500"></span><span class="text-sm font-medium text-green-700">手动输入商品</span><span class="text-xs text-green-500">（非库存商品）</span></div><div class="grid grid-cols-6 gap-2"><input type="text" id="custName" placeholder="商品名称" class="border rounded px-2 py-1.5 text-sm"><input type="text" id="custSpec" placeholder="规格" class="border rounded px-2 py-1.5 text-sm"><input type="text" id="custUnit" placeholder="单位" value="个" class="border rounded px-2 py-1.5 text-sm text-center"><input type="number" id="custQty" placeholder="数量" value="1" min="1" class="border rounded px-2 py-1.5 text-sm text-center"><input type="number" id="custPrice" placeholder="单价" step="0.01" class="border rounded px-2 py-1.5 text-sm text-right"><button type="button" onclick="addCustom()" class="px-3 py-1.5 bg-green-600 text-white text-sm rounded-lg">添加</button></div></div>';
  h += '<table class="w-full text-sm"><thead><tr class="bg-slate-50"><th class="px-3 py-2 text-left">#</th><th class="px-3 py-2 text-left">商品名称</th><th class="px-3 py-2 text-left w-20">规格</th><th class="px-3 py-2 text-center w-14">单位</th><th class="px-3 py-2 text-center w-20">数量</th><th class="px-3 py-2 text-right w-28">单价</th><th class="px-3 py-2 text-right w-28">成本</th><th class="px-3 py-2 text-right w-28">小计</th><th class="w-8"></th></tr></thead><tbody id="saleItems"></tbody></table>';
  h += '<div class="flex gap-2 mt-2"><button type="button" onclick="addItem()" class="text-xs text-blue-600 hover:text-blue-500">+ 添加空行</button><span class="text-xs text-slate-400 self-center">或从上方选择/输入后自动添加</span></div></div>';
  h += '<div class="border-t pt-4 bg-slate-50 -mx-6 -mb-6 px-6 pb-6 rounded-b-xl"><div class="flex justify-end gap-8 text-sm items-center"><div>商品: <span id="itemC">0</span></div><div>数量: <span id="totalQty">0</span></div><div><div class="text-xs text-slate-400">销售总额</div><div class="text-2xl font-bold text-blue-600">¥<span id="saleTotal">0.00</span></div></div><div><div class="text-xs text-slate-400">预估利润</div><div class="text-lg font-bold text-green-600">¥<span id="saleProfit">0.00</span></div></div></div>';
  h += '<div class="grid grid-cols-2 gap-4 mt-4"><div><label class="block text-sm font-medium mb-1">收款方式</label><select name="payment" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="现金">现金</option><option value="微信支付">微信支付</option><option value="支付宝">支付宝</option><option value="银行卡">银行卡</option><option value="其他">其他</option></select></div><div><label class="block text-sm font-medium mb-1">备注</label><input type="text" name="notes" class="w-full border rounded-lg px-3 py-2 text-sm"></div></div>';
  h += '<div class="mt-4 p-3 bg-purple-50 border border-purple-200 rounded-lg"><div class="flex items-center gap-2"><div class="flex-1"><label class="block text-xs font-medium text-purple-700 mb-1">优惠券码（选填）</label><input type="text" id="saleCouponCode" class="border rounded px-2 py-1.5 text-sm w-full" placeholder="输入优惠券码"></div><button type="button" onclick="applyCoupon()" class="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-sm rounded-lg whitespace-nowrap mt-5">验证</button></div><div id="saleCouponResult" class="mt-2 hidden"></div><div id="saleCouponConfirmArea" class="mt-2 hidden"><div id="saleCouponConfirmMsg" class="p-3 bg-green-50 border border-green-200 rounded-lg text-sm"></div><button onclick="confirmCoupon()" class="mt-2 px-3 py-1 bg-green-600 hover:bg-green-500 text-white rounded text-xs">确认使用此优惠券</button></div><input type="hidden" name="couponCode" id="saleCouponCodeHidden" value=""><input type="hidden" name="couponDiscount" id="saleCouponDiscount" value="0"></div></div>';
  h += '<div class="flex gap-2 mt-4"><button type="submit" class="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium">确认销售</button><a href="/sales" class="px-5 py-2.5 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</a></div></form></div>';
  h += '<script>function fillPart(s){var v=s.value;if(!v)return;var p=v.split("|");addItem(p[0],p[1],p[2],p[3]||"个",1,parseFloat(p[4])||0,parseFloat(p[5])||0);s.value=""}';
  h += 'function addCustom(){var n=document.getElementById("custName").value.trim();if(!n){alert("请输入商品名称");return}var sp=document.getElementById("custSpec").value;var u=document.getElementById("custUnit").value||"个";var q=parseInt(document.getElementById("custQty").value)||1;var pr=parseFloat(document.getElementById("custPrice").value)||0;addItem("",n,sp,u,q,pr,0);document.getElementById("custName").value="";document.getElementById("custSpec").value="";document.getElementById("custQty").value="1";document.getElementById("custPrice").value=""}';
  h += 'function addItem(id,n,sp,u,q,pr,co){var t=document.getElementById("saleItems");var r=t.insertRow();var h="<td>"+(t.rows.length)+"</td>";n=n.replace(/\'/g,"&#39;").replace(/\"/g,"&quot;");sp=sp.replace(/\'/g,"&#39;").replace(/\"/g,"&quot;");h+="<td><input type=hidden name=partId value=\'"+id+"\'><input name=itemName value=\'"+n+"\'></td>";h+="<td><input name=itemSpec value=\'"+sp+"\'></td>";h+="<td><input name=itemUnit value=\'"+u+"\' class=text-center></td>";h+="<td><input name=itemQty value=\'"+q+"\' min=1 class=text-center onchange=calc()></td>";h+="<td><input name=itemPrice value=\'"+pr+"\' step=0.01 class=text-right onchange=calc()></td>";h+="<td><input name=itemCost value=\'"+co+"\' step=0.01 class=text-right></td>";h+="<td class=text-right id=sub0>0.00</td>";h+="<td><button type=button onclick=this.parentElement.parentElement.remove();calc() class=text-red-400>x</button></td>";r.innerHTML=h;calc()}';
  h += 'function calc(){var s=0,p=0,q=0;document.querySelectorAll("#saleItems tr").forEach(function(r){var qt=parseFloat(r.querySelector("[name=itemQty]").value)||1;var pr=parseFloat(r.querySelector("[name=itemPrice]").value)||0;var co=parseFloat(r.querySelector("[name=itemCost]").value)||0;var l=qt*pr;s+=l;p+=qt*(pr-co);q+=qt;var sub=r.querySelector("td:nth-child(8)");if(sub)sub.textContent=l.toFixed(2)});document.getElementById("itemC").textContent=document.querySelectorAll("#saleItems tr").length;document.getElementById("totalQty").textContent=q;document.getElementById("saleTotal").textContent=s.toFixed(2);document.getElementById("saleProfit").textContent=p.toFixed(2)}';
  h += 'document.querySelector("form").onsubmit=function(){var items=[];document.querySelectorAll("#saleItems tr").forEach(function(r){var id=r.querySelector("[name=partId]").value;var n=r.querySelector("[name=itemName]").value.trim();if(n)items.push({partId:id,name:n,spec:r.querySelector("[name=itemSpec]").value||"",unit:r.querySelector("[name=itemUnit]").value||"个",qty:parseInt(r.querySelector("[name=itemQty]").value)||1,unitPrice:parseFloat(r.querySelector("[name=itemPrice]").value)||0,cost:parseFloat(r.querySelector("[name=itemCost]").value)||0})});if(items.length===0){alert("请至少添加一个商品");return false}var inp=document.createElement("input");inp.type="hidden";inp.name="itemsJson";inp.value=JSON.stringify(items);this.appendChild(inp)}';
  h += 'function applyCoupon(){var cd=document.getElementById("saleCouponCode").value.trim();if(!cd)return;var amt=parseFloat(document.getElementById("saleTotal").textContent)||0;fetch("/api/coupon/validate",{method:"POST",headers:{"Content-Type":"application/json","x-csrf-token":getCsrfToken()},body:JSON.stringify({code:cd,amount:amt})}).then(function(r){return r.json()}).then(function(d){var el=document.getElementById("saleCouponResult");var ca=document.getElementById("saleCouponConfirmArea");el.classList.remove("hidden");ca.classList.add("hidden");if(d.valid){var discount=parseFloat(d.discount)||0;el.innerHTML="<div class=\'p-3 bg-green-50 border border-green-200 rounded-lg text-sm\'>\\u2705 "+d.message+"</div>";document.getElementById("saleCouponConfirmMsg").innerHTML=d.message+"<br><span class=\'text-xs text-slate-500\'>确认后将立即使用</span>";document.getElementById("saleCouponCodeHidden").value=cd;document.getElementById("saleCouponDiscount").value=discount;ca.classList.remove("hidden")}else{el.innerHTML="<div class=\'p-3 bg-red-50 border border-red-200 rounded-lg text-sm\'>\\u274c "+d.message+"</div>";document.getElementById("saleCouponCodeHidden").value="";document.getElementById("saleCouponDiscount").value="0"}})}function confirmCoupon(){document.getElementById("saleCouponConfirmArea").classList.add("hidden");document.getElementById("saleCouponResult").innerHTML="<div class=\'p-3 bg-green-100 border border-green-300 rounded-lg text-sm font-medium\'>\\u2714 \u4f18\u60e0\u5238\u5df2\u786e\u8ba4<\/div>"}';
h += '</script></div>';
  res.send(html('新建销售', h, req.session.user));
});

// 创建销售 API
app.post('/api/sale/create', requirePerm('sale:create'), function(req, res) {
  try {
    const data = readData();
    var no = 'XS'+new Date().toISOString().slice(0,10).replace(/-/g,'')+String(Math.floor(Math.random()*999)+1).toString().padStart(3,'0');
    var items = []; try { items = JSON.parse(req.body.itemsJson || '[]'); } catch(e) {}
    if (items.length===0 && req.body.itemName) {
      var ns=Array.isArray(req.body.itemName)?req.body.itemName:[req.body.itemName];
      var ps=Array.isArray(req.body.partId)?req.body.partId:[req.body.partId||''];
      for(var i=0;i<ns.length;i++) if(ns[i].trim()) items.push({partId:ps[i]||'',name:ns[i].trim(),spec:(Array.isArray(req.body.itemSpec)?req.body.itemSpec[i]:req.body.itemSpec)||'',unit:(Array.isArray(req.body.itemUnit)?req.body.itemUnit[i]:req.body.itemUnit)||'个',qty:parseInt((Array.isArray(req.body.itemQty)?req.body.itemQty[i]:req.body.itemQty))||1,unitPrice:parseFloat((Array.isArray(req.body.itemPrice)?req.body.itemPrice[i]:req.body.itemPrice))||0,cost:parseFloat((Array.isArray(req.body.itemCost)?req.body.itemCost[i]:req.body.itemCost))||0});
    }
    if (items.length===0) return res.status(400).send('请至少添加一个商品');
    var totalAmount = 0, totalProfit = 0;
    items.forEach(function(it){totalAmount += it.qty * it.unitPrice; totalProfit += it.qty * (it.unitPrice - it.cost)});
    // 扣减库存
    items.forEach(function(it){
      if (!it.partId) return;
      var part = data.parts.find(function(p){return p.id === it.partId});
      if (part) { part.quantity = Math.max(0, (part.quantity||0) - it.qty); }
    });
    // 优惠券处理
    var couponCode = req.body.couponCode || '';
    var couponDiscount = parseFloat(req.body.couponDiscount) || 0;
    var finalAmount = Math.max(0, totalAmount - couponDiscount);
    data.sales = data.sales || [];
    data.sales.push({id:Date.now().toString(),saleNo:no,customerName:req.body.customerName||'',customerPhone:req.body.customerPhone||'',items,totalAmount:finalAmount,totalProfit,payment:req.body.payment||'现金',notes:req.body.notes||'',couponCode:couponCode,couponDiscount:couponDiscount,createdAt:new Date().toISOString(),createdBy:req.session.user.name});
    if (couponCode && couponDiscount > 0) {
      try {
        var couponData = readData();
        var inputHash = crypto.createHash('sha256').update(couponCode.toUpperCase()).digest('hex');
        var coupon = (couponData.coupons||[]).find(function(c){return (c.codeHash||'') === inputHash});
        if (coupon && (coupon.useCount||0) < (coupon.maxUses||99999) && (!coupon.expiresAt || new Date(coupon.expiresAt) > new Date())) {
          coupon.useCount = (coupon.useCount||0) + 1;
          if (!Array.isArray(coupon.useLog)) coupon.useLog = [];
          coupon.useLog.push({ usedBy: req.session.user.name, usedAt: new Date().toISOString(), type: 'discount', value: couponDiscount, discount: couponDiscount, orderNo: no });
          coupon.totalDiscount = (coupon.totalDiscount||0) + couponDiscount;
          coupon.freeServiceCount = (coupon.freeServiceCount||0) + (coupon.type === 'count' ? 1 : 0);
          data.coupons = couponData.coupons;
        }
      } catch(e) { console.error('[优惠券] 销售单自动核销失败:', e.message); }
    }
    saveData(data);
    logAction(req.session.user.name, '创建销售', '销售单 '+no+' 金额 ¥'+finalAmount.toFixed(2)+(couponDiscount>0?' (优惠券抵扣 ¥'+couponDiscount.toFixed(2)+')':''));
    res.redirect('/sales');
  } catch(e) { console.error('[销售错误]', e); res.status(500).send('创建失败'); }
});

// 销售详情
app.get('/sale/:id', requirePerm('sale:view'), function(req, res) {
  const data = readData();
  var sale = (data.sales||[]).find(function(s){return s.id === req.params.id});
  if (!sale) return res.send(html('错误','<div class="text-center py-12"><h2>销售单不存在</h2><a href="/sales" class="text-blue-600 mt-4 inline-block">返回列表</a></div>', req.session.user));
  var itemsHtml = (sale.items||[]).map(function(it,i){
    return '<tr><td class="px-4 py-3 text-xs text-slate-400 text-center">'+(i+1)+'</td><td class="px-4 py-3">'+it.name+'</td><td class="px-4 py-3 text-xs text-slate-500">'+(it.spec||'-')+'</td><td class="px-4 py-3 text-center">'+it.unit+'</td><td class="px-4 py-3 text-center">'+it.qty+'</td><td class="px-4 py-3 text-right">¥'+(it.unitPrice||0).toFixed(2)+'</td><td class="px-4 py-3 text-right">¥'+(it.cost||0).toFixed(2)+'</td><td class="px-4 py-3 text-right font-medium">¥'+((it.qty||0)*(it.unitPrice||0)).toFixed(2)+'</td></tr>';
  }).join('');
  res.send(html('销售单 '+sale.saleNo, '<div class="max-w-5xl mx-auto"><div class="flex items-center gap-3 mb-6"><a href="/sales" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">销售单 '+sale.saleNo+'</h1><p class="text-sm text-slate-500">'+new Date(sale.createdAt).toLocaleString('zh-CN')+' · '+sale.createdBy+'</p></div></div><div class="grid grid-cols-2 gap-6 mb-6"><div class="bg-white rounded-xl border p-5"><h3 class="text-sm font-semibold mb-3">客户信息</h3><div class="text-sm space-y-2"><div><span class="text-slate-500">姓名:</span> '+sale.customerName+'</div><div><span class="text-slate-500">电话:</span> '+(sale.customerPhone||'-')+'</div></div></div><div class="bg-white rounded-xl border p-5"><h3 class="text-sm font-semibold mb-3">收款信息</h3><div class="text-sm space-y-2"><div><span class="text-slate-500">收款方式:</span> '+sale.payment+'</div><div><span class="text-slate-500">销售总额:</span> <span class="text-xl font-bold text-blue-600">¥'+(sale.totalAmount||0).toFixed(2)+'</span></div><div><span class="text-slate-500">预估利润:</span> <span class="text-lg font-bold text-green-600">¥'+(sale.totalProfit||0).toFixed(2)+'</span></div>'+(sale.couponDiscount?'<div><span class="text-slate-500">优惠券抵扣:</span> <span class="text-purple-600 font-medium">-¥'+sale.couponDiscount.toFixed(2)+'</span><span class="text-xs text-slate-400 ml-1">('+sale.couponCode+')</span></div>':'')+'</div></div></div></div><div class="bg-white rounded-xl border overflow-hidden mb-6"><div class="px-5 py-3 border-b bg-slate-50 font-semibold text-sm">商品清单</div><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-2 text-xs">#</th><th class="px-4 py-2 text-xs">商品</th><th class="px-4 py-2 text-xs">规格</th><th class="px-4 py-2 text-xs text-center">单位</th><th class="px-4 py-2 text-xs text-center">数量</th><th class="px-4 py-2 text-xs text-right">单价</th><th class="px-4 py-2 text-xs text-right">成本</th><th class="px-4 py-2 text-xs text-right">小计</th></tr></thead><tbody>'+itemsHtml+'</tbody></table></div>'+(sale.notes?'<div class="bg-white rounded-xl border p-5 mb-6"><h3 class="text-sm font-semibold mb-2">备注</h3><p class="text-sm text-slate-600">'+sale.notes+'</p></div>':'')+'</div>', req.session.user));
});

// 销售报表
app.get('/api/sales/report', requirePerm('sale:view'), function(req, res) {
  try {
    const data = readData();
    var sales = data.sales || [];
    var now = new Date();
    var todayStr = now.toDateString();
    var monthStr = now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
    var todayTotal = sales.filter(function(s){return new Date(s.createdAt).toDateString() === todayStr}).reduce(function(a,b){return a+(b.totalAmount||0)},0);
    var todayProfit = sales.filter(function(s){return new Date(s.createdAt).toDateString() === todayStr}).reduce(function(a,b){return a+(b.totalProfit||0)},0);
    var monthTotal = sales.filter(function(s){return (s.createdAt||'').startsWith(monthStr)}).reduce(function(a,b){return a+(b.totalAmount||0)},0);
    var monthProfit = sales.filter(function(s){return (s.createdAt||'').startsWith(monthStr)}).reduce(function(a,b){return a+(b.totalProfit||0)},0);
    // 热销排行
    var prodMap = {};
    sales.forEach(function(s){(s.items||[]).forEach(function(it){var k=it.name;if(!prodMap[k])prodMap[k]={name:it.name,spec:it.spec||'',qty:0,amount:0};prodMap[k].qty+=it.qty||0;prodMap[k].amount+=(it.qty||0)*(it.unitPrice||0)})});
    var topHtml = Object.values(prodMap).sort(function(a,b){return b.qty-a.qty}).slice(0,10).map(function(p,i){return '<tr><td class="px-4 py-2 text-xs text-slate-400">'+(i+1)+'</td><td class="px-4 py-2">'+p.name+'</td><td class="px-4 py-2 text-xs text-slate-500">'+(p.spec||'-')+'</td><td class="px-4 py-2 text-center">'+p.qty+'</td><td class="px-4 py-2 text-right">¥'+p.amount.toFixed(2)+'</td></tr>';}).join('') || '<tr><td colspan="5" class="px-4 py-6 text-center text-slate-400">暂无数据</td></tr>';
    // 近7天
    var trendDays = [];
    for (var i=6;i>=0;i--) { var d=new Date(now);d.setDate(d.getDate()-i);trendDays.push(d.toDateString()); }
    var trendHtml = trendDays.map(function(ds){
      var dsSales = sales.filter(function(s){return new Date(s.createdAt).toDateString()===ds});
      return '<div class="text-center p-2 bg-slate-50 rounded-lg"><div class="text-xs text-slate-400">'+ds.slice(4,10)+'</div><div class="text-sm font-bold text-blue-600">¥'+(dsSales.reduce(function(a,b){return a+(b.totalAmount||0)},0)).toFixed(0)+'</div><div class="text-xs text-green-600">+¥'+(dsSales.reduce(function(a,b){return a+(b.totalProfit||0)},0)).toFixed(0)+'</div><div class="text-xs text-slate-400">'+dsSales.length+'单</div></div>';
    }).join('');
    res.send(html('销售报表', '<div class="max-w-7xl mx-auto"><div class="flex items-center gap-3 mb-6"><a href="/sales" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">销售报表</h1></div></div><div class="grid grid-cols-4 gap-4 mb-6"><div class="bg-white rounded-xl border p-5"><div class="text-xs text-slate-500 mb-1">今日销售额</div><div class="text-2xl font-bold text-blue-600">¥'+todayTotal.toFixed(2)+'</div></div><div class="bg-white rounded-xl border p-5"><div class="text-xs text-slate-500 mb-1">今日利润</div><div class="text-2xl font-bold text-green-600">¥'+todayProfit.toFixed(2)+'</div></div><div class="bg-white rounded-xl border p-5"><div class="text-xs text-slate-500 mb-1">本月销售额</div><div class="text-xl font-bold text-blue-600">¥'+monthTotal.toFixed(2)+'</div></div><div class="bg-white rounded-xl border p-5"><div class="text-xs text-slate-500 mb-1">本月利润</div><div class="text-xl font-bold text-green-600">¥'+monthProfit.toFixed(2)+'</div></div></div><div class="bg-white rounded-xl border p-5 mb-6"><h3 class="text-sm font-semibold mb-3">近7天趋势</h3><div class="grid grid-cols-7 gap-2">'+trendHtml+'</div></div><div class="bg-white rounded-xl border p-5"><h3 class="text-sm font-semibold mb-3">热销商品排行</h3><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-2 text-xs">排名</th><th class="px-4 py-2 text-xs">商品名称</th><th class="px-4 py-2 text-xs">规格</th><th class="px-4 py-2 text-xs text-center">销量</th><th class="px-4 py-2 text-xs text-right">销售额</th></tr></thead><tbody>'+topHtml+'</tbody></table></div></div>', req.session.user));
  } catch(e) { res.status(500).send('报表加载失败'); }
});

}; // module.exports
