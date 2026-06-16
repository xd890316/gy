const fs = require('fs');
let c = fs.readFileSync('D:/web/app.js', 'utf8');

// 1. Replace textarea with structured items in the delivery detail page inline edit form
var old1 = '<div style="grid-column:1/-1"><label class="block text-xs text-slate-500 mb-1">货物清单（每行一个）</label><textarea name="deliveryItems" rows="3" class="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition" placeholder="例:&#10;台式电脑主机 1台&#10;显示器 1台">${d.items||''}</textarea></div>';
var new1 = '<div style="grid-column:1/-1"><label class="block text-xs text-slate-500 mb-1">货物清单</label><div id="delItemList">${renderItems(d.items||"")}</div><button type="button" onclick="addDelItem()" class="mt-2 text-xs text-blue-600 hover:text-blue-500">+ 添加物品</button><input type="hidden" name="deliveryItems" id="deliveryItemsInput" value="${(d.items||'').replace(/"/g,'&quot;')}"></div>';
c = c.replace(old1, new1);

// 2. Replace the display table in delivery detail page to show price
var old2 = "var itemRows = lines.map(function(line, i){\n      var parts = line.trim().split(/\\s+/);\n      var name = parts[0] || '';\n      var qty = parts.slice(1).join(' ') || '1';\n      return '<tr class=\"border-b border-slate-50 hover:bg-slate-50\"><td class=\"px-4 py-3 text-xs text-slate-400 w-10 text-center\">'+(i+1)+'</td><td class=\"px-4 py-3 text-sm text-slate-700\">'+name+'</td><td class=\"px-4 py-3 text-sm text-slate-600 text-center\">'+qty+'</td></tr>';\n    }).join('');\n    return '<table class=\"w-full text-sm\"><thead><tr class=\"text-left text-slate-500 bg-slate-50\"><th class=\"px-4 py-2.5 font-medium text-xs w-10 text-center\">#</th><th class=\"px-4 py-2.5 font-medium text-xs\">货物名称</th><th class=\"px-4 py-2.5 font-medium text-xs text-center w-24\">数量</th></tr></thead><tbody>'+itemRows+'</tbody></table>';";
var new2 = "var itemRows = lines.map(function(line, i){\n      var parts = line.split('|');\n      var name = parts[0] || line.trim();\n      var qty = parts[1] || '1';\n      var price = parts[2] || '';\n      return '<tr class=\"border-b border-slate-50 hover:bg-slate-50\"><td class=\"px-4 py-3 text-xs text-slate-400 w-8 text-center\">'+(i+1)+'</td><td class=\"px-4 py-3 text-sm text-slate-700\">'+name+'</td><td class=\"px-4 py-3 text-sm text-slate-600 text-center\">'+qty+'</td><td class=\"px-4 py-3 text-sm text-right text-slate-700\">'+(price?'¥'+parseFloat(price).toFixed(2):'-')+'</td></tr>';\n    }).join('');\n    return '<table class=\"w-full text-sm\"><thead><tr class=\"text-left text-slate-500 bg-slate-50\"><th class=\"px-4 py-2.5 font-medium text-xs w-8 text-center\">#</th><th class=\"px-4 py-2.5 font-medium text-xs\">货物名称</th><th class=\"px-4 py-2.5 font-medium text-xs text-center w-20\">数量</th><th class=\"px-4 py-2.5 font-medium text-xs text-right w-24\">价格</th></tr></thead><tbody>'+itemRows+'</tbody></table>';";
c = c.replace(old2, new2);

// 3. Replace textarea in delivery management page (new delivery form)
var old3 = '<div class="col-span-2"><label class="block text-sm font-medium mb-1">货物清单（每行一个）</label><textarea name="deliveryItems" rows="3" placeholder="台式电脑主机 1台&#10;显示器 1台&#10;键盘鼠标套装 1套" class="w-full border rounded-lg px-3 py-2 text-sm"></textarea></div>';
var new3 = '<div class="col-span-2"><label class="block text-sm font-medium mb-1">货物清单</label><div id="delItemListNew"></div><button type="button" onclick="addDelItemNew()" class="mt-2 text-xs text-blue-600 hover:text-blue-500">+ 添加物品</button><input type="hidden" name="deliveryItems" id="deliveryItemsInputNew" value=""></div>';
c = c.replace(old3, new3);

