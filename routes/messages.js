// 自动生成 — 由 restore-missing-routes.js 从备份恢复
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { execSync: execCmd } = require('child_process');
const multer = require('multer');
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

// ========== 消息通知API ==========
// ========== 消息通知API ==========
app.get('/api/notifications', requireAuth, (req, res) => {
  const data = readData();
  const now = new Date();
  const notifications = [];

  // SLA 超时工单
  const slaHours = data.settings.slaHours || 24;
  data.orders.forEach(o => {
    if (o.status !== '已完成' && o.status !== '已取消' && (now - new Date(o.createdAt)) > slaHours*3600000) {
      notifications.push({ type: 'danger', title: '工单超时', detail: '#'+o.orderNo+' '+o.customerName+'（'+(o.deviceType||'')+'）已超时', link: '/order/'+o.id });
    }
  });

  // 库存不足预警
  data.parts.forEach(p => {
    if (p.quantity > 0 && p.quantity <= 3) {
      notifications.push({ type: 'warning', title: '库存不足', detail: p.name+(p.spec?' '+p.spec:'')+' 仅剩 '+p.quantity+' 个', link: '/parts' });
    }
  });

  // 今日待处理
  const pendingToday = data.orders.filter(o => o.status === '待处理').length;
  if (pendingToday > 0) {
    notifications.push({ type: 'info', title: '待处理工单', detail: '还有 '+pendingToday+' 个工单等待处理', link: '/orders?status=待处理' });
  }

  // 待送货提醒
  const pendingDelivery = data.orders.filter(o => o.delivery && (o.delivery.status||'pending') === 'pending' && o.delivery.time && new Date(o.delivery.time) <= now);
  pendingDelivery.forEach(o => {
    notifications.push({ type: 'warning', title: '送货提醒', detail: '#'+o.orderNo+' '+o.customerName+' 需要送货，时间:'+safeDate(o.delivery.time), link: '/order/'+o.id });
  });

  // 未支付订单提醒（送货单 + 维修单）
  const unpaidDeliveries = (data.deliveries||[]).filter(o => (o.paid||'0') !== '1');
  unpaidDeliveries.forEach(o => {
    const totalPrice = (o.delivery&&o.delivery.items)?o.delivery.items.split('\\n').filter(Boolean).reduce(function(s,l){var p=l.split('|');return s+(parseFloat(p[1])||1)*(parseFloat(p[2])||0);},0):0;
    notifications.push({ type: 'danger', title: '未付款', detail: '#'+o.orderNo+' '+o.customerName+(totalPrice>0?' · ¥'+totalPrice.toFixed(2):'')+' · '+(o.settlement||'现结'), link: '/delivery/'+o.id });
  });
  const unpaidOrders = data.orders.filter(o => o.orderType !== 'delivery' && (o.paymentStatus||'未支付') !== '已支付');
  unpaidOrders.forEach(o => {
    notifications.push({ type: 'danger', title: '未付款', detail: '#'+o.orderNo+' '+o.customerName+' · ¥'+(o.totalFee||0).toFixed(2)+' · '+(o.paymentMethod||'微信'), link: '/order/'+o.id });
  });

  // 订货单提醒：下单后超过7天未到货
  const purchases = data.purchases || [];
  purchases.forEach(p => {
    if (p.status === 'cancelled' || p.status === 'received') return;
    const daysSince = (now - new Date(p.createdAt)) / 86400000;
    if (daysSince > 7) {
      const total = (p.items||[]).reduce((s,i) => s+(i.price||0)*(i.qty||1), 0);
      const received = (p.items||[]).reduce((s,i) => s+(i.received||0), 0);
      const totalQty = (p.items||[]).reduce((s,i) => s+(i.qty||1), 0);
      const overDays = Math.floor(daysSince - 7);
      notifications.push({ type: 'warning', title: '订货超时', detail: p.purchaseNo+' '+p.supplierName+' 已超时'+overDays+'天 到货:'+received+'/'+totalQty+' ¥'+total.toFixed(2), link: '/purchase/'+p.id });
    }
    // 有期望日期且已过期
    if (p.expectedDate && new Date(p.expectedDate) < now && p.status !== 'received' && p.status !== 'cancelled') {
      notifications.push({ type: 'warning', title: '期望到货过期', detail: p.purchaseNo+' '+p.supplierName+' 期望到货日:'+safeDateShort(p.expectedDate), link: '/purchase/'+p.id });
    }
  });

  if (req.query.count) return res.json({ unread: notifications.length });
  res.json({ notifications: notifications.slice(0, 20), unread: notifications.length });
});




