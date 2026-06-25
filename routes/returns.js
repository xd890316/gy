// 销售退货管理模块
// 权限: sale:view(查看) | sale:create(新建) | return:edit(编辑/删除，限管理员/店长/副店长)
module.exports = function(app, H) {

const { requirePerm, readData, saveData, logAction, html } = H;

// ========== 权限辅助：是否有退货编辑权限 ==========
// 管理员 admin + 店长 shop_manager + 副店长 deputy_manager
function canEditReturn(user) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return ['shop_manager', 'deputy_manager'].includes(user.position);
}

// ========== 打印小票样式（内联，供所有打印页面复用）==========
function printTicketStyle() {
  return `<style>
@media print {
  body * { visibility: hidden !important; }
  #ticket, #ticket * { visibility: visible !important; }
  #ticket { position: fixed !important; left: 0; top: 0; width: 80mm; }
  .no-print { display: none !important; }
}
#ticket {
  font-family: 'Courier New', monospace;
  font-size: 12px;
  width: 80mm;
  max-width: 80mm;
  margin: 0 auto;
  padding: 8px;
  border: 1px dashed #ccc;
  background: #fff;
  color: #000;
}
#ticket .t-center { text-align: center; }
#ticket .t-right { text-align: right; }
#ticket .t-bold { font-weight: bold; }
#ticket .t-lg { font-size: 15px; }
#ticket .t-sm { font-size: 10px; }
#ticket .t-divider { border-top: 1px dashed #888; margin: 5px 0; }
#ticket .t-row { display: flex; justify-content: space-between; line-height: 1.8; }
#ticket .t-title { font-size: 17px; font-weight: bold; text-align: center; margin: 4px 0; }
</style>`;
}

// ========== 退货列表 ==========
app.get('/returns', requirePerm('sale:view'), function(req, res) {
  const data = readData();
  const returns = data.returns || [];
  const kw = (req.query.keyword||'').trim();
  const page = parseInt(req.query.page) || 1;
  const pageSize = 20;
  let list = returns.slice().reverse();
  if (kw) list = list.filter(function(r){
    return (r.returnNo||'').includes(kw) || (r.saleNo||'').includes(kw) || (r.customerName||'').includes(kw);
  });
  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const paged = list.slice((page-1)*pageSize, page*pageSize);

  const canEdit = canEditReturn(req.session.user);

  var rows = paged.map(function(r) {
    var statusBadge = '';
    if (r.isDamaged) statusBadge += '<span class="inline-block px-2 py-0.5 bg-red-100 text-red-700 rounded text-xs mr-1">有破损</span>';
    if (r.isUsed) statusBadge += '<span class="inline-block px-2 py-0.5 bg-amber-100 text-amber-700 rounded text-xs mr-1">已使用</span>';
    if (!r.isDamaged && !r.isUsed) statusBadge += '<span class="inline-block px-2 py-0.5 bg-green-100 text-green-700 rounded text-xs mr-1">完好</span>';
    var itemsCount = (r.items||[]).length;
    var editBtn = canEdit ? '<a href="/return/'+r.id+'/edit" class="text-amber-600 text-xs hover:underline ml-2">编辑</a>' : '';
    return '<tr class="border-b hover:bg-slate-50">'
      + '<td class="px-4 py-3 font-mono text-xs text-red-600">'+r.returnNo+'</td>'
      + '<td class="px-4 py-3"><span class="text-xs text-slate-500">关联: </span><a href="/sale/'+r.saleId+'" class="text-blue-600 text-xs hover:underline font-mono">'+r.saleNo+'</a><div class="text-sm">'+r.customerName+'<span class="text-xs text-slate-400 ml-1">'+(r.customerPhone||'')+'</span></div></td>'
      + '<td class="px-4 py-3 text-center text-sm">'+itemsCount+'项</td>'
      + '<td class="px-4 py-3 text-right font-medium text-red-600">¥'+(r.returnAmount||0).toFixed(2)+'</td>'
      + '<td class="px-4 py-3 text-xs">'+statusBadge+'</td>'
      + '<td class="px-4 py-3 text-xs text-slate-500 max-w-[160px] truncate" title="'+(r.reason||'')+'">'+(r.reason||'-')+'</td>'
      + '<td class="px-4 py-3 text-xs text-slate-500">'+new Date(r.createdAt).toLocaleDateString('zh-CN')+'</td>'
      + '<td class="px-4 py-3 text-xs"><a href="/return/'+r.id+'" class="text-blue-600 hover:underline">查看</a>'
      + '<a href="/return/'+r.id+'/print" target="_blank" class="text-green-600 text-xs hover:underline ml-2">打印</a>'
      + editBtn + '</td></tr>';
  }).join('') || '<tr><td colspan="8" class="px-4 py-12 text-center text-slate-400">暂无退货记录</td></tr>';

  // 分页组件
  var pagerHtml = '';
  if (totalPages > 1) {
    pagerHtml = '<div class="flex items-center justify-between px-4 py-3 border-t text-sm">';
    pagerHtml += '<span class="text-slate-500 text-xs">共 '+total+' 条，第 '+page+'/'+totalPages+' 页</span>';
    pagerHtml += '<div class="flex gap-1">';
    if (page > 1) pagerHtml += '<a href="/returns?page='+(page-1)+(kw?'&keyword='+encodeURIComponent(kw):'')+'" class="px-3 py-1.5 border rounded text-xs hover:bg-slate-50">上一页</a>';
    if (page < totalPages) pagerHtml += '<a href="/returns?page='+(page+1)+(kw?'&keyword='+encodeURIComponent(kw):'')+'" class="px-3 py-1.5 border rounded text-xs hover:bg-slate-50">下一页</a>';
    pagerHtml += '</div></div>';
  }

  var searchBar = '<form method="GET" action="/returns" class="flex gap-2 mb-6">'
    + '<input type="text" name="keyword" value="'+(kw||'')+'" placeholder="搜索退货单号/销售单号/客户名..." class="border rounded-lg px-3 py-2 text-sm flex-1 max-w-sm">'
    + '<button type="submit" class="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm">搜索</button>'
    + (kw ? '<a href="/returns" class="px-4 py-2 bg-slate-100 text-slate-500 rounded-lg text-sm">清除</a>' : '')
    + '</form>';

  var body = '<div class="max-w-7xl mx-auto">'
    + '<div class="flex justify-between items-center mb-6">'
    + '<div><h1 class="text-2xl font-bold">销售退货</h1><p class="text-sm text-slate-500 mt-1">退货记录与库存自动回增管理</p></div>'
    + '<div class="flex gap-2">'
    + '<a href="/return/create" class="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-sm">+ 新建退货</a>'
    + '<a href="/sales" class="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm">销售列表</a>'
    + '</div></div>'
    + searchBar
    + '<div class="bg-white rounded-xl border overflow-x-auto">'
    + '<table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50">'
    + '<th class="px-4 py-3">退货单号</th>'
    + '<th class="px-4 py-3">关联销售单 / 客户</th>'
    + '<th class="px-4 py-3 text-center">商品</th>'
    + '<th class="px-4 py-3 text-right">退货金额</th>'
    + '<th class="px-4 py-3">货品状态</th>'
    + '<th class="px-4 py-3">退货原因</th>'
    + '<th class="px-4 py-3">日期</th>'
    + '<th class="px-4 py-3">操作</th>'
    + '</tr></thead><tbody>'+rows+'</tbody></table>'
    + pagerHtml + '</div></div>';

  res.send(html('退货列表', body, req.session.user));
});

