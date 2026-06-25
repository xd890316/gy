const express = require('express');
const router = express.Router();
const axios = require('axios');
const { readData, requireAuth } = require('../utils');
const { getDb } = require('../db');

// 从 SQLite 加载设置
function loadSettings() {
  const db = getDb();
  if (!db) return {};
  try {
    const rows = db.prepare('SELECT key, value FROM settings').all();
    const s = {};
    rows.forEach(function(r) {
      try { s[r.key] = JSON.parse(r.value); } catch(e) { s[r.key] = r.value; }
    });
    return s;
  } catch(e) { return {}; }
}

// AI 助手
router.post('/ai/chat', requireAuth, async (req, res) => {
  const { message } = req.body;
  const settings = loadSettings();
  
  if (!settings.aiApiKey) {
    return res.json({ reply: '⚠️ 请先在系统设置中配置 AI API Key' });
  }
  
  try {
    const response = await axios.post(`${settings.aiBaseUrl}/v1/chat/completions`, {
      model: settings.aiModel || 'deepseek-chat',
      messages: [
        { role: 'system', content: '你是一个电脑维修专家助手，帮助维修师傅诊断故障、提供维修建议。请用中文回答。' },
        { role: 'user', content: message }
      ],
      temperature: 0.7,
      max_tokens: 2000
    }, {
      headers: {
        'Authorization': `Bearer ${settings.aiApiKey}`,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });
    
    res.json({ reply: response.data.choices[0].message.content });
  } catch (error) {
    console.error('AI Error:', error.message);
    res.json({ reply: '⚠️ AI 服务调用失败，请检查 API Key 和网络连接。错误：' + error.message });
  }
});

// 从 SQLite 加载订单
function loadOrders() {
  const db = getDb();
  if (!db) return [];
  try {
    const rows = db.prepare('SELECT * FROM orders').all();
    return rows.map(function(r) {
      var obj = {};
      var keys = Object.keys(r);
      keys.forEach(function(k) {
        var camelKey = k.replace(/_([a-z])/g, function(m, c) { return c.toUpperCase(); });
        if (typeof r[k] === 'string' && (r[k].startsWith('[') || r[k].startsWith('{'))) {
          try { obj[camelKey] = JSON.parse(r[k]); } catch(e) { obj[camelKey] = r[k]; }
        } else {
          obj[camelKey] = r[k];
        }
      });
      return obj;
    });
  } catch(e) { return []; }
}

// 仪表盘统计 API
router.get('/dashboard-stats', requireAuth, (req, res) => {
  const orders = loadOrders();
  const settings = loadSettings();
  const slaHours = settings.slaHours || 24;
  
  const now = new Date();
  const today = now.toDateString();
  
  const todayOrders = orders.filter(o => new Date(o.createdAt).toDateString() === today);
  const pendingSla = orders.filter(o => {
    if (o.status === '已完成' || o.status === '已取消') return false;
    const created = new Date(o.createdAt);
    return (now - created) > slaHours * 3600000;
  });
  
  res.json({
    todayNew: todayOrders.length,
    todayRevenue: todayOrders.reduce((s, o) => s + (o.totalFee || 0), 0).toFixed(2),
    pendingSla: pendingSla.length,
    totalPending: orders.filter(o => o.status !== '已完成' && o.status !== '已取消').length,
    statusStats: {
      pending: orders.filter(o => o.status === '待处理').length,
      processing: orders.filter(o => o.status === '维修中').length,
      completed: orders.filter(o => o.status === '已完成').length,
      cancelled: orders.filter(o => o.status === '已取消').length
    }
  });
});

// SLA 检查（批量标记超时）
router.post('/check-sla', requireAuth, (req, res) => {
  const orders = loadOrders();
  const settings = loadSettings();
  const slaHours = settings.slaHours || 24;
  const now = new Date();
  
  let marked = 0;
  orders.forEach(o => {
    if (o.status !== '已完成' && o.status !== '已取消') {
      const created = new Date(o.createdAt);
      if ((now - created) > slaHours * 3600000 && !o.slaBreached) {
        o.slaBreached = true;
        o.slaBreachedAt = now.toISOString();
        o.timeline = o.timeline || [];
        o.timeline.push({
          action: 'SLA 超时预警',
          operator: '系统',
          time: now.toISOString()
        });
        marked++;
      }
    }
  });
  
  // 保存修改到 SQLite
  if (marked > 0) {
    const db = getDb();
    if (db) {
      try {
        // 将 orders 序列化为 JSON 字符串存入 SQLite
        // 先读出现有完整的 data 对象，替换 orders 后保存
        var upsert = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
        upsert.run('_sla_marked', JSON.stringify(marked));
        // 直接更新 orders 表中受影响的行
        var updateStmt = db.prepare('UPDATE orders SET sla_breached = ?, sla_breached_at = ?, timeline = ? WHERE id = ?');
        var tx = db.transaction(function() {
          orders.forEach(function(o) {
            if (o.slaBreached) {
              updateStmt.run(o.slaBreached ? 1 : 0, o.slaBreachedAt || null, JSON.stringify(o.timeline || []), o.id);
            }
          });
        });
        tx();
      } catch(e) { console.error('[SLA] 保存失败:', e.message); }
    }
  }
  res.json({ marked, message: '已标记 ' + marked + ' 个超时工单' });
});

module.exports = router;