// ========== 内部通讯 ==========
// ========== 内部通讯 ==========

// 消息页面（简洁版）
app.get('/messages', requireAuth, (req, res) => {
  const data = readData();
  const users = data.users || [];
  const myId = req.session.user.id;
  const userOpts = users.filter(u => u.id !== myId).map(u => '<option value="'+u.id+'">'+(u.name||u.username)+'</option>').join('');

  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.send(html('内部通讯', `
  <div class="max-w-5xl mx-auto">
    <div class="mb-6"><h1 class="text-2xl font-bold">内部通讯</h1><p class="text-sm text-slate-500 mt-1">店内即时沟通</p></div>
    <div class="bg-white rounded-xl border mb-4">
      <div class="p-4 border-b flex items-center gap-2">
        <select id="msgTarget" class="border rounded-lg px-3 py-2 text-sm w-48">
          <option value="__all__">📢 所有人</option>${userOpts}
        </select>
        <input type="text" id="msgInput" class="flex-1 border rounded-lg px-3 py-2 text-sm" placeholder="输入消息内容..." maxlength="500" onkeydown="if(event.key==='Enter')sendMsg()">
        <button onclick="sendMsg()" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium">发送</button>
      </div>
      <div id="msgList" class="p-4 space-y-3 max-h-[600px] overflow-y-auto" style="min-height:300px"></div>
    </div>
  </div>
  <script>
  var lastMsgTime = '';
  var firstLoad = true;

  function loadMessages() {
    fetch('/api/messages?since='+encodeURIComponent(lastMsgTime)).then(function(r){return r.json()}).then(function(d){
      if(d.list && d.list.length > 0) {
        var list = document.getElementById('msgList');
        if (firstLoad) { list.innerHTML = ''; firstLoad = false; }
        d.list.forEach(function(m){
          var time = new Date(m.timestamp);
          var timeStr = time.getHours().toString().padStart(2,'0')+':'+time.getMinutes().toString().padStart(2,'0');
          var isMe = m.senderId === '${myId}';
          var isGroup = m.target === '__all__';
          var label = isGroup ? '📢' : (isMe ? '→' : '🔒');
          var sender = isMe ? '' : '<span style="font-size:11px;color:#94a3b8;display:block;margin-bottom:2px">'+m.senderName+'</span>';
          var div = document.createElement('div');
          div.style.cssText = 'display:flex;'+(isMe?'justify-content:flex-end':'justify-content:flex-start')+';margin-bottom:12px';
          div.innerHTML = '<div style="max-width:75%;background:'+(isMe?'#2563eb':'#f1f5f9')+';color:'+(isMe?'#fff':'#1e293b')+';border-radius:12px;padding:10px 14px;font-size:14px;line-height:1.5">'+sender+'<div>'+escHtml(m.content)+'</div><div style="font-size:10px;opacity:.6;margin-top:3px;text-align:'+(isMe?'right':'left')+'">'+label+' '+timeStr+'</div></div>';
          list.appendChild(div);
          list.scrollTop = list.scrollHeight;
          lastMsgTime = m.timestamp > lastMsgTime ? m.timestamp : lastMsgTime;
        });
      }
      if (firstLoad) {
        firstLoad = false;
        var list = document.getElementById('msgList');
        if (list.children.length === 0) {
          list.innerHTML = '<div style="text-align:center;color:#94a3b8;font-size:14px;padding:40px 0">暂无消息<br><span style="font-size:12px;color:#cbd5e1">在下方输入内容开始沟通</span></div>';
        }
      }
    });
  }

  function sendMsg() {
    var input = document.getElementById('msgInput');
    var target = document.getElementById('msgTarget');
    var content = input.value.trim();
    if(!content) return;
    fetch('/api/messages/send',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'target='+encodeURIComponent(target.value)+'&targetName='+encodeURIComponent(target.options[target.selectedIndex].text)+'&content='+encodeURIComponent(content)}).then(function(r){return r.json()}).then(function(d){
      if(d.ok) { input.value = ''; loadMessages(); }
      else { alert(d.error||'发送失败'); }
    });
  }

  function escHtml(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

  loadMessages();
  setInterval(loadMessages, 3000);
  </script>`, req.session.user));
});
app.get('/api/messages', requireAuth, (req, res) => {
  const data = readData();
  const userId = req.session.user.id;
  const sinceId = req.query.sinceId || '';
  const contact = req.query.contact || '';
  let allMsgs = data.messages || [];

  // 按联系人过滤
  if (contact === '__all__') {
    allMsgs = allMsgs.filter(m => m.target === '__all__' && m.id > sinceId);
  } else if (contact) {
    // 师傅联系人：tech_前缀 → 去掉前缀匹配
    const matchContact = contact.startsWith('tech_') ? contact.replace('tech_', '') : contact;
    allMsgs = allMsgs.filter(m => {
      if (m.target === '__all__') return false;
      const match = (m.senderId === userId && m.target === matchContact) || (m.senderId === matchContact && m.target === userId);
      return match && m.id > sinceId;
    });
  } else {
    // 无contact参数时返回所有可见消息
    allMsgs = allMsgs.filter(m => {
      return (m.target === '__all__' || m.target === userId || m.senderId === userId) && m.id > sinceId;
    });
  }

  // 解密私聊消息
  allMsgs.forEach(m => {
    if (m.encrypted && m.target !== '__all__') {
      const convKey = deriveConvKey(m.senderId, m.target);
      try { m.content = decryptMsg(m.content, convKey); } catch(e) { m.content = '[解密失败]'; }
    }
  });

  // 标记已读
  let hasChanges = false;
  allMsgs.forEach(m => {
    if (m.senderId === userId) return;
    if (m.target === '__all__' || m.target === userId || (contact && m.senderId === contact)) {
      if (!m.readBy) m.readBy = [];
      if (!m.readBy.includes(userId)) { m.readBy.push(userId); hasChanges = true; }
    }
  });
  if (hasChanges) saveData(data);

  res.json({ list: allMsgs.slice(0, 50) });
});