// 4. Replace textarea in delivery edit page
var old4 = '<div style="grid-column:1/-1"><label class="block text-sm font-medium mb-1">货物清单（每行一个）</label><textarea name="deliveryItems" rows="4" class="w-full border rounded-lg px-3 py-2 text-sm">${d.items||''}</textarea></div>';
var new4 = '<div style="grid-column:1/-1"><label class="block text-sm font-medium mb-1">货物清单</label><div id="delItemListEdit">${renderItems(d.items||"")}</div><button type="button" onclick="addDelItemEdit()" class="mt-2 text-xs text-blue-600 hover:text-blue-500">+ 添加物品</button><input type="hidden" name="deliveryItems" id="deliveryItemsInputEdit" value="${(d.items||'').replace(/"/g,'&quot;')}"></div>';
c = c.replace(old4, new4);

// 5. Replace textarea in repair order detail page delivery section
var old5 = '<div class="col-span-2"><label class="block text-xs text-slate-500 mb-1">货物清单（每行一个）</label><textarea name="deliveryItems" rows="3" placeholder="例:&#10;台式电脑主机 1台&#10;显示器 1台&#10;键盘鼠标套装 1套" class="w-full border rounded px-2 py-1.5 text-sm">${order.delivery?order.delivery.items:''}</textarea></div>';
var new5 = '<div class="col-span-2"><label class="block text-xs text-slate-500 mb-1">货物清单</label><div id="delItemListOrder">${renderItems(order.delivery?order.delivery.items:"")}</div><button type="button" onclick="addDelItemOrder()" class="mt-2 text-xs text-blue-600 hover:text-blue-500">+ 添加物品</button><input type="hidden" name="deliveryItems" id="deliveryItemsInputOrder" value="${(order.delivery?order.delivery.items:'').replace(/"/g,'&quot;')}"></div>';
c = c.replace(old5, new5);

// 6. Add renderItems function and item management JS to the delivery detail page
var scriptTarget = '</script>\n  </div>\n  `;'; // find closing of delivery detail render
var idx = c.indexOf('function completeDelivery(id){');
if (idx > 0) {
  var beforeFunc = c.lastIndexOf('<script>', idx);
  var scriptContent = c.substring(beforeFunc, c.indexOf('</script>', beforeFunc) + 9);
  // Add the item management functions after the existing scripts
  var itemFunctions = `
function renderItems(data){
  if(!data||data.trim()==='')return'<div class="text-xs text-slate-400 py-2">暂无物品，点击下方添加</div>';
  var lines=data.split('\\n').filter(function(l){return l.trim()});
  var html='<div class="space-y-2">';
  lines.forEach(function(line,i){
    var parts=line.split('|');
    var name=parts[0]||'',qty=parts[1]||'1',price=parts[2]||'';
    html+='<div class="flex gap-2 items-center"><input type="text" value="'+name.replace(/"/g,'&quot;')+'" placeholder="物品名称" class="flex-1 border rounded px-2 py-1.5 text-sm" onchange="syncDelItems()"><input type="number" value="'+qty+'" min="1" placeholder="数量" class="w-16 border rounded px-2 py-1.5 text-sm text-center" onchange="syncDelItems()"><input type="number" value="'+price+'" min="0" step="0.01" placeholder="价格" class="w-24 border rounded px-2 py-1.5 text-sm text-right" onchange="syncDelItems()"><button type="button" onclick="this.parentElement.remove();syncDelItems()" class="text-red-400 hover:text-red-600 text-xs px-1">x</button></div>';
  });
  return html+'</div>';
}
function syncDelItems(){
  var items=[];
  document.querySelectorAll('#delItemList > div > div').forEach(function(row){
    var inputs=row.querySelectorAll('input');
    if(inputs.length>=3){
      var name=inputs[0].value.trim();
      if(name) items.push(name+'|'+(inputs[1].value||'1')+'|'+(inputs[2].value||''));
    }
  });
  document.getElementById('deliveryItemsInput').value=items.join('\\n');
}
function addDelItem(){
  var list=document.getElementById('delItemList');
  var firstChild=list.querySelector('div > div');
  if(!firstChild||list.innerHTML.includes('暂无物品')){
    list.innerHTML='<div class="space-y-2"></div>';
  }
  var container=list.querySelector('.space-y-2')||list;
  var div=document.createElement('div');
  div.className='flex gap-2 items-center';
  div.innerHTML='<input type="text" placeholder="物品名称" class="flex-1 border rounded px-2 py-1.5 text-sm" onchange="syncDelItems()"><input type="number" value="1" min="1" placeholder="数量" class="w-16 border rounded px-2 py-1.5 text-sm text-center" onchange="syncDelItems()"><input type="number" value="" min="0" step="0.01" placeholder="价格" class="w-24 border rounded px-2 py-1.5 text-sm text-right" onchange="syncDelItems()"><button type="button" onclick="this.parentElement.remove();syncDelItems()" class="text-red-400 hover:text-red-600 text-xs px-1">x</button>';
  container.appendChild(div);
  syncDelItems();
}`;
  c = c.replace('function completeDelivery(id){', itemFunctions + '\nfunction completeDelivery(id){');
}

