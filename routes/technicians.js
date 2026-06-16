const express = require('express');
const router = express.Router();
const { readData, writeData, requireAuth, requireAdmin } = require('../utils');

// 师傅列表
router.get('/technicians', requireAuth, (req, res) => {
  const technicians = readData('technicians.json');
  const orders = readData('orders.json');
  
  // 统计每个师傅的工单数
  const stats = {};
  technicians.forEach(t => {
    stats[t.id] = {
      total: orders.filter(o => o.technician === t.name).length,
      completed: orders.filter(o => o.technician === t.name && o.status === '已完成').length,
      avgRating: 0
    };
    const rated = orders.filter(o => o.technician === t.name && o.rating > 0);
    stats[t.id].avgRating = rated.length ? (rated.reduce((s, o) => s + o.rating, 0) / rated.length).toFixed(1) : 0;
  });
  
  res.render('technicians', { technicians, stats, user: req.session.user });
});

// 添加师傅
router.post('/technicians/add', requireAdmin, (req, res) => {
  const technicians = readData('technicians.json');
  const { name, phone, skills } = req.body;
  technicians.push({
    id: Date.now().toString(),
    name,
    phone: phone || '',
    skills: skills || '',
    createdAt: new Date().toISOString(),
    status: 'active'
  });
  writeData('technicians.json', technicians);
  res.redirect('/technicians?success=师傅添加成功');
});

// 删除师傅
router.get('/technicians/delete/:id', requireAdmin, (req, res) => {
  let technicians = readData('technicians.json');
  technicians = technicians.filter(t => t.id !== req.params.id);
  writeData('technicians.json', technicians);
  res.redirect('/technicians?success=师傅已删除');
});

module.exports = router;
