const express = require('express');
const router = express.Router();
const { readData, writeData, requireAuth, requireAdmin } = require('../utils');

// 首页
router.get('/', requireAuth, (req, res) => {
  const orders = readData('orders.json');
  const technicians = readData('technicians.json');
  const customers = readData('customers.json');
  
  const stats = {
    total: orders.length,
    pending: orders.filter(o => o.status === '待处理').length,
    processing: orders.filter(o => o.status === '维修中').length,
    completed: orders.filter(o => o.status === '已完成').length,
    technicians: technicians.length,
    customers: customers.length
  };
  
  // 最近工单
  const recentOrders = orders.slice(-10).reverse();
  
  res.render('index', { stats, recentOrders, user: req.session.user });
});

// 工单列表
router.get('/orders', requireAuth, (req, res) => {
  let orders = readData('orders.json');
  const { status, keyword, type, tech } = req.query;
  
  if (status) orders = orders.filter(o => o.status === status);
  if (type) orders = orders.filter(o => o.repairType === type);
  if (tech) orders = orders.filter(o => o.technician === tech);
  if (keyword) {
    orders = orders.filter(o => 
      o.customerName.includes(keyword) || 
      o.customerPhone.includes(keyword) ||
      o.orderNo.includes(keyword)
    );
  }
  
  orders.reverse();
  const technicians = readData('technicians.json');
  res.render('orders', { orders, technicians, user: req.session.user, query: req.query });
});

// 创建工单页
router.get('/orders/create', requireAuth, (req, res) => {
  const technicians = readData('technicians.json');
  const parts = readData('parts.json');
  const customers = readData('customers.json');
  res.render('order_create', { technicians, parts, customers, user: req.session.user, error: null });
});

// 创建工单
router.post('/orders/create', requireAuth, (req, res) => {
  const orders = readData('orders.json');
  const parts = readData('parts.json');
  const customers = readData('customers.json');
  
  const {
    customerName, customerPhone, deviceType, deviceModel,
    devicePassword, repairType, urgency, faultDescription,
    faultPhotos, technician, partsUsed, laborFee, notes
  } = req.body;
  
  const orderNo = 'WX' + Date.now().toString().slice(-8) + String(Math.floor(Math.random() * 100)).padStart(2, '0');
  
  // 解析配件
  let partsList = [];
  let totalPartsCost = 0;
  if (partsUsed) {
    const selectedParts = Array.isArray(partsUsed) ? partsUsed : [partsUsed];
    selectedParts.forEach(pid => {
      const p = parts.find(pp => pp.id === pid);
      if (p) {
        partsList.push({ id: p.id, name: p.name, spec: p.spec, quantity: 1, unitPrice: p.unitPrice });
        totalPartsCost += parseFloat(p.unitPrice) || 0;
      }
    });
  }
  
  const order = {
    id: Date.now().toString(),
    orderNo,
    customerName, customerPhone, deviceType, deviceModel,
    devicePassword: devicePassword || '',
    repairType, urgency: urgency || '普通',
    faultDescription: faultDescription || '',
    faultPhotos: faultPhotos ? faultPhotos.split('\n').filter(p => p.trim()) : [],
    technician: technician || '',
    partsList,
    partsCost: totalPartsCost,
    laborFee: parseFloat(laborFee) || 0,
    totalFee: totalPartsCost + (parseFloat(laborFee) || 0),
    status: technician ? '维修中' : '待处理',
    notes: notes || '',
    rating: 0,
    ratingNote: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    completedAt: '',
    createdBy: req.session.user.name,
    timeline: [{
      action: '创建工单',
      operator: req.session.user.name,
      time: new Date().toISOString()
    }]
  };
  
  orders.push(order);
  writeData('orders.json', orders);
  
  // 更新客户信息
  const existing = customers.find(c => c.phone === customerPhone);
  if (!existing) {
    customers.push({
      id: Date.now().toString(),
      name: customerName,
      phone: customerPhone,
      deviceType: deviceType || '',
      deviceModel: deviceModel || '',
      orderCount: 1,
      totalSpent: order.totalFee,
      createdAt: new Date().toISOString(),
      lastVisit: new Date().toISOString()
    });
  } else {
    existing.orderCount = (existing.orderCount || 0) + 1;
    existing.totalSpent = (existing.totalSpent || 0) + order.totalFee;
    existing.lastVisit = new Date().toISOString();
    existing.deviceType = existing.deviceType || deviceType;
    existing.deviceModel = existing.deviceModel || deviceModel;
  }
  writeData('customers.json', customers);
  
  res.redirect(`/orders/detail/${order.id}`);
});

// 工单详情
router.get('/orders/detail/:id', requireAuth, (req, res) => {
  const orders = readData('orders.json');
  const order = orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).render('error', { message: '工单不存在', user: req.session.user });
  
  const technicians = readData('technicians.json');
  const parts = readData('parts.json');
  res.render('order_detail', { order, technicians, parts, user: req.session.user });
});

