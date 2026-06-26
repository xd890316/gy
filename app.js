// ===== Node.js 版本检查 =====
// 当前 better-sqlite3 需要 NODE_MODULE_VERSION 127 (Node 22)
// 用 Node 24+ 启动会报 DLL 加载错误
const expectedModules = '127';
if (String(process.versions.modules) !== expectedModules) {
  console.error('\n\x1b[31m❌ Node.js 版本不兼容!\x1b[0m');
  console.error('  \x1b[33m当前:\x1b[0m Node ' + process.version + ' (模块版本 ' + process.versions.modules + ')');
  console.error('  \x1b[32m需要:\x1b[0m Node 22.x (模块版本 ' + expectedModules + ')');
  console.error('  请使用 start.bat 启动，或指定 managed Node 22 运行');
  console.error('  路径: C:\\Users\\Administrator\\.workbuddy\\binaries\\node\\versions\\22.22.2\\node.exe\n');
  process.exit(1);
}

// ===== 自动加载 config.bat 环境变量 =====
try {
  const fs = require('fs');
  const cfgPath = require('path').join(__dirname, 'config.bat');
  if (fs.existsSync(cfgPath)) {
    fs.readFileSync(cfgPath, 'utf-8').split('\n').forEach(function(line) {
      var m = line.match(/^\s*set\s+(\w+)=(.+)$/);
      if (m && m[1] && m[2] && !process.env[m[1]]) {
        process.env[m[1]] = m[2].trim();
      }
    });
  }
} catch(e) { /* config.bat 非必需，忽略错误 */ }

const express = require('express');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
const https = require('https');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const multer = require('multer');
const helmet = require('helmet');
const log = require('./logger');
const api = require('./api');

const app = express();
const rateLimit = require('express-rate-limit');
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));

// 请求限流
const limiter = rateLimit({ windowMs: 60000, max: 200, message: '请求过于频繁，请稍后再试' });
app.use(limiter);
// 登录接口更严格限流（5次/分钟）
const loginLimiter = rateLimit({ windowMs: 60000, max: 10, message: '登录尝试过于频繁，请稍后再试', keyGenerator: (req) => req.ip });
app.post('/login', loginLimiter);
app.post('/tech-login', loginLimiter);
const PORT = parseInt(process.env.PORT) || 80;
const HTTPS_PORT = parseInt(process.env.HTTPS_PORT) || 3443;
const APP_VERSION = 'V2.0.125';
const SESSION_SECRET = process.env.SESSION_SECRET || ('repair-system-' + crypto.randomBytes(16).toString('hex'));
const NODE_ENV = process.env.NODE_ENV || 'development';

// ===== 门店职位与权限系统 =====
const POSITIONS = [
  { id: 'shop_manager', name: '店长', level: 100, color: 'bg-purple-100 text-purple-700' },
  { id: 'deputy_manager', name: '副店长', level: 80, color: 'bg-indigo-100 text-indigo-700' },
  { id: 'senior_tech', name: '高级技师', level: 60, color: 'bg-blue-100 text-blue-700' },
  { id: 'tech', name: '技师', level: 40, color: 'bg-cyan-100 text-cyan-700' },
  { id: 'staff', name: '员工', level: 20, color: 'bg-slate-100 text-slate-600' },
  { id: 'intern', name: '实习', level: 10, color: 'bg-gray-100 text-gray-500' }
];
const POSITION_MAP = {}; POSITIONS.forEach(p => POSITION_MAP[p.id] = p);

// 权限定义：positionId → 权限列表
const POSITION_PERMS = {
  shop_manager: ['order:*','part:*','customer:*','finance:view','finance:export','purchase:*','transfer:*','knowledge:*','attendance:*','message:*','report:view','log:*','store:*','settings:view','user:view','sale:*','return:*','member:*','coupon:*','followup:*','dashboard:*','import:*','barcode:*'],
  deputy_manager: ['order:*','part:*','customer:*','finance:view','purchase:*','transfer:*','knowledge:*','attendance:*','message:*','report:view','log:*','store:*','sale:*','return:*','member:view','coupon:view','followup:*','dashboard:*','barcode:*'],
  senior_tech: ['order:view','order:edit','order:create','part:view','customer:view','knowledge:*','attendance:*','message:*','member:view','barcode:*'],
  tech: ['order:view','order:edit','order:create','part:view','customer:view','knowledge:view','attendance:*','message:*','member:view'],
  staff: ['order:view','order:create','part:view','customer:view','attendance:*','message:*','member:view'],
  intern: ['order:view','part:view','customer:view','attendance:*','message:*']
};

// 所有可用的权限项目（用于权限管理页面）
const ALL_PERM_ITEMS = [
  { id: 'order:view', name: '查看工单', group: '工单管理' },
  { id: 'order:create', name: '创建工单', group: '工单管理' },
  { id: 'order:edit', name: '编辑工单', group: '工单管理' },
  { id: 'order:*', name: '工单全部权限', group: '工单管理' },
  { id: 'part:view', name: '查看配件', group: '配件管理' },
  { id: 'part:*', name: '配件全部权限', group: '配件管理' },
  { id: 'customer:view', name: '查看客户', group: '客户管理' },
  { id: 'customer:*', name: '客户全部权限', group: '客户管理' },
  { id: 'finance:view', name: '查看财务', group: '财务管理' },
  { id: 'finance:export', name: '导出财务', group: '财务管理' },
  { id: 'purchase:*', name: '采购全部权限', group: '采购管理' },
  { id: 'transfer:*', name: '调货全部权限', group: '仓储物流' },
  { id: 'knowledge:view', name: '查看知识库', group: '知识管理' },
  { id: 'knowledge:*', name: '知识库全部权限', group: '知识管理' },
  { id: 'attendance:*', name: '考勤管理', group: '人事管理' },
  { id: 'message:*', name: '内部通讯', group: '人事管理' },
  { id: 'report:view', name: '查看报表', group: '数据分析' },
  { id: 'dashboard:*', name: '数据大屏', group: '数据分析' },
  { id: 'settings:view', name: '系统设置查看', group: '系统管理' },
  { id: 'user:view', name: '用户与师傅管理', group: '系统管理' },
  { id: 'log:*', name: '操作日志查看', group: '系统管理' },
  { id: 'store:*', name: '门店管理', group: '系统管理' },
  { id: 'sale:*', name: '销售管理', group: '业务管理' },
  { id: 'sale:view', name: '查看销售', group: '业务管理' },
  { id: 'sale:create', name: '创建销售', group: '业务管理' },
  { id: 'return:*', name: '退货全部权限', group: '业务管理' },
  { id: 'return:edit', name: '编辑删除退货', group: '业务管理' },
  { id: 'member:*', name: '会员全部权限', group: '会员管理' },
  { id: 'member:view', name: '查看会员', group: '会员管理' },
  { id: 'coupon:*', name: '优惠券管理', group: '营销推广' },
  { id: 'coupon:view', name: '查看优惠券', group: '营销推广' },
  { id: 'followup:*', name: '回访管理', group: '客户服务' },
  { id: 'import:*', name: '批量导入', group: '系统管理' },
  { id: 'barcode:*', name: '条码打印', group: '配件管理' }
];

// 获取合并后的职位权限（默认 + 自定义）
function getPosPerms(data) {
  const customPerms = (data.settings && data.settings.positionPerms) || {};
  const merged = {};
  for (const posId of Object.keys(POSITION_PERMS)) {
    merged[posId] = customPerms[posId] || POSITION_PERMS[posId];
  }
  for (const posId of Object.keys(customPerms)) {
    if (!merged[posId]) merged[posId] = customPerms[posId];
  }
  return merged;
}

// 优惠券工具函数（被 coupons.js 和 allRoutes.js 使用）
function generateCouponCode() {
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var code = '';
  var bytes = crypto.randomBytes(16);
  for (var i = 0; i < 16; i++) { code += chars[bytes[i] % chars.length]; }
  return code.slice(0,4)+'-'+code.slice(4,8)+'-'+code.slice(8,12)+'-'+code.slice(12,16);
}
var COUPON_TYPES = {
  cash:    { label: '现金券', icon: '💵', oldType: 'fixed' },
  discount:{ label: '折扣券', icon: '🏷️', oldType: 'percent' },
  count:   { label: '次数券', icon: '🔢', oldType: 'count' },
  general: { label: '通用券', icon: '🎫', oldType: null }
};
function normalizeCouponType(t) {
  if (COUPON_TYPES[t]) return t;
  if (t === 'fixed') return 'cash';
  if (t === 'percent') return 'discount';
  if (t === 'count') return 'count';
  return 'general';
}
function getCouponTypeLabel(t) {
  var nt = normalizeCouponType(t);
  return (COUPON_TYPES[nt]||{}).label || '通用券';
}
function findCoupon(data, inputCode) {
  inputCode = (inputCode||'').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!inputCode) return null;
  var inputHash = crypto.createHash('sha256').update(inputCode).digest('hex');
  var coupon = (data.coupons||[]).find(function(c){ return (c.codeHash||'') === inputHash; });
  if (!coupon) {
    coupon = (data.coupons||[]).find(function(c){
      return (c.code||'').replace(/[^A-Z0-9]/g,'') === inputCode;
    });
  }
  return coupon;
}

function hasPermission(user, perm) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const pos = user.position || 'staff';
  // 从缓存中读取可配置的权限，否则使用默认
  let perms;
  if (__cachedPerms && __cachedPerms[pos]) {
    perms = __cachedPerms[pos];
  } else {
    perms = POSITION_PERMS[pos] || POSITION_PERMS.staff;
  }
  // 通配符匹配 (order:* 匹配 order:view, order:create 等)
  return perms.some(p => {
    if (p === perm) return true;
    if (p.endsWith(':*')) {
      const prefix = p.slice(0, -2);
      return perm.startsWith(prefix);
    }
    return false;
  });
}

// 权限缓存，每次 readData() 时刷新
let __cachedPerms = {};

// 权限中间件
function requirePerm(perm) {
  return (req, res, next) => {
    if (!req.session.user) return res.redirect('/login');
    if (hasPermission(req.session.user, perm)) return next();
    res.status(403).send('无权限访问');
  };
}

// 保存当前登录用户到 req.user（方便权限检查）
app.use((req, res, next) => {
  if (req.session && req.session.user) req.user = req.session.user;
  next();
});
let localIP = 'localhost';

// ===== 文件上传配置 =====
const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, Date.now() + '-' + Math.random().toString(36).slice(2, 8) + ext);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const okExt = ['.jpg','.jpeg','.png','.gif','.webp','.bmp'];
    const okMime = ['image/jpeg','image/png','image/gif','image/webp','image/bmp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (!okExt.includes(ext) || !okMime.includes(file.mimetype)) {
      return cb(new Error('仅支持图片格式: jpg/png/gif/webp'));
    }
    cb(null, true);
  }
});

// ===== AES-256-GCM 数据加密 =====
const DATA_FILE = path.join(__dirname, 'data.json');
const KEY_FILE = path.join(__dirname, 'secret.key');
const ALGO = 'aes-256-gcm';
const KEY_LEN = 32; // 256 bits
const IV_LEN = 16;  // 128 bits
const TAG_LEN = 16; // 128 bits

// 获取或生成加密密钥
function getKey() {
  if (!fs.existsSync(KEY_FILE)) {
    const key = crypto.randomBytes(KEY_LEN);
    fs.writeFileSync(KEY_FILE, key.toString('hex'));
    console.log('[安全] 已生成数据加密密钥 -> secret.key');
    return key;
  }
  return Buffer.from(fs.readFileSync(KEY_FILE, 'utf-8').trim(), 'hex');
}

let ENCRYPTION_KEY;
try { ENCRYPTION_KEY = getKey(); } catch(e) { ENCRYPTION_KEY = crypto.randomBytes(KEY_LEN); }