// 未读消息汇总 API
app.get('/api/messages/unread-all', requireAuth, (req, res) => {
  const data = readData();
  const userId = req.session.user.id;
  const allMsgs = data.messages || [];
  const counts = {};

  allMsgs.forEach(m => {
    if (m.senderId === userId) return;
    const alreadyRead = (m.readBy||[]).includes(userId);
    if (alreadyRead) return;
    let contact = m.target === '__all__' ? '__all__' : (m.senderId === userId ? m.target : m.senderId);
    // 如果是发给群聊的，算在群聊上
    if (m.target === '__all__' && m.senderId !== userId) contact = '__all__';
    // 私聊消息
    if (m.target !== '__all__') {
      if (m.senderId === userId) contact = m.target;
      else if (m.target === userId) contact = m.senderId;
      else return; // 与我无关
    }
    if (!counts[contact]) counts[contact] = 0;
    counts[contact]++;
  });

  const list = Object.entries(counts).map(([contact, count]) => ({ contact, count }));
  res.json({ list });
});

// 订单搜索 API（用于消息中发送工单）
app.get('/api/orders/search', requireAuth, (req, res) => {
  const data = readData();
  const q = (req.query.q||'').trim().toLowerCase();
  if (!q || q.length < 2) return res.json({list:[]});
  let results = data.orders.filter(o => {
    const orderType = o.orderType || 'repair';
    if (orderType === 'delivery') return false;
    const text = (o.orderNo+' '+o.customerName+' '+o.customerPhone+' '+o.deviceType+' '+o.technician).toLowerCase();
    return text.includes(q);
  }).slice(0, 15);
  res.json({ list: results.map(o => ({ id: o.id, orderNo: o.orderNo, customerName: o.customerName, customerPhone: o.customerPhone, deviceType: o.deviceType||'', status: o.status, totalFee: o.totalFee||0, createdAt: o.createdAt })) });
});

