const express = require('express');
const router = express.Router();
const axios = require('axios');
const { readData, requireAuth } = require('../utils');

// AI 助手
router.post('/ai/chat', requireAuth, async (req, res) => {
  const { message } = req.body;
  const settings = readData('settings.json');
  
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

// 仪表盘统计 API
router.get('/dashboard-stats', requireAuth, (req, res) => {
  const orders = readData('orders.json');
  const slaHours = readData('settings.json').slaHours || 24;
  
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
  const orders = readData('orders.json');
  const slaHours = readData('settings.json').slaHours || 24;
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
  
  writeData('orders.json', orders);
  res.json({ marked, message: `已标记 ${marked} 个超时工单` });
});

module.exports = router;
