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

// ========== 客户查询 ==========
// ========== 客户查询 ==========
app.get('/track', (req, res) => {
  const s = readData().settings;
  const localTW = fs.existsSync(path.join(PUBLIC_DIR,'js/tailwind.js'))?'/js/tailwind.js':tailwindSrc;
  res.send(`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>维修进度查询 - ${sanitize(s.storeName)}</title>
<script src="${localTW}"></script>
<style>*{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#f0f4ff,#e8f0fe);padding:20px}</style>
</head><body>
<div style="width:100%;max-width:480px;animation:fadeUp .5s ease-out"><style>@keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}</style>
  <div class="text-center mb-8">
    <div style="display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;background:linear-gradient(135deg,#3b82f6,#2563eb);border-radius:16px;margin-bottom:16px">
      <svg width="24" height="24" fill="none" stroke="#fff" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
    </div>
    <h1 style="font-size:22px;font-weight:700;color:#1e293b;margin-bottom:4px">维修进度查询</h1>
    <p style="font-size:14px;color:#64748b">${sanitize(s.storeName)} | ${sanitize(s.storePhone)}</p>
  </div>
  <div style="background:#fff;border-radius:16px;padding:28px 24px;box-shadow:0 4px 20px rgba(0,0,0,.06);border:1px solid #e2e8f0">
    <form method="POST" action="/track" style="display:flex;flex-direction:column;gap:16px">
      <div><label style="display:block;font-size:13px;font-weight:500;color:#475569;margin-bottom:5px">客户姓名</label><input type="text" name="customerName" required style="width:100%;padding:11px 14px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;outline:none;transition:border-color .2s" onfocus="this.style.borderColor='#3b82f6'" onblur="this.style.borderColor='#cbd5e1'"></div>
      <div><label style="display:block;font-size:13px;font-weight:500;color:#475569;margin-bottom:5px">联系电话</label><input type="text" name="customerPhone" required style="width:100%;padding:11px 14px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;outline:none;transition:border-color .2s" onfocus="this.style.borderColor='#3b82f6'" onblur="this.style.borderColor='#cbd5e1'"></div>
      <button type="submit" style="width:100%;padding:12px;background:linear-gradient(135deg,#3b82f6,#2563eb);color:#fff;border:none;border-radius:10px;font-size:15px;font-weight:600;cursor:pointer;transition:all .2s;margin-top:4px" onmouseover="this.style.transform='translateY(-1px)'" onmouseout="this.style.transform='translateY(0)'">查询维修进度</button>
    </form>
  </div>
  <div style="text-align:center;margin-top:20px"><a href="/login" style="color:#64748b;font-size:13px;text-decoration:none" onmouseover="this.style.color='#3b82f6'" onmouseout="this.style.color='#64748b'">管理员登录</a></div>
</div></body></html>`);
});

