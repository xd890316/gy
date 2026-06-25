// 销售管理模块 - 通过 require('./routes/sales')(app, helpers) 加载
module.exports = function(app, H) {

// 使用 app.js 注入的辅助函数
const { requirePerm, readData, saveData, logAction, html, moveToTrash, log } = H;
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
    return '<tr class="border-b hover:bg-slate-50"><td class="px-4 py-3 font-mono text-xs text-blue-600">'+s.saleNo+'</td><td class="px-4 py-3">'+s.customerName+'<div class="text-xs text-slate-400">'+(s.customerPhone||'')+'</div></td><td class="px-4 py-3 text-center">'+itemsCount+'项/'+totalQty+'件</td><td class="px-4 py-3 text-right font-medium">¥'+(s.totalAmount||0).toFixed(2)+'</td><td class="px-4 py-3 text-right text-green-600 text-xs">¥'+(s.totalProfit||0).toFixed(2)+'</td><td class="px-4 py-3 text-xs text-slate-500">'+(s.payment||'-')+'</td><td class="px-4 py-3 text-xs text-slate-500">'+new Date(s.createdAt).toLocaleDateString('zh-CN')+'</td><td class="px-4 py-3 flex gap-2 items-center"><a href="/sale/'+s.id+'" class="text-blue-600 text-xs hover:underline">查看</a><a href="/sale/'+s.id+'/edit" class="text-amber-600 text-xs hover:underline">编辑</a><a href="/sale/'+s.id+'/print" target="_blank" class="text-slate-400 hover:text-slate-600 text-xs" title="打印">🖨</a><a href="/sale/'+s.id+'/delete" class="text-red-400 hover:text-red-600 text-xs" onclick="return confirm(\'确认删除销售单 '+s.saleNo+'？\')" title="删除">🗑</a></td></tr>';
  }).join('') || '<tr><td colspan="8" class="px-4 py-12 text-center text-slate-400">暂无销售记录</td></tr>';
  res.send(html('销售列表', '<div class="max-w-7xl mx-auto"><div class="flex justify-between items-center mb-6"><div><h1 class="text-2xl font-bold">销售列表</h1><p class="text-sm text-slate-500 mt-1">销售出库与收银管理</p></div><div class="flex gap-2"><a href="/sale/create" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">+ 新建销售</a><a href="/api/sales/report" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm">销售报表</a></div></div>'+(kw?'<div class="mb-4"><span class="text-xs text-slate-500">搜索: '+kw+'</span><a href="/sales" class="text-xs text-blue-600 ml-2">清除</a></div>':'')+'<div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-3">单号</th><th class="px-4 py-3">客户</th><th class="px-4 py-3 text-center">商品</th><th class="px-4 py-3 text-right">金额</th><th class="px-4 py-3 text-right">利润</th><th class="px-4 py-3">支付</th><th class="px-4 py-3">日期</th><th class="px-4 py-3">操作</th></tr></thead><tbody>'+rows+'</tbody></table></div></div>', req.session.user));
});