// 删除消息 API
app.post('/api/messages/delete', requireAuth, (req, res) => {
  try {
    const data = readData();
    const msgId = req.body.id;
    if (!msgId) return res.json({ok:false, error:'参数错误'});
    const idx = (data.messages||[]).findIndex(m => m.id === msgId && m.senderId === req.session.user.id);
    if (idx === -1) return res.json({ok:false, error:'消息不存在或无权删除'});
    data.messages.splice(idx, 1);
    saveData(data);
    res.json({ok:true});
  } catch(e) { res.json({ok:false, error:e.message}); }
});


// ========== 消息附件上传 ==========
// ===== 消息附件上传 =====
const msgUploadDir = path.join(__dirname, 'public', 'uploads', 'msg');
if (!fs.existsSync(msgUploadDir)) fs.mkdirSync(msgUploadDir, { recursive: true });
const msgStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, msgUploadDir),
  filename: (req, file, cb) => { const ext = path.extname(file.originalname)||''; cb(null, Date.now()+'-'+Math.random().toString(36).slice(2,8)+ext); }
});
const msgUpload = multer({
  storage: msgStorage, limits: { fileSize: 20*1024*1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!['.jpg','.jpeg','.png','.gif','.webp','.bmp','.pdf','.doc','.docx','.xls','.xlsx','.zip','.rar','.txt','.mp4','.mov','.mp3'].includes(ext)) return cb(new Error('不支持的文件格式'));
    cb(null, true);
  }
});
// 消息文件上传 API
app.post('/api/messages/upload', requireAuth, msgUpload.single('file'), (req, res) => {
  if (!req.file) return res.json({ok:false, error:'请选择文件'});
  res.json({ok:true, url:'/uploads/msg/'+req.file.filename, name:req.file.originalname, size:req.file.size, type:req.file.mimetype});
});

// 发送消息 API
app.post('/api/messages/send', requireAuth, (req, res) => {
  const data = readData();
  const content = (req.body.content||'').trim();
  if (!content) return res.json({error:'消息不能为空'});
  const target = req.body.target || '__all__';
  const isPrivate = target !== '__all__';
  let storeContent = content;
  // 私聊消息加密存储
  if (isPrivate) {
    const convKey = deriveConvKey(req.session.user.id, target);
    storeContent = encryptMsg(content, convKey);
  }
  const msg = {
    id: Date.now().toString() + Math.random().toString(36).slice(2,6),
    senderId: req.session.user.id,
    senderName: req.session.user.name,
    target: target,
    targetName: req.body.targetName || '',
    content: storeContent,
    encrypted: isPrivate ? true : false,
    fileUrl: req.body.fileUrl || '',
    fileName: req.body.fileName || '',
    fileSize: req.body.fileSize || '',
    fileType: req.body.fileType || '',
    orderCard: req.body.orderCard || '',
    timestamp: new Date().toISOString(),
    readBy: []
  };
  if (!data.messages) data.messages = [];
  data.messages.push(msg);
  // 只保留最近1000条
  if (data.messages.length > 1000) data.messages = data.messages.slice(-1000);
  saveData(data);
  logAction(req.session.user.name,'发送消息','给:'+(msg.targetName||'所有人')+' 内容:'+content.slice(0,30)+(content.length>30?'...':''));
  res.json({ok:true});
});

// 未读消息计数 API
app.get('/api/messages/unread', requireAuth, (req, res) => {
  const data = readData();
  const userId = req.session.user.id;
  const unread = (data.messages||[]).filter(m => {
    if (m.senderId === userId) return false;
    return (m.target === '__all__' || m.target === userId) && !(m.readBy||[]).includes(userId);
  }).length;
  res.json({ unread });
});

// 师傅端未读消息计数 API
app.get('/api/tech/messages/unread', requireTech, (req, res) => {
  const data = readData();
  const techName = req.session.techUser.name;
  const unread = (data.messages||[]).filter(m => {
    if (m.senderName === techName) return false;
    return m.target === '__all__' && !(m.readBy||[]).includes(techName);
  }).length;
  res.json({ count: unread });
});

