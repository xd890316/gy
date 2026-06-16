const express = require('express');
const router = express.Router();
const { readData, writeData, requireAuth, requireAdmin } = require('../utils');

// 配件列表
router.get('/parts', requireAuth, (req, res) => {
  const parts = readData('parts.json');
  res.render('parts', { parts, user: req.session.user });
});

// 添加配件
router.post('/parts/add', requireAdmin, (req, res) => {
  const parts = readData('parts.json');
  const { name, spec, quantity, unitPrice, supplier } = req.body;
  parts.push({
    id: Date.now().toString(),
    name,
    spec: spec || '',
    quantity: parseInt(quantity) || 0,
    unitPrice: parseFloat(unitPrice) || 0,
    supplier: supplier || '',
    createdAt: new Date().toISOString()
  });
  writeData('parts.json', parts);
  res.redirect('/parts?success=配件添加成功');
});

// 编辑配件
router.post('/parts/edit/:id', requireAdmin, (req, res) => {
  const parts = readData('parts.json');
  const idx = parts.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.redirect('/parts?error=配件不存在');
  
  const { name, spec, quantity, unitPrice, supplier } = req.body;
  parts[idx].name = name || parts[idx].name;
  parts[idx].spec = spec || parts[idx].spec;
  parts[idx].quantity = parseInt(quantity) || 0;
  parts[idx].unitPrice = parseFloat(unitPrice) || 0;
  parts[idx].supplier = supplier || parts[idx].supplier;
  
  writeData('parts.json', parts);
  res.redirect('/parts?success=配件更新成功');
});

// 删除配件
router.get('/parts/delete/:id', requireAdmin, (req, res) => {
  let parts = readData('parts.json');
  parts = parts.filter(p => p.id !== req.params.id);
  writeData('parts.json', parts);
  res.redirect('/parts?success=配件已删除');
});

module.exports = router;