// ========== 创建退货页面（必须放在 /return/:id 之前） ==========
app.get('/return/create', requirePerm('sale:create'), function(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const data = readData();
  var sales = (data.sales||[]).slice().reverse();
  var saleOpts = sales.map(function(s){
    var totalQty = (s.items||[]).reduce(function(a,b){return a+(b.qty||0)},0);
    return '<option value="'+s.id+'|'+s.saleNo+'">'+(s.saleNo||'')+' - '+(s.customerName||'')+' ('+totalQty+'件, ¥'+(s.totalAmount||0).toFixed(2)+')</option>';
  }).join('');
  var h = '<div class="max-w-4xl mx-auto"><div class="flex items-center gap-3 mb-6"><a href="/returns" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">新建退货单</h1></div></div>';
  h += '<form method="POST" action="/api/return/create" class="bg-white rounded-xl border p-6 space-y-4">';
  h += '<div><label class="block text-sm font-medium mb-1">关联销售单 <span class="text-red-500">*</span></label><select name="saleId" id="saleSelect" class="w-full border rounded-lg px-3 py-2 text-sm" onchange="loadSaleItems(this.value)"><option value="">-- 选择销售单 --</option>'+saleOpts+'</select></div>';
  h += '<div id="saleItemsSection" class="hidden"><label class="block text-sm font-medium mb-1">退货商品 <span class="text-red-500">*</span></label><div id="saleItemsList" class="space-y-2"></div></div>';
  h += '<div id="returnInfoSection" class="hidden grid grid-cols-2 gap-4"><div><label class="block text-sm font-medium mb-1">退货数量 <span class="text-red-500">*</span></label><input type="number" name="returnQty" id="returnQty" min="1" class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-sm font-medium mb-1">退款金额</label><input type="number" name="returnAmount" id="refundAmount" step="0.01" class="w-full border rounded-lg px-3 py-2 text-sm"></div></div>';
  h += '<div id="detailSection" class="hidden"><div class="grid grid-cols-2 gap-4"><div><label class="block text-sm font-medium mb-1">状态</label><div class="flex gap-3"><label class="flex items-center gap-1 text-sm"><input type="checkbox" name="isDamaged" value="1"> 有破损</label><label class="flex items-center gap-1 text-sm"><input type="checkbox" name="isUsed" value="1"> 已使用</label></div></div><div><label class="block text-sm font-medium mb-1">退货原因</label><input type="text" name="reason" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="如: 质量、错发、客户不满意等"></div></div></div>';
  h += '<div id="submitSection" class="hidden flex gap-2"><button type="submit" class="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium">确认退货</button><a href="/returns" class="px-5 py-2.5 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</a></div>';
  h += '<input type="hidden" name="saleId" id="hiddenSaleId"><input type="hidden" name="saleNo" id="hiddenSaleNo"><input type="hidden" name="customerName" id="hiddenCustName"><input type="hidden" name="customerPhone" id="hiddenCustPhone"></form></div>';
  h += '<script>'+
  'function loadSaleItems(saleId){var sec=document.getElementById("saleItemsSection");var info=document.getElementById("returnInfoSection");var detail=document.getElementById("detailSection");var sub=document.getElementById("submitSection");if(!saleId){sec.classList.add("hidden");info.classList.add("hidden");detail.classList.add("hidden");sub.classList.add("hidden");return}var realId=(saleId||"").split("|")[0];'+
  'var sales='+JSON.stringify(sales.map(function(s){return {id:s.id,saleNo:s.saleNo,customerName:s.customerName,customerPhone:s.customerPhone||"",items:(s.items||[]).map(function(it){return {name:it.name,spec:it.spec||"",unit:it.unit||"个",qty:it.qty||0,unitPrice:it.unitPrice||0}})}}))+';'+
  'var sale=sales.find(function(s){return s.id===realId});if(!sale)return;'+
  'document.getElementById("hiddenSaleId").value=sale.id;document.getElementById("hiddenSaleNo").value=sale.saleNo;document.getElementById("hiddenCustName").value=sale.customerName;document.getElementById("hiddenCustPhone").value=sale.customerPhone;'+
  'sec.classList.remove("hidden");info.classList.remove("hidden");detail.classList.remove("hidden");sub.classList.remove("hidden");'+
  'var list=document.getElementById("saleItemsList");list.innerHTML=sale.items.map(function(it,i){'+
  'return "<label class=\\\"flex items-center gap-2 p-2 border rounded-lg hover:bg-slate-50\\\"><input type=\\\"checkbox\\\" name=\\\"itemIdx\\\" value=\\\""+i+"\\\" onchange=\\\"updateReturnInfo()\\\"><span class=\\\"text-sm\\\">"+it.name+"</span><span class=\\\"text-xs text-slate-400\\\">"+(it.spec||"")+"</span><span class=\\\"text-xs text-slate-500\\\">x"+it.qty+"</span><span class=\\\"text-sm font-medium text-blue-600\\\">¥"+(it.unitPrice*it.qty).toFixed(2)+"</span></label>"'+
  '}).join("");'+
  'document.getElementById("returnQty").value=1;document.getElementById("refundAmount").value=""}'+
  'function updateReturnInfo(){var cbs=document.querySelectorAll("[name=itemIdx]:checked");var totalQty=0,totalAmt=0;var selVal=(document.getElementById("saleSelect").value||"").split("|")[0];cbs.forEach(function(cb){var i=parseInt(cb.value);var sale=sales.find(function(s){return s.id===selVal});if(sale&&sale.items[i]){totalQty+=sale.items[i].qty;totalAmt+=sale.items[i].qty*sale.items[i].unitPrice}});document.getElementById("returnQty").value=totalQty;document.getElementById("refundAmount").value=totalAmt.toFixed(2)}'+
  'document.querySelector("form").onsubmit=function(){var selVal=(document.getElementById("saleSelect").value||"").split("|")[0];var sale=sales.find(function(s){return s.id===selVal});if(!sale){alert("请选择关联销售单");return false}var items=[];var cbs=document.querySelectorAll("[name=itemIdx]:checked");cbs.forEach(function(cb){var i=parseInt(cb.value);if(sale.items[i]){items.push({name:sale.items[i].name,spec:sale.items[i].spec||"",unit:sale.items[i].unit||"个",qty:sale.items[i].qty,unitPrice:sale.items[i].unitPrice})}});if(items.length===0){alert("请至少选择一个退货商品");return false}var inp=document.createElement("input");inp.type="hidden";inp.name="itemsJson";inp.value=JSON.stringify(items);this.appendChild(inp);var amt=parseFloat(document.getElementById("refundAmount").value)||0;if(amt>0)return true;return confirm("退货金额为0，确认提交？")}'+
  '</script>';
  res.send(html('新建退货', h, req.session.user));
});