// 师傅端消息页面（支持发送）
app.get('/tech/messages', requireTech, (req, res) => {
  const data = readData();
  const tech = req.session.techUser;
  const allMsgs = (data.messages||[]).filter(m => m.target === '__all__').slice(-100);

  const rows = allMsgs.map(m => {
    const isMe = m.senderName === tech.name || m.senderId === 'tech_'+tech.id;
    const time = new Date(m.timestamp);
    const timeStr = time.getHours().toString().padStart(2,'0')+':'+time.getMinutes().toString().padStart(2,'0');
    const align = isMe ? 'right' : 'left';
    const bg = isMe ? '#2563eb' : '#f1f5f9';
    const color = isMe ? '#fff' : '#1e293b';
    let html = `<div style="display:flex;justify-content:${align};margin-bottom:12px"><div style="max-width:75%;background:${bg};color:${color};border-radius:12px;padding:10px 14px;font-size:14px;line-height:1.5">`;
    if (!isMe) html += `<div style="font-size:11px;opacity:.6;margin-bottom:2px">${m.senderName}</div>`;
    if (m.content) html += `<div>${m.content}</div>`;
    if (m.fileUrl) {
      const isImg = m.fileType && m.fileType.startsWith('image/');
      if (isImg) html += `<div style="margin-top:6px"><img src="${m.fileUrl}" style="max-width:200px;border-radius:8px;cursor:pointer" onclick="window.open(this.src)"></div>`;
      else html += `<div style="margin-top:6px;padding-top:6px"><a href="${m.fileUrl}" target="_blank" style="color:inherit;text-decoration:underline;font-size:12px">📎 ${m.fileName||'附件'}</a></div>`;
    }
    if (m.orderCard) {
      try {
        const card = JSON.parse(m.orderCard);
        html += `<div style="margin-top:6px;padding:8px;background:rgba(255,255,255,.15);border-radius:8px;font-size:12px">📋 ${card.no}<br>${card.name||''} · ${card.status}</div>`;
      } catch(e) {}
    }
    html += `<div style="font-size:10px;opacity:.5;margin-top:3px;text-align:${align}">${timeStr}</div></div></div>`;
    return html;
  }).join('') || '<div style="text-align:center;padding:40px 0;color:#94a3b8;font-size:14px">暂无消息</div>';

  res.send(`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>消息 - 师傅工作台</title>
<script src="${tailwindSrc}"></script>
<style>*{font-family:-apple-system,'PingFang SC','Microsoft YaHei',sans-serif}body{background:#f1f5f9}</style></head><body>
<div class="flex h-screen">
  <aside class="w-56 bg-slate-900 text-white flex flex-col flex-shrink-0">
    <div class="p-5 border-b border-slate-700"><h1 class="text-base font-bold text-green-400">🔧 师傅工作台</h1><p class="text-xs text-slate-400 mt-1">${tech.name}</p></div>
    <nav class="flex-1 p-3 space-y-1">
      <a href="/tech/dashboard" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的工单</a>
      <a href="/tech/profile" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的绩效</a>
      <a href="/tech/messages" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm bg-white/10">📨 消息</a>
      <a href="#" onclick="showBulletinHistory();return false" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">历史公告</a>
      <div class="border-t border-slate-700 my-2"></div>
      <a href="/tech/logout" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-red-300 hover:text-red-200">退出</a>
    </nav>
  </aside>
  <main class="flex-1 overflow-y-auto p-6">
    <div class="max-w-4xl mx-auto">
      <div class="mb-6"><h1 class="text-2xl font-bold text-slate-800">消息</h1><p class="text-sm text-slate-500 mt-1">店内沟通，可发送消息给管理员</p></div>
      <div class="bg-white rounded-xl border">
        <div id="msgList" style="min-height:300px;max-height:500px;overflow-y:auto;padding:16px">${rows}</div>
        <div style="border-top:1px solid #e2e8f0;padding:12px 16px;display:flex;gap:8px">
          <input type="text" id="techMsgInput" style="flex:1;border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;font-size:14px;outline:none" placeholder="输入消息..." onkeydown="if(event.key==='Enter')sendTechMsg()">
          <button onclick="sendTechMsg()" style="padding:8px 20px;background:#2563eb;color:#fff;border:none;border-radius:8px;font-size:14px;cursor:pointer">发送</button>
        </div>
      </div>
    </div>
  </main>
</div>
<script>
function sendTechMsg(){
  var input=document.getElementById('techMsgInput');
  var content=input.value.trim();
  if(!content)return;
  fetch('/api/tech/messages/send',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'content='+encodeURIComponent(content)}).then(function(r){return r.json()}).then(function(d){
    if(d.ok){input.value='';location.reload();}
    else alert(d.error||'发送失败');
  });
}
function showBulletinHistory(){
  fetch("/api/bulletins").then(function(r){return r.json()}).then(function(d){
    var b=d.bulletins||[];
    if(b.length===0){alert('暂无历史公告');return}
    var list=b.map(function(i){return '<div style="padding:10px 0;border-bottom:1px solid #eee"><div style="font-size:12px;color:#999;margin-bottom:4px">'+safeDate(i.createdAt)+'</div><div style="font-size:14px;color:#333;white-space:pre-wrap">'+i.content+'</div></div>'}).join('');
    var div=document.createElement("div");
    div.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;z-index:999";
    div.onclick=function(e){if(e.target===this)this.remove()};
    div.innerHTML='<div style="background:#fff;border-radius:16px;padding:24px;width:380px;max-width:90vw;max-height:80vh;overflow-y:auto;box-shadow:0 20px 60px rgba(0,0,0,.15)"><div style="display:flex;align-items:center;gap:8px;margin-bottom:16px"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg><span style="font-weight:700;font-size:16px">历史公告</span></div>'+list+'<button style="margin-top:16px;width:100%;padding:9px 0;background:#1a1d29;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer" onclick="this.parentNode.parentNode.remove()">关闭</button></div>';
    document.body.appendChild(div);
  });
}
setInterval(function(){location.reload()},30000);
</script>
</body></html>`);
});