// 7. Add item functions for the delivery management page (new form)
// Find the showNewForm/hideNewForm functions area
var newFormIdx = c.indexOf('function showNewForm()');
if (newFormIdx > 0) {
  var newFormScript = `
function renderItemsNew(data){
  if(data&&data.trim())return renderItems(data);
  return '<div class="text-xs text-slate-400 py-2">暂无物品，点击下方添加</div>';
}
function syncDelItemsNew(){
  var items=[];
  document.querySelectorAll('#delItemListNew > div > div').forEach(function(row){
    var inputs=row.querySelectorAll('input');
    if(inputs.length>=3){
      var name=inputs[0].value.trim();
      if(name) items.push(name+'|'+(inputs[1].value||'1')+'|'+(inputs[2].value||''));
    }
  });
  document.getElementById('deliveryItemsInputNew').value=items.join('\\n');
}
function addDelItemNew(){
  var list=document.getElementById('delItemListNew');
  if(!list.querySelector('.space-y-2')){list.innerHTML='<div class="space-y-2"></div>';}
  var container=list.querySelector('.space-y-2')||list;
  var div=document.createElement('div');
  div.className='flex gap-2 items-center';
  div.innerHTML='<input type="text" placeholder="物品名称" class="flex-1 border rounded px-2 py-1.5 text-sm" onchange="syncDelItemsNew()"><input type="number" value="1" min="1" placeholder="数量" class="w-16 border rounded px-2 py-1.5 text-sm text-center" onchange="syncDelItemsNew()"><input type="number" value="" min="0" step="0.01" placeholder="价格" class="w-24 border rounded px-2 py-1.5 text-sm text-right" onchange="syncDelItemsNew()"><button type="button" onclick="this.parentElement.remove();syncDelItemsNew()" class="text-red-400 hover:text-red-600 text-xs px-1">x</button>';
  container.appendChild(div);
  syncDelItemsNew();
}
function syncDelItemsEdit(){
  var items=[];
  document.querySelectorAll('#delItemListEdit > div > div').forEach(function(row){
    var inputs=row.querySelectorAll('input');
    if(inputs.length>=3){
      var name=inputs[0].value.trim();
      if(name) items.push(name+'|'+(inputs[1].value||'1')+'|'+(inputs[2].value||''));
    }
  });
  document.getElementById('deliveryItemsInputEdit').value=items.join('\\n');
}
function addDelItemEdit(){
  var list=document.getElementById('delItemListEdit');
  if(!list.querySelector('.space-y-2')){list.innerHTML='<div class="space-y-2"></div>';}
  var container=list.querySelector('.space-y-2')||list;
  var div=document.createElement('div');
  div.className='flex gap-2 items-center';
  div.innerHTML='<input type="text" placeholder="物品名称" class="flex-1 border rounded px-2 py-1.5 text-sm" onchange="syncDelItemsEdit()"><input type="number" value="1" min="1" placeholder="数量" class="w-16 border rounded px-2 py-1.5 text-sm text-center" onchange="syncDelItemsEdit()"><input type="number" value="" min="0" step="0.01" placeholder="价格" class="w-24 border rounded px-2 py-1.5 text-sm text-right" onchange="syncDelItemsEdit()"><button type="button" onclick="this.parentElement.remove();syncDelItemsEdit()" class="text-red-400 hover:text-red-600 text-xs px-1">x</button>';
  container.appendChild(div);
  syncDelItemsEdit();
}
function syncDelItemsOrder(){
  var items=[];
  document.querySelectorAll('#delItemListOrder > div > div').forEach(function(row){
    var inputs=row.querySelectorAll('input');
    if(inputs.length>=3){
      var name=inputs[0].value.trim();
      if(name) items.push(name+'|'+(inputs[1].value||'1')+'|'+(inputs[2].value||''));
    }
  });
  document.getElementById('deliveryItemsInputOrder').value=items.join('\\n');
}
function addDelItemOrder(){
  var list=document.getElementById('delItemListOrder');
  if(!list.querySelector('.space-y-2')){list.innerHTML='<div class="space-y-2"></div>';}
  var container=list.querySelector('.space-y-2')||list;
  var div=document.createElement('div');
  div.className='flex gap-2 items-center';
  div.innerHTML='<input type="text" placeholder="物品名称" class="flex-1 border rounded px-2 py-1.5 text-sm" onchange="syncDelItemsOrder()"><input type="number" value="1" min="1" placeholder="数量" class="w-16 border rounded px-2 py-1.5 text-sm text-center" onchange="syncDelItemsOrder()"><input type="number" value="" min="0" step="0.01" placeholder="价格" class="w-24 border rounded px-2 py-1.5 text-sm text-right" onchange="syncDelItemsOrder()"><button type="button" onclick="this.parentElement.remove();syncDelItemsOrder()" class="text-red-400 hover:text-red-600 text-xs px-1">x</button>';
  container.appendChild(div);
  syncDelItemsOrder();
}`;
  c = c.substring(0, newFormIdx) + newFormScript + c.substring(newFormIdx);
}

