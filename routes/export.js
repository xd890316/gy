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

// ========== Excel 导出 ==========
// ========== Excel 导出 ==========
const XLSX = require('xlsx');

// 导出工单列表
app.get('/api/export/orders', requireAuth, (req, res) => {
  try {
    const data = readData();
    const rows = data.orders.map(o => ({
      '工单编号': o.orderNo || '',
      '客户姓名': o.customerName || '',
      '联系电话': o.customerPhone || '',
      '设备类型': o.deviceType || '',
      '故障描述': o.faultDescription || '',
      '维修类型': o.repairType || '',
      '维修师傅': o.technician || '',
      '状态': o.status || '',
      '配件费用': (o.partsCost || 0).toFixed(2),
      '人工费用': (o.laborFee || 0).toFixed(2),
      '总费用': (o.totalFee || 0).toFixed(2),
      '创建时间': o.createdAt ? safeDate(o.createdAt) : '',
      '完成时间': o.completedAt ? safeDate(o.completedAt) : '',
      '备注': o.notes || ''
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '工单');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const filename = '工单导出_' + new Date().toISOString().slice(0,10) + '.xlsx';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=' + encodeURIComponent(filename));
    logAction(req.session.user.name, '导出Excel', '导出工单列表');
    res.send(buf);
  } catch(e) {
    res.status(500).send('导出失败: '+e.message);
  }
});

// 导出报表
app.get('/api/export/report', requireAuth, (req, res) => {
  try {
    const data = readData();
    const orders = data.orders;
    const rows = orders.map(o => ({
      '日期': o.completedAt ? safeDateShort(o.completedAt) : (o.createdAt ? safeDateShort(o.createdAt) : ''),
      '工单编号': o.orderNo || '',
      '客户': o.customerName || '',
      '设备': o.deviceType || '',
      '师傅': o.technician || '',
      '状态': o.status || '',
      '配件费': (o.partsCost || 0).toFixed(2),
      '人工费': (o.laborFee || 0).toFixed(2),
      '总金额': (o.totalFee || 0).toFixed(2),
      '提成(30%)': ((o.laborFee || 0) * 0.3).toFixed(2)
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '报表');
    // 汇总行
    const total = { '日期': '合计', '配件费': orders.reduce((s,o) => s+(o.partsCost||0), 0).toFixed(2), '人工费': orders.reduce((s,o) => s+(o.laborFee||0), 0).toFixed(2), '总金额': orders.reduce((s,o) => s+(o.totalFee||0), 0).toFixed(2), '提成(30%)': (orders.reduce((s,o) => s+(o.laborFee||0), 0) * 0.3).toFixed(2) };
    XLSX.utils.sheet_add_aoa(ws, [[total.日期, '', '', '', '', '', total.配件费, total.人工费, total.总金额, total['提成(30%)']]], {origin: -1});
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const filename = '报表导出_' + new Date().toISOString().slice(0,10) + '.xlsx';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=' + encodeURIComponent(filename));
    logAction(req.session.user.name, '导出Excel', '导出报表');
    res.send(buf);
  } catch(e) {
    res.status(500).send('导出失败: '+e.message);
  }
});




// ========== 订单PDF导出（批量） ==========
// ========== 订单PDF导出（批量） ==========
app.get('/api/export/orders-pdf', requireAuth, (req, res) => {
  const data = readData();
  const s = data.settings || {};
  const storeName = s.storeName || '维修管理系统';
  const now = new Date();
  let orders = [...data.orders].reverse();
  // 应用当前筛选条件
  const { status, keyword, all } = req.query;
  if (all !== '1') orders = orders.filter(o => (o.orderType||'repair') !== 'delivery');
  if (status) orders = orders.filter(o => o.status === status);
  if (keyword) {
    const kw = keyword.trim().toLowerCase();
    orders = orders.filter(o => o.orderNo.toLowerCase().includes(kw) ||
      (o.customerName||'').toLowerCase().includes(kw) ||
      (o.customerPhone||'').includes(kw));
  }
  const sm = {'待处理':'草稿','维修中':'进行中','已完成':'完成','已取消':'取消'};
  const rows = orders.map((o,i) => `<tr${i%2===0?' style="background:#f8fafc"':''}><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">${i+1}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">${o.orderNo}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:12px">${o.customerName||'-'}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">${o.customerPhone||'-'}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">${o.deviceType||'-'}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">${o.technician||'-'}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px;text-align:center"><span style="display:inline-block;padding:1px 6px;border-radius:3px;font-size:10px;background:${o.status==='已完成'?'#dcfce7':o.status==='维修中'?'#dbeafe':'#fef3c7'};color:${o.status==='已完成'?'#166534':o.status==='维修中'?'#1e40af':'#92400e'}">${sm[o.status]||o.status}</span></td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px;text-align:right">${(o.totalFee||0).toFixed(2)}</td></tr>`).join('');
  const totalFee = orders.reduce((s,o) => s+(o.totalFee||0), 0);

  res.send(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>工单列表 ${now.toLocaleDateString('zh-CN')}</title><style>body{font-family:'PingFang SC','Microsoft YaHei',sans-serif;padding:30px;color:#333;font-size:13px}h1{font-size:18px;margin:0}h2{font-size:14px;color:#666;margin:4px 0 16px}table{width:100%;border-collapse:collapse}thead th{background:#1e293b;color:#fff;padding:7px 8px;font-size:11px;text-align:left;white-space:nowrap}.sum{text-align:right;margin-top:12px;padding-top:8px;border-top:2px solid #2563eb;font-size:14px;font-weight:700;color:#2563eb}.ft{text-align:center;margin-top:24px;padding-top:12px;border-top:1px dashed #ccc;font-size:10px;color:#999}@media print{body{padding:15px}button,.np{display:none!important}}</style></head><body><div style="text-align:center;margin-bottom:20px"><h1>${storeName}</h1><h2>工单列表 · ${now.toLocaleDateString('zh-CN')} · 共 ${orders.length} 单</h2></div><table><thead><tr><th style="width:32px">#</th><th>工单号</th><th>客户</th><th>电话</th><th>设备</th><th>师傅</th><th style="width:56px">状态</th><th style="width:72px;text-align:right">金额</th></tr></thead><tbody>${rows}</tbody></table><div class="sum">合计: ¥${totalFee.toFixed(2)}</div><div class="ft">打印时间: ${now.toLocaleString('zh-CN')}</div><div class="np" style="text-align:center;margin-top:20px"><button onclick="window.print()" style="padding:8px 32px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer">打印 / 保存PDF</button></div></body></html>`);
  logAction(req.session.user.name, '导出PDF', '批量导出工单列表PDF');
});




// ========== 单个工单导出 ==========
// ========== 单个工单导出 ==========

// 导出单个工单 Excel（xlsx）
app.get('/api/export/order/:id/xlsx', requireAuth, (req, res) => {
  try {
    const data = readData();
    const order = data.orders.find(o => o.id === req.params.id);
    if (!order) return res.status(404).send('工单不存在');
    const rows = [{
      '工单编号': order.orderNo||'', '客户姓名': order.customerName||'', '联系电话': order.customerPhone||'',
      '设备类型': order.deviceType||'', '设备型号': order.deviceModel||'', '序列号': order.serialNumber||'',
      '故障描述': order.faultDescription||'', '维修类型': order.repairType||'', '维修师傅': order.technician||'',
      '状态': order.status||'', '配件费用': (order.partsCost||0).toFixed(2), '人工费用': (order.laborFee||0).toFixed(2),
      '总费用': (order.totalFee||0).toFixed(2), '创建时间': order.createdAt?safeDate(order.createdAt):'',
      '完成时间': order.completedAt?safeDate(order.completedAt):'', '备注': order.notes||''
    }];
    // 添加配件明细
    if (order.partsList && order.partsList.length > 0) {
      order.partsList.forEach(p => {
        rows.push({ '工单编号': '', '客户姓名': '【配件】'+p.name, '总费用': ((parseInt(p.quantity)||0)*(parseFloat(p.unitPrice)||0)).toFixed(2) });
      });
    }
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '工单');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const filename = '工单_'+order.orderNo+'_'+new Date().toISOString().slice(0,10)+'.xlsx';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename='+encodeURIComponent(filename));
    logAction(req.session.user.name, '导出Excel', '导出工单:'+order.orderNo);
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败: '+e.message); }
});

// 导出单个工单 PDF（打印版HTML）
app.get('/api/export/order/:id/pdf', requireAuth, (req, res) => {
  res.redirect('/order/'+req.params.id+'/print');
});




// ========== 送货单导出 ==========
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
      '创建时间': o.createdAt ? safeDate(o.createdAt) : '',
      '送达时间': (o.delivery&&o.delivery.completedAt) ? safeDate(o.delivery.completedAt) : ''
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
    const rows = [{ '送货单号': o.orderNo||'', '客户姓名': o.customerName||'', '联系电话': o.customerPhone||'', '送货地址': d.address||'', '送货师傅': d.technician||'', '货物清单': d.items||'', '备注': d.note||'', '状态': d.status||'', '创建时间': o.createdAt?safeDate(o.createdAt):'' }];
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
  res.redirect('/delivery/'+req.params.id+'/delivery-print');
});




// ========== 报价单导出 ==========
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
      return { '报价单号': q.quotationNo||'', '标题': q.title||'', '客户姓名': q.customerName||'', '联系电话': q.customerPhone||'', '项目数': (q.items||[]).length, '小计': total.toFixed(2), '折扣': q.discount?'('+q.discount.value+'%)':'-', '税额': tax.toFixed(2), '合计': (taxable+tax).toFixed(2), '状态': stLabel[q.status]||'草稿', '制单人': q.createdBy||'', '创建时间': q.createdAt?safeDate(q.createdAt):'' };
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
    const rows = [{ '报价单号': q.quotationNo||'', '标题': q.title||'', '客户': q.customerName||'', '电话': q.customerPhone||'', '地址': q.customerAddress||'', '制单人': q.createdBy||'', '有效期': q.validDays||7+'天', '状态': q.status||'', '备注': q.notes||'', '条款': q.terms||'', '创建时间': q.createdAt?safeDate(q.createdAt):'' }];
    (q.items||[]).forEach((it,i) => {
      rows.push({ '': '', ['项目'+(i+1)]: it.name, '单位': it.unit||'项', '数量': it.qty, '单价': '¥'+(it.price||0).toFixed(2), '小计': '¥'+((it.price||0)*(it.qty||1)).toFixed(2) });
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
  res.redirect('/quotation/'+req.params.id+'/print');
});




// ========== 订货单导出 ==========
// ========== 订货单导出 ==========

// 订货单列表 Excel
app.get('/api/export/purchases', requireAuth, (req, res) => {
  try {
    const data = readData();
    const stLabel = {pending:'待下单',ordered:'已下单',partial:'部分到货',received:'已到货',cancelled:'已取消'};
    const rows = (data.purchases||[]).map(p => {
      const total = (p.items||[]).reduce((s,i) => s+(i.price||0)*(i.qty||1), 0);
      const received = (p.items||[]).reduce((s,i) => s+(i.received||0), 0);
      const totalQty = (p.items||[]).reduce((s,i) => s+(i.qty||1), 0);
      return { '订货单号': p.purchaseNo||'', '标题': p.title||'', '供应商': p.supplierName||'', '联系人': p.supplierContact||'', '联系电话': p.supplierPhone||'', '总金额': total.toFixed(2), '订货数量': totalQty, '已到货': received, '状态': stLabel[p.status]||'待下单', '制单人': p.createdBy||'', '创建时间': p.createdAt?safeDate(p.createdAt):'' };
    });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '订货单');
    const buf = XLSX.write(wb, { type:'buffer', bookType:'xlsx' });
    const fn = '订货单导出_'+new Date().toISOString().slice(0,10)+'.xlsx';
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename='+encodeURIComponent(fn));
    logAction(req.session.user.name,'导出Excel','导出订货单列表');
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败: '+e.message); }
});

// 订货单列表 PDF
app.get('/api/export/purchases-pdf', requireAuth, (req, res) => {
  const data = readData(); const s=data.settings||{}; const sn=s.storeName||'维修管理系统'; const now=new Date();
  const list = (data.purchases||[]).slice().reverse();
  const stLabel={pending:'待下单',ordered:'已下单',partial:'部分到货',received:'已到货',cancelled:'已取消'};
  const stColor={pending:'#fef3c7',ordered:'#dbeafe',partial:'#fef9c3',received:'#dcfce7',cancelled:'#fee2e2'};
  const stText={pending:'#92400e',ordered:'#1e40af',partial:'#854d0e',received:'#166534',cancelled:'#991b1b'};
  const rows = list.map((p,i) => {
    const total = (p.items||[]).reduce((s,it) => s+(it.price||0)*(it.qty||1), 0);
    return '<tr'+(i%2===0?' style="background:#f8fafc"':'')+'><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+(i+1)+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+p.purchaseNo+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:12px">'+(p.supplierName||'-')+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px">'+(p.title||'-')+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px;text-align:right">¥'+total.toFixed(2)+'</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px;text-align:center"><span style="display:inline-block;padding:1px 6px;border-radius:3px;font-size:10px;background:'+stColor[p.status]+';color:'+stText[p.status]+'">'+(stLabel[p.status]||'待下单')+'</span></td></tr>';
  }).join('');
  res.send('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>订货单列表</title><style>body{font-family:\'PingFang SC\',\'Microsoft YaHei\',sans-serif;padding:30px;color:#333}h1{font-size:18px;margin:0}h2{font-size:14px;color:#666;margin:4px 0 16px}table{width:100%;border-collapse:collapse}thead th{background:#1e293b;color:#fff;padding:7px 8px;font-size:11px;text-align:left;white-space:nowrap}.ft{text-align:center;margin-top:24px;padding-top:12px;border-top:1px dashed #ccc;font-size:10px;color:#999}@media print{body{padding:15px}button,.np{display:none!important}}</style></head><body><div style="text-align:center;margin-bottom:20px"><h1>'+sn+'</h1><h2>订货单列表 · '+now.toLocaleDateString('zh-CN')+' · 共 '+list.length+' 份</h2></div><table><thead><tr><th style="width:32px">#</th><th>订货单号</th><th>供应商</th><th>标题</th><th style="width:88px;text-align:right">金额</th><th style="width:56px">状态</th></tr></thead><tbody>'+rows+'</tbody></table><div class="ft">打印时间: '+now.toLocaleString('zh-CN')+'</div><div class="np" style="text-align:center;margin-top:20px"><button onclick="window.print()" style="padding:8px 32px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer">打印 / 保存PDF</button></div></body></html>');
  logAction(req.session.user.name,'导出PDF','批量导出订货单列表PDF');
});

// 单个订货单 Excel
app.get('/api/export/purchase/:id/xlsx', requireAuth, (req, res) => {
  try {
    const data = readData();
    const p = (data.purchases||[]).find(x => x.id === req.params.id);
    if (!p) return res.status(404).send('不存在');
    const stLabel={pending:'待下单',ordered:'已下单',partial:'部分到货',received:'已到货',cancelled:'已取消'};
    const rows = [{ '订货单号': p.purchaseNo||'', '标题': p.title||'', '供应商': p.supplierName||'', '联系人': p.supplierContact||'', '电话': p.supplierPhone||'', '制单人': p.createdBy||'', '状态': stLabel[p.status]||'', '备注': p.notes||'', '创建时间': p.createdAt?safeDate(p.createdAt):'' }];
    (p.items||[]).forEach((it,i) => {
      rows.push({ '': '', ['项目'+(i+1)]: it.name, '规格': it.spec||'', '单位': it.unit||'个', '数量': it.qty, '已到货': it.received||0, '单价': '¥'+(it.price||0).toFixed(2), '小计': '¥'+((it.price||0)*(it.qty||1)).toFixed(2) });
    });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, '订货单');
    const buf = XLSX.write(wb, { type:'buffer', bookType:'xlsx' });
    const fn = '订货单_'+p.purchaseNo+'.xlsx';
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename='+encodeURIComponent(fn));
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败: '+e.message); }
});

// 单个订货单 PDF
app.get('/api/export/purchase/:id/pdf', requireAuth, (req, res) => {
  res.redirect('/purchase/'+req.params.id+'/print');
});




// ========== 客户导出 ==========
// ========== 客户导出 ==========
app.get('/api/export/customers', requireAuth, (req, res) => {
  try {
    const data = readData();
    const wb = require('xlsx').utils.book_new();
    const ws = require('xlsx').utils.json_to_sheet((data.customers||[]).map(c => ({'姓名':c.name,'电话':c.phone,'设备类型':c.deviceType||'','设备型号':c.deviceModel||'','工单数':c.orderCount||0,'消费总额':(c.totalSpent||0).toFixed(2),'最近到店':c.lastVisit?safeDateShort(c.lastVisit):''})));
    require('xlsx').utils.book_append_sheet(wb, ws, '客户');
    const buf = require('xlsx').write(wb, {type:'buffer', bookType:'xlsx'});
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename='+encodeURIComponent('客户列表.xlsx'));
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败'); }
});




// ========== 师傅导出 ==========
// ========== 师傅导出 ==========
app.get('/api/export/technicians', requireAuth, (req, res) => {
  try {
    const data = readData();
    const wb = require('xlsx').utils.book_new();
    const ws = require('xlsx').utils.json_to_sheet((data.technicians||[]).map(t => ({'姓名':t.name,'电话':t.phone||'','技能':t.skills||'','状态':t.status||'active','入职日期':t.joinDate||t.createdAt?safeDateShort(t.joinDate||t.createdAt):''})));
    require('xlsx').utils.book_append_sheet(wb, ws, '师傅');
    const buf = require('xlsx').write(wb, {type:'buffer', bookType:'xlsx'});
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename='+encodeURIComponent('师傅列表.xlsx'));
    res.send(buf);
  } catch(e) { res.status(500).send('导出失败'); }
});





}; // end module.exports