app.post('/track', (req, res) => {
  const data = readData();
  const s = data.settings;
  const localTW = fs.existsSync(path.join(PUBLIC_DIR,'js/tailwind.js'))?'/js/tailwind.js':tailwindSrc;
  const { customerName, customerPhone } = req.body;
  const name = (customerName||'').trim();
  const phone = (customerPhone||'').trim();
  if (!name || !phone) {
    return res.redirect('/track?msg='+encodeURIComponent('请输入姓名和电话'));
  }

  // 查找该客户的所有工单（按姓名+电话匹配，去除前后空格）
  const orders = data.orders.filter(o =>
    (o.customerName||'').trim() === name &&
    (o.customerPhone||'').trim() === phone
  ).reverse(); // 最新的在前

  if (orders.length === 0) {
    return res.send(`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>查询结果 - ${sanitize(s.storeName)}</title><script src="${localTW}"></script><style>*{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#f0f4ff,#e8f0fe);padding:20px}</style></head><body><div style="background:#fff;border-radius:16px;padding:28px 24px;max-width:480px;width:100%;box-shadow:0 4px 20px rgba(0,0,0,.06);text-align:center"><div style="width:48px;height:48px;background:#fef2f2;border-radius:12px;display:flex;align-items:center;justify-content:center;margin:0 auto 12px"><svg width="24" height="24" fill="none" stroke="#ef4444" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z"/></svg></div><h2 style="font-size:16px;font-weight:600;color:#1e293b;margin-bottom:6px">未找到匹配工单</h2><p style="font-size:13px;color:#64748b;margin-bottom:16px">请检查姓名和电话是否正确</p><a href="/track" style="display:inline-block;padding:10px 24px;background:#3b82f6;color:#fff;border-radius:10px;text-decoration:none;font-size:14px;font-weight:500">重新查询</a></div></body></html>`);
  }

  // 多工单列表
  const sm = {'待处理':'background:#fed7aa;color:#c2410c','维修中':'background:#dbeafe;color:#2563eb','已完成':'background:#dcfce7;color:#16a34a','已取消':'background:#e5e7eb;color:#6b7280'};
  const totalSpent = orders.reduce((s,o) => s + (o.totalFee||0), 0);

  const listHtml = orders.map((o, idx) => {
    const oHtml = `<div class="order-card" id="oc-${idx}">
      <div class="order-header" onclick="toggleOrder(${idx})">
        <div class="flex-1"><span class="font-mono" style="font-size:13px">${o.orderNo}</span><span style="margin-left:8px;font-size:12px;color:#64748b">${o.repairType||'通用'}</span></div>
        <div style="display:flex;align-items:center;gap:8px">
          <span style="padding:2px 10px;border-radius:999px;font-size:11px;font-weight:600;${sm[o.status]||'background:#e5e7eb;color:#6b7280'}">${o.status}</span>
          <span style="font-weight:600;font-size:13px;color:#2563eb">¥${(o.totalFee||0).toFixed(2)}</span>
          <svg class="arrow" style="width:16px;height:16px;color:#94a3b8;transition:transform .2s" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg>
        </div>
      </div>
      <div class="order-detail" style="display:none;padding:12px 16px 4px;border-top:1px solid #e2e8f0">
        <div class="info-row"><span style="color:#64748b">设备</span><span>${o.deviceType||'-'} ${o.deviceModel||''}</span></div>
        <div class="info-row"><span style="color:#64748b">故障</span><span>${(o.faultDescription||'').substring(0,60)}</span></div>
        <div class="info-row"><span style="color:#64748b">师傅</span><span>${o.technician||'待指派'}</span></div>
        <div class="info-row"><span style="color:#64748b">提交时间</span><span>${safeDate(o.createdAt)}</span></div>
        ${o.completedAt ? '<div class="info-row"><span style="color:#64748b">完成时间</span><span>'+safeDate(o.completedAt)+'</span></div>' : ''}
        <div class="info-row"><span style="color:#64748b">费用明细</span><span>配件 ¥${(o.partsCost||0).toFixed(2)} + 人工 ¥${(o.laborFee||0).toFixed(2)}</span></div>
        ${o.rating > 0 ? '<div class="info-row"><span style="color:#64748b">评价</span><span style="color:#eab308">'+'★'.repeat(o.rating)+'☆'.repeat(5-o.rating)+(o.ratingNote?' "'+sanitize(o.ratingNote)+'"':'')+'</span></div>' : ''}
        <div style="margin-top:6px;padding-top:8px;border-top:1px dashed #e2e8f0">
          <div style="font-size:12px;color:#64748b;margin-bottom:6px">处理进度：</div>
          <div style="display:flex;flex-direction:column;gap:4px;padding-left:4px">
            ${renderTimeline(o.timeline, 5)}
          </div>
        </div>
      </div>
    </div>`;
    return oHtml;
  }).join('');

  res.send(`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>查询结果 - ${sanitize(s.storeName)}</title>
<script src="${localTW}"></script>
<style>
*{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;margin:0;padding:0;box-sizing:border-box}
body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#f0f4ff,#e8f0fe);padding:20px}
.info-row{display:flex;justify-content:space-between;padding:5px 0;font-size:13px}
.order-card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:10px;overflow:hidden;transition:box-shadow .2s}
.order-card:hover{box-shadow:0 2px 12px rgba(0,0,0,.06)}
.order-header{display:flex;align-items:center;padding:12px 16px;cursor:pointer;user-select:none}
.order-header:hover{background:#f8fafc}
.arrow.rotated{transform:rotate(180deg)}
</style></head><body>
<div style="width:100%;max-width:560px;animation:fadeUp .5s ease-out"><style>@keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}</style>
  <div style="text-align:center;margin-bottom:16px">
    <div style="display:inline-flex;align-items:center;justify-content:center;width:48px;height:48px;background:linear-gradient(135deg,#3b82f6,#2563eb);border-radius:14px;margin-bottom:10px">
      <svg width="22" height="22" fill="none" stroke="#fff" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
    </div>
    <h1 style="font-size:18px;font-weight:700;color:#1e293b">${sanitize(name)} 的维修记录</h1>
    <p style="font-size:13px;color:#64748b">${sanitize(s.storeName)} · 共 ${orders.length} 次维修 · 累计 ¥${totalSpent.toFixed(2)}</p>
  </div>
  <div style="margin-bottom:12px;display:flex;gap:8px;flex-wrap:wrap">
    ${['待处理','维修中','已完成','已取消'].map(st => {
      const cnt = orders.filter(o => o.status === st).length;
      return cnt > 0 ? `<span style="padding:4px 12px;border-radius:999px;font-size:12px;font-weight:500;${sm[st]}">${st} ${cnt}</span>` : '';
    }).filter(Boolean).join('')}
  </div>
  ${listHtml}
  <div style="text-align:center;margin-top:16px"><a href="/track" style="color:#3b82f6;font-size:13px;text-decoration:none;display:inline-block;padding:8px 20px;border:1px solid #dbeafe;border-radius:10px" onmouseover="this.style.background='#eff6ff'" onmouseout="this.style.background='transparent'">继续查询</a></div>
</div>
<script>
function toggleOrder(idx){
  const detail = document.getElementById('oc-'+idx).querySelector('.order-detail');
  const arrow = document.getElementById('oc-'+idx).querySelector('.arrow');
  const isOpen = detail.style.display !== 'none';
  detail.style.display = isOpen ? 'none' : 'block';
  arrow.classList.toggle('rotated');
}
</script>
</body></html>`);
});