// 师傅端发送消息 API
app.post('/api/tech/messages/send', requireTech, (req, res) => {
  try {
    const data = readData();
    const tech = req.session.techUser;
    const content = (req.body.content||'').trim();
    if (!content) return res.json({ok:false, error:'消息不能为空'});
    const msg = {
      id: Date.now().toString() + Math.random().toString(36).slice(2,6),
      senderId: 'tech_'+tech.id,
      senderName: tech.name + ' (师傅)',
      target: '__all__',
      targetName: '所有人',
      content: content,
      encrypted: false,
      timestamp: new Date().toISOString(),
      readBy: []
    };
    if (!data.messages) data.messages = [];
    data.messages.push(msg);
    if (data.messages.length > 1000) data.messages = data.messages.slice(-1000);
    saveData(data);
    res.json({ok:true});
  } catch(e) { res.json({ok:false, error:e.message}); }
});

// 师傅端消息轮询 API
app.get('/api/tech/messages', requireTech, (req, res) => {
  const data = readData();
  const techName = req.session.techUser.name;
  const total = (data.messages||[]).filter(m => m.target === '__all__').length;
  const lastSeen = parseInt(req.query.last) || 0;
  res.json({ newCount: Math.max(0, total - lastSeen), total: total });
});

// 师傅端 - 订货查询
app.get('/tech/purchases', requireTech, (req, res) => {
  const data = readData();
  const tech = req.session.techUser;
  const list = (data.purchases||[]).slice().reverse();
  const rows = list.map(p => {
    const stLabel = {pending:'待下单',ordered:'已下单',partial:'部分到货',received:'已到货',cancelled:'已取消'};
    const stColor = {pending:'bg-orange-100 text-orange-600',ordered:'bg-blue-100 text-blue-600',partial:'bg-yellow-100 text-yellow-700',received:'bg-green-100 text-green-700',cancelled:'bg-red-100 text-red-600'};
    const itemsCount = (p.items||[]).length;
    return `<tr class="border-b hover:bg-slate-50"><td class="px-4 py-3 font-mono text-xs">${p.purchaseNo}</td><td class="px-4 py-3 text-sm">${p.supplierName||'-'}</td><td class="px-4 py-3 text-center">${itemsCount}</td><td class="px-4 py-3"><span class="badge ${stColor[p.status]||''}">${stLabel[p.status]||p.status}</span></td><td class="px-4 py-3 text-xs text-slate-500">${safeDateShort(p.createdAt)}</td><td class="px-4 py-3"><a href="/purchase/${p.id}" class="text-blue-600 text-xs hover:underline" target="_blank">查看</a></td></tr>`;
  }).join('') || '<tr><td colspan="6" class="text-center py-8 text-slate-400">暂无订货记录</td></tr>';
  const ts = '/js/tailwind.js';
  res.send('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>📦 订货查询 - 师傅工作台</title><script src="'+ts+'"></script><style>*{font-family:-apple-system,\'PingFang SC\',\'Microsoft YaHei\',sans-serif}body{background:#f1f5f9}.badge{padding:2px 10px;border-radius:999px;font-size:.75rem;font-weight:600}</style></head><body><div class="flex h-screen"><aside class="w-56 bg-slate-900 text-white flex flex-col flex-shrink-0"><div class="p-5 border-b border-slate-700"><h1 class="text-base font-bold text-green-400">🔧 师傅工作台</h1><p class="text-xs text-slate-400 mt-1">'+tech.name+'</p></div><nav class="flex-1 p-3 space-y-1"><a href="/tech/dashboard" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的工单</a><a href="/tech/profile" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的绩效</a><a href="/tech/messages" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📨 消息</a><a href="/tech/purchases" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm bg-white/10">📦 订货查询</a><a href="/tech/knowledge" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📚 维修知识库</a><a href="/tech/transfers" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">🔄 门店调货</a><div class="border-t border-slate-700 my-2"></div><a href="/tech/logout" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-red-300 hover:text-red-200">退出</a></nav></aside><main class="flex-1 overflow-y-auto p-6"><div class="max-w-6xl mx-auto"><div class="mb-6"><h1 class="text-2xl font-bold text-slate-800">📦 订货查询</h1><p class="text-sm text-slate-500 mt-1">查看采购订货记录</p></div><div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-3">单号</th><th class="px-4 py-3">供应商</th><th class="px-4 py-3 text-center">项目数</th><th class="px-4 py-3">状态</th><th class="px-4 py-3">日期</th><th class="px-4 py-3">操作</th></tr></thead><tbody>'+rows+'</tbody></table></div></div></main></div></body></html>');
});