// ========== 退货详情 ==========
app.get('/return/:id', requirePerm('sale:view'), function(req, res) {
  const data = readData();
  var ret = (data.returns||[]).find(function(r){return r.id === req.params.id});
  if (!ret) return res.send(html('错误', '<div class="text-center py-12"><h2>退货单不存在</h2><a href="/returns" class="text-blue-600 mt-4 inline-block">返回列表</a></div>', req.session.user));

  const canEdit = canEditReturn(req.session.user);

  var statusTags = [];
  if (ret.isDamaged) statusTags.push('<span class="inline-block px-3 py-1 bg-red-100 text-red-700 rounded-lg text-sm font-medium">有破损</span>');
  else statusTags.push('<span class="inline-block px-3 py-1 bg-green-100 text-green-700 rounded-lg text-sm font-medium">无破损</span>');
  if (ret.isUsed) statusTags.push('<span class="inline-block px-3 py-1 bg-amber-100 text-amber-700 rounded-lg text-sm font-medium">已使用</span>');
  else statusTags.push('<span class="inline-block px-3 py-1 bg-blue-100 text-blue-700 rounded-lg text-sm font-medium">未使用</span>');

  var itemsHtml = (ret.items||[]).map(function(it,i){
    return '<tr>'
      + '<td class="px-4 py-3 text-xs text-slate-400 text-center">'+(i+1)+'</td>'
      + '<td class="px-4 py-3">'+it.name+'</td>'
      + '<td class="px-4 py-3 text-xs text-slate-500">'+(it.spec||'-')+'</td>'
      + '<td class="px-4 py-3 text-center">'+it.unit+'</td>'
      + '<td class="px-4 py-3 text-center">'+it.qty+'</td>'
      + '<td class="px-4 py-3 text-right">¥'+(it.unitPrice||0).toFixed(2)+'</td>'
      + '<td class="px-4 py-3 text-right font-medium">¥'+((it.qty||0)*(it.unitPrice||0)).toFixed(2)+'</td>'
      + '</tr>';
  }).join('');

  // 操作日志部分
  var logsHtml = '';
  if (ret.logs && ret.logs.length > 0) {
    logsHtml = '<div class="bg-white rounded-xl border overflow-hidden mb-6">'
      + '<div class="px-5 py-3 border-b bg-slate-50 font-semibold text-sm flex items-center gap-2">'
      + '<span class="w-2 h-2 rounded-full bg-slate-400"></span>操作日志</div>'
      + '<div class="divide-y">';
    ret.logs.slice().reverse().forEach(function(log) {
      logsHtml += '<div class="px-5 py-3 flex items-start gap-3 text-sm">'
        + '<span class="text-xs text-slate-400 w-32 shrink-0">'+new Date(log.time).toLocaleString('zh-CN')+'</span>'
        + '<span class="font-medium text-slate-700">'+log.user+'</span>'
        + '<span class="px-2 py-0.5 bg-blue-50 text-blue-600 text-xs rounded">'+log.action+'</span>'
        + '<span class="text-slate-500 text-xs">'+log.detail+'</span>'
        + '</div>';
    });
    logsHtml += '</div></div>';
  }

  var editBtns = canEdit
    ? '<div class="flex gap-2">'
      + '<a href="/return/'+ret.id+'/edit" class="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-white rounded-lg text-sm">编辑退货单</a>'
      + '<button onclick="confirmDelete()" class="px-4 py-2 bg-red-100 text-red-700 hover:bg-red-200 rounded-lg text-sm">删除</button>'
      + '</div>'
    : '';

  var deleteScript = canEdit ? `<script>
function confirmDelete(){
  if(!confirm('确认删除退货单 ${ret.returnNo}？\\n\\n注意：库存回增不会撤销，请手动调整库存。')) return;
  if(!confirm('再次确认：此操作不可恢复！')) return;
  fetch('/api/return/${ret.id}/delete',{method:'POST'})
    .then(r=>r.json())
    .then(d=>{if(d.ok){location.href='/returns'}else{alert(d.msg||'删除失败')}})
    .catch(()=>alert('请求失败'));
}
</script>` : '';

  var body = '<div class="max-w-5xl mx-auto">'
    + '<div class="flex items-center justify-between mb-6">'
    + '<div class="flex items-center gap-3"><a href="/returns" class="text-slate-400 hover:text-slate-600">&larr;</a>'
    + '<div><h1 class="text-2xl font-bold">退货单 '+ret.returnNo+'</h1>'
    + '<p class="text-sm text-slate-500">'+new Date(ret.createdAt).toLocaleString('zh-CN')+' · '+ret.createdBy+'</p></div></div>'
    + '<div class="flex gap-2">'
    + '<a href="/return/'+ret.id+'/print" target="_blank" class="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm">🖨 打印小票</a>'
    + editBtns
    + '</div></div>'
    + '<div class="grid grid-cols-3 gap-6 mb-6">'
    + '<div class="bg-white rounded-xl border p-5"><h3 class="text-sm font-semibold mb-3">客户信息</h3><div class="text-sm space-y-2"><div><span class="text-slate-500">姓名:</span> '+ret.customerName+'</div><div><span class="text-slate-500">电话:</span> '+(ret.customerPhone||'-')+'</div></div></div>'
    + '<div class="bg-white rounded-xl border p-5"><h3 class="text-sm font-semibold mb-3">退货信息</h3><div class="text-sm space-y-2"><div><span class="text-slate-500">退货金额:</span> <span class="text-xl font-bold text-red-600">¥'+(ret.returnAmount||0).toFixed(2)+'</span></div><div><span class="text-slate-500">退货原因:</span> '+ret.reason+'</div><div class="flex gap-2 mt-2">'+statusTags.join('')+'</div></div></div>'
    + '<div class="bg-white rounded-xl border p-5"><h3 class="text-sm font-semibold mb-3">关联信息</h3><div class="text-sm space-y-2"><div><span class="text-slate-500">关联销售单:</span> <a href="/sale/'+ret.saleId+'" class="text-blue-600 hover:underline font-mono text-xs">'+ret.saleNo+'</a></div>'+(ret.notes?'<div><span class="text-slate-500">备注:</span> '+ret.notes+'</div>':'')+'</div></div>'
    + '</div>'
    + '<div class="bg-white rounded-xl border overflow-hidden mb-6">'
    + '<div class="px-5 py-3 border-b bg-slate-50 font-semibold text-sm">退回商品清单</div>'
    + '<table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50">'
    + '<th class="px-4 py-2 text-xs">#</th><th class="px-4 py-2 text-xs">商品</th><th class="px-4 py-2 text-xs">规格</th>'
    + '<th class="px-4 py-2 text-xs text-center">单位</th><th class="px-4 py-2 text-xs text-center">数量</th>'
    + '<th class="px-4 py-2 text-xs text-right">单价</th><th class="px-4 py-2 text-xs text-right">小计</th>'
    + '</tr></thead><tbody>'+itemsHtml+'</tbody>'
    + '<tfoot><tr class="border-t bg-slate-50"><td colspan="6" class="px-4 py-3 text-right text-sm font-medium text-slate-600">退货金额合计</td>'
    + '<td class="px-4 py-3 text-right text-lg font-bold text-red-600">¥'+(ret.returnAmount||0).toFixed(2)+'</td></tr></tfoot>'
    + '</table></div>'
    + logsHtml
    + deleteScript + '</div>';

  res.send(html('退货单 '+ret.returnNo, body, req.session.user));
});