// 新建销售页面
app.get('/sale/create', requirePerm('sale:create'), function(req, res) {
  // 禁止缓存，确保每次加载新代码
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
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
  h += '<div class="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-100"><div class="flex gap-2 items-end"><div class="flex-1"><label class="block text-xs font-medium text-slate-600 mb-1">优惠券码（选填，16位加密）</label><input type="text" id="saleCouponCode" class="border rounded-lg px-3 py-2 text-sm w-full font-mono" placeholder="输入优惠券码 XXXX-XXXX-XXXX-XXXX"></div><button type="button" id="couponVerifyBtn" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded-lg whitespace-nowrap">验证</button><input type="hidden" name="couponCode" id="saleCouponCodeHidden" value=""><input type="hidden" name="couponDiscount" id="saleCouponDiscount" value="0"><input type="hidden" name="couponType" id="saleCouponTypeHidden" value=""></div><div id="saleCouponResult" class="mt-2 text-sm hidden"></div><div id="saleCouponApplied" class="mt-2 hidden p-3 bg-green-50 border border-green-200 rounded-lg flex justify-between items-center"><div><span class="text-sm font-medium text-green-700" id="saleCouponAppliedLabel"></span><span class="text-xs text-green-500 ml-2" id="saleCouponAppliedDesc"></span></div><div class="text-right"><div class="text-xs text-slate-500">折后实付</div><div class="text-xl font-bold text-blue-600">¥<span id="saleFinalAmount">0.00</span></div></div></div></div>';
  h += '<div class="flex gap-2 mt-4"><button type="submit" class="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium">确认销售</button><a href="/sales" class="px-5 py-2.5 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</a></div></form></div>';
  h += '<script>function fillPart(s){var v=s.value;if(!v)return;var p=v.split("|");addItem(p[0],p[1],p[2],p[3]||"个",1,parseFloat(p[4])||0,parseFloat(p[5])||0);s.value=""}';
  h += 'function addCustom(){var n=document.getElementById("custName").value.trim();if(!n){alert("请输入商品名称");return}var sp=document.getElementById("custSpec").value;var u=document.getElementById("custUnit").value||"个";var q=parseInt(document.getElementById("custQty").value)||1;var pr=parseFloat(document.getElementById("custPrice").value)||0;addItem("",n,sp,u,q,pr,0);document.getElementById("custName").value="";document.getElementById("custSpec").value="";document.getElementById("custQty").value="1";document.getElementById("custPrice").value=""}';
  h += 'function addItem(id,n,sp,u,q,pr,co){var t=document.getElementById("saleItems");var r=t.insertRow();var h="<td>"+(t.rows.length)+"</td>";n=n.replace(/\'/g,"&#39;").replace(/\"/g,"&quot;");sp=sp.replace(/\'/g,"&#39;").replace(/\"/g,"&quot;");h+="<td><input type=hidden name=partId value=\'"+id+"\'><input name=itemName value=\'"+n+"\'></td>";h+="<td><input name=itemSpec value=\'"+sp+"\'></td>";h+="<td><input name=itemUnit value=\'"+u+"\' class=text-center></td>";h+="<td><input name=itemQty value=\'"+q+"\' min=1 class=text-center onchange=calc()></td>";h+="<td><input name=itemPrice value=\'"+pr+"\' step=0.01 class=text-right onchange=calc()></td>";h+="<td><input name=itemCost value=\'"+co+"\' step=0.01 class=text-right></td>";h+="<td class=text-right id=sub0>0.00</td>";h+="<td><button type=button onclick=this.parentElement.parentElement.remove();calc() class=text-red-400>x</button></td>";r.innerHTML=h;calc()}';
  h += 'function calc(){var s=0,p=0,q=0;document.querySelectorAll("#saleItems tr").forEach(function(r){var qt=parseFloat(r.querySelector("[name=itemQty]").value)||1;var pr=parseFloat(r.querySelector("[name=itemPrice]").value)||0;var co=parseFloat(r.querySelector("[name=itemCost]").value)||0;var l=qt*pr;s+=l;p+=qt*(pr-co);q+=qt;var sub=r.querySelector("td:nth-child(8)");if(sub)sub.textContent=l.toFixed(2)});document.getElementById("itemC").textContent=document.querySelectorAll("#saleItems tr").length;document.getElementById("totalQty").textContent=q;document.getElementById("saleTotal").textContent=s.toFixed(2);document.getElementById("saleProfit").textContent=p.toFixed(2)}';
  h += 'document.querySelector("form").onsubmit=function(){var items=[];document.querySelectorAll("#saleItems tr").forEach(function(r){var id=r.querySelector("[name=partId]").value;var n=r.querySelector("[name=itemName]").value.trim();if(n)items.push({partId:id,name:n,spec:r.querySelector("[name=itemSpec]").value||"",unit:r.querySelector("[name=itemUnit]").value||"个",qty:parseInt(r.querySelector("[name=itemQty]").value)||1,unitPrice:parseFloat(r.querySelector("[name=itemPrice]").value)||0,cost:parseFloat(r.querySelector("[name=itemCost]").value)||0})});if(items.length===0){alert("请至少添加一个商品");return false}var inp=document.createElement("input");inp.type="hidden";inp.name="itemsJson";inp.value=JSON.stringify(items);this.appendChild(inp)}';
  h += ';window.couponVerify=function(){var btn=document.getElementById("couponVerifyBtn");function showError(msg){var el=document.getElementById("saleCouponResult");if(el){el.innerHTML="<span class=\'text-red-500 text-sm\'>❌ "+msg+"</span>";el.className="mt-2"}document.getElementById("saleCouponCodeHidden").value="";document.getElementById("saleCouponDiscount").value="0";document.getElementById("saleCouponTypeHidden").value="";document.getElementById("saleCouponApplied").classList.add("hidden");if(btn){btn.disabled=false;btn.textContent="验证"}}try{var cd=document.getElementById("saleCouponCode").value.trim();if(!cd){showError("请输入优惠券码");return}var total=parseFloat(document.getElementById("saleTotal").textContent)||0;if(total<=0){showError("请先添加销售商品");return}btn.disabled=true;btn.textContent="验证中...";var token=typeof getCsrfToken==="function"?getCsrfToken():typeof __csrfToken!=="undefined"?__csrfToken:"";fetch("/api/coupon/validate",{method:"POST",headers:{"Content-Type":"application/json","x-csrf-token":token},body:JSON.stringify({code:cd,amount:total})}).then(function(r){if(!r.ok){return r.text().then(function(t){throw new Error(t||"HTTP "+r.status)})}return r.json()}).then(function(d){btn.disabled=false;btn.textContent="验证";if(d.valid){var discount=parseFloat(d.discount)||0;var fa=Math.max(0,total-discount);var el=document.getElementById("saleCouponResult");el.innerHTML="<span class=\'text-green-600 text-sm\'>✅ "+(d.message||"验证成功")+"</span>";el.className="mt-2";document.getElementById("saleCouponCodeHidden").value=cd;document.getElementById("saleCouponDiscount").value=discount.toFixed(2);document.getElementById("saleCouponTypeHidden").value=d.type||"";document.getElementById("saleCouponAppliedLabel").textContent="已应用: "+(d.typeLabel||"优惠券");document.getElementById("saleCouponAppliedDesc").textContent="立减 ¥"+discount.toFixed(2);document.getElementById("saleFinalAmount").textContent=fa.toFixed(2);document.getElementById("saleCouponApplied").classList.remove("hidden")}else{showError(d.message||d.error||"优惠码无效")}}).catch(function(e){btn.disabled=false;btn.textContent="验证";showError("验证失败: "+e.message)})}catch(e){if(btn){btn.disabled=false;btn.textContent="验证"}showError("系统异常: "+e.message)}};';
h += '</script>';
  h += '<script>document.getElementById("couponVerifyBtn").onclick=function(){if(window.couponVerify)window.couponVerify();else alert("页面加载未完成，请刷新后重试")};</script>';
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
        // 使用相同的 data 对象查找优惠券（避免重复 readData 导致数据不一致）
        var inputCode = couponCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
        var inputHash = crypto.createHash('sha256').update(inputCode).digest('hex');
        var coupon = (data.coupons||[]).find(function(c){return (c.codeHash||'') === inputHash});
        if (!coupon) coupon = (data.coupons||[]).find(function(c){return (c.code||'').replace(/[^A-Z0-9]/g,'') === inputCode});
        if (coupon && (coupon.useCount||0) < (coupon.maxUses||99999) && (!coupon.expiresAt || new Date(coupon.expiresAt) > new Date())) {
          coupon.useCount = (coupon.useCount||0) + 1;
          if (!Array.isArray(coupon.useLog)) coupon.useLog = [];
          var nt = (coupon.type === 'fixed' ? 'cash' : coupon.type === 'percent' ? 'discount' : coupon.type);
          coupon.useLog.push({ usedBy: req.session.user.name, usedAt: new Date().toISOString(), type: nt === 'count' ? 'free' : 'discount', value: couponDiscount, discount: couponDiscount, orderNo: no, source: 'sale' });
          coupon.totalDiscount = (coupon.totalDiscount||0) + couponDiscount;
          coupon.freeServiceCount = (coupon.freeServiceCount||0) + (nt === 'count' ? 1 : 0);
        }
      } catch(e) { log.error('[优惠券] 销售单自动核销失败:', e.message); }
    }
    saveData(data);
    logAction(req.session.user.name, '创建销售', '销售单 '+no+' 金额 ¥'+finalAmount.toFixed(2)+(couponDiscount>0?' (优惠券抵扣 ¥'+couponDiscount.toFixed(2)+')':''));
    res.redirect('/sales');
  } catch(e) { log.error('[销售错误]', e); res.status(500).send('创建失败'); }
});