// 师傅端 - 维修知识库
app.get('/tech/knowledge', requireTech, (req, res) => {
  const data = readData();
  const tech = req.session.techUser;
  const kw = (req.query.keyword||'').trim().toLowerCase();
  let articles = data.knowledge || [];
  if (kw) articles = articles.filter(a => (a.title||'').toLowerCase().includes(kw) || (a.content||'').toLowerCase().includes(kw));
  articles = articles.slice().reverse();
  const cards = articles.map(a => '<div class="bg-white rounded-xl border p-5 hover:shadow-md transition-shadow"><h3 class="font-semibold mb-1">'+a.title+'</h3><div class="text-xs text-slate-400 mb-2">'+(a.category||'通用')+' · '+(a.author||'')+' · '+safeDateShort(a.createdAt)+'</div><p class="text-sm text-slate-600 whitespace-pre-wrap">'+((a.content||'').substring(0,300))+((a.content||'').length>300?'...':'')+'</p></div>').join('') || '<div class="text-center py-12 text-slate-400 col-span-full">暂无知识库内容</div>';
  const ts2 = '/js/tailwind.js';
  res.send('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>📚 维修知识库 - 师傅工作台</title><script src="'+ts2+'"></script><style>*{font-family:-apple-system,\'PingFang SC\',\'Microsoft YaHei\',sans-serif}body{background:#f1f5f9}</style></head><body><div class="flex h-screen"><aside class="w-56 bg-slate-900 text-white flex flex-col flex-shrink-0"><div class="p-5 border-b border-slate-700"><h1 class="text-base font-bold text-green-400">🔧 师傅工作台</h1><p class="text-xs text-slate-400 mt-1">'+tech.name+'</p></div><nav class="flex-1 p-3 space-y-1"><a href="/tech/dashboard" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的工单</a><a href="/tech/profile" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的绩效</a><a href="/tech/messages" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📨 消息</a><a href="/tech/purchases" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📦 订货查询</a><a href="/tech/knowledge" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm bg-white/10">📚 维修知识库</a><a href="/tech/transfers" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">🔄 门店调货</a><div class="border-t border-slate-700 my-2"></div><a href="/tech/logout" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-red-300 hover:text-red-200">退出</a></nav></aside><main class="flex-1 overflow-y-auto p-6"><div class="max-w-6xl mx-auto"><div class="mb-6"><h1 class="text-2xl font-bold text-slate-800">📚 维修知识库</h1><p class="text-sm text-slate-500 mt-1">查阅维修知识和技术资料</p></div><form class="mb-4"><input type="text" name="keyword" value="'+(req.query.keyword||'')+'" placeholder="搜索知识库..." class="w-full max-w-md border rounded-lg px-3 py-2 text-sm" onchange="this.form.submit()"></form><div class="grid grid-cols-1 md:grid-cols-2 gap-4">'+cards+'</div></div></main></div></body></html>');
});