// ========== 小票打印页 ==========
app.get('/return/:id/print', requirePerm('sale:view'), function(req, res) {
  const data = readData();
  var ret = (data.returns||[]).find(function(r){return r.id === req.params.id});
  if (!ret) return res.status(404).send('退货单不存在');

  var shop = data.settings || {};
  var shopName = shop.shopName || shop.storeName || '维修店';
  var shopPhone = shop.phone || shop.shopPhone || '';
  var shopAddr = shop.address || shop.shopAddress || '';

  var itemRows = (ret.items||[]).map(function(it){
    return '<div class="t-row"><span>'+(it.name)+(it.spec?' ('+it.spec+')':'')+'</span><span>x'+it.qty+'</span></div>'
      + '<div class="t-row t-sm"><span style="padding-left:8px">¥'+it.unitPrice.toFixed(2)+'/'+it.unit+'</span><span>¥'+((it.qty||0)*(it.unitPrice||0)).toFixed(2)+'</span></div>';
  }).join('');

  var isDamagedText = ret.isDamaged ? '有破损' : '无破损';
  var isUsedText = ret.isUsed ? '已使用' : '未使用';

  var ticketHtml = printTicketStyle()
    + '<div id="ticket">'
    + '<div class="t-title">'+shopName+'</div>'
    + (shopPhone ? '<div class="t-center t-sm">电话: '+shopPhone+'</div>' : '')
    + (shopAddr ? '<div class="t-center t-sm">地址: '+shopAddr+'</div>' : '')
    + '<div class="t-divider"></div>'
    + '<div class="t-center t-bold t-lg">退 货 单</div>'
    + '<div class="t-center t-sm">'+new Date(ret.createdAt).toLocaleString('zh-CN')+'</div>'
    + '<div class="t-divider"></div>'
    + '<div class="t-row"><span>退货单号:</span><span class="t-bold">'+ret.returnNo+'</span></div>'
    + '<div class="t-row"><span>关联销售单:</span><span>'+ret.saleNo+'</span></div>'
    + '<div class="t-row"><span>客户姓名:</span><span>'+ret.customerName+'</span></div>'
    + (ret.customerPhone ? '<div class="t-row"><span>客户电话:</span><span>'+ret.customerPhone+'</span></div>' : '')
    + '<div class="t-divider"></div>'
    + '<div class="t-bold" style="margin-bottom:3px">退回商品:</div>'
    + itemRows
    + '<div class="t-divider"></div>'
    + '<div class="t-row t-bold"><span>退货金额:</span><span>¥'+ret.returnAmount.toFixed(2)+'</span></div>'
    + '<div class="t-row t-sm"><span>货品状态:</span><span>'+isDamagedText+' · '+isUsedText+'</span></div>'
    + '<div class="t-row t-sm"><span>退货原因:</span><span>'+ret.reason+'</span></div>'
    + (ret.notes ? '<div class="t-row t-sm"><span>备注:</span><span>'+ret.notes+'</span></div>' : '')
    + '<div class="t-divider"></div>'
    + '<div class="t-row t-sm"><span>经办人:</span><span>'+ret.createdBy+'</span></div>'
    + '<div class="t-center t-sm" style="margin-top:6px">感谢您的惠顾</div>'
    + '</div>'
    + '<div class="no-print" style="text-align:center;margin-top:16px">'
    + '<button onclick="window.print()" style="padding:8px 24px;background:#16a34a;color:white;border:none;border-radius:6px;cursor:pointer;font-size:14px">🖨 打印小票</button>'
    + '&nbsp;&nbsp;<button onclick="window.close()" style="padding:8px 16px;background:#e2e8f0;color:#475569;border:none;border-radius:6px;cursor:pointer;font-size:14px">关闭</button>'
    + '</div>'
    + '<script>window.onload=function(){window.print()}</script>';

  // 记录打印日志
  logAction(req.session.user.name, '打印退货小票', '退货单 ' + ret.returnNo + ' 客户: ' + ret.customerName);
  // 记录到退货单日志
  const fullData = readData();
  var retRec = (fullData.returns||[]).find(function(r){return r.id===ret.id});
  if (retRec) {
    retRec.logs = retRec.logs || [];
    retRec.logs.push({ time: new Date().toISOString(), user: req.session.user.name, action: '打印小票', detail: '' });
    saveData(fullData);
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>退货小票 '+ret.returnNo+'</title>'
    + ticketHtml + '</head><body style="background:#f1f5f9;padding:20px">'
    + ticketHtml.replace('<script>window.onload=function(){window.print()}</script>','')
    + '<script>window.onload=function(){setTimeout(()=>window.print(),300)}</script>'
    + '</body></html>');
});