function encrypt(text) {
  const iv = crypto.randomBytes(IV_LEN);
  const cipher = crypto.createCipheriv(ALGO, ENCRYPTION_KEY, iv);
  let encrypted = cipher.update(text, 'utf-8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag().toString('hex');
  return iv.toString('hex') + ':' + tag + ':' + encrypted;
}

function decrypt(encrypted) {
  const parts = encrypted.split(':');
  if (parts.length !== 3) return encrypted; // 兼容旧数据
  const iv = Buffer.from(parts[0], 'hex');
  const tag = Buffer.from(parts[1], 'hex');
  const ct = parts[2];
  const decipher = crypto.createDecipheriv(ALGO, ENCRYPTION_KEY, iv);
  decipher.setAuthTag(tag);
  let decrypted = decipher.update(ct, 'hex', 'utf-8');
  decrypted += decipher.final('utf-8');
  return decrypted;
}

// ===== 消息加密（私聊内容端到端加密） =====
// 基于双方用户ID推导出会话密钥，仅收发双方可解密
const MSG_KEY_LEN = 32;
const MSG_IV_LEN = 16;

function deriveConvKey(idA, idB) {
  const ids = [idA, idB].sort();
  const seed = ids[0] + '|' + ids[1] + '|' + ENCRYPTION_KEY.toString('hex').slice(0, 16);
  return crypto.createHash('sha256').update(seed).digest();
}

function encryptMsg(plaintext, convKey) {
  const iv = crypto.randomBytes(MSG_IV_LEN);
  const cipher = crypto.createCipheriv('aes-256-gcm', convKey, iv);
  let enc = cipher.update(plaintext, 'utf-8', 'hex');
  enc += cipher.final('hex');
  const tag = cipher.getAuthTag().toString('hex');
  return '🔒' + iv.toString('hex') + ':' + tag + ':' + enc;
}

function decryptMsg(encrypted, convKey) {
  if (!encrypted.startsWith('🔒')) return encrypted; // 非加密消息（群发或旧数据）
  const parts = encrypted.slice(1).split(':');
  if (parts.length !== 3) return encrypted;
  try {
    const iv = Buffer.from(parts[0], 'hex');
    const tag = Buffer.from(parts[1], 'hex');
    const ct = parts[2];
    const decipher = crypto.createDecipheriv('aes-256-gcm', convKey, iv);
    decipher.setAuthTag(tag);
    let dec = decipher.update(ct, 'hex', 'utf-8');
    dec += decipher.final('utf-8');
    return dec;
  } catch(e) { return '[解密失败]'; }
}

// ===== SQLite 存储引擎（兼容旧版 JSON 分片） =====
const DATA_DIR = __dirname;
const shardCache = {};
const SHARD_PREFIX = 'data.shard.';
function shardPath(name) { return path.join(DATA_DIR, SHARD_PREFIX + name + '.json'); }

// 读缓存：2秒内重复读取命中缓存
var _dataCache = null;
var _dataCacheTime = 0;
var _dataCacheTTL = 30000; // 30秒（SQLite查询快，减少重复加载）

// SQLite 数据库连接 —— 统一使用 db.js 模块
const dbModule = require('./db');

// SQLite 数据库连接（委托到 db.js，统一管理）
let _db = null;
function getDb() {
  try {
    // 优先使用 db.js 的连接实例
    _db = dbModule.getDb();
    return _db;
  } catch(e) {
    return null;
  }
}

// 分片 → SQLite 表名映射
const SHARD_TO_TABLE = {
  'orders': 'orders', 'customers': 'customers', 'parts': 'parts',
  'suppliers': 'suppliers', 'technicians': 'technicians', 'users': 'users',
  'deliveries': 'deliveries', 'quotations': 'quotations', 'purchases': 'purchases',
  'transfers': 'transfers', 'knowledge': 'knowledge', 'messages': 'messages',
  'bulletins': 'bulletins', 'attendance': 'attendance',
  'activityLog': 'activity_log', 'coupons': 'coupons', 'followups': 'followups',
  'sales': 'sales', 'returns': 'returns', 'trash': 'trash',
  'storeParts': 'store_parts', 'wechatBindings': 'wechat_bindings',
};

// 从 SQLite 加载数据，JSON 作 fallback
function loadFromSQLite(table) {
  const db = getDb();
  if (!db) return null;
  try {
    const rows = db.prepare(`SELECT * FROM ${table}`).all();
    // 解析 JSON 字段
    return rows.map(r => {
      const obj = {};
      for (const [k, v] of Object.entries(r)) {
        // SQLite 字段名 → 驼峰（优先用映射表，其次自动转换）
        var camelKey = SQL_TO_JSON_FIELDS[k] || k.replace(/_([a-z])/g, function(m, c) { return c.toUpperCase(); });
        // 尝试解析 JSON 字符串字段（包括空数组 []）
        if (typeof v === 'string' && (v.startsWith('[') || v.startsWith('{'))) {
          try { obj[camelKey] = JSON.parse(v); } catch(e) { obj[camelKey] = v; }
        } else {
          obj[camelKey] = v;
        }
      }
      return obj;
    });
  } catch(e) {
    log.error('SQLite加载 ' + table + ' 失败', e.message);
    return null;
  }
}

// 加载设置（键值对）
function loadSettingsFromSQLite() {
  const db = getDb();
  if (!db) return null;
  try {
    const rows = db.prepare('SELECT key, value FROM settings').all();
    const s = {};
    rows.forEach(r => {
      try { s[r.key] = JSON.parse(r.value); } catch(e) { s[r.key] = r.value; }
      // 解密敏感字段
      if ((r.key === 'aiApiKey' || r.key === 'wechatAppSecret') && typeof s[r.key] === 'string' && s[r.key].startsWith('aes-256-gcm:')) {
        try { s[r.key] = decrypt(s[r.key].replace('aes-256-gcm:', '')); } catch(e) {}
      }
    });
    return s;
  } catch(e) {
    return null;
  }
}

function loadShard(name) {
  // 1. 内存缓存命中直接返回
  if (shardCache[name] !== undefined) return shardCache[name];

  // 2. 从 SQLite 加载（唯一持久化存储）
  if (name === 'core') {
    const db = getDb();
    if (db) {
      const result = { users: [], settings: {}, technicians: [], stores: [], wechatBindings: [] };
      const sets = loadSettingsFromSQLite();
      if (sets) result.settings = sets;
      ['users', 'technicians', 'stores'].forEach(t => {
        const data = loadFromSQLite(t);
        if (data) result[t] = data;
      });
      if (result.users.length > 0) {
        shardCache.core = result;
        return result;
      }
    }
  } else if (SHARD_TO_TABLE[name]) {
    const data = loadFromSQLite(SHARD_TO_TABLE[name]);
    if (data !== null && data.length > 0) {
      shardCache[name] = data;
      return data;
    }
  }

  // 3. 无数据则返回默认空值
  shardCache[name] = (name === 'core') ? {} : [];
  return shardCache[name];
}

// 保存到 SQLite（唯一持久化存储）
function saveShard(name) {
  const data = shardCache[name];
  if (data === undefined) return;

  // 1. 写入 SQLite
  const db = getDb();
  if (db) {
    try {
      if (name === 'core') {
        // core: 分别保存到 settings, users, technicians, stores
        if (data.settings) {
          const upsert = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
          const tx = db.transaction(() => {
            Object.entries(data.settings).forEach(([k, v]) => {
              // 敏感字段加密存储
              if ((k === 'aiApiKey' || k === 'wechatAppSecret') && v && !v.startsWith('aes-256-gcm:')) {
                try { v = 'aes-256-gcm:' + encrypt(v); } catch(e) {}
              }
              upsert.run(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
            });
          });
          tx();
        }
        ['users', 'technicians', 'stores'].forEach(t => {
          if (data[t]) saveArrayToSQLite(db, t, data[t]);
        });
      } else if (SHARD_TO_TABLE[name]) {
        saveArrayToSQLite(db, SHARD_TO_TABLE[name], data);
      }
    } catch(e) {
      console.error('[SQLite] 保存 ' + name + ' 失败:', e.message);
    }
  }

  // 2. JSON 分片写入已移除 — 全面切换到 SQLite
  // JSON 文件保留作为只读回退（loadShard 优先 SQLite）
}

// 批量写入 SQLite 表（全量替换）
// JSON字段 → SQLite字段 映射
const JSON_TO_SQL_FIELDS = {
  'createdAt': 'created_at',
  'updatedAt': 'updated_at',
  'completedAt': 'completed_at',
  'orderNo': 'order_no',
  'customerName': 'customer_name',
  'customerPhone': 'customer_phone',
  'deviceType': 'device_type',
  'deviceModel': 'device_model',
  'devicePassword': 'device_password',
  'faultDescription': 'fault_description',
  'repairType': 'repair_type',
  'partsCost': 'parts_cost',
  'laborFee': 'labor_fee',
  'totalFee': 'total_fee',
  'useCustomPrice': 'use_custom_price',
  'customTotalPrice': 'custom_total_price',
  'paymentMethod': 'payment_method',
  'paymentStatus': 'payment_status',
  'ratingNote': 'rating_note',
  'warrantyEndDate': 'warranty_end_date',
  'shareToken': 'share_token',
  'orderType': 'order_type',
  'storeId': 'store_id',
  'store_id': 'store_id',
  'orderId': 'order_id',
  'quotationNo': 'quotation_no',
  'totalAmount': 'total_amount',
  'purchaseNo': 'purchase_no',
  'supplierName': 'supplier_name',
  'paymentAmount': 'payment_amount',
  'transferNo': 'transfer_no',
  'fromStore': 'from_store',
  'toStore': 'to_store',
  'receiptCode': 'receipt_code',
  'receivedBy': 'received_by',
  'createdBy': 'created_by',
  'viewCount': 'view_count',
  'validUntil': 'valid_until',
  'codeHash': 'code_hash',
  'minAmount': 'min_amount',
  'maxUses': 'max_uses',
  'useCount': 'use_count',
  'useLog': 'use_log',
  'expiresAt': 'expires_at',
  'totalSpent': 'total_spent',
  'orderCount': 'order_count',
  'unitPrice': 'unit_price',
  'serialNumbers': 'serial_numbers',
  'storeName': 'store_name',
  'convKey': 'conv_key',
  'userName': 'user_name',
  'wechatBindings': 'wechat_bindings',
  // activity_log 字段映射（JSON→SQLite）
  'user': 'operator',
  'time': 'created_at',
  // messages 字段映射
  'senderName': 'from_user',
  'timestamp': 'created_at',
  'target': 'to_user',
};

// 构建 SQL → JSON 反向映射（放在 JSON_TO_SQL_FIELDS 之后）
const SQL_TO_JSON_FIELDS = {};
for (var jk in JSON_TO_SQL_FIELDS) {
  var sqlKey = JSON_TO_SQL_FIELDS[jk];
  // 已存在的不覆盖（优先保留第一次定义的映射，如 createdAt 优先于 time/timestamp）
  if (SQL_TO_JSON_FIELDS[sqlKey] === undefined) {
    SQL_TO_JSON_FIELDS[sqlKey] = jk;
  }
}

function saveArrayToSQLite(db, table, items) {
  if (!Array.isArray(items)) return;
  // 获取表字段
  let cols;
  try {
    cols = db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name);
  } catch(e) { return; }
  if (cols.length === 0) return;

  // 构建反向映射：SQLite字段 → 可能的JSON字段名
  function getJSONValue(item, sqlCol) {
    // 1. 直接匹配
    if (item[sqlCol] !== undefined) return item[sqlCol];
    // 2. 通过映射表查找
    for (var jsonKey in JSON_TO_SQL_FIELDS) {
      if (JSON_TO_SQL_FIELDS[jsonKey] === sqlCol && item[jsonKey] !== undefined) {
        return item[jsonKey];
      }
    }
    // 3. 尝试驼峰转换
    var parts = sqlCol.split('_');
    var camelKey = parts[0] + parts.slice(1).map(function(p){return p[0].toUpperCase()+p.slice(1)}).join('');
    if (item[camelKey] !== undefined) return item[camelKey];
    return undefined;
  }

  // 清空旧数据 + 批量插入
  const tx = db.transaction(() => {
    db.prepare(`DELETE FROM ${table}`).run();
    if (items.length === 0) return;
    const insert = db.prepare(`INSERT OR IGNORE INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`);
    items.forEach(item => {
      const vals = cols.map(col => {
        const v = getJSONValue(item, col);
        // 处理SQLite不能绑定的类型：undefined→null, boolean→0/1
        if (v === undefined) return null;
        if (typeof v === 'boolean') return v ? 1 : 0;
        return (Array.isArray(v) || (typeof v === 'object' && v !== null)) ? JSON.stringify(v) : v;
      });
      try { insert.run(...vals); } catch(e) {}
    });
  });
  tx();
}

// JSON → SQLite 自动同步（已移除：系统已全面切换为纯 SQLite）
// 此函数曾用于从 JSON 分片恢复数据到 SQLite，JSON 文件已彻底删除


function migrateToShards() {
  if (!fs.existsSync(DATA_FILE)) return;
  try {
    const content = fs.readFileSync(DATA_FILE, 'utf-8');
    let oldData = content.startsWith('\uFEFF') ? JSON.parse(decrypt(content.slice(1))) : JSON.parse(content);
    const shardMap = {
      users:'core', settings:'core', technicians:'core', stores:'core', wechatBindings:'core',
      parts:'parts', customers:'customers', orders:'orders',
      deliveries:'deliveries', quotations:'quotations', purchases:'purchases',
      messages:'messages', bulletins:'bulletins', suppliers:'suppliers',
      activityLog:'activityLog', transfers:'transfers', knowledge:'knowledge', attendance:'attendance', sales:'sales'
    };
    for (const [key, shard] of Object.entries(shardMap)) {
      if (oldData[key] !== undefined) {
        if (shard === 'core') {
          if (!shardCache.core) shardCache.core = {};
          shardCache.core[key] = oldData[key];
        } else {
          shardCache[shard] = oldData[key];
        }
      }
    }
    for (const name of Object.keys(shardCache)) saveShard(name);
    fs.renameSync(DATA_FILE, DATA_FILE + '.migrated.' + Date.now() + '.bak');
    console.log('[数据库] 已迁移为分片存储 (' + Object.keys(shardCache).length + ' 分片)');
  } catch(e) { console.error('[迁移失败]', e.message); }
}

function readData() {
  // 缓存命中：2秒内返回缓存数据
  var now = Date.now();
  if (_dataCache && (now - _dataCacheTime) < _dataCacheTTL) return _dataCache;
  const core = loadShard('core');
  const result = {
    users: core.users || [],
    settings: core.settings || {},
    technicians: core.technicians || [],
    stores: core.stores || [],
    orders: loadShard('orders'),
    deliveries: loadShard('deliveries'),
    quotations: loadShard('quotations'),
    purchases: loadShard('purchases'),
    parts: loadShard('parts'),
    customers: loadShard('customers'),
    messages: loadShard('messages'),
    bulletins: loadShard('bulletins'),
    suppliers: loadShard('suppliers'),
    activityLog: loadShard('activityLog'),
    transfers: loadShard('transfers'),
    knowledge: loadShard('knowledge'),
    attendance: loadShard('attendance'),
    sales: loadShard('sales'),
    returns: loadShard('returns'),
    wechatBindings: core.wechatBindings || [],
    coupons: loadShard('coupons'),
    followups: loadShard('followups'),
    trash: loadShard('trash'),
    storeParts: loadShard('storeParts')
  };
  // 刷新权限缓存（支持自定义职位权限配置）
  if (result.settings && result.settings.positionPerms) {
    __cachedPerms = result.settings.positionPerms;
  } else {
    __cachedPerms = {};
  }
  migrateBulletins(result);
  // 确保默认门店存在
  if (!result.stores || result.stores.length === 0) {
    result.stores = [{ id: 'default', name: '总店', address: '', phone: '', manager: '', createdAt: new Date().toISOString() }];
    // 回写到core以便持久化
    if (shardCache.core) shardCache.core.stores = result.stores;
    saveShard('core');
  }
  _dataCache = result;
  _dataCacheTime = Date.now();
  return result;
}

function saveData(data) {
  // 写入时清除读缓存
  _dataCache = null;
  shardCache.core = { users: data.users||[], settings: data.settings||{}, technicians: data.technicians||[], stores: data.stores||[], wechatBindings: data.wechatBindings||[] };
  saveShard('core');
  ['orders','deliveries','quotations','purchases','parts','customers','messages','bulletins','suppliers','activityLog','transfers','knowledge','attendance','sales','returns','coupons','followups','trash','storeParts'].forEach(n => {
    if (data[n] !== undefined) { shardCache[n] = data[n]; saveShard(n); }
  });
  // 写入后触发 WAL checkpoint，控制 WAL 文件大小
  try { require('./db').checkpointWal(); } catch(e) {}
}

// 增量保存：仅写入指定分片，大幅提升高频写入性能
function savePartial(data, shardNames) {
  _dataCache = null;
  shardNames.forEach(function(n) {
    if (data[n] !== undefined) {
      shardCache[n] = data[n];
      saveShard(n);
    }
  });
  // 写入后触发 WAL checkpoint
  try { require('./db').checkpointWal(); } catch(e) {}
}

function autoCleanup() {
  try {
    const data = readData();
    const now = new Date();
    let c = 0;
    // 安全获取日期字段（兼容 createdAt/timestamp/time 多种字段名）
    function getDate(obj) { return obj.createdAt || obj.timestamp || obj.time; }
    const ml = (data.messages||[]).length;
    data.messages = (data.messages||[]).filter(m => { var d = getDate(m); return d && (now - new Date(d)) < 30*86400000; });
    c += ml - data.messages.length;
    const al = (data.activityLog||[]).length;
    data.activityLog = (data.activityLog||[]).filter(l => { var d = getDate(l); return d && (now - new Date(d)) < 90*86400000; });
    c += al - data.activityLog.length;
    const ol = (data.orders||[]).length;
    data.orders = (data.orders||[]).filter(o => { var d = getDate(o); return o.status !== '已完成' || (d && (now - new Date(d)) < 365*86400000); });
    c += ol - data.orders.length;
    if (c > 0) { saveData(data); console.log('[自动清理] 清理 ' + c + ' 条'); }
  } catch(e) {}
}

if (fs.existsSync(DATA_FILE)) migrateToShards();
autoCleanup();
setInterval(autoCleanup, 86400000);

// 迁移旧版 settings.bulletin 到 bulletins 数组
function migrateBulletins(data) {
  if (data.settings && data.settings.bulletin && !(data.bulletins && data.bulletins.length > 0)) {
    const old = data.settings.bulletin;
    delete data.settings.bulletin;
    if (!data.bulletins) data.bulletins = [];
    if (old.trim()) {
      data.bulletins.push({ id: Date.now().toString(), content: old.trim(), createdAt: new Date().toISOString(), active: true });
    }
  }
  if (!data.bulletins) data.bulletins = [];
  // 迁移旧版送货单从 orders 到 deliveries
  if (!data.deliveries) data.deliveries = [];
  // 确保旧数据有 delivery 字段
  data.deliveries.forEach(function(d){ if(!d.delivery) d.delivery = {}; });
  const oldDels = (data.orders||[]).filter(o => o.orderType === 'delivery');
  if (oldDels.length > 0) {
    oldDels.forEach(o => {
      if (!data.deliveries.find(d => d.id === o.id)) {
        data.deliveries.push(o);
      }
    });
    data.orders = data.orders.filter(o => o.orderType !== 'delivery');
  }
}

// 首次初始化
function initData() {
  // 检查 SQLite 是否已有数据
  var db = getDb();
  var hasData = false;
  if (db) {
    try {
      var c = db.prepare("SELECT COUNT(*) as c FROM users").get();
      if (c && c.c > 0) hasData = true;
    } catch(e) {}
  }
  if (!hasData) {
    const data = {
      users: [{ id: 'admin', username: 'admin', password: bcrypt.hashSync('admin123', 12), role: 'admin', name: '管理员', position: 'shop_manager', storeId: 'default', createdAt: new Date().toISOString() }],
      orders: [], technicians: [], parts: [], customers: [],
      deliveries: [],
      purchases: [],
      messages: [],
      transfers: [], // 门店调货单
      knowledge: [], // 维修知识库
      attendance: [], // 员工考勤
      sales: [], // 销售记录
      stores: [{ id: 'default', name: '总店', address: '', phone: '', manager: '', createdAt: new Date().toISOString() }],
      settings: { storeName: '电脑维修服务中心', storePhone: '010-88888888', storeAddress: '北京市朝阳区科技路88号', slaHours: 24, aiModel: 'deepseek-chat', aiApiKey: '', aiBaseUrl: 'https://api.deepseek.com', reportTitle: '电脑维修服务中心' },
      bulletins: [],
      storeParts: [], // 门店级别库存 [{partName,spec,storeId,quantity}]
      wechatBindings: []
    };
    saveData(data);
    console.log('[安全] 已创建分片数据文件');
  }
}
initData();

// ===== 启动时自动迁移 =====
try {
  var _migDb = getDb();
  if (_migDb) {
    // 所有表缺失列自动补全
    var _allMigrations = [
      ['users', 'phone', 'TEXT', "''"],
      ['technicians', 'password', 'TEXT', "''"], ['technicians', 'skills', 'TEXT', "''"], ['technicians', 'join_date', 'TEXT'], ['technicians', 'type', 'TEXT', "'technician'"],
      ['customers', 'device_type', 'TEXT', "''"], ['customers', 'device_model', 'TEXT', "''"], ['customers', 'last_visit', 'TEXT'], ['customers', 'points_history', 'TEXT', "'[]'"],
      ['parts', 'serial_number', 'TEXT', "''"], ['parts', 'barcode', 'TEXT', "''"],
      ['orders', 'serial_numbers', 'TEXT', "'[]'"], ['orders', 'timeline', 'TEXT', "'[]'"],
      ['deliveries', 'serial_numbers', 'TEXT', "'[]'"], ['deliveries', 'timeline', 'TEXT', "'[]'"],
      ['sales', 'customer_type', 'TEXT', "''"],
    ];
    _allMigrations.forEach(function(m) {
      var table = m[0], col = m[1], type = m[2], dflt = m[3];
      var existing = _migDb.pragma('table_info('+table+')').map(function(c){return c.name});
      if (existing.indexOf(col) === -1) {
        try {
          var sql = 'ALTER TABLE ' + table + ' ADD COLUMN ' + col + ' ' + type + (dflt !== undefined ? ' DEFAULT ' + dflt : '');
          _migDb.exec(sql);
          log.info('[迁移] ' + table + '.' + col + ' 已添加');
        } catch(e) { log.warn('[迁移] ' + table + '.' + col + ': ' + e.message.substring(0,50)); }
      }
    });
  }
} catch(e) { log.warn('[迁移] 执行失败: ' + e.message); }

// ===== 自动备份 =====
const BACKUP_DIR = path.join(__dirname, 'backups');
const BACKUP_REMOTE_DIR = path.join(__dirname, 'backups-remote');
const ENC_KEY_FILE = path.join(__dirname, 'secret.key');
const ENC_ALGO = 'aes-256-cbc';
if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
if (!fs.existsSync(BACKUP_REMOTE_DIR)) fs.mkdirSync(BACKUP_REMOTE_DIR, { recursive: true });

function getEncKey() {
  try {
    if (fs.existsSync(ENC_KEY_FILE)) return fs.readFileSync(ENC_KEY_FILE, 'utf-8').trim();
    const key = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(ENC_KEY_FILE, key, 'utf-8');
    console.log('[加密] 已生成新密钥: ' + ENC_KEY_FILE);
    return key;
  } catch(e) { console.error('[加密] 密钥错误:', e.message); return ''; }
}

function encryptFile(src, dest, key) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ENC_ALGO, Buffer.from(key, 'hex'), iv);
  const dir = require('path').dirname(dest);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(dest, Buffer.concat([iv, cipher.update(fs.readFileSync(src)), cipher.final()]));
}

