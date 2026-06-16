// ========== 送货单导出 ==========

// 送货单列表 Excel
app.get('/api/export/deliveries', requireAuth, (req, res) => {
  try {
    const data = readData();
    const rows = (data.deliveries||[]).map(o => ({
      '送货单号': o.orderNo || '',
      '客户姓名': o.customerName || '',
      '联系电话': o.customerPhone || '',
      '送货地址': (o.delivery&&o.delivery.address) || '',
      '送货师傅': (o.delivery&&o.delivery.technician) || '',
      '货物清单': (o.delivery&&o.delivery.items) || '',
      '状态': (o.delivery&&o.delivery.status==='completed'?'已送达':o.delivery&&o.delivery.status==='shipped'?'送货中':'待送货'),
      '创建时间': o.createdAt ? new Date(o.createdAt).toLocaleString('zh-CN') : '',
      '送达时间': (o.delivery&&o.delivery.completedAt) ? new Date(o.delivery.completedAt).toLocaleString('zh-CN') : ''
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '送货单');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const filename = '送货单导出_' + new Date().toISOString().slice(0,10) + '.xlsx';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=' + encodeURIComponent(filename));
    logAction(req.session.user.name, '导出Excel', '导出送货单列表');
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败: '+e.message); }
});

// 送货单列表 PDF
app.get('/api/export/deliveries-pdf', requireAuth, (req, res) => {
  const data = readData(); const s=data.settings||{}; const sn=s.storeName||'维修管理系统'; const now=new Date();
  const dels = (data.deliveries||[]).slice().reverse();
  const sm={pending:'待送货',shipped:'送货中',completed:'已送达'};
  const sc={pending:'#fef3c7',shipped:'#dbeafe',completed:'#dcfce7'};
  const stc={pending:'#92400e',shipped:'#1e40af',completed:'#166534'};
  const rows = dels.map((o,i) => {
    const d=o.delivery||{}; const st=d.status||'pending';
    return '<tr'+(i%2===0?' style="background:#f8fafc"':'')+'><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+(i+1)+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+o.orderNo+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:12px">'+(o.customerName||'-')+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+(o.customerPhone||'')+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+(d.technician||'-')+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+(d.address||'-')+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px;text-align:center"><span style="display:inline-block;padding:1px 6px;border-radius:3px;font-size:10px;background:'+sc[st]+';color:'+stc[st]+'">'+(sm[st]||'待送货')+'</span></td></tr>';
  }).join('');
  res.send('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>送货单列表</title><style>body{font-family:\'PingFang SC\',\'Microsoft YaHei\',sans-serif;padding:30px;color:#333}h1{font-size:18px;margin:0}h2{font-size:14px;color:#666;margin:4px 0 16px}table{width:100%;border-collapse:collapse}thead th{background:#1e293b;color:#fff;padding:7px 8px;font-size:11px;text-align:left;white-space:nowrap}.ft{text-align:center;margin-top:24px;padding-top:12px;border-top:1px dashed #ccc;font-size:10px;color:#999}@media print{body{padding:15px}button,.np{display:none!important}}</style></head><body><div style="text-align:center;margin-bottom:20px"><h1>'+sn+'</h1><h2>送货单列表 · '+now.toLocaleDateString('zh-CN')+' · 共 '+dels.length+' 单</h2></div><table><thead><tr><th style="width:32px">#</th><th>单号</th><th>客户</th><th>电话</th><th>师傅</th><th>地址</th><th style="width:56px">状态</th></tr></thead><tbody>'+rows+'</tbody></table><div class="ft">打印时间: '+now.toLocaleString('zh-CN')+'</div><div class="np" style="text-align:center;margin-top:20px"><button onclick="window.print()" style="padding:8px 32px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer">打印 / 保存PDF</button></div></body></html>');
  logAction(req.session.user.name, '导出PDF', '批量导出送货单列表PDF');
});

// 单个送货单 Excel
app.get('/api/export/delivery/:id/xlsx', requireAuth, (req, res) => {
  try {
    const data = readData();
    const o = (data.deliveries||[]).find(x => x.id === req.params.id) || data.orders.find(x => x.id === req.params.id);
    if (!o) return res.status(404).send('不存在');
    const d = o.delivery||{};
    const rows = [{ '送货单号': o.orderNo||'', '客户姓名': o.customerName||'', '联系电话': o.customerPhone||'', '送货地址': d.address||'', '送货师傅': d.technician||'', '货物清单': d.items||'', '备注': d.note||'', '状态': d.status||'', '创建时间': o.createdAt?new Date(o.createdAt).toLocaleString('zh-CN'):'' }];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '送货单');
    const buf = XLSX.write(wb, { type:'buffer', bookType:'xlsx' });
    const fn = '送货单_'+o.orderNo+'.xlsx';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename='+encodeURIComponent(fn));
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败: '+e.message); }
});

// 单个送货单 PDF
app.get('/api/export/delivery/:id/pdf', requireAuth, (req, res) => {
  const data = readData(); const s=data.settings||{}; const sn=s.storeName||'维修管理系统';
  const o = (data.deliveries||[]).find(x => x.id === req.params.id) || data.orders.find(x => x.id === req.params.id);
  if (!o) return res.status(404).send('不存在');
  const d = o.delivery||{}; const now = new Date();
  const stLabel = {pending:'待送货',shipped:'送货中',completed:'已送达'};
  const itemsHtml = (d.items||'').split('\n').filter(Boolean).map((l,i) => {
    const p = l.split('|'); const name = p[0]||l, qty = p[1]||'1', price = p[2]||'';
    return '<tr><td style="padding:5px 8px;border-bottom:1px solid #eee;text-align:center;font-size:12px">'+(i+1)+'</td><td style="padding:5px 8px;border-bottom:1px solid #eee;font-size:12px">'+name+'</td><td style="padding:5px 8px;border-bottom:1px solid #eee;text-align:center;font-size:12px">'+qty+'</td><td style="padding:5px 8px;border-bottom:1px solid #eee;text-align:right;font-size:12px">'+(price?'¥'+parseFloat(price).toFixed(2):'-')+'</td></tr>';
  }).join('') || '<tr><td colspan="4" style="padding:12px;text-align:center;color:#999;font-size:12px">无明细</td></tr>';
  res.send('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>送货单 '+o.orderNo+'</title><style>body{font-family:\'PingFang SC\',\'Microsoft YaHei\',sans-serif;padding:30px;color:#333;font-size:13px}h1{font-size:20px;text-align:center;margin:0 0 4px}.info{display:flex;justify-content:space-between;margin:16px 0;font-size:12px;line-height:1.8}table{width:100%;border-collapse:collapse;margin:12px 0}thead th{background:#1e293b;color:#fff;padding:6px 8px;font-size:11px;text-align:left}.ft{text-align:center;margin-top:24px;padding-top:12px;border-top:1px dashed #ccc;font-size:10px;color:#999}@media print{body{padding:15px}button,.np{display:none!important}}</style></head><body><div style="text-align:center;margin-bottom:16px"><h1>'+sn+'</h1><p style="font-size:12px;color:#666;margin:4px 0">送货单</p></div><div class="info"><div><b>单号:</b> '+o.orderNo+'<br><b>客户:</b> '+(o.customerName||'')+'<br><b>电话:</b> '+(o.customerPhone||'')+'<br><b>地址:</b> '+(d.address||'-')+'</div><div style="text-align:right"><b>状态:</b> '+(stLabel[d.status]||'待送货')+'<br><b>师傅:</b> '+(d.technician||'-')+'<br><b>创建:</b> '+(o.createdAt?new Date(o.createdAt).toLocaleString('zh-CN'):'-')+'<br><b>完成:</b> '+(d.completedAt?new Date(d.completedAt).toLocaleString('zh-CN'):'-')+'</div></div><table><thead><tr><th style="width:32px;text-align:center">#</th><th>货物名称</th><th style="width:56px;text-align:center">数量</th><th style="width:80px;text-align:right">价格</th></tr></thead><tbody>'+itemsHtml+'</tbody></table>'+(d.note?'<div style="margin-top:10px;padding:8px 12px;background:#f0f4ff;border-radius:4px;font-size:12px"><b>备注:</b> '+d.note+'</div>':'')+'<div class="ft">打印时间: '+now.toLocaleString('zh-CN')+'</div><div class="np" style="text-align:center;margin-top:20px"><button onclick="window.print()" style="padding:8px 32px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer">打印 / 保存PDF</button></div></body></html>');
  logAction(req.session.user.name, '导出PDF', '导出送货单:'+o.orderNo);
});

// ========== 报价单导出 ==========

// 报价单列表 Excel
app.get('/api/export/quotations', requireAuth, (req, res) => {
  try {
    const data = readData();
    const rows = (data.quotations||[]).map(q => {
      const total = (q.items||[]).reduce((s,i) => s+(i.price||0)*(i.qty||1), 0);
      const disc = q.discount?(q.discount.type==='percent'?total*q.discount.value/100:(q.discount.value||0)):0;
      const taxable = total-disc; const tax = taxable*(q.taxRate||0)/100;
      const stLabel = {draft:'草稿',sent:'已发送',confirmed:'已确认',expired:'已过期'};
      return { '报价单号': q.quotationNo||'', '标题': q.title||'', '客户姓名': q.customerName||'', '联系电话': q.customerPhone||'', '项目数': (q.items||[]).length, '小计': total.toFixed(2), '折扣': q.discount?'('+q.discount.value+'%)':'-', '税额': tax.toFixed(2), '合计': (taxable+tax).toFixed(2), '状态': stLabel[q.status]||'草稿', '制单人': q.createdBy||'', '创建时间': q.createdAt?new Date(q.createdAt).toLocaleString('zh-CN'):'' };
    });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '报价单');
    const buf = XLSX.write(wb, { type:'buffer', bookType:'xlsx' });
    const fn = '报价单导出_'+new Date().toISOString().slice(0,10)+'.xlsx';
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename='+encodeURIComponent(fn));
    logAction(req.session.user.name,'导出Excel','导出报价单列表');
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败: '+e.message); }
});

// 报价单列表 PDF
app.get('/api/export/quotations-pdf', requireAuth, (req, res) => {
  const data = readData(); const s=data.settings||{}; const sn=s.storeName||'维修管理系统'; const now=new Date();
  const list = (data.quotations||[]).slice().reverse();
  const stLabel={draft:'草稿',sent:'已发送',confirmed:'已确认',expired:'已过期'};
  const stColor={draft:'#fef3c7',sent:'#dbeafe',confirmed:'#dcfce7',expired:'#fee2e2'};
  const stText={draft:'#92400e',sent:'#1e40af',confirmed:'#166534',expired:'#991b1b'};
  const rows = list.map((q,i) => {
    const sub = (q.items||[]).reduce((s,it) => s+(it.price||0)*(it.qty||1), 0);
    const disc = q.discount?sub*q.discount.value/100:0; const taxable = sub-disc; const tax = taxable*(q.taxRate||0)/100; const total = taxable+tax;
    return '<tr'+(i%2===0?' style="background:#f8fafc"':'')+'><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+(i+1)+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+q.quotationNo+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:12px">'+(q.customerName||'-')+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+(q.title||'-')+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px;text-align:right">¥'+total.toFixed(2)+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px;text-align:center"><span style="display:inline-block;padding:1px 6px;border-radius:3px;font-size:10px;background:'+stColor[q.status]+';color:'+stText[q.status]+'">'+(stLabel[q.status]||'草稿')+'</span></td></tr>';
  }).join('');
  res.send('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>报价单列表</title><style>body{font-family:\'PingFang SC\',\'Microsoft YaHei\',sans-serif;padding:30px;color:#333}h1{font-size:18px;margin:0}h2{font-size:14px;color:#666;margin:4px 0 16px}table{width:100%;border-collapse:collapse}thead th{background:#1e293b;color:#fff;padding:7px 8px;font-size:11px;text-align:left;white-space:nowrap}.ft{text-align:center;margin-top:24px;padding-top:12px;border-top:1px dashed #ccc;font-size:10px;color:#999}@media print{body{padding:15px}button,.np{display:none!important}}</style></head><body><div style="text-align:center;margin-bottom:20px"><h1>'+sn+'</h1><h2>报价单列表 · '+now.toLocaleDateString('zh-CN')+' · 共 '+list.length+' 份</h2></div><table><thead><tr><th style="width:32px">#</th><th>报价单号</th><th>客户</th><th>标题</th><th style="width:88px;text-align:right">金额</th><th style="width:56px">状态</th></tr></thead><tbody>'+rows+'</tbody></table><div class="ft">打印时间: '+now.toLocaleString('zh-CN')+'</div><div class="np" style="text-align:center;margin-top:20px"><button onclick="window.print()" style="padding:8px 32px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer">打印 / 保存PDF</button></div></body></html>');
  logAction(req.session.user.name,'导出PDF','批量导出报价单列表PDF');
});

// 单个报价单 Excel
app.get('/api/export/quotation/:id/xlsx', requireAuth, (req, res) => {
  try {
    const data = readData();
    const q = (data.quotations||[]).find(x => x.id === req.params.id);
    if (!q) return res.status(404).send('不存在');
    const rows = [{ '报价单号': q.quotationNo||'', '标题': q.title||'', '客户': q.customerName||'', '电话': q.customerPhone||'', '地址': q.customerAddress||'', '制单人': q.createdBy||'', '有效期': q.validDays||7+'天', '状态': q.status||'', '备注': q.notes||'', '条款': q.terms||'', '创建时间': q.createdAt?new Date(q.createdAt).toLocaleString('zh-CN'):'' }];
    (q.items||[]).forEach((it,i) => {
      rows.push({ '': '', '项目'+(i+1): it.name, '单位': it.unit||'项', '数量': it.qty, '单价': '¥'+(it.price||0).toFixed(2), '小计': '¥'+((it.price||0)*(it.qty||1)).toFixed(2) });
    });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '报价单');
    const buf = XLSX.write(wb, { type:'buffer', bookType:'xlsx' });
    const fn = '报价单_'+q.quotationNo+'.xlsx';
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename='+encodeURIComponent(fn));
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败: '+e.message); }
});

// 单个报价单 PDF
app.get('/api/export/quotation/:id/pdf', requireAuth, (req, res) => {
  const data = readData();
  const q = (data.quotations||[]).find(x => x.id === req.params.id);
  if (!q) return res.status(404).send('不存在');
  const sub = (q.items||[]).reduce((s,i) => s+(i.price||0)*(i.qty||1), 0);
  const disc = q.discount?sub*q.discount.value/100:0;
  const taxable = sub-disc; const tax = taxable*(q.taxRate||0)/100; const total = Math.max(0, taxable+tax);
  const s=data.settings||{}; const sn=s.storeName||'维修管理系统'; const sp=s.storePhone||''; const sa=s.storeAddress||'';
  const now = new Date();
  const itemRows = (q.items||[]).map((it,i) => '<tr><td style="padding:5px 8px;border-bottom:1px solid #eee;text-align:center;font-size:12px">'+(i+1)+'</td><td style="padding:5px 8px;border-bottom:1px solid #eee;font-size:12px">'+it.name+'</td><td style="padding:5px 8px;border-bottom:1px solid #eee;text-align:center;font-size:12px">'+(it.unit||'项')+'</td><td style="padding:5px 8px;border-bottom:1px solid #eee;text-align:center;font-size:12px">'+it.qty+'</td><td style="padding:5px 8px;border-bottom:1px solid #eee;text-align:right;font-size:12px">¥'+(it.price||0).toFixed(2)+'</td><td style="padding:5px 8px;border-bottom:1px solid #eee;text-align:right;font-size:12px">¥'+((it.price||0)*(it.qty||1)).toFixed(2)+'</td></tr>').join('');
  res.send('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>'+(q.title||'报价单')+'</title><style>body{font-family:\'PingFang SC\',\'Microsoft YaHei\',sans-serif;padding:30px;color:#333;font-size:13px}h1{font-size:20px;text-align:center;margin:0 0 4px}h2{font-size:17px;text-align:center;color:#2563eb;margin:8px 0}.info{display:flex;justify-content:space-between;margin:16px 0;font-size:12px;line-height:1.8}table{width:100%;border-collapse:collapse;margin:12px 0}thead th{background:#1e293b;color:#fff;padding:6px 8px;font-size:11px;text-align:left}.tot{text-align:right;margin-top:10px;padding-top:8px;border-top:2px solid #2563eb;font-size:16px;font-weight:700;color:#2563eb}.ft{text-align:center;margin-top:24px;padding-top:12px;border-top:1px dashed #ccc;font-size:10px;color:#999}@media print{body{padding:15px}button,.np{display:none!important}}</style></head><body><div style="text-align:center;margin-bottom:16px"><h1>'+sn+'</h1><p style="font-size:12px;color:#888;margin:2px 0">'+sa+' '+sp+'</p><div style="width:40px;border-bottom:2px solid #2563eb;margin:8px auto"></div><h2>'+(q.title||'报价单')+'</h2></div><div class="info"><div><b>客户:</b> '+(q.customerName||'')+'<br>'+(q.customerPhone||'')+'<br>'+(q.customerAddress||'')+'</div><div style="text-align:right"><b>单号:</b> '+q.quotationNo+'<br><b>日期:</b> '+new Date(q.createdAt).toLocaleDateString('zh-CN')+'<br><b>有效期至:</b> '+new Date(new Date(q.createdAt).getTime()+(q.validDays||7)*86400000).toLocaleDateString('zh-CN')+'</div></div><table><thead><tr><th style="width:28px;text-align:center">#</th><th>项目</th><th style="width:40px;text-align:center">单位</th><th style="width:48px;text-align:center">数量</th><th style="width:72px;text-align:right">单价</th><th style="width:80px;text-align:right">小计</th></tr></thead><tbody>'+itemRows+'</tbody></table><div class="tot">合计: ¥'+total.toFixed(2)+(disc>0?' (折扣: '+q.discount.value+'%)':'')+(tax>0?' (含税: ¥'+(taxable+tax).toFixed(2)+')':'')+'</div>'+(q.notes?'<div style="margin-top:8px;padding:8px 12px;background:#f8fafc;border-radius:4px;font-size:12px"><b>备注:</b> '+q.notes+'</div>':'')+'<div class="ft"><b>制单人:</b> '+q.createdBy+' &nbsp;&nbsp; 打印时间: '+now.toLocaleString('zh-CN')+'</div><div class="np" style="text-align:center;margin-top:20px"><button onclick="window.print()" style="padding:8px 32px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer">打印 / 保存PDF</button></div></body></html>');
  logAction(req.session.user.name,'导出PDF','导出报价单:'+q.quotationNo);
});