// ========== 新建退货页面 ==========
// ========== 创建退货 API（页面路由已在前面定义，此处为占位） ==========
// ========== 创建退货 API ==========
app.post('/api/return/create', requirePerm('sale:create'), function(req, res) {
  try {
    const data = readData();
    var items = [];
    try { items = JSON.parse(req.body.itemsJson || '[]'); } catch(e) {}
    if (items.length === 0) return res.status(400).send('请至少添加一个退货商品');

    var returnAmount = parseFloat(req.body.returnAmount) || 0;
    if (returnAmount <= 0) return res.status(400).send('退货金额必须大于0');

    var isDamaged = req.body.isDamaged === '1';
    var isUsed = req.body.isUsed === '1';

    // 生成退货单号
    var no = 'RT' + new Date().toISOString().slice(0,10).replace(/-/g,'') + String(Math.floor(Math.random()*999)+1).toString().padStart(3,'0');

    // 自动回增库存
    var restockLog = [];
    items.forEach(function(it){
      if (!it.partId) return;
      var part = (data.parts||[]).find(function(p){return p.id === it.partId});
      if (part) {
        var oldQty = part.quantity || 0;
        part.quantity = oldQty + (it.qty || 0);
        restockLog.push({name: it.name, partId: it.partId, qty: it.qty, oldQty: oldQty, newQty: part.quantity});
      }
    });

    // 保存退货记录
    data.returns = data.returns || [];
    var newReturn = {
      id: Date.now().toString(),
      returnNo: no,
      saleId: req.body.saleId || '',
      saleNo: req.body.saleNo || '',
      customerName: req.body.customerName || '',
      customerPhone: req.body.customerPhone || '',
      reason: req.body.reason || '',
      returnAmount: returnAmount,
      isDamaged: isDamaged,
      isUsed: isUsed,
      items: items,
      notes: req.body.notes || '',
      createdAt: new Date().toISOString(),
      createdBy: req.session.user.name,
      logs: []
    };

    // 写入创建日志
    newReturn.logs.push({
      time: new Date().toISOString(),
      user: req.session.user.name,
      action: '创建退货单',
      detail: '退货金额 ¥'+returnAmount.toFixed(2)+' 原因: '+req.body.reason
    });
    if (restockLog.length > 0) {
      newReturn.logs.push({
        time: new Date().toISOString(),
        user: '系统',
        action: '库存回增',
        detail: restockLog.map(function(r){return r.name+' +'+r.qty+'('+r.oldQty+'→'+r.newQty+')'}).join('，')
      });
    }

    data.returns.push(newReturn);
    saveData(data);

    // 全局操作日志
    var logMsg = '退货单 '+no+' 金额 ¥'+returnAmount.toFixed(2)+' 关联: '+(req.body.saleNo||'');
    if (restockLog.length > 0) {
      logMsg += ' | 回增库存: '+restockLog.map(function(r){return r.name+'+'+r.qty}).join(', ');
    }
    logAction(req.session.user.name, '创建退货', logMsg);

    res.redirect('/return/'+newReturn.id);
  } catch(e) {
    log.error('[退货错误]', e);
    res.status(500).send('创建退货失败: ' + e.message);
  }
});