// 师傅端 - 门店调货查询
app.get('/tech/transfers', requireTech, (req, res) => {
  const data = readData();
  const tech = req.session.techUser;
  const stores = data.stores || [];
  const storeMap = {}; stores.forEach(s => storeMap[s.id] = s.name);
  const list = (data.transfers||[]).slice().reverse();
  const stLabel = {pending:'待核准',requested:'待核准',approved:'已核准',packing:'打包中',packed:'已打包',delivering:'配送中',received:'已签收',cancelled:'已取消'};
  const stTag = {pending:'bg-orange-100 text-orange-600',requested:'bg-orange-100 text-orange-600',approved:'bg-blue-100 text-blue-600',packing:'bg-yellow-100 text-yellow-700',packed:'bg-purple-100 text-purple-600',delivering:'bg-cyan-100 text-cyan-600',received:'bg-green-100 text-green-700',cancelled:'bg-red-100 text-red-600'};
  const rows = list.map(t => '<tr class="border-b hover:bg-slate-50"><td class="px-4 py-3 font-mono text-xs">'+t.transferNo+'</td><td class="px-4 py-3 text-sm">'+(storeMap[t.fromStoreId]||t.fromStoreName||'-')+'</td><td class="px-4 py-3 text-sm">'+(storeMap[t.toStoreId]||t.toStoreName||'-')+'</td><td class="px-4 py-3 text-center">'+((t.items||[]).length)+'</td><td class="px-4 py-3"><span class="badge '+(stTag[t.status]||'')+'">'+(stLabel[t.status]||t.status)+'</span></td><td class="px-4 py-3 text-xs text-slate-500">'+safeDateShort(t.createdAt)+'</td><td class="px-4 py-3"><a href="/transfer/'+t.id+'" class="text-blue-600 text-xs hover:underline" target="_blank">查看</a></td></tr>').join('') || '<tr><td colspan="7" class="text-center py-8 text-slate-400">暂无调货记录</td></tr>';
  const ts3 = '/js/tailwind.js';
  res.send('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>🔄 门店调货 - 师傅工作台</title><script src="'+ts3+'"></script><style>*{font-family:-apple-system,\'PingFang SC\',\'Microsoft YaHei\',sans-serif}body{background:#f1f5f9}.badge{padding:2px 10px;border-radius:999px;font-size:.75rem;font-weight:600}</style></head><body><div class="flex h-screen"><aside class="w-56 bg-slate-900 text-white flex flex-col flex-shrink-0"><div class="p-5 border-b border-slate-700"><h1 class="text-base font-bold text-green-400">🔧 师傅工作台</h1><p class="text-xs text-slate-400 mt-1">'+tech.name+'</p></div><nav class="flex-1 p-3 space-y-1"><a href="/tech/dashboard" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的工单</a><a href="/tech/profile" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的绩效</a><a href="/tech/messages" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📨 消息</a><a href="/tech/purchases" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📦 订货查询</a><a href="/tech/knowledge" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">📚 维修知识库</a><a href="/tech/transfers" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm bg-white/10">🔄 门店调货</a><div class="border-t border-slate-700 my-2"></div><a href="/tech/logout" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-red-300 hover:text-red-200">退出</a></nav></aside><main class="flex-1 overflow-y-auto p-6"><div class="max-w-6xl mx-auto"><div class="mb-6"><h1 class="text-2xl font-bold text-slate-800">🔄 门店调货</h1><p class="text-sm text-slate-500 mt-1">查看门店间调货记录</p></div><div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-slate-500 bg-slate-50"><th class="px-4 py-3">单号</th><th class="px-4 py-3">调出门店</th><th class="px-4 py-3">调入门店</th><th class="px-4 py-3 text-center">项目数</th><th class="px-4 py-3">状态</th><th class="px-4 py-3">日期</th><th class="px-4 py-3">操作</th></tr></thead><tbody>'+rows+'</tbody></table></div></div></main></div></body></html>');
});





}; // end module.exports
