const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { readData, writeData } = require('../utils');

// 登录页
router.get('/login', (req, res) => {
  if (req.session.user) return res.redirect('/');
  res.render('login', { error: null });
});

// 登录
router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  const users = readData('users.json');
  const user = users.find(u => u.username === username);
  
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.render('login', { error: '用户名或密码错误' });
  }
  
  req.session.user = { id: user.id, username: user.username, role: user.role, name: user.name };
  res.redirect('/');
});

// 注销
router.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/login');
});

// 用户管理页
router.get('/users', requireAdmin, (req, res) => {
  const users = readData('users.json');
  res.render('users', { users, user: req.session.user });
});

// 添加用户
router.post('/users/add', requireAdmin, (req, res) => {
  const users = readData('users.json');
  const { username, password, name, role } = req.body;
  if (users.find(u => u.username === username)) {
    return res.redirect('/users?error=用户名已存在');
  }
  users.push({
    id: Date.now().toString(),
    username,
    password: bcrypt.hashSync(password, 10),
    name,
    role: role || 'staff'
  });
  writeData('users.json', users);
  res.redirect('/users?success=用户添加成功');
});

// 删除用户
router.get('/users/delete/:id', requireAdmin, (req, res) => {
  let users = readData('users.json');
  users = users.filter(u => u.id !== req.params.id);
  writeData('users.json', users);
  res.redirect('/users?success=用户已删除');
});

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).render('error', { message: '权限不足', user: req.session.user });
  }
  next();
}

module.exports = router;
