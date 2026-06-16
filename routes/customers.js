const express = require('express');
const router = express.Router();
const { readData, writeData, requireAuth } = require('../utils');

// 客户列表
router.get('/customers', requireAuth, (req, res) => {
  let customers = readData('customers.json');
  const orders = readData('orders.json');
  const { keyword } = req.query;
  
  if (keyword) {
    customers = customers.filter(c => 
      c.name.includes(keyword) || c.phone.includes(keyword)
    );
  }
  
  // 附加最近工单
  customers = customers.map(c => {
    c.recentOrders = orders.filter(o => o.customerPhone === c.phone).slice(-3).reverse();
    return c;
  });
  
  customers.reverse();
  res.render('customers', { customers, user: req.session.user, keyword });
});

// 客户详情
router.get('/customers/detail/:id', requireAuth, (req, res) => {
  const customers = readData('customers.json');
  const customer = customers.find(c => c.id === req.params.id);
  if (!customer) return res.status(404).render('error', { message: '客户不存在', user: req.session.user });
  
  const orders = readData('orders.json');
  const customerOrders = orders.filter(o => o.customerPhone === customer.phone).reverse();
  
  res.render('customer_detail', { customer, orders: customerOrders, user: req.session.user });
});

module.exports = router;
