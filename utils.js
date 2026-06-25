const bcrypt = require('bcryptjs');
const { getDb } = require('./db');

// JSON 文件名 → SQLite 表名映射
const JSON_TO_TABLE = {
  'settings.json': 'settings',
  'orders.json': 'orders',
  'customers.json': 'customers',
  'parts.json': 'parts',
  'suppliers.json': 'suppliers',
  'technicians.json': 'technicians',
  'users.json': 'users',
  'stores.json': 'stores',
  'coupons.json': 'coupons',
  'activity_log.json': 'activity_log',
  'messages.json': 'messages',
  'bulletins.json': 'bulletins',
  'attendance.json': 'attendance',
  'knowledge.json': 'knowledge',
  'followups.json': 'followups'
};

// 从 SQLite 加载整个表作为数组
function loadTable(table) {
  const db = getDb();
  if (!db) return [];
  try {
    const rows = db.prepare('SELECT * FROM [' + table + ']').all();
    return rows.map(function(r) {
      var obj = {};
      Object.keys(r).forEach(function(k) {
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

function readData(file) {
  var table = JSON_TO_TABLE[file];
  if (!table) return {};
  if (table === 'settings') {
    const db = getDb();
    if (!db) return {};
    try {
      const rows = db.prepare('SELECT key, value FROM settings').all();
      var s = {};
      rows.forEach(function(r) {
        try { s[r.key] = JSON.parse(r.value); } catch(e) { s[r.key] = r.value; }
      });
      return s;
    } catch(e) { return {}; }
  }
  return loadTable(table);
}

function writeData(file, data) {
  // 已弃用：系统已全面切换到 SQLite，通过 app.js 的 readData()/saveData() 操作
  // 此函数保留仅用于兼容旧代码，实际不再写入
  console.warn('[utils] writeData 已弃用: ' + file);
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