// 销售详情
app.get('/sale/:id', requirePerm('sale:view'), function(req, res) {
  const data = readData();
  var sale = (data.sales||[]).find(function(s){return s.id === req.params.id});
  if (!sale) return res.send(html('错误','<div class="text-center py-12"><h2>销售单不存在</h2><a href="/sales" class="text-blue-600 mt-4 inline-block">返回列表</a></div>', req.session.user));
  var itemsHtml = (sale.items||[]).map(function(it,i){
    return '<tr><td class="px-4 py-3 text-xs text-slate-400 text-center">'+(i+1)+'</td><td class="px-4 py-3">'+it.name+'</td><td class="px-4 py-3 text-xs text-slate-500">'+(it.spec||'-')+'</td><td class="px-4 py-3 text-center">'+it.unit+'</td><td class="px-4 py-3 text-center">'+it.qty+'</td><td class="px-4 py-3 text-right">¥'+(it.unitPrice||0).toFixed(2)+'</td><td class="px-4 py-3 text-right">¥'+(it.cost||0).toFixed(2)+'</td><td class="px-4 py-3 text-right font-medium">¥'+((it.qty||0)*(it.unitPrice||0)).toFixed(2)+'</td></tr>';
  }).join('');
  res.send(html('销售单 '+sale.saleNo, '<div class="max-w-5xl mx-auto"><div class="flex items-center justify-between mb-6"><div class="flex items-center gap-3"><a href="/sales" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">销售单 '+sale.saleNo+'</h1><p class="text-sm text-slate-500">'+new Date(sale.createdAt).toLocaleString('zh-CN')+' · '+sale.createdBy+'</p></div></div><div class="flex gap-2 no-print"><a href="/sale/'+sale.id+'/print" target="_blank" class="px-3 py-2 border rounded-lg text-sm hover:bg-slate-50">打印</a><a href="/sale/'+sale.id+'/receipt-print" target="_blank" class="px-3 py-2 border rounded-lg text-sm hover:bg-purple-50 text-purple-600">小票</a><a href="/sale/'+sale.id+'/edit" class="px-3 py-2 bg-amber-600 text-white rounded-lg text-sm hover:bg-amber-500">编辑</a><a href="/sale/+sale.id+/delete" class="px-3 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-500" onclick="return confirm(\确认删除此销售单？此操作不可恢复！\)">删除</a><a href="/api/export/sale/'+sale.id+'/pdf" target="_blank" class="px-3 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500">导出PDF</a></div></div><div class="grid grid-cols-2 gap-6 mb-6"><div class="bg-white rounded-xl border p-5"><h3 class="text-sm font-semibold mb-3">客户信息</h3><div class="text-sm space-y-2"><div><span class="text-slate-500">姓名:</span> '+sale.customerName+'</div><div><span class="text-slate-500">电话:</span> '+(sale.customerPhone||'-')+'</div></div></div><div class="bg-white rounded-xl border p-5"><h3 class="text-sm font-semibold mb-3">收款信息</h3><div class="text-sm space-y-2"><div><span class="text-slate-500">收款方式:</span> '+sale.payment+'</div><div><span class="text-slate-500">销售总额:</span> <span class="text-xl font-bold text-blue-600">¥'+(sale.totalAmount||0).toFixed(2)+'</span></div><div><span class="text-slate-500">预估利润:</span> <span class="text-lg font-bold text-green-600">¥'+(sale.totalProfit||0).toFixed(2)+'</span></div>'+(sale.couponDiscount?'<div><span class="text-slate-500">优惠券抵扣:</span> <span class="text-purple-600 font-medium">-¥'+sale.couponDiscount.toFixed(2)+'</span><span class="text-xs text-slate-400 ml-1">('+sale.couponCode+')</span></div>':'')+'</div></div></div></div><div class="bg-white rounded-xl border overflow-hidden mb-6"><div class="px-5 py-3 border-b bg-slate-50 font-semibold text-sm">商品清单</div><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-2 text-xs">#</th><th class="px-4 py-2 text-xs">商品</th><th class="px-4 py-2 text-xs">规格</th><th class="px-4 py-2 text-xs text-center">单位</th><th class="px-4 py-2 text-xs text-center">数量</th><th class="px-4 py-2 text-xs text-right">单价</th><th class="px-4 py-2 text-xs text-right">成本</th><th class="px-4 py-2 text-xs text-right">小计</th></tr></thead><tbody>'+itemsHtml+'</tbody></table></div>'+(sale.notes?'<div class="bg-white rounded-xl border p-5 mb-6"><h3 class="text-sm font-semibold mb-2">备注</h3><p class="text-sm text-slate-600">'+sale.notes+'</p></div>':'')+'</div>', req.session.user));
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

// ========== 销售单全页打印 ==========
app.get('/sale/:id/print', requirePerm('sale:view'), function(req, res) {
  const data = readData();
  var sale = (data.sales||[]).find(function(s){return s.id === req.params.id});
  if (!sale) return res.send('销售单不存在');
  var storeName = (data.settings||{}).storeName || '门店管理系统';
  var now = new Date();
  var printDate = now.getFullYear()+'年'+(now.getMonth()+1)+'月'+now.getDate()+'日';
  var printTime = String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  var itemRows = (sale.items||[]).map(function(it,i){
    var st = (it.qty||0) * (it.unitPrice||0);
    return '<tr><td class="tc">'+(i+1)+'</td><td>'+it.name+'</td><td class="c">'+(it.spec||'-')+'</td><td class="tc">'+it.unit+'</td><td class="tc">'+it.qty+'</td><td class="tr">¥'+(it.unitPrice||0).toFixed(2)+'</td><td class="tr">¥'+st.toFixed(2)+'</td></tr>';
  }).join('');
  var total = (sale.totalAmount||0).toFixed(2);
  var prodCount = (sale.items||[]).length;
  var totalQty = (sale.items||[]).reduce(function(a,b){return a+(b.qty||0)},0);

  res.send('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>销售单 '+sale.saleNo+'</title><style>'
    +'*{margin:0;padding:0;box-sizing:border-box}body{font-family:"Microsoft YaHei","PingFang SC",sans-serif;background:#e8ecf1;display:flex;justify-content:center;padding:20px}'
    +'.paper{width:210mm;background:#fff;box-shadow:0 4px 24px rgba(0,0,0,.12);border-radius:4px}'
    +'.inner{padding:48px 56px 40px}'
    +'.hdr{text-align:center;border-bottom:2px solid #1e293b;padding-bottom:20px;margin-bottom:24px}'
    +'.hdr h1{font-size:24px;letter-spacing:4px;color:#1e293b}'
    +'.hdr .sub{font-size:13px;color:#64748b;margin-top:6px}'
    +'.info{display:flex;justify-content:space-between;margin-bottom:20px;font-size:13px;color:#475569}'
    +'.info .lbl{color:#94a3b8;margin-right:8px}'
    +'.info .val{font-weight:600;color:#1e293b}'
    +'table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px}'
    +'th{background:#f1f5f9;padding:10px 12px;text-align:left;font-weight:600;color:#475569;border-bottom:2px solid #cbd5e1;font-size:12px}'
    +'td{padding:9px 12px;border-bottom:1px solid #e2e8f0;color:#334155}'
    +'td.tc{text-align:center}td.tr{text-align:right}td.c{color:#64748b}'
    +'.total-box{text-align:right;margin-bottom:24px}'
    +'.total-box .row{display:flex;justify-content:flex-end;align-items:center;padding:4px 0;font-size:14px;color:#475569}'
    +'.total-box .row.grand{margin-top:8px;padding-top:12px;border-top:2px solid #1e293b;font-size:22px;font-weight:700;color:#1e40af}'
    +'.total-box .row.discount{color:#7c3aed}'
    +'.info-grid{display:flex;gap:40px;margin-bottom:20px;padding:16px 20px;background:#f8fafc;border-radius:8px;font-size:13px}'
    +'.signatures{display:flex;justify-content:space-around;margin-top:60px;text-align:center;font-size:13px;color:#64748b}'
    +'.signatures .lbl{margin-bottom:40px}'
    +'.signatures .ln{border-bottom:1px solid #cbd5e1;width:120px;margin:0 auto}'
    +'.signatures .dt{margin-top:4px;font-size:12px;color:#94a3b8}'
    +'.ft{text-align:center;margin-top:40px;font-size:12px;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:16px}'
    +'.bp{position:fixed;top:16px;right:16px;padding:10px 24px;background:#2563eb;color:#fff;border:none;border-radius:8px;font-size:14px;cursor:pointer;box-shadow:0 4px 12px rgba(37,99,235,.3);z-index:100}'
    +'.bp:hover{background:#1d4ed8}'
    +'@media print{body{background:#fff;padding:0}.paper{box-shadow:none;border-radius:0}.bp{display:none}.inner{padding:36px 40px 32px}}'
    +'</style></head><body>'
    +'<button class="bp no-print" onclick="window.print()">🖨 打印销售单</button>'
    +'<div class="paper"><div class="inner">'
    +'<div class="hdr"><h1>'+storeName+'</h1><div class="sub">销售单 Sales Receipt</div></div>'
    +'<div class="info"><div><span class="lbl">单号:</span><span class="val">'+sale.saleNo+'</span></div><div><span class="lbl">日期:</span><span class="val">'+printDate+' '+printTime+'</span></div><div><span class="lbl">操作员:</span><span class="val">'+(sale.createdBy||'-')+'</span></div></div>'
    +'<div class="info-grid"><div><span class="lbl">客户:</span><span class="val">'+(sale.customerName||'-')+'</span></div><div><span class="lbl">电话:</span><span class="val">'+(sale.customerPhone||'-')+'</span></div><div><span class="lbl">支付方式:</span><span class="val">'+(sale.payment||'-')+'</span></div><div><span class="lbl">商品:</span><span class="val">'+prodCount+'项/'+totalQty+'件</span></div></div>'
    +'<table><thead><tr><th>#</th><th>商品名称</th><th class="c">规格</th><th class="tc">单位</th><th class="tc">数量</th><th class="tr">单价</th><th class="tr">小计</th></tr></thead><tbody>'+itemRows+'</tbody></table>'
    +'<div class="total-box">'
    +'<div class="row"><span style="margin-right:80px">商品数量: '+prodCount+'项 / '+totalQty+'件</span></div>'
    +(sale.couponDiscount>0?'<div class="row discount">优惠券抵扣: -¥'+sale.couponDiscount.toFixed(2)+' <span style="margin-left:8px;font-size:12px">('+sale.couponCode+')</span></div>':'')
    +'<div class="row grand">合计: ¥'+total+'</div>'
    +'</div>'
    +(sale.notes?'<div style="padding:10px 14px;background:#fefce8;border-radius:6px;font-size:13px;color:#854d0e;margin-bottom:20px"><span style="font-weight:600">备注:</span> '+sale.notes+'</div>':'')
    +'<div class="signatures"><div><div class="lbl">客户签字</div><div class="ln"></div><div class="dt">日期：'+printDate+'</div></div><div><div class="lbl">收银员签字</div><div class="ln" style="border-bottom:none;font-weight:600;color:#1e293b;font-size:14px">'+(sale.createdBy||'________')+'</div><div class="dt">日期：'+printDate+'</div></div><div><div class="lbl">店铺盖章</div><div class="ln"></div><div class="dt">日期：'+printDate+'</div></div></div>'
    +'<div class="ft">'+storeName+' · 感谢您的惠顾，商品一经售出概不退换（退货政策请咨询店内）</div>'
    +'</div></div></body></html>');
});

// ========== 销售小票打印（58mm热敏纸格式） ==========
app.get('/sale/:id/receipt-print', requirePerm('sale:view'), function(req, res) {
  const data = readData();
  var sale = (data.sales||[]).find(function(s){return s.id === req.params.id});
  if (!sale) return res.send('销售单不存在');
  var storeName = (data.settings||{}).storeName || '门店管理系统';
  var now = new Date();
  var printTime = now.getFullYear()+'/'+String(now.getMonth()+1).padStart(2,'0')+'/'+String(now.getDate()).padStart(2,'0')+' '+String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0')+':'+String(now.getSeconds()).padStart(2,'0');
  var itemsHtml = (sale.items||[]).map(function(it){
    var st = (it.qty||0) * (it.unitPrice||0);
    return '<div class="row"><span class="n">'+it.name+(it.spec?' ('+it.spec+')':'')+'</span><span class="q">x'+it.qty+'</span><span class="p">'+st.toFixed(2)+'</span></div>';
  }).join('');
  var total = (sale.totalAmount||0).toFixed(2);

  res.send('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>小票 '+sale.saleNo+'</title><style>'
    +'*{margin:0;padding:0;box-sizing:border-box}'
    +'body{font-family:"Courier New","Microsoft YaHei",monospace;font-size:11px;line-height:1.4;width:58mm;margin:0 auto;padding:1mm;color:#000;background:#fff}'
    +'.center{text-align:center}'
    +'.divider{border-top:1px dashed #000;margin:3mm 0}'
    +'.row{display:flex;justify-content:space-between;padding:1px 0}'
    +'.row .n{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    +'.row .q{margin-left:4px;min-width:28px;text-align:right}'
    +'.row .p{min-width:58px;text-align:right;font-weight:bold}'
    +'.hdr{font-size:14px;font-weight:bold;padding:2mm 0}'
    +'.hdr .sub{font-size:9px;font-weight:normal}'
    +'.total{font-size:16px;font-weight:bold;padding:2mm 0}'
    +'.info{font-size:10px}'
    +'@media print{body{width:58mm}@page{margin:0;size:58mm auto}}'
    +'@media screen{body{border:1px dashed #ccc;padding:3mm;margin-top:10px}}'
    +'</style></head><body onload="window.print()">'
    +'<div class="center hdr">'+storeName+'<div class="sub">销售小票 · 请妥善保管</div></div>'
    +'<div class="divider"></div>'
    +'<div class="row info"><span>单号: '+sale.saleNo+'</span><span>'+printTime+'</span></div>'
    +'<div class="row info"><span>客户: '+(sale.customerName||'-')+'</span><span>'+(sale.customerPhone||'')+'</span></div>'
    +'<div class="row info"><span>操作员: '+(sale.createdBy||'-')+'</span><span>'+sale.payment+'</span></div>'
    +'<div class="divider"></div>'
    +'<div style="min-height:8mm">'+itemsHtml+'</div>'
    +'<div class="divider"></div>'
    +(sale.couponDiscount>0?'<div class="row" style="color:#666"><span>优惠券抵扣</span><span>-¥'+sale.couponDiscount.toFixed(2)+'</span></div>':'')
    +'<div class="row total"><span>合计</span><span>¥'+total+'</span></div>'
    +'<div class="divider"></div>'
    +'<div class="center" style="font-size:10px">'+storeName+'</div>'
    +'<div class="center" style="font-size:9px;color:#666">感谢惠顾 · 欢迎再次光临</div>'
    +(sale.notes?'<div class="center" style="font-size:9px;margin-top:2px">备注: '+sale.notes+'</div>':'')
    +'</body></html>');
});

// ========== 销售单PDF导出（重定向到打印页） ==========
app.get('/api/export/sale/:id/pdf', requirePerm('sale:view'), function(req, res) {
  res.redirect('/sale/'+req.params.id+'/print');
});

// ========== 销售单编辑页 ==========
app.get('/sale/:id/edit', requirePerm('sale:*'), function(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const data = readData();
  var sale = (data.sales||[]).find(function(s){return s.id === req.params.id});
  if (!sale) return res.redirect('/sales');
  const parts = (data.parts||[]).filter(function(p){return (p.quantity||0)>0});
  var ptOpts = parts.map(function(p){return '<option value="'+p.id+'|'+p.name+'|'+(p.spec||'')+'|'+(p.unit||'个')+'|'+(p.unitPrice||0)+'|'+(p.costPrice||0)+'">'+p.name+(p.spec?' ('+p.spec+')':'')+' - ¥'+p.unitPrice+' / 库存:'+p.quantity+'</option>'}).join('');
  var custOpts = (data.customers||[]).map(function(c){return '<option value="'+c.name+'|'+(c.phone||'')+'">'+c.name+' - '+c.phone+'</option>'}).join('');
  var itemsRows = '';
  (sale.items||[]).forEach(function(it, i){
    itemsRows += '<tr><td>'+(i+1)+'</td>'+
      '<td><input type=hidden name=partId value="'+(it.partId||'')+'"><input name=itemName value="'+it.name+'" class="w-full"></td>'+
      '<td><input name=itemSpec value="'+(it.spec||'')+'"></td>'+
      '<td><input name=itemUnit value="'+(it.unit||'个')+'" class=text-center></td>'+
      '<td><input name=itemQty value="'+(it.qty||1)+'" min=1 class=text-center onchange=calc()></td>'+
      '<td><input name=itemPrice value="'+(it.unitPrice||0)+'" step=0.01 class=text-right onchange=calc()></td>'+
      '<td><input name=itemCost value="'+(it.cost||0)+'" step=0.01 class=text-right></td>'+
      '<td class=text-right>'+((it.qty||0)*(it.unitPrice||0)).toFixed(2)+'</td>'+
      '<td><button type=button onclick=this.parentElement.parentElement.remove();calc() class=text-red-400>x</button></td></tr>';
  });
  var h = '<div class="max-w-5xl mx-auto"><div class="flex items-center gap-3 mb-6"><a href="/sale/'+sale.id+'" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">编辑销售单 '+sale.saleNo+'</h1><p class="text-sm text-slate-500">修改销售信息</p></div></div>';
  h += '<form method="POST" action="/api/sale/update?id='+sale.id+'" class="bg-white rounded-xl border p-6 space-y-5">';
  h += '<div class="grid grid-cols-2 gap-4"><div><label class="block text-sm font-medium mb-1">客户姓名 *</label><input type="text" name="customerName" value="'+sale.customerName+'" required list="custList" class="w-full border rounded-lg px-3 py-2 text-sm"><datalist id="custList">'+custOpts+'</datalist></div><div><label class="block text-sm font-medium mb-1">联系电话</label><input type="text" name="customerPhone" value="'+(sale.customerPhone||'')+'" class="w-full border rounded-lg px-3 py-2 text-sm"></div></div>';
  h += '<div><label class="block text-sm font-medium mb-2">销售商品</label>';
  h += '<div class="mb-3 p-3 bg-blue-50 border border-blue-200 rounded-lg"><div class="flex items-center gap-2 mb-2"><span class="w-2 h-2 rounded-full bg-blue-500"></span><span class="text-sm font-medium text-blue-700">从配件库选择</span></div><div class="flex gap-2"><select class="border rounded-lg px-3 py-2 text-sm flex-1" onchange="fillPart(this)"><option value="">-- 选择商品 --</option>'+ptOpts+'</select></div></div>';
  h += '<div class="mb-3 p-3 bg-green-50 border border-green-200 rounded-lg"><div class="flex items-center gap-2 mb-2"><span class="w-2 h-2 rounded-full bg-green-500"></span><span class="text-sm font-medium text-green-700">手动输入商品</span><span class="text-xs text-green-500">（非库存商品）</span></div><div class="grid grid-cols-6 gap-2"><input type="text" id="custName" placeholder="商品名称" class="border rounded px-2 py-1.5 text-sm"><input type="text" id="custSpec" placeholder="规格" class="border rounded px-2 py-1.5 text-sm"><input type="text" id="custUnit" placeholder="单位" value="个" class="border rounded px-2 py-1.5 text-sm text-center"><input type="number" id="custQty" placeholder="数量" value="1" min="1" class="border rounded px-2 py-1.5 text-sm text-center"><input type="number" id="custPrice" placeholder="单价" step="0.01" class="border rounded px-2 py-1.5 text-sm text-right"><button type="button" onclick="addCustom()" class="px-3 py-1.5 bg-green-600 text-white text-sm rounded-lg">添加</button></div></div>';
  h += '<table class="w-full text-sm"><thead><tr class="bg-slate-50"><th class="px-3 py-2 text-left">#</th><th class="px-3 py-2 text-left">商品名称</th><th class="px-3 py-2 text-left w-20">规格</th><th class="px-3 py-2 text-center w-14">单位</th><th class="px-3 py-2 text-center w-20">数量</th><th class="px-3 py-2 text-right w-28">单价</th><th class="px-3 py-2 text-right w-28">成本</th><th class="px-3 py-2 text-right w-28">小计</th><th class="w-8"></th></tr></thead><tbody id="saleItems">'+itemsRows+'</tbody></table>';
  h += '<div class="flex gap-2 mt-2"><button type="button" onclick="addItem()" class="text-xs text-blue-600 hover:text-blue-500">+ 添加空行</button><span class="text-xs text-slate-400 self-center">或从上方选择/输入后自动添加</span></div></div>';
  h += '<div class="border-t pt-4 bg-slate-50 -mx-6 -mb-6 px-6 pb-6 rounded-b-xl"><div class="flex justify-end gap-8 text-sm items-center"><div>商品: <span id="itemC">'+(sale.items||[]).length+'</span></div><div>数量: <span id="totalQty">'+(sale.items||[]).reduce(function(a,b){return a+(b.qty||0)},0)+'</span></div><div><div class="text-xs text-slate-400">销售总额</div><div class="text-2xl font-bold text-blue-600">¥<span id="saleTotal">'+(sale.totalAmount||0).toFixed(2)+'</span></div></div><div><div class="text-xs text-slate-400">预估利润</div><div class="text-lg font-bold text-green-600">¥<span id="saleProfit">'+(sale.totalProfit||0).toFixed(2)+'</span></div></div></div>';
  h += '<div class="grid grid-cols-2 gap-4 mt-4"><div><label class="block text-sm font-medium mb-1">收款方式</label><select name="payment" class="w-full border rounded-lg px-3 py-2 text-sm"><option value="现金"'+(sale.payment==='现金'?' selected':'')+'>现金</option><option value="微信支付"'+(sale.payment==='微信支付'?' selected':'')+'>微信支付</option><option value="支付宝"'+(sale.payment==='支付宝'?' selected':'')+'>支付宝</option><option value="银行卡"'+(sale.payment==='银行卡'?' selected':'')+'>银行卡</option><option value="其他"'+(sale.payment==='其他'?' selected':'')+'>其他</option></select></div><div><label class="block text-sm font-medium mb-1">备注</label><input type="text" name="notes" value="'+(sale.notes||'')+'" class="w-full border rounded-lg px-3 py-2 text-sm"></div></div>';
  h += '<div class="flex gap-2 mt-4"><button type="submit" class="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium">保存修改</button><a href="/sale/'+sale.id+'" class="px-5 py-2.5 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</a></div></form></div>';
  h += '<script>'+
  'function fillPart(s){var v=s.value;if(!v)return;var p=v.split("|");addItem(p[0],p[1],p[2],p[3]||"个",1,parseFloat(p[4])||0,parseFloat(p[5])||0);s.value=""}'+
  'function addCustom(){var n=document.getElementById("custName").value.trim();if(!n){alert("请输入商品名称");return}var sp=document.getElementById("custSpec").value;var u=document.getElementById("custUnit").value||"个";var q=parseInt(document.getElementById("custQty").value)||1;var pr=parseFloat(document.getElementById("custPrice").value)||0;addItem("",n,sp,u,q,pr,0);document.getElementById("custName").value="";document.getElementById("custSpec").value="";document.getElementById("custQty").value="1";document.getElementById("custPrice").value=""}'+
  'function addItem(id,n,sp,u,q,pr,co){var t=document.getElementById("saleItems");var r=t.insertRow();var h="<td>"+(t.rows.length)+"</td>";n=n.replace(/\'/g,"&#39;").replace(/\"/g,"&quot;");sp=sp.replace(/\'/g,"&#39;").replace(/\"/g,"&quot;");h+="<td><input type=hidden name=partId value=\'"+id+"\'><input name=itemName value=\'"+n+"\'></td>";h+="<td><input name=itemSpec value=\'"+sp+"\'></td>";h+="<td><input name=itemUnit value=\'"+u+"\' class=text-center></td>";h+="<td><input name=itemQty value=\'"+q+"\' min=1 class=text-center onchange=calc()></td>";h+="<td><input name=itemPrice value=\'"+pr+"\' step=0.01 class=text-right onchange=calc()></td>";h+="<td><input name=itemCost value=\'"+co+"\' step=0.01 class=text-right></td>";h+="<td class=text-right id=sub0>0.00</td>";h+="<td><button type=button onclick=this.parentElement.parentElement.remove();calc() class=text-red-400>x</button></td>";r.innerHTML=h;calc()}'+
  'function calc(){var s=0,p=0,q=0;document.querySelectorAll("#saleItems tr").forEach(function(r){var qt=parseFloat(r.querySelector("[name=itemQty]").value)||1;var pr=parseFloat(r.querySelector("[name=itemPrice]").value)||0;var co=parseFloat(r.querySelector("[name=itemCost]").value)||0;var l=qt*pr;s+=l;p+=qt*(pr-co);q+=qt;var sub=r.querySelector("td:nth-child(8)");if(sub)sub.textContent=l.toFixed(2)});document.getElementById("itemC").textContent=document.querySelectorAll("#saleItems tr").length;document.getElementById("totalQty").textContent=q;document.getElementById("saleTotal").textContent=s.toFixed(2);document.getElementById("saleProfit").textContent=p.toFixed(2)}'+
  'document.querySelector("form").onsubmit=function(){var items=[];document.querySelectorAll("#saleItems tr").forEach(function(r){var id=r.querySelector("[name=partId]").value;var n=r.querySelector("[name=itemName]").value.trim();if(n)items.push({partId:id,name:n,spec:r.querySelector("[name=itemSpec]").value||"",unit:r.querySelector("[name=itemUnit]").value||"个",qty:parseInt(r.querySelector("[name=itemQty]").value)||1,unitPrice:parseFloat(r.querySelector("[name=itemPrice]").value)||0,cost:parseFloat(r.querySelector("[name=itemCost]").value)||0})});if(items.length===0){alert("请至少添加一个商品");return false}var inp=document.createElement("input");inp.type="hidden";inp.name="itemsJson";inp.value=JSON.stringify(items);this.appendChild(inp)}'+
  '</script>';
  res.send(html('编辑销售单', h, req.session.user));
});

// ========== 销售单更新 API ==========
app.post('/api/sale/update', requirePerm('sale:*'), function(req, res) {
  try {
    const data = readData();
    var sale = (data.sales||[]).find(function(s){return s.id === req.query.id});
    if (!sale) return res.status(404).send('销售单不存在');
    var items = []; try { items = JSON.parse(req.body.itemsJson || '[]'); } catch(e) {}
    if (items.length===0 && req.body.itemName) {
      var ns=Array.isArray(req.body.itemName)?req.body.itemName:[req.body.itemName];
      var ps=Array.isArray(req.body.partId)?req.body.partId:[req.body.partId||''];
      for(var i=0;i<ns.length;i++) if(ns[i].trim()) items.push({partId:ps[i]||'',name:ns[i].trim(),spec:(Array.isArray(req.body.itemSpec)?req.body.itemSpec[i]:req.body.itemSpec)||'',unit:(Array.isArray(req.body.itemUnit)?req.body.itemUnit[i]:req.body.itemUnit)||'个',qty:parseInt((Array.isArray(req.body.itemQty)?req.body.itemQty[i]:req.body.itemQty))||1,unitPrice:parseFloat((Array.isArray(req.body.itemPrice)?req.body.itemPrice[i]:req.body.itemPrice))||0,cost:parseFloat((Array.isArray(req.body.itemCost)?req.body.itemCost[i]:req.body.itemCost))||0});
    }
    if (items.length===0) return res.status(400).send('请至少添加一个商品');
    var totalAmount = 0, totalProfit = 0;
    items.forEach(function(it){totalAmount += it.qty * it.unitPrice; totalProfit += it.qty * (it.unitPrice - it.cost)});
    // 重新计算库存差异：先恢复旧库存，再扣除新库存
    (sale.items||[]).forEach(function(it){
      if (!it.partId) return;
      var part = data.parts.find(function(p){return p.id === it.partId});
      if (part) part.quantity = (part.quantity||0) + (it.qty||0);
    });
    items.forEach(function(it){
      if (!it.partId) return;
      var part = data.parts.find(function(p){return p.id === it.partId});
      if (part) part.quantity = Math.max(0, (part.quantity||0) - it.qty);
    });
    sale.customerName = req.body.customerName||sale.customerName;
    sale.customerPhone = req.body.customerPhone||'';
    sale.items = items;
    sale.totalAmount = totalAmount;
    sale.totalProfit = totalProfit;
    sale.payment = req.body.payment||'现金';
    sale.notes = req.body.notes||'';
    sale.updatedAt = new Date().toISOString();
    savePartial(data, ['sales','parts']);
    logAction(req.session.user.name, '编辑销售单', '销售单号:'+(sale.saleNo||''));
    res.redirect('/sale/'+sale.id);
  } catch(e) {
    log.error('编辑销售单失败', e.message);
    res.status(500).send('编辑失败: '+e.message);
  }
});

// ========== 销售单删除（移至回收站） ==========
app.get('/sale/:id/delete', requirePerm('sale:*'), function(req, res) {
  try {
    const data = readData();
    const sale = (data.sales||[]).find(function(s){ return s.id === req.params.id; });
    if (!sale) return res.redirect('/sales');
    moveToTrash('sale', sale, req.session.user, '销售单号:'+(sale.saleNo||''));
    data.sales = (data.sales||[]).filter(function(s){ return s.id !== req.params.id; });
    saveData(data);
    logAction(req.session.user.name, '删除销售单', '销售单号:'+(sale.saleNo||'')+' 客户:'+(sale.customerName||'')+' 金额:¥'+(sale.totalAmount||0).toFixed(2));
    res.redirect('/sales');
  } catch(e) {
    log.error('删除销售单失败', e.message);
    res.redirect('/sales?msg=' + encodeURIComponent('删除失败: ' + e.message));
  }
});

}; // module.exports