// ========== 维修进度分享（直接链接） ==========
// ========== 维修进度分享（直接链接） ==========
app.get('/track/:token', (req, res) => {
  const data = readData();
  const order = data.orders.find(o => o.shareToken === req.params.token) || data.orders.find(o => o.id === req.params.token);
  if (!order) return res.redirect('/track?msg='+encodeURIComponent('链接无效，请重新查询'));
  if (!order.shareToken) { order.shareToken = req.params.token; saveData(data); }
  const s = data.settings;
  const localTW = fs.existsSync(path.join(PUBLIC_DIR,'js/tailwind.js'))?'/js/tailwind.js':tailwindSrc;
  const sm = {'待处理':'background:#fed7aa;color:#c2410c','维修中':'background:#dbeafe;color:#2563eb','已完成':'background:#dcfce7;color:#16a34a','已取消':'background:#e5e7eb;color:#6b7280'};
  res.send('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>维修进度 - '+sanitize(s.storeName)+'</title><script src="'+localTW+'"></script><style>*{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;margin:0;padding:0;box-sizing:border-box}body{min-height:100vh;background:linear-gradient(135deg,#f0f4ff,#e8f0fe);padding:16px}.card{background:#fff;border-radius:16px;padding:24px;box-shadow:0 4px 20px rgba(0,0,0,.06);border:1px solid #e2e8f0;max-width:480px;margin:0 auto;animation:fadeUp .5s ease-out}@keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}.info-row{display:flex;justify-content:space-between;padding:6px 0;font-size:13px;border-bottom:1px solid #f1f5f9}.sm{display:flex;justify-content:center;margin-bottom:12px}.sm span{padding:4px 16px;border-radius:999px;font-size:13px;font-weight:600}.box{background:#f8fafc;border-radius:12px;padding:12px 16px;margin-bottom:12px}</style></head><body><div class="card"><div style="text-align:center;margin-bottom:12px"><div style="font-size:18px;font-weight:700;color:#1e293b">'+sanitize(s.storeName)+'</div><div style="font-size:12px;color:#64748b">维修进度 · '+order.orderNo+'</div></div><div class="sm"><span style="'+sm[order.status]+'">'+order.status+'</span></div><div class="box"><div class="info-row"><span style="color:#64748b">客户</span><span>'+order.customerName+'</span></div><div class="info-row"><span style="color:#64748b">设备</span><span>'+(order.deviceType||'-')+' '+(order.deviceModel||'')+'</span></div><div class="info-row"><span style="color:#64748b">故障</span><span>'+sanitize((order.faultDescription||'-').substring(0,50))+'</span></div><div class="info-row"><span style="color:#64748b">师傅</span><span>'+(order.technician||'待指派')+'</span></div><div class="info-row"><span style="color:#64748b">提交</span><span>'+safeDate(order.createdAt)+'</span></div>'+(order.completedAt?'<div class="info-row"><span style="color:#64748b">完成</span><span>'+safeDate(order.completedAt)+'</span></div>':'')+'</div><div style="font-size:13px;font-weight:600;margin-bottom:6px">处理进度</div><div style="padding-left:4px">'+renderTimeline(order.timeline, 10)+'</div><div style="margin-top:12px;padding-top:12px;border-top:1px solid #e2e8f0"><div class="info-row"><span style="color:#64748b">配件费</span><span>¥'+(order.partsCost||0).toFixed(2)+'</span></div><div class="info-row"><span style="color:#64748b">人工费</span><span>¥'+(order.laborFee||0).toFixed(2)+'</span></div><div class="info-row" style="font-weight:700;font-size:15px;border-bottom:none;padding-top:8px"><span>合计</span><span style="color:#2563eb">¥'+(order.totalFee||0).toFixed(2)+'</span></div></div><div style="text-align:center;margin-top:12px"><a href="/track" style="color:#3b82f6;font-size:12px;text-decoration:none">查询其他工单</a></div></div></body></html>');
});





}; // end module.exports