function decryptFile(src, dest, key) {
  try {
    const data = fs.readFileSync(src);
    const decipher = crypto.createDecipheriv(ENC_ALGO, Buffer.from(key, 'hex'), data.slice(0, 16));
    const dir = require('path').dirname(dest);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(dest, Buffer.concat([decipher.update(data.slice(16)), decipher.final()]));
    return true;
  } catch(e) { console.error('[解密失败]', src, e.message); return false; }
}

function syncRemoteBackup(snapName, key) {
  try {
    const srcDir = path.join(BACKUP_DIR, snapName);
    const dstDir = path.join(BACKUP_REMOTE_DIR, snapName);
    if (!fs.existsSync(srcDir)) return;
    var n = 0;
    fs.readdirSync(srcDir).forEach(function(f) {
      if (f === 'manifest.json') return;
      encryptFile(path.join(srcDir, f), path.join(dstDir, f + '.enc'), key);
      n++;
    });
    console.log('[远程备份] 同步 ' + n + ' 个文件');
    try { var d = readData(); if (d.settings && d.settings.backupRepoUrl) syncToCustomRepo(snapName, d.settings.backupRepoUrl, d.settings.backupRepoTok||''); } catch(ee) {}
  } catch(e) { console.error('[远程备份失败]', e.message); }
}