// 更新工单状态
router.post('/orders/update-status/:id', requireAuth, (req, res) => {
  const orders = readData('orders.json');
  const order = orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: '工单不存在' });
  
  const { status, technician, notes } = req.body;
  const oldStatus = order.status;
  
  if (status) order.status = status;
  if (technician) order.technician = technician;
  if (notes) order.notes = order.notes ? order.notes + '\n' + notes : notes;
  
  order.updatedAt = new Date().toISOString();
  
  if (status === '已完成') {
    order.completedAt = new Date().toISOString();
  }
  
  order.timeline.push({
    action: status ? `状态变更: ${oldStatus} → ${status}` : '工单更新',
    operator: req.session.user.name,
    time: new Date().toISOString()
  });
  
  writeData('orders.json', orders);
  res.redirect(`/orders/detail/${order.id}`);
});

// 添加配件到工单
router.post('/orders/add-part/:id', requireAuth, (req, res) => {
  const orders = readData('orders.json');
  const order = orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: '工单不存在' });
  
  const { partId, quantity, unitPrice } = req.body;
  const parts = readData('parts.json');
  const part = parts.find(p => p.id === partId);
  
  if (part) {
    order.partsList.push({
      id: part.id,
      name: part.name,
      spec: part.spec || '',
      quantity: parseInt(quantity) || 1,
      unitPrice: parseFloat(unitPrice) || parseFloat(part.unitPrice) || 0
    });
  }
  
  order.partsCost = order.partsList.reduce((sum, p) => sum + p.quantity * p.unitPrice, 0);
  order.totalFee = order.partsCost + order.laborFee;
  order.updatedAt = new Date().toISOString();
  
  order.timeline.push({
    action: '添加配件',
    operator: req.session.user.name,
    time: new Date().toISOString()
  });
  
  writeData('orders.json', orders);
  res.redirect(`/orders/detail/${order.id}`);
});

// 移除配件
router.get('/orders/remove-part/:id/:partIndex', requireAuth, (req, res) => {
  const orders = readData('orders.json');
  const order = orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: '工单不存在' });
  
  order.partsList.splice(parseInt(req.params.partIndex), 1);
  order.partsCost = order.partsList.reduce((sum, p) => sum + p.quantity * p.unitPrice, 0);
  order.totalFee = order.partsCost + order.laborFee;
  order.updatedAt = new Date().toISOString();
  
  order.timeline.push({
    action: '移除配件',
    operator: req.session.user.name,
    time: new Date().toISOString()
  });
  
  writeData('orders.json', orders);
  res.redirect(`/orders/detail/${order.id}`);
});

// 更新人工费
router.post('/orders/update-labor/:id', requireAuth, (req, res) => {
  const orders = readData('orders.json');
  const order = orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: '工单不存在' });
  
  order.laborFee = parseFloat(req.body.laborFee) || 0;
  order.totalFee = order.partsCost + order.laborFee;
  order.updatedAt = new Date().toISOString();
  
  writeData('orders.json', orders);
  res.redirect(`/orders/detail/${order.id}`);
});

// 评价工单
router.post('/orders/rate/:id', requireAuth, (req, res) => {
  const orders = readData('orders.json');
  const order = orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: '工单不存在' });
  
  order.rating = parseInt(req.body.rating) || 0;
  order.ratingNote = req.body.ratingNote || '';
  order.updatedAt = new Date().toISOString();
  
  order.timeline.push({
    action: `客户评价: ${order.rating}星`,
    operator: req.session.user.name,
    time: new Date().toISOString()
  });
  
  writeData('orders.json', orders);
  res.redirect(`/orders/detail/${order.id}`);
});

// 删除工单
router.get('/orders/delete/:id', requireAdmin, (req, res) => {
  let orders = readData('orders.json');
  orders = orders.filter(o => o.id !== req.params.id);
  writeData('orders.json', orders);
  res.redirect('/orders?success=工单已删除');
});

// 工单打印
router.get('/orders/print/:id', requireAuth, (req, res) => {
  const orders = readData('orders.json');
  const order = orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).render('error', { message: '工单不存在', user: req.session.user });
  
  const settings = readData('settings.json');
  res.render('order_print', { order, settings, user: req.session.user });
});

// 转让工单
router.post('/orders/transfer/:id', requireAuth, (req, res) => {
  const orders = readData('orders.json');
  const order = orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: '工单不存在' });
  
  const { technician } = req.body;
  if (technician) {
    const oldTech = order.technician;
    order.technician = technician;
    order.updatedAt = new Date().toISOString();
    order.timeline.push({
      action: `转让师傅: ${oldTech || '无'} → ${technician}`,
      operator: req.session.user.name,
      time: new Date().toISOString()
    });
    writeData('orders.json', orders);
  }
  
  res.redirect(`/orders/detail/${order.id}`);
});

// 客户查询页面
router.get('/track', (req, res) => {
  res.render('track', { order: null, error: null });
});

// 客户查询
router.post('/track', (req, res) => {
  const orders = readData('orders.json');
  const { customerName, customerPhone } = req.body;
  const order = orders.find(o => 
    o.customerName === customerName && o.customerPhone === customerPhone
  );
  
  if (!order) {
    return res.render('track', { order: null, error: '未找到匹配的工单，请检查姓名和电话' });
  }
  
  res.render('track', { order, error: null });
});

module.exports = router;
