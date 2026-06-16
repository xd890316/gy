const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

function readData(file) {
  const filePath = path.join(__dirname, '..', 'data', file);
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

function writeData(file, data) {
  const filePath = path.join(__dirname, '..', 'data', file);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

// 认证中间件
function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).render('error', { 
      message: '权限不足',
      user: req.session.user
    });
  }
  next();
}

module.exports = { readData, writeData, requireAuth, requireAdmin };