// 8. Update delivery list page items column to show truncated name
c = c.replace(
  "'<td class=\"px-4 py-3\"><div class=\"text-xs\">' + (d.items||'-') + '</div></td>' +",
  "'<td class=\"px-4 py-3\"><div class=\"text-xs\">' + ((d.items||'').split('\\n').map(function(l){var p=l.split('|');return p[0]||l;}).filter(Boolean).join(', ')||'-') + '</div></td>' +"
);

// 9. Update delivery print page to show price
var printPriceOld = "'<tr><td class=\"b\">'+(idx+1)+'</td><td>'+item+'</td><td class=\"c\">1</td><td class=\"c\">-</td></tr>'";
var printPriceNew = "'<tr><td class=\"b\">'+(idx+1)+'</td><td>'+item+'</td><td class=\"c\">1</td><td class=\"c\">-</td><td class=\"c\">-</td></tr>'";
c = c.replace(printPriceOld, printPriceNew);

// Update the second print format (with split by |)
var printLineOld = "var item = line.trim();\n      return '<tr><td class=\"b\">'+(idx+1)+'</td><td>'+item+'</td><td class=\"c\">1</td><td class=\"c\">-</td></tr>';";
var printLineNew = "var item = line.trim();\n      var parts = item.split('|');\n      var name = parts[0] || item;\n      var qty = parts[1] || '1';\n      var price = parts[2] ? '¥'+parseFloat(parts[2]).toFixed(2) : '-';\n      return '<tr><td class=\"b\">'+(idx+1)+'</td><td>'+name+'</td><td class=\"c\">'+qty+'</td><td class=\"c\">'+price+'</td><td class=\"c\">-</td></tr>';";
c = c.replace(printLineOld, printLineNew);

// Update print table header to include price column
c = c.replace(
  '<th style=\"width:15%\">数量</th><th style=\"width:20%\">备注</th>',
  '<th style=\"width:15%\">数量</th><th style=\"width:20%\">价格</th><th style=\"width:20%\">备注</th>'
);

// Also need to update the existing textarea-based items: if the items display in the repair order 
// detail page uses a table, also update it. But the repair order details use a different format.
// Let me find and update the set-delivery form display too.

// Update the set-delivery route to also handle new format (it already stores raw string, so no change needed)

fs.writeFileSync('D:/web/app.js', c, 'utf8');
console.log('All delivery items converted to structured input');
