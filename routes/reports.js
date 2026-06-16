const express = require('express');
const router = express.Router();
const { readData, requireAuth } = require('../utils');

// 报表页面
router.get('/reports', requireAuth, (req, res) => {
  res.render('reports', { user: req.session.user });
});

// 报表数据 API
router.get('/api/report-data', requireAuth, (req, res) => {
  const orders = readData('orders.json');
  const technicians = readData('technicians.json');
  const { period } = req.query; // daily, monthly, yearly
  
  const now = new Date();
  let startDate;
  
  switch(period) {
    case 'yearly':
      startDate = new Date(now.getFullYear(), 0, 1);
      break;
    case 'monthly':
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    default: // daily
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  
  const filtered = orders.filter(o => new Date(o.createdAt) >= startDate);
  
  // 收入趋势（按天）
  const revenueTrend = {};
  filtered.forEach(o => {
    const day = new Date(o.createdAt).toLocaleDateString('zh-CN');
    revenueTrend[day] = (revenueTrend[day] || 0) + (o.totalFee || 0);
  });
  
  // 工单量趋势
  const orderTrend = {};
  filtered.forEach(o => {
    const day = new Date(o.createdAt).toLocaleDateString('zh-CN');
    orderTrend[day] = (orderTrend[day] || 0) + 1;
  });
  
  // 类型分布
  const typeDist = {};
  filtered.forEach(o => {
    typeDist[o.repairType] = (typeDist[o.repairType] || 0) + 1;
  });
  
  // 师傅绩效
  const techPerf = {};
  technicians.forEach(t => {
    const techOrders = filtered.filter(o => o.technician === t.name);
    const completed = techOrders.filter(o => o.status === '已完成');
    const rated = completed.filter(o => o.rating > 0);
    techPerf[t.name] = {
      total: techOrders.length,
      completed: completed.length,
      revenue: completed.reduce((s, o) => s + (o.totalFee || 0), 0),
      avgRating: rated.length ? (rated.reduce((s, o) => s + o.rating, 0) / rated.length).toFixed(1) : '-'
    };
  });
  
  // 紧急程度分布
  const urgencyDist = { 普通: 0, 紧急: 0, 特急: 0 };
  filtered.forEach(o => { urgencyDist[o.urgency] = (urgencyDist[o.urgency] || 0) + 1; });
  
  // SLA 超时统计
  const slaHours = readData('settings.json').slaHours || 24;
  const slaBreached = filtered.filter(o => {
    if (o.status === '已完成') {
      const created = new Date(o.createdAt);
      const completed = new Date(o.completedAt);
      return (completed - created) > slaHours * 3600000;
    }
    return false;
  });
  
  res.json({
    summary: {
      total: filtered.length,
      completed: filtered.filter(o => o.status === '已完成').length,
      pending: filtered.filter(o => o.status === '待处理').length,
      totalRevenue: filtered.reduce((s, o) => s + (o.totalFee || 0), 0),
      avgRating: filtered.filter(o => o.rating > 0).reduce((s, o) => s + o.rating, 0) / Math.max(filtered.filter(o => o.rating > 0).length, 1),
      slaBreached: slaBreached.length
    },
    revenueTrend: Object.entries(revenueTrend).map(([date, amount]) => ({ date, amount: amount.toFixed(2) })),
    orderTrend: Object.entries(orderTrend).map(([date, count]) => ({ date, count })),
    typeDist: Object.entries(typeDist).map(([type, count]) => ({ type: type || '未指定', count })),
    urgencyDist: Object.entries(urgencyDist).map(([urgency, count]) => ({ urgency, count })),
    techPerf: Object.entries(techPerf).map(([name, data]) => ({ name, ...data }))
  });
});

// CSV 导出
router.get('/api/export-csv', requireAuth, (req, res) => {
  const orders = readData('orders.json');
  const { startDate, endDate } = req.query;
  
  let filtered = orders;
  if (startDate) filtered = filtered.filter(o => new Date(o.createdAt) >= new Date(startDate));
  if (endDate) filtered = filtered.filter(o => new Date(o.createdAt) <= new Date(endDate + 'T23:59:59'));
  
  const headers = ['工单号', '客户姓名', '客户电话', '设备类型', '电脑型号', '维修类型', '紧急程度', '师傅', '状态', '配件费', '人工费', '总费用', '评价', '创建时间', '完成时间'];
  const rows = filtered.map(o => [
    o.orderNo, o.customerName, o.customerPhone, o.deviceType, o.deviceModel,
    o.repairType, o.urgency, o.technician, o.status,
    o.partsCost, o.laborFee, o.totalFee,
    o.rating > 0 ? o.rating + '星' : '未评价',
    new Date(o.createdAt).toLocaleString('zh-CN'),
    o.completedAt ? new Date(o.completedAt).toLocaleString('zh-CN') : ''
  ]);
  
  let csv = '\uFEFF' + headers.join(',') + '\n';
  rows.forEach(row => {
    csv += row.map(v => `"${v || ''}"`).join(',') + '\n';
  });
  
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename=维修报表.csv');
  res.send(csv);
});

module.exports = router;