// ========== 编辑退货页面（仅管理员/店长/副店长）==========
app.get('/return/:id/edit', requirePerm('sale:view'), function(req, res) {
  if (!canEditReturn(req.session.user)) {
    return res.status(403).send(html('无权限', '<div class="max-w-xl mx-auto text-center py-16"><div class="text-6xl mb-4">🔒</div><h2 class="text-xl font-bold mb-2">权限不足</h2><p class="text-slate-500 mb-6">编辑退货单需要<span class="font-medium text-amber-600">管理员、店长或副店长</span>权限</p><a href="/returns" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">返回列表</a></div>', req.session.user));
  }

  const data = readData();
  var ret = (data.returns||[]).find(function(r){return r.id === req.params.id});
  if (!ret) return res.send(html('错误', '<div class="text-center py-12"><h2>退货单不存在</h2><a href="/returns" class="text-blue-600 mt-4 inline-block">返回</a></div>', req.session.user));

  var reasonOpts = ['质量问题','客户不满意','发错货','价格争议','商品不符','重复购买','其他'].map(function(r){
    return '<option value="'+r+'"'+(r===ret.reason?' selected':'')+'>'+r+'</option>';
  }).join('');

  var itemsHtmlEdit = (ret.items||[]).map(function(it,i){
    return '<tr class="border-b">'
      + '<td class="px-3 py-2 text-xs text-slate-400 text-center">'+(i+1)+'</td>'
      + '<td class="px-3 py-2 text-sm">'+it.name+(it.spec?' <span class="text-xs text-slate-400">('+it.spec+')</span>':'')+'</td>'
      + '<td class="px-3 py-2 text-center"><input type="number" name="item_qty_'+i+'" value="'+it.qty+'" min="0" class="w-16 border rounded px-1.5 py-1 text-sm text-center"></td>'
      + '<td class="px-3 py-2 text-right"><input type="number" name="item_price_'+i+'" value="'+it.unitPrice.toFixed(2)+'" min="0" step="0.01" class="w-20 border rounded px-1.5 py-1 text-sm text-right"></td>'
      + '<input type="hidden" name="item_partId_'+i+'" value="'+(it.partId||'')+'">'
      + '<input type="hidden" name="item_name_'+i+'" value="'+it.name.replace(/"/g,'&quot;')+'">'
      + '<input type="hidden" name="item_spec_'+i+'" value="'+(it.spec||'').replace(/"/g,'&quot;')+'">'
      + '<input type="hidden" name="item_unit_'+i+'" value="'+(it.unit||'个')+'">'
      + '</tr>';
  }).join('');

  var body = '<div class="max-w-4xl mx-auto">'
    + '<div class="flex items-center gap-3 mb-6">'
    + '<a href="/return/'+ret.id+'" class="text-slate-400 hover:text-slate-600">&larr;</a>'
    + '<div><h1 class="text-2xl font-bold">编辑退货单</h1>'
    + '<p class="text-sm text-slate-500 mt-1">'+ret.returnNo+' · 修改将记录在操作日志中</p></div>'
    + '<span class="ml-auto px-3 py-1 bg-amber-100 text-amber-700 rounded text-xs font-medium">仅管理员/店长/副店长可编辑</span>'
    + '</div>'
    + '<form method="POST" action="/api/return/'+ret.id+'/edit" class="bg-white rounded-xl border p-6 space-y-5">'
    + '<input type="hidden" name="itemCount" value="'+(ret.items||[]).length+'">'
    // 客户信息（只读展示）
    + '<div class="p-4 bg-slate-50 rounded-lg border text-sm">'
    + '<div class="font-medium mb-2 text-slate-600">基本信息（只读）</div>'
    + '<div class="grid grid-cols-3 gap-4">'
    + '<div><span class="text-slate-500">退货单号: </span><span class="font-mono text-red-600">'+ret.returnNo+'</span></div>'
    + '<div><span class="text-slate-500">客户: </span>'+ret.customerName+'</div>'
    + '<div><span class="text-slate-500">关联单: </span><span class="font-mono text-xs">'+ret.saleNo+'</span></div>'
    + '</div></div>'
    // 可编辑字段
    + '<div class="grid grid-cols-2 gap-4">'
    + '<div><label class="block text-sm font-medium mb-1">退货原因 *</label>'
    + '<select name="reason" required class="w-full border rounded-lg px-3 py-2 text-sm"><option value="">请选择</option>'+reasonOpts+'</select></div>'
    + '<div><label class="block text-sm font-medium mb-1">退货金额 *</label>'
    + '<div class="relative"><span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">¥</span>'
    + '<input type="number" name="returnAmount" value="'+ret.returnAmount.toFixed(2)+'" required step="0.01" min="0" class="w-full border rounded-lg pl-7 pr-3 py-2 text-sm text-right"></div></div>'
    + '</div>'
    // 商品列表（可改数量和单价）
    + '<div><label class="block text-sm font-medium mb-2">退回商品 <span class="text-xs text-slate-400">（可修改数量和单价）</span></label>'
    + '<table class="w-full text-sm border rounded-lg"><thead><tr class="bg-slate-50 text-xs text-slate-500">'
    + '<th class="px-3 py-2 text-center w-10">#</th><th class="px-3 py-2 text-left">商品</th>'
    + '<th class="px-3 py-2 text-center w-24">数量</th><th class="px-3 py-2 text-right w-28">单价 (¥)</th>'
    + '</tr></thead><tbody>'+itemsHtmlEdit+'</tbody></table></div>'
    // 货品状态
    + '<div class="grid grid-cols-2 gap-4">'
    + '<div><label class="block text-sm font-medium mb-2">货品状态</label><div class="flex gap-6">'
    + '<label class="flex items-center gap-2 cursor-pointer"><input type="radio" name="isDamaged" value="0"'+(ret.isDamaged?'':' checked')+'><span class="text-sm">无破损</span></label>'
    + '<label class="flex items-center gap-2 cursor-pointer"><input type="radio" name="isDamaged" value="1"'+(ret.isDamaged?' checked':'')+'><span class="text-sm">有破损</span></label>'
    + '</div></div>'
    + '<div><label class="block text-sm font-medium mb-2">使用情况</label><div class="flex gap-6">'
    + '<label class="flex items-center gap-2 cursor-pointer"><input type="radio" name="isUsed" value="0"'+(ret.isUsed?'':' checked')+'><span class="text-sm">未使用</span></label>'
    + '<label class="flex items-center gap-2 cursor-pointer"><input type="radio" name="isUsed" value="1"'+(ret.isUsed?' checked':'')+'><span class="text-sm">已使用</span></label>'
    + '</div></div>'
    + '</div>'
    // 备注
    + '<div><label class="block text-sm font-medium mb-1">备注</label>'
    + '<textarea name="notes" rows="2" class="w-full border rounded-lg px-3 py-2 text-sm">'+ret.notes+'</textarea></div>'
    // 修改原因（记录日志用）
    + '<div class="p-4 bg-amber-50 border border-amber-200 rounded-lg">'
    + '<label class="block text-sm font-medium mb-1 text-amber-700">修改原因 <span class="text-xs text-slate-400">（将记录在日志中）</span></label>'
    + '<input type="text" name="editReason" required placeholder="请说明修改原因，例如：录入错误、金额调整..." class="w-full border border-amber-300 rounded-lg px-3 py-2 text-sm">'
    + '</div>'
    + '<div class="border-t pt-4 flex gap-2">'
    + '<button type="submit" class="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-white rounded-lg text-sm font-medium">保存修改</button>'
    + '<a href="/return/'+ret.id+'" class="px-5 py-2.5 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</a>'
    + '</div></form></div>';

  res.send(html('编辑退货单 '+ret.returnNo, body, req.session.user));
});

// ========== 编辑退货 API（仅管理员/店长/副店长）==========
app.post('/api/return/:id/edit', requirePerm('sale:view'), function(req, res) {
  if (!canEditReturn(req.session.user)) {
    return res.status(403).json({ ok: false, msg: '权限不足：编辑退货单需要管理员/店长/副店长权限' });
  }
  try {
    const data = readData();
    var ret = (data.returns||[]).find(function(r){return r.id === req.params.id});
    if (!ret) return res.status(404).json({ ok: false, msg: '退货单不存在' });

    var editReason = (req.body.editReason || '').trim();
    if (!editReason) return res.status(400).send('请填写修改原因');

    // 记录旧值
    var oldAmount = ret.returnAmount;
    var oldReason = ret.reason;
    var changes = [];

    // 更新基本字段
    var newAmount = parseFloat(req.body.returnAmount) || 0;
    if (newAmount <= 0) return res.status(400).send('退货金额必须大于0');
    if (newAmount !== oldAmount) changes.push('金额: ¥'+oldAmount.toFixed(2)+' → ¥'+newAmount.toFixed(2));
    ret.returnAmount = newAmount;

    if (req.body.reason && req.body.reason !== oldReason) {
      changes.push('原因: '+oldReason+' → '+req.body.reason);
      ret.reason = req.body.reason;
    }
    var newDamaged = req.body.isDamaged === '1';
    if (newDamaged !== ret.isDamaged) {
      changes.push('破损状态: '+(ret.isDamaged?'有破损':'无破损')+' → '+(newDamaged?'有破损':'无破损'));
      ret.isDamaged = newDamaged;
    }
    var newUsed = req.body.isUsed === '1';
    if (newUsed !== ret.isUsed) {
      changes.push('使用状态: '+(ret.isUsed?'已使用':'未使用')+' → '+(newUsed?'已使用':'未使用'));
      ret.isUsed = newUsed;
    }
    ret.notes = req.body.notes || '';

    // 更新商品列表
    var itemCount = parseInt(req.body.itemCount) || 0;
    var updatedItems = [];
    for (var i = 0; i < itemCount; i++) {
      var oldItem = ret.items[i];
      if (!oldItem) continue;
      var newQty = parseInt(req.body['item_qty_'+i]) || 0;
      var newPrice = parseFloat(req.body['item_price_'+i]) || 0;
      if (newQty !== oldItem.qty) changes.push(oldItem.name+' 数量: '+oldItem.qty+' → '+newQty);
      if (Math.abs(newPrice - oldItem.unitPrice) > 0.001) changes.push(oldItem.name+' 单价: ¥'+oldItem.unitPrice.toFixed(2)+' → ¥'+newPrice.toFixed(2));
      updatedItems.push(Object.assign({}, oldItem, { qty: newQty, unitPrice: newPrice }));
    }
    ret.items = updatedItems;

    // 写入操作日志
    ret.logs = ret.logs || [];
    ret.logs.push({
      time: new Date().toISOString(),
      user: req.session.user.name,
      action: '编辑退货单',
      detail: '修改原因: '+editReason + (changes.length > 0 ? ' | 变更: '+changes.join('，') : ' | 无字段变化')
    });

    ret.updatedAt = new Date().toISOString();
    ret.updatedBy = req.session.user.name;

    saveData(data);

    // 全局日志
    logAction(req.session.user.name, '编辑退货单',
      '退货单 '+ret.returnNo+' | 原因: '+editReason+(changes.length>0?' | 变更: '+changes.join('，'):''));

    res.redirect('/return/'+ret.id);
  } catch(e) {
    log.error('[编辑退货错误]', e);
    res.status(500).send('编辑失败: ' + e.message);
  }
});

// ========== 删除退货 API（仅管理员/店长/副店长）==========
app.post('/api/return/:id/delete', requirePerm('sale:view'), function(req, res) {
  if (!canEditReturn(req.session.user)) {
    return res.status(403).json({ ok: false, msg: '权限不足：删除退货单需要管理员/店长/副店长权限' });
  }
  try {
    const data = readData();
    var idx = (data.returns||[]).findIndex(function(r){return r.id === req.params.id});
    if (idx === -1) return res.json({ ok: false, msg: '退货单不存在' });

    var ret = data.returns[idx];
    // 软删除：移入 trash
    data.trash = data.trash || [];
    data.trash.push(Object.assign({}, ret, {
      _deletedAt: new Date().toISOString(),
      _deletedBy: req.session.user.name,
      _type: 'return'
    }));
    data.returns.splice(idx, 1);
    saveData(data);

    logAction(req.session.user.name, '删除退货单',
      '退货单 '+ret.returnNo+' 客户: '+ret.customerName+' 金额: ¥'+ret.returnAmount.toFixed(2));

    res.json({ ok: true });
  } catch(e) {
    log.error('[删除退货错误]', e);
    res.json({ ok: false, msg: e.message });
  }
});

}; // end module.exports