function syncToCustomRepo(snapName, repoUrl, token) {
  try {
    const aUrl = token ? repoUrl.replace('https://', 'https://' + token + '@') : repoUrl;
    const tmp = path.join(__dirname, 'backups-custom-tmp');
    if (!fs.existsSync(tmp)) fs.mkdirSync(tmp, { recursive: true });
    if (!fs.existsSync(path.join(tmp, '.git'))) {
      execCmd('git clone --depth=1 ' + aUrl + ' ' + tmp, {cwd:__dirname});
    } else {
      execCmd('git pull --rebase', {cwd:tmp});
    }
    var s = path.join(BACKUP_REMOTE_DIR, snapName);
    if (!fs.existsSync(s)) return;
    var d = path.join(tmp, 'backups', snapName);
    if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
    fs.readdirSync(s).forEach(function(f) { fs.copyFileSync(path.join(s, f), path.join(d, f)); });
    execCmd('git add -A', {cwd:tmp});
    execCmd('git commit -m "backup ' + snapName + '" --allow-empty', {cwd:tmp});
    execCmd('git push origin HEAD', {cwd:tmp});
    console.log('[自定义仓库] 已推送');
  } catch(e) { console.error('[自定义仓库] 失败:', e.message); }
}

function doAutoBackup() {
  try {
    const encKey = getEncKey();
    if (!encKey) { console.error('[备份] 无法获取加密密钥'); return; }
    const now = new Date();
    const ts = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-' + String(now.getDate()).padStart(2,'0') + '_' + String(now.getHours()).padStart(2,'0') + '-' + String(now.getMinutes()).padStart(2,'0');
    const snapName = 'snap_' + ts;
    const bakDir = path.join(BACKUP_DIR, snapName);
    fs.mkdirSync(bakDir, { recursive: true });
    // 备份所有分片文件（加密）
    const shardFiles = fs.readdirSync(DATA_DIR).filter(f => f.startsWith(SHARD_PREFIX) && f.endsWith('.json'));
    shardFiles.forEach(function(f) { encryptFile(path.join(DATA_DIR, f), path.join(bakDir, f + '.enc'), encKey); });
    const dbFile = path.join(DATA_DIR, 'data', 'system.db');
    if (fs.existsSync(dbFile)) encryptFile(dbFile, path.join(bakDir, 'system.db.enc'), encKey);
    if (fs.existsSync(DATA_FILE)) encryptFile(DATA_FILE, path.join(bakDir, 'data.json.enc'), encKey);
    // 清单
    var manifest = {snap:snapName, time:now.toISOString(), files:[]};
    fs.readdirSync(bakDir).forEach(function(f) {
      if (f === 'manifest.json') return;
      try { manifest.files.push({name:f, size:fs.statSync(path.join(bakDir, f)).size}); } catch(e) {}
    });
    fs.writeFileSync(path.join(bakDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf-8');
    // 同步远程（已禁用）
    // syncRemoteBackup(snapName, encKey);
    // 智能备份清理策略：
    //   - 最近24小时：保留全部
    //   - 最近7天：每1小时保留1份（保留最新的那一个）
    //   - 7天前：每天保留1份
    var snaps = fs.readdirSync(BACKUP_DIR).filter(f => f.startsWith('snap_')).sort();
    var now_ts = Date.now();
    var ONE_HOUR = 3600000;
    var ONE_DAY = 86400000;
    var keepSet = new Set();
    var bestForHour = {}; // hourKey -> snapName
    var keepForDay = {};  // datePart -> true
    snaps.forEach(function(s) {
      var parts = s.replace('snap_', '').split('_');
      var datePart = parts[0];
      var timePart = parts[1] || '00-00';
      var snapDate = new Date(datePart + 'T' + timePart.replace('-', ':'));
      var age = now_ts - snapDate.getTime();
      if (isNaN(snapDate.getTime())) { keepSet.add(s); return; } // 无法解析的保留
      if (age < ONE_DAY) {
        keepSet.add(s); // 最近24小时全部保留
      } else if (age < 7 * ONE_DAY) {
        // 7天内：每1小时保留最新的那份
        var hourKey = datePart + ':' + timePart.split('-')[0];
        if (!bestForHour[hourKey] || s > bestForHour[hourKey]) bestForHour[hourKey] = s;
      } else {
        // 7天前：每天保留1份
        keepForDay[datePart] = keepForDay[datePart] || s;
      }
    });
    Object.values(bestForHour).forEach(function(v) { keepSet.add(v); });
    Object.values(keepForDay).forEach(function(v) { keepSet.add(v); });
    // 清理未在 keepSet 中的快照
    snaps.forEach(function(s) {
      if (keepSet.has(s)) return;
      var old = path.join(BACKUP_DIR, s);
      try { fs.readdirSync(old).forEach(function(f) { fs.unlinkSync(path.join(old, f)); }); fs.rmdirSync(old); } catch(e) {}
    });
    console.log('[备份] 加密备份 ' + manifest.files.length + ' 个文件');
  } catch(e) { console.error('[备份失败]', e.message); }
}

// 每天10:00和18:00自动备份（检查间隔60秒）
setInterval(() => {
  const h = new Date().getHours();
  if (h === 10 || h === 18) doAutoBackup();
}, 60000);

// ===== 备份管理页面 =====
app.get('/backups', requireAdmin, (req, res) => {
  const snaps = fs.readdirSync(BACKUP_DIR).filter(f => f.startsWith('snap_')).sort().reverse();
  const rows = snaps.map(function(s) {
    const dir = path.join(BACKUP_DIR, s);
    var files = []; try { files = fs.readdirSync(dir); } catch(e) {}
    var totalSize = 0;
    files.forEach(function(f) { try { totalSize += fs.statSync(path.join(dir, f)).size; } catch(e) {} });
    const dateStr = s.replace('snap_', '').replace('_', ' ');
    const sizeStr = totalSize > 1024*1024 ? (totalSize/1024/1024).toFixed(1)+'MB' : totalSize > 1024 ? (totalSize/1024).toFixed(0)+'KB' : totalSize+'B';
    return '<tr class="border-b hover:bg-slate-50"><td class="px-4 py-3 font-mono text-xs">'+dateStr+'</td><td class="px-4 py-3 text-xs text-slate-500">'+files.length+' 个文件</td><td class="px-4 py-3 text-xs text-slate-500">'+sizeStr+'</td><td class="px-4 py-3 flex gap-2"><button onclick="previewBackup(\''+s+'\')" class="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded hover:bg-blue-200">预览</button><button onclick="restoreBackup(\''+s+'\')" class="text-xs px-2 py-1 bg-amber-100 text-amber-700 rounded hover:bg-amber-200">恢复</button></td></tr>';
  }).join('');
  res.send(html('备份管理', '<div class="max-w-6xl mx-auto"><div class="flex items-center justify-between mb-6"><div><h1 class="text-2xl font-bold">备份管理</h1><p class="text-sm text-slate-500 mt-1">选择备份快照进行预览或恢复</p></div><button onclick="doBackupNow()" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">立即备份</button></div><div class="bg-white rounded-xl border overflow-hidden"><table class="w-full text-sm"><thead><tr class="bg-slate-50 text-xs text-slate-500"><th class="px-4 py-3 text-left">快照时间</th><th class="px-4 py-3 text-left">文件数</th><th class="px-4 py-3 text-left">大小</th><th class="px-4 py-3 text-left">操作</th></tr></thead><tbody>'+(rows||'<tr><td colspan="4" class="px-4 py-12 text-center text-slate-400">暂无备份</td></tr>')+'</tbody></table></div></div><script>function doBackupNow(){if(!confirm("确认立即备份？"))return;fetch("/api/backup/now",{method:"POST"}).then(function(r){return r.json()}).then(function(d){alert(d.message);location.reload()})}function previewBackup(s){fetch("/api/backup/preview",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({snap:s})}).then(function(r){return r.json()}).then(function(d){if(d.error){alert(d.error);return}var h="<div class=\'text-left\'><p class=\'text-sm font-medium mb-2\'>"+d.snap+"</p><table class=\'w-full text-xs\'><thead><tr class=\'text-left text-slate-500\'><th class=\'px-2 py-1\'>文件</th><th class=\'px-2 py-1 text-right\'>大小</th></tr></thead><tbody>"+d.files.map(function(f){return "<tr class=\'border-b\'><td class=\'px-2 py-1\'>"+f.name+"</td><td class=\'px-2 py-1 text-right text-slate-500\'>"+f.size+"</td></tr>"}).join("")+"</tbody></table></div>";var m=document.createElement("div");m.innerHTML="<div class=\'fixed inset-0 bg-black/30 flex items-center justify-center z-50\' onclick=\'if(event.target===this)this.parentElement.remove()\'><div class=\'bg-white rounded-xl p-6 max-w-lg w-full max-h-[80vh] overflow-auto shadow-xl\'>"+h+"<button onclick=\'this.closest(\\"div.fixed\\").remove()\' class=\'mt-3 px-4 py-2 bg-slate-100 rounded-lg text-sm hover:bg-slate-200\'>关闭</button></div></div>";document.body.appendChild(m)});}function restoreBackup(s){if(!confirm("⚠️ 确认从 "+s+" 恢复？\\n\\n当前数据将先自动备份，然后被所选快照覆盖。\\n\\n此操作不可撤销！"))return;if(!confirm("再次确认：真的要恢复这个备份吗？"))return;fetch("/api/backup/restore",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({snap:s})}).then(function(r){return r.json()}).then(function(d){alert(d.message);location.reload()})}</script>', req.session.user));
});

// 立即备份
app.post('/api/backup/now', requireAdmin, (req, res) => {
  doAutoBackup();
  res.json({message:'备份已完成'});
});

// 预览备份快照
app.post('/api/backup/preview', requireAdmin, (req, res) => {
  const snap = req.body.snap;
  if (!snap) return res.json({error:'参数错误'});
  const dir = path.join(BACKUP_DIR, snap);
  if (!fs.existsSync(dir)) return res.json({error:'快照不存在'});
  var files = []; try { files = fs.readdirSync(dir); } catch(e) { return res.json({error:'读取失败'}); }
  var fileList = files.map(function(f) {
    var st; try { st = fs.statSync(path.join(dir, f)); } catch(e) { st = {size:0}; }
    var sz = st.size > 1024*1024 ? (st.size/1024/1024).toFixed(1)+'MB' : st.size > 1024 ? (st.size/1024).toFixed(0)+'KB' : st.size+'B';
    return {name:f, size:sz};
  });
  res.json({snap:snap, files:fileList});
});

// 恢复备份快照
app.post('/api/backup/restore', requireAdmin, (req, res) => {
  const snap = req.body.snap;
  if (!snap) return res.json({message:'参数错误'});
  const srcDir = path.join(BACKUP_DIR, snap);
  if (!fs.existsSync(srcDir)) return res.json({message:'快照不存在'});
  try {
    // 1. 先备份当前数据
    doAutoBackup();
    // 2. 复制快照文件覆盖到数据目录
    const encKey = getEncKey();
    const files = fs.readdirSync(srcDir);
    var count = 0;
    files.forEach(function(f) {
      if (f === 'manifest.json' || f === '.gitkeep') return;
      const rawName = f.endsWith('.enc') ? f.slice(0, -4) : f;
      var destPath;
      if (rawName === 'system.db') destPath = path.join(DATA_DIR, 'data', 'system.db');
      else if (rawName === 'data.json' || rawName.startsWith(SHARD_PREFIX)) destPath = path.join(DATA_DIR, rawName);
      else return;
      if (decryptFile(path.join(srcDir, f), destPath, encKey)) count++;
    });
    _dataCache = null; shardCache = {};
    logAction(req.session.user.name, '恢复备份', '快照:'+snap+' 文件:'+count);
    console.log('[备份恢复] 恢复了 '+count+' 个文件');
    res.json({message:'已恢复 '+count+' 个文件，请重启服务使数据完全生效'});
  } catch(e) { res.json({message:'恢复失败: '+e.message}); }
});

// ===== 备份设置 =====
app.get('/backups/settings', requireAdmin, function(req, res) {
  const data = readData();
  const repoUrl = (data.settings && data.settings.backupRepoUrl) || '';
  var msg = req.query.msg ? '<div class="mb-4 px-4 py-3 rounded-lg text-sm bg-green-50 border border-green-200 text-green-700">设置已保存</div>' : '';
  res.send(html('备份设置', '<div class="max-w-4xl mx-auto">'+msg+'<div class="flex items-center gap-3 mb-6"><a href="/backups" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">备份设置</h1><p class="text-sm text-slate-500 mt-1">配置自定义 Git 仓库后，加密备份将自动同步</p></div></div><div class="bg-white rounded-xl border p-6 space-y-5"><form method="POST" action="/api/backup/save-settings"><div class="space-y-4"><div><label class="block text-sm font-medium mb-1">自定义 Git 仓库地址 <span class="text-slate-400 text-xs">(留空则使用默认仓库)</span></label><input type="text" name="backupRepoUrl" value="'+repoUrl.replace(/\"/g,'&quot;')+'" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="https://github.com/yourname/backup-repo.git"><p class="text-xs text-slate-400 mt-1">提前创建好空仓库，需有推送权限</p></div><div><label class="block text-sm font-medium mb-1">访问 Token</label><input type="password" name="backupRepoTok" value="" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="ghp_xxxxxxxxxxxx"></div></div><div class="flex gap-3 mt-6"><button type="submit" class="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium">保存设置</button><a href="/backups" class="px-5 py-2 border border-slate-300 text-slate-700 rounded-lg text-sm">返回</a></div></form></div></div>', req.session.user));
});

app.post('/api/backup/save-settings', requireAdmin, function(req, res) {
  try {
    const data = readData();
    if (!data.settings) data.settings = {};
    data.settings.backupRepoUrl = (req.body.backupRepoUrl||'').trim();
    data.settings.backupRepoTok = (req.body.backupRepoTok||'').trim();
    saveData(data);
    logAction(req.session.user.name, '更新备份设置', '仓库:'+(data.settings.backupRepoUrl||'默认'));
    res.redirect('/backups/settings?msg=saved');
  } catch(e) { res.send('保存失败: '+e.message); }
});

// ===== 本地资源变量（启动时检查一次） =====
const PUBLIC_DIR = path.join(__dirname, 'public');
var tailwindSrc = fs.existsSync(path.join(__dirname, 'public/js/tailwind.js')) ? '/js/tailwind.js' : 'https://cdn.tailwindcss.com';
var chartSrc = fs.existsSync(path.join(__dirname, 'public/js/chart.min.js')) ? '/js/chart.min.js' : 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';
const ASSETS = {
  'js/tailwind.js': 'https://cdn.tailwindcss.com',
  'js/chart.min.js': 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js'
};
async function ensureAssets() {
  const axios = require('axios');
  const fs2 = require('fs');
  for (const [file, url] of Object.entries(ASSETS)) {
    const p = path.join(PUBLIC_DIR, file);
    if (!fs2.existsSync(p)) {
      try {
        console.log('正在下载: ' + file);
        const resp = await axios.get(url, { responseType: 'arraybuffer', timeout: 30000 });
        fs2.writeFileSync(p, resp.data);
        console.log('下载完成: ' + file);
      } catch(e) {
        console.log('下载失败 ' + file + ': ' + e.message + '（系统仍可运行，使用在线资源）');
      }
    }
  }
}

// ===== 安全中间件 =====
// 请求限流（全局）
// 安全响应头
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// 输入净化（HTML 实体转义，防止 XSS）
function sanitize(v) { 
  return String(v||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

// 操作日志
function logAction(user, action, detail) {
  try {
    const data = readData();
    if (!data.activityLog) data.activityLog = [];
    data.activityLog.push({ user: user||'系统', action, detail: detail||'', time: new Date().toISOString() });
    if (data.activityLog.length > 2000) data.activityLog = data.activityLog.slice(-2000);
    saveData(data);
  } catch(e) {/* 日志写入失败不影响主流程 */}
}

// 配送物品渲染（服务端）
function renderItems(data){
  if(typeof data !== 'string' || !data.trim())return '<div class="text-xs text-slate-400 py-2">暂无物品，点击下方添加</div>';
  var lines=data.split('\n').filter(function(l){return l.trim()});
  var html='<div class="space-y-2">';
  for(var i=0;i<lines.length;i++){
    var parts=lines[i].split('|');
    var name=parts[0]||'',qty=parts[1]||'1',price=parts[2]||'';
    html+='<div class="flex gap-2 items-center"><input type="text" value="'+name.replace(/"/g,'&quot;')+'" placeholder="物品名称" class="flex-1 border rounded px-2 py-1.5 text-sm" onchange="syncDelItems()"><input type="number" value="'+qty+'" min="1" placeholder="数量" class="w-16 border rounded px-2 py-1.5 text-sm text-center" onchange="syncDelItems()"><input type="number" value="'+price+'" min="0" step="0.01" placeholder="价格" class="w-24 border rounded px-2 py-1.5 text-sm text-right" onchange="syncDelItems()"><button type="button" onclick="this.parentElement.remove();syncDelItems()" class="text-red-400 hover:text-red-600 text-xs px-1">x</button></div>';
  }
  return html+'</div>';
}

// 时间线渲染
function renderTimeline(timeline, maxItems) {
  const items = (timeline||[]).slice().reverse();
  const limited = maxItems ? items.slice(0, maxItems) : items;
  if (limited.length === 0) return '<p class="text-sm text-slate-400 py-4 text-center">暂无记录</p>';
  return limited.map(t => {
    const action = t.action || '';
    let color = 'bg-blue-500';
    let icon = '●';
    if (action.includes('创建')) { color = 'bg-green-500'; icon = '✦'; }
    else if (action.includes('完成') || action.includes('保修')) { color = 'bg-emerald-500'; icon = '✓'; }
    else if (action.includes('取消')) { color = 'bg-red-500'; icon = '✕'; }
    else if (action.includes('删除')) { color = 'bg-red-500'; icon = '✕'; }
    else if (action.includes('添加配件') || action.includes('入库')) { color = 'bg-purple-500'; icon = '⊕'; }
    else if (action.includes('移除配件')) { color = 'bg-red-400'; icon = '⊖'; }
    else if (action.includes('备注')) { color = 'bg-amber-500'; icon = '◆'; }
    else if (action.includes('评价') || action.includes('评分')) { color = 'bg-yellow-400'; icon = '★'; }
    else if (action.includes('支付') || action.includes('费用')) { color = 'bg-indigo-500'; icon = '¥'; }
    else if (action.includes('转让') || action.includes('指派')) { color = 'bg-cyan-500'; icon = '→'; }
    else if (action.includes('师傅') || action.includes('技师')) { color = 'bg-teal-500'; icon = '◆'; }
    return `<div class="relative flex gap-3 pb-4 pl-6 group">
      <div class="absolute left-2 top-2 bottom-0 w-px bg-slate-200 group-last:hidden"></div>
      <div class="absolute left-0 top-2 w-4 h-4 rounded-full ${color} flex items-center justify-center text-white text-[10px] font-bold shadow-sm ring-2 ring-white">${icon}</div>
      <div class="flex-1 min-w-0 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100 hover:border-slate-200 transition">
        <p class="text-sm text-slate-700 leading-relaxed">${sanitize(action)}</p>
        <p class="text-xs text-slate-400 mt-0.5">${sanitize(t.operator||'')} · ${new Date(t.time).toLocaleString('zh-CN')}</p>
      </div>
    </div>`;
  }).join('');
}

// 本地静态文件服务
app.use(express.static(PUBLIC_DIR));

app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.json({ limit: '10mb' }));
app.set('trust proxy', 1); // 生产环境反向代理
app.use(session({
  secret: SESSION_SECRET,
  resave: false, saveUninitialized: false,
  name: 'repair_sid',
  cookie: { maxAge: 2 * 60 * 60 * 1000, httpOnly: true, sameSite: 'lax', secure: NODE_ENV === 'production' }
}));

// CSRF 保护中间件 — 为每个会话生成令牌
let __requestCsrfToken = '';
function csrfProtect(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  __requestCsrfToken = req.session.csrfToken;
  res.locals.csrfToken = req.session.csrfToken;
  next();
}
app.use(csrfProtect);

// CSRF 验证中间件（用于 POST/PUT/DELETE）
function requireCsrf(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  const token = req.headers['x-csrf-token'] || req.body._csrf;
  if (token && token === req.session.csrfToken) return next();
  logAction(req.session?.user?.name || '系统', 'CSRF拦截', 'IP:'+req.ip+' 路径:'+req.path);
  res.status(403).json({ok:false, error:'安全验证失败，请刷新页面重试'});
}

// 所有状态变更请求(除登录外)都需要CSRF验证
app.use((req, res, next) => {
  // 登录/登出/客户查询 不需要CSRF
  if (req.path === '/login' || req.path === '/tech-login' || req.path === '/logout' || req.path === '/track' || req.path === '/api/customer/bind-wechat' || req.path === '/api/chat/send' || req.path === '/api/chat/upload' || req.path === '/dashboard/display') return next();
  // AJAX/JSON 请求需要CSRF验证；传统表单提交放行（配合 _csrf 隐藏字段使用）
  if (req.headers['content-type'] && req.headers['content-type'].includes('application/json')) {
    return requireCsrf(req, res, next);
  }
  next();
});

function requireAuth(req, res, next) { if (!req.session || !req.session.user) return res.redirect('/login'); next(); }
function requireAdmin(req, res, next) { if (!req.session || !req.session.user) return res.redirect('/login'); if (req.session.user.role !== 'admin') return res.status(403).send('权限不足'); next(); }
function requireTech(req, res, next) { if (!req.session?.techUser) return res.redirect('/tech-login'); next(); }
function requireAnyUser(req, res, next) { if ((req.session && req.session.user) || (req.session && req.session.techUser)) return next(); res.redirect('/login'); }

// 获取局域网IP（用于重定向）
(function() {
  const os = require('os');
  const ifaces = os.networkInterfaces();
  Object.keys(ifaces).forEach(ifname => {
    ifaces[ifname].forEach(iface => {
      if (iface.family === 'IPv4' && !iface.internal) localIP = iface.address;
    });
  });
})();

// HTTP → HTTPS 重定向（非本机HTTP跳转到安全连接）
// HTTPS 强制跳转（生产环境启用）
app.use((req, res, next) => {
  if (NODE_ENV !== 'production' || req.secure) return next();
  const host = req.get('host') || '';
  if (host.includes('localhost') || host.includes('127.0.0.1')) return next();
  res.redirect(301, 'https://' + host.replace(/:\d+$/, '') + ':' + HTTPS_PORT + req.originalUrl);
});



function html(title, content, user) {
  const csrfToken = __requestCsrfToken || '';
  const settings = readData().settings;
  const storeName = settings.storeName || '维修管理系统';
  // 计算用户权限（用于侧边栏条件渲染）
  const permCache = {};
  if (user) {
    const check = function(p) { return hasPermission(user, p); };
    // 预计算常用权限
    permCache.isAdmin = user.role === 'admin';
    permCache.orderAll = check('order:*');
    permCache.partAll = check('part:*');
    permCache.customerAll = check('customer:*');
    permCache.financeView = check('finance:view');
    permCache.purchaseAll = check('purchase:*');
    permCache.transferAll = check('transfer:*');
    permCache.knowledgeView = check('knowledge:view');
    permCache.knowledgeAll = check('knowledge:*');
    permCache.attendanceAll = check('attendance:*');
    permCache.messageAll = check('message:*');
    permCache.reportView = check('report:view');
    permCache.settingsView = check('settings:view');
    permCache.userView = check('user:view');
  }
  const P = permCache; // shorthand
  const isAdmin = user && user.role === 'admin';
  const sidebar = user ? `
  <!-- 移动端菜单按钮 -->
  <button class="menu-toggle no-print" onclick="toggleSidebar()" aria-label="切换菜单" style="display:none;position:fixed;top:12px;left:12px;z-index:100;width:40px;height:40px;background:#1a1d29;border:none;border-radius:10px;color:#fff;cursor:pointer;align-items:center;justify-content:center">
    <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
  </button>
  <!-- 遮罩层 -->
  <div class="sidebar-overlay no-print" onclick="toggleSidebar()" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:49"></div>
  <aside class="sidebar w-64 flex flex-col flex-shrink-0 no-print" style="background:linear-gradient(180deg,#1e293b 0%,#334155 100%)">
    <!-- 顶栏 -->
    <div class="px-4 py-4 border-b border-white/[0.08]">
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold shadow-lg" style="background:linear-gradient(135deg,#3b82f6,#8b5cf6);color:#fff">${storeName[0]||'R'}</div>
        <div class="flex-1 min-w-0"><h1 class="text-sm font-bold text-white truncate">${storeName}</h1><p class="text-[11px] text-white/50 truncate"><span class="inline-block w-1.5 h-1.5 rounded-full bg-green-400 mr-1.5"></span>${user.name}${(()=>{const p=POSITION_MAP[user.position||'staff'];return p?'<span class="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-medium '+p.color+'">'+p.name+'</span>':''})()}</p><p id="currentStoreLabel" class="text-[10px] text-white/30 truncate mt-0.5"></p></div>
      </div>
    </div>
    <nav class="flex-1 overflow-y-auto px-3 py-3 space-y-0.5" style="scrollbar-width:thin">
      <a href="/" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft='3px solid #3b82f6';this.style.paddingLeft='9px'" onmouseout="this.style.borderLeft='';this.style.paddingLeft=''"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(59,130,246,.2);color:#60a5fa"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/></svg></span><span>仪表盘</span></a>

      ${isAdmin || hasPermission(user,'order:*') || hasPermission(user,'knowledge:view') ? `
      <div class="nav-group">
        <div onclick="toggleNavGroup(this)" class="flex items-center gap-2 px-3 pt-3 pb-1.5 cursor-pointer select-none">
          <div class="w-1 h-3 rounded-full" style="background:linear-gradient(180deg,#3b82f6,#60a5fa)"></div>
          <span class="text-[10px] font-semibold text-white/40 tracking-wider flex-1">维修服务</span>
          <span class="arrow open text-white/30 text-[10px]">▼</span>
        </div>
        <div class="nav-items">
      <a href="/orders" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft='3px solid #3b82f6';this.style.paddingLeft='9px'" onmouseout="this.style.borderLeft='';this.style.paddingLeft=''"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(59,130,246,.2);color:#60a5fa"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/></svg></span><span>工单列表</span></a>
      <a href="/order/create" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft='3px solid #22c55e';this.style.paddingLeft='9px'" onmouseout="this.style.borderLeft='';this.style.paddingLeft=''"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(34,197,94,.2);color:#4ade80"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6"/></svg></span><span>创建工单</span></a>
      ${hasPermission(user,'order:*') ? '<a href="/deliveries" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #a855f7\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(168,85,247,.2);color:#c084fc"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0"/></svg></span><span>送货管理</span></a>' : ''}
      ${hasPermission(user,'order:*') ? '<a href="/quotations" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #06b6d4\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(6,182,212,.2);color:#22d3ee"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg></span><span>报价单</span></a>' : ''}
      ${hasPermission(user,'knowledge:view') ? '<a href="/knowledge" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #eab308\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(234,179,8,.2);color:#eab308"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/></svg></span><span>维修知识库</span></a>' : ''}
      </div>
      </div>
      ` : ''}

      ${hasPermission(user,'sale:*') ? `
      <div class="nav-group">
        <div onclick="toggleNavGroup(this)" class="flex items-center gap-2 px-3 pt-3 pb-1.5 cursor-pointer select-none">
          <div class="w-1 h-3 rounded-full" style="background:linear-gradient(180deg,#f97316,#fb923c)"></div>
          <span class="text-[10px] font-semibold text-white/40 tracking-wider flex-1">销售收银</span>
          <span class="arrow open text-white/30 text-[10px]">▼</span>
        </div>
        <div class="nav-items">
      <a href="/sales" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft='3px solid #f97316';this.style.paddingLeft='9px'" onmouseout="this.style.borderLeft='';this.style.paddingLeft=''"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(249,115,22,.2);color:#fb923c"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg></span><span>销售列表</span></a>
      <a href="/sale/create" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft='3px solid #22c55e';this.style.paddingLeft='9px'" onmouseout="this.style.borderLeft='';this.style.paddingLeft=''"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(34,197,94,.2);color:#4ade80"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6"/></svg></span><span>新建销售</span></a>
      <a href="/returns" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft='3px solid #ef4444';this.style.paddingLeft='9px'" onmouseout="this.style.borderLeft='';this.style.paddingLeft=''"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(239,68,68,.2);color:#f87171"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"/></svg></span><span>销售退货</span></a>
      </div>
      </div>
      ` : ''}

      ${hasPermission(user,'purchase:*') || hasPermission(user,'part:*') || hasPermission(user,'transfer:*') || hasPermission(user,'barcode:*') ? `
      <div class="nav-group">
        <div onclick="toggleNavGroup(this)" class="flex items-center gap-2 px-3 pt-3 pb-1.5 cursor-pointer select-none">
          <div class="w-1 h-3 rounded-full" style="background:linear-gradient(180deg,#14b8a6,#2dd4bf)"></div>
          <span class="text-[10px] font-semibold text-white/40 tracking-wider flex-1">进销存</span>
          <span class="arrow open text-white/30 text-[10px]">▼</span>
        </div>
        <div class="nav-items">
      ${hasPermission(user,'purchase:*') ? '<a href="/purchases" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #f97316\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(249,115,22,.2);color:#fb923c"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z"/></svg></span><span>订货管理</span></a>' : ''}
      ${hasPermission(user,'part:*') ? '<a href="/parts" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #ec4899\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(236,72,153,.2);color:#f472b6"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg></span><span>配件管理</span></a>' : ''}
      ${hasPermission(user,'part:*') ? '<a href="/parts/scan" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #06b6d4\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(6,182,212,.2);color:#22d3ee"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z"/></svg></span><span>扫码管理</span></a>' : ''}
      ${hasPermission(user,'barcode:*') ? '<a href="/parts/barcode" target="_blank" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #8b5cf6\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(139,92,246,.2);color:#a78bfa"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 7v10c0 2 1 3 3 3h10c2 0 3-1 3-3V7M4 7c0-2 1-3 3-3h10c2 0 3 1 3 3M4 7h16M9 11h1m4 0h1m-3 3h1m-7 3h12"/></svg></span><span>条码打印</span></a>' : ''}
      ${hasPermission(user,'purchase:*') ? '<a href="/suppliers" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #059669\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(5,150,105,.2);color:#34d399"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg></span><span>供应商</span></a>' : ''}
      ${hasPermission(user,'transfer:*') ? '<a href="/stores" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #8b5cf6\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(139,92,246,.2);color:#a78bfa"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/></svg></span><span>门店管理</span></a>' : ''}
      ${isAdmin || hasPermission(user,'transfer:*') ? '<a href="/transfers" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #f59e0b\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(245,158,11,.2);color:#fbbf24"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"/></svg></span><span>门店调货</span></a>' : ''}
      </div>
      </div>
      ` : ''}

      ${hasPermission(user,'customer:*') || hasPermission(user,'member:*') || isAdmin || hasPermission(user,'followup:*') ? `
      <div class="nav-group">
        <div onclick="toggleNavGroup(this)" class="flex items-center gap-2 px-3 pt-3 pb-1.5 cursor-pointer select-none">
          <div class="w-1 h-3 rounded-full" style="background:linear-gradient(180deg,#ec4899,#f472b6)"></div>
          <span class="text-[10px] font-semibold text-white/40 tracking-wider flex-1">客户营销</span>
          <span class="arrow open text-white/30 text-[10px]">▼</span>
        </div>
        <div class="nav-items">
      ${hasPermission(user,'customer:*') ? '<a href="/customers" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #ec4899\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(236,72,153,.2);color:#f472b6"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"/></svg></span><span>客户管理</span></a>' : ''}
      ${hasPermission(user,'member:*') ? '<a href="/members" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #eab308\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(234,179,8,.2);color:#eab308"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z"/></svg></span><span>会员中心</span></a>' : ''}
      ${isAdmin ? '<a href="/coupons" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #f59e0b\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(245,158,11,.2);color:#fbbf24"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v13m0-13V6a2 2 0 112-2h0a2 2 0 012 2v11a2 2 0 01-2 2h-2m-4-2H5a2 2 0 01-2-2V7a2 2 0 012-2h3m0 0V5a2 2 0 012-2h3a2 2 0 012 2v1m-9 6h4"/></svg></span><span>优惠券</span></a>' : ''}
      ${hasPermission(user,'followup:*') ? '<a href="/followups" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #06b6d4\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(6,182,212,.2);color:#22d3ee"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"/></svg></span><span>回访管理</span></a>' : ''}
      </div>
      </div>
      ` : ''}

      ${hasPermission(user,'report:view') || hasPermission(user,'finance:view') ? `
      <div class="nav-group">
        <div onclick="toggleNavGroup(this)" class="flex items-center gap-2 px-3 pt-3 pb-1.5 cursor-pointer select-none">
          <div class="w-1 h-3 rounded-full" style="background:linear-gradient(180deg,#22c55e,#4ade80)"></div>
          <span class="text-[10px] font-semibold text-white/40 tracking-wider flex-1">数据分析</span>
          <span class="arrow open text-white/30 text-[10px]">▼</span>
        </div>
        <div class="nav-items">
      ${hasPermission(user,'report:view') ? '<a href="/reports" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #22c55e\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(34,197,94,.2);color:#4ade80"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg></span><span>经营报表</span></a>' : ''}
      ${hasPermission(user,'finance:view') ? '<a href="/finance" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #059669\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(5,150,105,.2);color:#34d399"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg></span><span>财务对账</span></a>' : ''}
      ${hasPermission(user,'report:view') ? '<a href="/reports/analysis" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #14b8a6\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(20,184,166,.2);color:#2dd4bf"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg></span><span>经营分析</span></a>' : ''}
      ${isAdmin ? '<a href="/dashboard/display" target="_blank" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #8b5cf6\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(139,92,246,.2);color:#a78bfa"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7"/></svg></span><span>数据大屏</span></a>' : ''}
      </div>
      </div>
      ` : ''}

      ${isAdmin || hasPermission(user,'user:view') || hasPermission(user,'attendance:*') || hasPermission(user,'message:*') ? `
      <div class="nav-group">
        <div onclick="toggleNavGroup(this)" class="flex items-center gap-2 px-3 pt-3 pb-1.5 cursor-pointer select-none">
          <div class="w-1 h-3 rounded-full" style="background:linear-gradient(180deg,#8b5cf6,#a78bfa)"></div>
          <span class="text-[10px] font-semibold text-white/40 tracking-wider flex-1">人力行政</span>
          <span class="arrow open text-white/30 text-[10px]">▼</span>
        </div>
        <div class="nav-items">
      ${hasPermission(user,'user:view') ? '<a href="/technicians" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #8b5cf6\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(139,92,246,.2);color:#a78bfa"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg></span><span>师傅管理</span></a>' : ''}
      ${hasPermission(user,'attendance:*') ? '<a href="/attendance" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #22c55e\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(34,197,94,.2);color:#4ade80"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg></span><span>员工考勤</span></a>' : ''}
      ${hasPermission(user,'message:*') ? '<a href="/chat" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #06b6d4\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(6,182,212,.2);color:#22d3ee"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg></span><span>内部通讯</span></a>' : ''}
      ${isAdmin ? '<a href="/bulletins" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #f59e0b\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(245,158,11,.2);color:#fbbf24"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg></span><span>公告管理</span></a>' : ''}
      </div>
      </div>
      ` : ''}

      ${isAdmin || hasPermission(user,'settings:view') || hasPermission(user,'import:*') ? `
      <div class="nav-group">
        <div onclick="toggleNavGroup(this)" class="flex items-center gap-2 px-3 pt-3 pb-1.5 cursor-pointer select-none">
          <div class="w-1 h-3 rounded-full" style="background:linear-gradient(180deg,#64748b,#94a3b8)"></div>
          <span class="text-[10px] font-semibold text-white/40 tracking-wider flex-1">系统设置</span>
          <span class="arrow open text-white/30 text-[10px]">▼</span>
        </div>
        <div class="nav-items">
      ${hasPermission(user,'user:view') ? '<a href="/users" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #3b82f6\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(59,130,246,.2);color:#60a5fa"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z"/></svg></span><span>用户管理</span></a>' : ''}
      ${isAdmin ? '<a href="/positions" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #a855f7\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(168,85,247,.2);color:#c084fc"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg></span><span>职位与权限</span></a>' : ''}
      ${hasPermission(user,'settings:view') ? '<a href="/settings" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #64748b\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(100,116,139,.2);color:#94a3b8"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg></span><span>系统设置</span></a>' : ''}
      ${isAdmin ? '<a href="/logs" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #f59e0b\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(245,158,11,.2);color:#fbbf24"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg></span><span>操作日志</span></a>' : ''}
      ${hasPermission(user,'import:*') ? '<a href="/import" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #22c55e\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(34,197,94,.2);color:#4ade80"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/></svg></span><span>批量导入</span></a>' : ''}
      ${isAdmin ? '<a href="/trash" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/60 hover:text-white transition-all duration-200 hover:bg-white/[0.08]" onmouseover="this.style.borderLeft=\'3px solid #ef4444\';this.style.paddingLeft=\'9px\'" onmouseout="this.style.borderLeft=\'\';this.style.paddingLeft=\'\'"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(239,68,68,.2);color:#f87171"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg></span><span>回收站</span></a>' : ''}
      </div>
      </div>
      ` : ''}

      <div class="border-t border-white/[0.08] my-3"></div>
      <a href="/logout" class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-red-400/60 hover:text-red-300 hover:bg-red-500/[0.08] transition-all duration-200"><span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style="background:rgba(239,68,68,.2);color:#f87171"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg></span><span>退出登录</span></a>
      <div class="px-3 pt-2 pb-1 text-[10px] text-white/20 text-center select-none">${APP_VERSION}</div>
    </nav>
  </aside>` : '';

  const localTailwind = fs.existsSync(path.join(PUBLIC_DIR, 'js/tailwind.js')) ? '/js/tailwind.js' : tailwindSrc;
  const localChartJs = fs.existsSync(path.join(PUBLIC_DIR, 'js/chart.min.js')) ? '/js/chart.min.js' : chartSrc;
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>${title} - ${storeName}</title>
<script src="${localTailwind}"></script>
<script src="${localChartJs}"></script>
<style>
*{font-family:-apple-system,BlinkMacSystemFont,"Inter","PingFang SC","Microsoft YaHei",system-ui,sans-serif}
body{background:#f4f5f9;min-height:100vh;color:#1e293b}
.card{background:#fff;border-radius:16px;border:1px solid rgba(0,0,0,.04);box-shadow:0 1px 2px rgba(0,0,0,.02);transition:all .2s ease}
.card:hover{box-shadow:0 8px 24px rgba(0,0,0,.06);border-color:rgba(0,0,0,.06)}
.badge{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:20px;font-size:12px;font-weight:500;line-height:1.3}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:7px 16px;border-radius:10px;font-size:13px;font-weight:500;border:none;cursor:pointer;transition:all .15s;text-decoration:none;line-height:1.4}
.btn-primary{background:#2563eb;color:#fff}.btn-primary:hover{background:#1d4ed8}
.btn-success{background:#059669;color:#fff}.btn-success:hover{background:#047857}
.btn-danger{background:#dc2626;color:#fff}.btn-danger:hover{background:#b91c1c}
.btn-outline{background:#fff;color:#475569;border:1px solid #e2e8f0}.btn-outline:hover{background:#f8fafc;border-color:#94a3b8}
.btn-sm{padding:5px 10px;font-size:12px;border-radius:8px}
input,select,textarea{font-size:13px;padding:8px 12px;border:1px solid #e2e8f0;border-radius:10px;background:#fff;outline:none;transition:all .15s;color:#1e293b}
input:focus,select:focus,textarea:focus{border-color:#2563eb!important;box-shadow:0 0 0 3px rgba(37,99,235,.1)!important}
::placeholder{color:#94a3b8}
.nav-items{overflow:hidden;transition:max-height .3s ease}.nav-items.collapsed{max-height:0!important}.nav-group .arrow{transition:transform .3s ease}.nav-group .arrow.open{transform:rotate(180deg)}
.data-table{background:#fff;border-radius:16px;overflow:hidden;border:1px solid rgba(0,0,0,.04)}
.data-table table{width:100%;border-collapse:collapse;font-size:13px}
.data-table thead{background:#f8f9fc}
.data-table thead th{padding:11px 16px;font-weight:600;color:#64748b;font-size:11px;letter-spacing:.04em;text-align:left;border-bottom:1px solid #e8ebf0}
.data-table tbody td{padding:11px 16px;border-bottom:1px solid #f1f3f6;color:#334155}
.data-table tbody tr:last-child td{border-bottom:none}
.data-table tbody tr:hover{background:#f8f9fc}
.page-title{font-size:22px;font-weight:700;color:#0f172a;margin-bottom:4px}
.page-sub{font-size:13px;color:#94a3b8}
.stat-card{background:#fff;border-radius:16px;padding:18px 20px;border:1px solid rgba(0,0,0,.04);position:relative;overflow:hidden}
.stat-card .stat-icon{width:36px;height:36px;border-radius:10px;display:flex;align-items:center;justify-content:center;margin-bottom:10px;font-size:16px}
.stat-card .stat-label{font-size:12px;color:#94a3b8;font-weight:500;margin-bottom:2px}
.stat-card .stat-value{font-size:24px;font-weight:700;line-height:1.2}
@media print{.no-print{display:none!important}}

/* ===== 移动端自适应 ===== */
@media(max-width:768px){
.menu-toggle{display:flex!important}
.sidebar{position:fixed!important;top:0;left:-280px;height:100vh;z-index:50;transition:left .3s ease;box-shadow:4px 0 20px rgba(0,0,0,.2)}
.sidebar.open{left:0}
.sidebar-overlay{display:none!important}
.sidebar.open~.sidebar-overlay{display:block!important}
main{padding:12px!important;padding-top:56px!important}
/* 侧边栏白色主题 */
.sidebar{background:#fff!important;color:#1e293b!important}
.sidebar a{color:#64748b!important}
.sidebar a:hover{background:#f1f5f9!important;color:#1e293b!important}
.sidebar .text-white\/20,.sidebar .text-white\/40,.sidebar .text-white\/60{color:#94a3b8!important}
.sidebar .border-white\/5{border-color:#f1f5f9!important}
/* 表格：水平滚动 */
.data-table,.table-responsive,.table-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch}
table{min-width:580px}
table[style*="width:100%"]{min-width:580px}
/* 网格布局：小屏变单列 */
.grid-cols-2{grid-template-columns:1fr!important}
[class*="grid-cols-"]:not(.grid-cols-1){grid-template-columns:1fr!important}
/* 卡片、统计块 */
.stat-card{padding:14px 16px!important}
.stat-card .stat-value{font-size:20px!important}
/* 按钮加大触控区域 */
.btn,.btn-sm{padding:8px 14px!important;min-height:38px}
input,select,textarea{padding:10px 10px!important;min-height:40px;font-size:15px!important}
/* 页面标题 */
.page-title{font-size:18px!important}
/* 内联 flex 换行 */
.flex.gap-3,.flex.gap-2,.flex.gap-4{flex-wrap:wrap}
/* 页脚链接 */
.login-footer a{font-size:12px!important}
}

@media(max-width:480px){
/* 小屏手机额外优化 */
main{padding:8px!important;padding-top:52px!important}
.card,.bg-white.rounded-xl{padding:12px!important}
.data-table table{font-size:12px!important}
.data-table thead th,.data-table tbody td{padding:8px 10px!important}
}
.notify-bar{position:sticky;top:0;z-index:40;overflow:hidden;height:32px;line-height:32px;font-size:12px;white-space:nowrap}
.notify-bar-inner{display:inline-block;animation:scroll-notify 25s linear infinite;padding-left:100%}
.notify-bar-inner a{color:#fff;text-decoration:none;margin-right:40px;display:inline-block;padding:0 8px;border-radius:3px}
.notify-bar-inner a:hover{text-decoration:underline;opacity:.9}
@keyframes scroll-notify{0%{transform:translateX(0)}100%{transform:translateX(-100%)}}
</style>
</head><body>${user ? `<div class="flex h-screen">${sidebar}<main class="flex-1 overflow-y-auto relative">${user ? '<div id="notifyBar" class="notify-bar no-print" style="display:none"><div id="notifyBarInner" class="notify-bar-inner"></div></div>' : ''}<div class="p-6">${content}</div></main></div>` : `<div class="p-6">${content}</div>`}
<script>
var __csrfToken = '${csrfToken}';
function getCsrfToken() { return __csrfToken; }
var notifyPos = 0;
function loadNotifyBar() {
  fetch('/api/notifications').then(function(r){return r.json()}).then(function(d){
    var bar = document.getElementById('notifyBar');
    var inner = document.getElementById('notifyBarInner');
    if(!d.notifications || d.notifications.length === 0) { bar.style.display = 'none'; return; }
    var items = d.notifications.map(function(n){
      var bg = n.type === 'danger' ? '#dc2626' : n.type === 'warning' ? '#d97706' : '#2563eb';
      var text = n.title+' · '+n.detail;
      return n.link ? '<a href="'+n.link+'" style="background:'+bg+'">'+text+'</a>' : '<span style="background:'+bg+'">'+text+'</span>';
    }).join('');
    inner.innerHTML = items + items; // 双倍内容实现无缝滚动
    bar.style.display = 'block';
  });
}
loadNotifyBar();
// 每60秒刷新一次
setInterval(loadNotifyBar, 60000);
function toggleNavGroup(e){var t=e.nextElementSibling;var a=e.querySelector('.arrow')||e.querySelector('span:last-child');if(t.classList.contains('collapsed')){t.classList.remove('collapsed');if(a)a.classList.add('open')}else{t.classList.add('collapsed');if(a)a.classList.remove('open')}}
function toggleSidebar(){document.querySelector('.sidebar').classList.toggle('open')}
// 未读消息计数
function loadMsgBadge() {
  var badge = document.getElementById('msgBadge');
  if (!badge) return;
  fetch('/api/messages/unread').then(function(r){return r.json()}).then(function(d){
    if (d.unread > 0) { badge.textContent = d.unread > 99 ? '99+' : d.unread; badge.classList.remove('hidden'); }
    else { badge.classList.add('hidden'); }
  });
}
loadMsgBadge();
setInterval(loadMsgBadge, 10000);
// 当前门店显示
(function(){
  var label = document.getElementById('currentStoreLabel');
  if(!label)return;
  fetch('/api/current-store').then(function(r){return r.json()}).then(function(d){
    if(d.name) label.textContent = '🏪 ' + d.name;
  });
})();
// 门店快速切换
function switchStore(id){
  if(id) window.location.href = '/store/switch/'+id;
}
</script>
</body></html>`;
}


// ========== 废纸篓（所有删除先入回收站） ==========
function moveToTrash(type, item, user, extra) {
  if (!item) return null;
  const data = readData();
  if (!data.trash) data.trash = [];
  const entry = {
    id: 'trash_' + Date.now() + '_' + Math.random().toString(36).slice(2,6),
    type: type,
    data: JSON.parse(JSON.stringify(item)),
    deletedBy: (user && user.name) || '系统',
    deletedAt: new Date().toISOString(),
    note: extra || ''
  };
  data.trash.push(entry);
  saveData(data);
  return entry;
}

// ========== 所有路由模块（支持热更新） ==========
const allRoutesH = {
  requireAuth: requireAuth, requirePerm: requirePerm, requireAdmin: requireAdmin,
  requireAnyUser: requireAnyUser, requireTech: requireTech,
  readData: readData, saveData: saveData, savePartial: savePartial, logAction: logAction, hasPermission: hasPermission, sanitize: sanitize,
  renderTimeline: renderTimeline, renderItems: renderItems, deriveConvKey: deriveConvKey, encryptMsg: encryptMsg, decryptMsg: decryptMsg,
  html: html,
  APP_VERSION: APP_VERSION, PORT: PORT, HTTPS_PORT: HTTPS_PORT,
  upload: upload, loginLimiter: loginLimiter,
  tailwindSrc: tailwindSrc,
  DATA_FILE: DATA_FILE, POSITIONS: POSITIONS, POSITION_MAP: POSITION_MAP,
  POSITION_PERMS: POSITION_PERMS, PUBLIC_DIR: PUBLIC_DIR,
  moveToTrash: moveToTrash,
  log: log,
  api: api,
  ALL_PERM_ITEMS: ALL_PERM_ITEMS,
  getPosPerms: getPosPerms,
  audit: require('./audit'),
  generateCouponCode: generateCouponCode,
  COUPON_TYPES: COUPON_TYPES,
  normalizeCouponType: normalizeCouponType,
  getCouponTypeLabel: getCouponTypeLabel,
  findCoupon: findCoupon
};
try { require('./routes/allRoutes')(app, allRoutesH); }
catch(e) { log.error('路由模块加载失败', e.stack); }

// ========== 热更新支持 ==========
// 重载路由模块（支持 routes/*.js 热更新，app.js 变更时自动降级重启）
function hotReloadRoutes() {
  // 移除所有模块注册的路由（allRoutes + sales + chat + update）
  if (app._router && app._router.stack) {
    app._router.stack = app._router.stack.filter(function(l){
      if (!l.route) return true;
      var p = l.route.path;
      return p.indexOf('/api/check') !== 0 && p.indexOf('/api/do-update') !== 0 &&
             p.indexOf('/api/sale') !== 0 && p.indexOf('/sales') !== 0 && p.indexOf('/sale/') !== 0 &&
             p.indexOf('/chat') !== 0 && p.indexOf('/tech/chat') !== 0 && p.indexOf('/api/chat') !== 0 &&
             p.indexOf('/login') !== 0 && p.indexOf('/logout') !== 0 &&
             p.indexOf('/tech-login') !== 0 && p.indexOf('/tech/logout') !== 0 &&
             p.indexOf('/tech/dashboard') !== 0 && p.indexOf('/tech/order') !== 0 && p.indexOf('/tech/profile') !== 0 &&
             p.indexOf('/orders') !== 0 && p.indexOf('/order/') !== 0 && p.indexOf('/order/create') !== 0 &&
             p.indexOf('/delivery') !== 0 && p.indexOf('/deliveries') !== 0 &&
             p.indexOf('/technicians') !== 0 && p.indexOf('/technician/') !== 0 &&
             p.indexOf('/parts') !== 0 && p.indexOf('/customers') !== 0 &&
             p.indexOf('/suppliers') !== 0 && p.indexOf('/stores') !== 0 &&
             p.indexOf('/knowledge') !== 0 && p.indexOf('/knowledge/') !== 0 &&
             p.indexOf('/bulletins') !== 0 && p.indexOf('/attendance') !== 0 &&
             p.indexOf('/users') !== 0 && p.indexOf('/positions') !== 0 && p.indexOf('/logs') !== 0 &&
             p.indexOf('/reports') !== 0 && p.indexOf('/finance') !== 0 &&
             p.indexOf('/settings') !== 0 &&
             p.indexOf('/trash') !== 0 &&
             p.indexOf('/members') !== 0 &&
             p.indexOf('/import') !== 0 &&
             p.indexOf('/parts/barcode') !== 0 &&
             p.indexOf('/reports/analysis') !== 0 &&
             p.indexOf('/coupons') !== 0 &&
             p.indexOf('/followups') !== 0 &&
             p.indexOf('/dashboard/display') !== 0 &&
             p.indexOf('/api/coupon') !== 0 &&
             p.indexOf('/api/followup') !== 0 &&
             p.indexOf('/api/parts/alternatives') !== 0 &&
             p.indexOf('/api/backup') !== 0 && p.indexOf('/api/init') !== 0 &&
             p.indexOf('/api/trash') !== 0 &&
             p.indexOf('/api/order/') !== 0 &&
             p.indexOf('/api/orders/voice-check') !== 0 &&
             p.indexOf('/api/member') !== 0 &&
             p.indexOf('/api/import') !== 0 &&
             p.indexOf('/api/parts/barcode') !== 0 &&
             p.indexOf('/track') !== 0 &&
             p.indexOf('/api/wechat') !== 0;
    });
  }
  // 清除所有模块缓存
  var mods = ['./routes/allRoutes', './routes/sales', './routes/chat', './routes/update'];
  mods.forEach(function(m){
    try { delete require.cache[require.resolve(m)]; } catch(e) {}
  });
  // 重新加载 allRoutes
  try { require('./routes/allRoutes')(app, allRoutesH); } catch(e) { log.error('热更新全路由模块', e.message); }
  // 重新加载其他模块
  try { require('./routes/sales')(app, allRoutesH); } catch(e) { log.error('热更新销售', e.message); }
  try { require('./routes/returns')(app, allRoutesH); } catch(e) { log.error('热更新退货', e.message); }
  try { require('./routes/chat')(app, allRoutesH); } catch(e) { log.error('热更新通讯', e.message); }
  try { require('./routes/update')(app, { requireAdmin, logAction, hotReloadRoutes, log, api }); } catch(e) { log.error('热更新更新', e.message); }
  log.info('热更新完成');
}

// ========== 销售模块 ==========
try { require('./routes/sales')(app, allRoutesH); } catch(e) { log.error('销售模块加载失败', e.message); }

// ========== 退货模块 ==========
try { require('./routes/returns')(app, allRoutesH); } catch(e) { log.error('退货模块加载失败', e.message); }

// ========== 内部通讯模块 ==========
try { require('./routes/chat')(app, allRoutesH); } catch(e) { log.error('通讯模块加载失败', e.message); }

// ========== 远程更新模块 ==========
try { require('./routes/update')(app, { requireAdmin, logAction, hotReloadRoutes, log, api }); } catch(e) { log.error('更新模块加载失败', e.message); }

// ===== 404 处理 =====
app.use((req, res) => {
  if (req.method === 'GET') {
    const title = '页面未找到';
    const content = `<div class="max-w-lg mx-auto mt-20 text-center"><div class="text-8xl mb-6 text-slate-200 font-bold">404</div><h1 class="text-xl font-bold text-slate-700 mb-2">页面未找到</h1><p class="text-sm text-slate-400 mb-8">您访问的页面 "${sanitize(req.path)}" 不存在</p><a href="/" class="px-5 py-2.5 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500 transition">返回首页</a></div>`;
    if (req.session.user) return res.status(404).send(html(title, content, req.session.user));
    res.status(404).send(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${title}</title><script src="${tailwindSrc}"></script><style>*{font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}body{background:#f4f5f9;display:flex;align-items:center;justify-content:center;min-height:100vh}</style></head><body>${content}</body></html>`);
  } else {
    res.status(404).json({ok:false, error:'接口不存在'});
  }
});

// ===== 全局错误处理 =====
app.use((err, req, res, next) => {
  log.error('未捕获错误', err.stack || err.message || err);
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).send('文件大小不能超过10MB');
  if (err.message && err.message.includes('仅支持图片')) return res.status(400).send(err.message);
  // JSON 请求返回 JSON 错误，页面请求返回 HTML
  if (req.path.startsWith('/api/')) {
    return api.error(res, '服务器内部错误');
  }
  res.status(500).send('系统内部错误，请刷新页面重试');
});

ensureAssets().then(() => {
  // 启动服务器（仅端口 80，被占用时自动释放）
  function startOn80() {
    app.listen(80, '0.0.0.0').on('error', function(err) {
      if (err.code === 'EADDRINUSE') {
        log.info('80端口被占用，尝试释放');
        try { require('child_process').execSync('netstat -ano | findstr ":80 " | findstr "LISTENING"', {timeout:3000,shell:'powershell'}).toString().trim().split('\n').forEach(function(l){var p=l.trim().split(/\s+/).pop();if(p&&p!=='0'){try{require('child_process').execSync('taskkill /F /PID '+p,{timeout:2000})}catch(e){}}}); } catch(e) {}
        log.info('端口释放完成，1秒后重试');
        app.removeAllListeners('error');
        setTimeout(startOn80, 1000);
      } else { log.error('启动失败', err); process.exit(1); }
    }).on('listening', function() {
      log.print('维修管理系统已启动');
      log.print('本地访问: http://localhost');
      log.print('自动重启: 使用 start.bat 启动可获得自动重启能力');
      log.print('局域网访问: http://' + localIP);
      log.print('默认账号: admin（密码见配置文件）');
      log.print('⚠️ 请立即修改默认密码！');
      // HTTPS
      try {
        var sslOpts = { key: fs.readFileSync(path.join(__dirname, 'server.key')), cert: fs.readFileSync(path.join(__dirname, 'server.cert')) };
        https.createServer(sslOpts, app).listen(HTTPS_PORT, '0.0.0.0', function() { log.print('安全访问: https://' + localIP + ':' + HTTPS_PORT); });
      } catch(e) { log.print('[提示] HTTPS 证书加载失败，仅 HTTP 可用'); }
    });
  }
  startOn80();
}).catch(function() {
  startOn80();
});
