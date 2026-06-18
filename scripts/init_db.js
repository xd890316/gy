/**
 * init_db.js — SQLite 数据库初始化脚本
 * 首次运行自动建表，后续运行自动跳过（IF NOT EXISTS）
 * 运行: node scripts/init_db.js
 */
const path = require('path');
const fs = require('fs');

// 数据库文件路径（放在 data 目录）
const DB_PATH = path.join(__dirname, '..', 'data', 'system.db');
const DB_DIR = path.dirname(DB_PATH);

// 确保 data 目录存在
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

let db;
try {
  const Database = require('better-sqlite3');
  db = new Database(DB_PATH);
  console.log('[数据库] 连接成功:', DB_PATH);
} catch (e) {
  console.error('[数据库] 无法加载 better-sqlite3，请先执行: npm install better-sqlite3');
  process.exit(1);
}

// 启用 WAL 模式（提升并发性能）
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ========== 建表 ==========
const tables = [

  // 1. 系统设置（键值对）
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  )`,

  // 2. 门店
  `CREATE TABLE IF NOT EXISTS stores (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    address TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    manager TEXT DEFAULT '',
    created_at TEXT NOT NULL
  )`,

  // 3. 用户
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT DEFAULT 'staff',
    name TEXT,
    position TEXT DEFAULT 'staff',
    store_id TEXT DEFAULT 'default',
    created_at TEXT NOT NULL
  )`,

  // 4. 师傅
  `CREATE TABLE IF NOT EXISTS technicians (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT,
    position TEXT DEFAULT 'tech',
    store_id TEXT DEFAULT 'default',
    active INTEGER DEFAULT 1,
    created_at TEXT NOT NULL
  )`,

  // 5. 客户（含会员字段）
  `CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT,
    address TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    points INTEGER DEFAULT 0,
    total_spent REAL DEFAULT 0,
    order_count INTEGER DEFAULT 0,
    store_id TEXT DEFAULT 'default',
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone)`,

  // 6. 配件
  `CREATE TABLE IF NOT EXISTS parts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    brand TEXT DEFAULT '',
    spec TEXT DEFAULT '',
    unit_price REAL DEFAULT 0,
    quantity INTEGER DEFAULT 0,
    supplier TEXT DEFAULT '',
    category TEXT DEFAULT '',
    store_id TEXT DEFAULT 'default',
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_parts_name ON parts(name)`,

  // 7. 供应商
  `CREATE TABLE IF NOT EXISTS suppliers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT,
    address TEXT DEFAULT '',
    contact TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL
  )`,

  // 8. 工单（核心表）
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_no TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT,
    device_type TEXT DEFAULT '',
    device_model TEXT DEFAULT '',
    device_password TEXT DEFAULT '',
    fault_description TEXT DEFAULT '',
    repair_type TEXT DEFAULT '',
    urgency TEXT DEFAULT '普通',
    status TEXT DEFAULT '待处理',
    technician TEXT DEFAULT '',
    parts_cost REAL DEFAULT 0,
    labor_fee REAL DEFAULT 0,
    total_fee REAL DEFAULT 0,
    use_custom_price INTEGER DEFAULT 0,
    custom_total_price REAL DEFAULT 0,
    payment_method TEXT DEFAULT '微信',
    payment_status TEXT DEFAULT '未支付',
    notes TEXT DEFAULT '',
    rating INTEGER DEFAULT 0,
    rating_note TEXT DEFAULT '',
    warranty_end_date TEXT,
    share_token TEXT,
    order_type TEXT DEFAULT 'repair',
    store_id TEXT DEFAULT 'default',
    created_at TEXT NOT NULL,
    updated_at TEXT,
    completed_at TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(customer_phone)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at)`,

  // 9. 送货单
  `CREATE TABLE IF NOT EXISTS deliveries (
    id TEXT PRIMARY KEY,
    order_id TEXT,
    order_no TEXT,
    customer_name TEXT,
    customer_phone TEXT,
    technician TEXT DEFAULT '',
    address TEXT DEFAULT '',
    items TEXT DEFAULT '',
    note TEXT DEFAULT '',
    remind_at TEXT,
    status TEXT DEFAULT 'pending',
    store_id TEXT DEFAULT 'default',
    created_at TEXT NOT NULL,
    updated_at TEXT
  )`,

  // 10. 报价单
  `CREATE TABLE IF NOT EXISTS quotations (
    id TEXT PRIMARY KEY,
    quotation_no TEXT NOT NULL,
    customer_name TEXT,
    customer_phone TEXT,
    title TEXT DEFAULT '',
    items TEXT DEFAULT '',
    total_amount REAL DEFAULT 0,
    status TEXT DEFAULT 'draft',
    notes TEXT DEFAULT '',
    store_id TEXT DEFAULT 'default',
    created_at TEXT NOT NULL,
    updated_at TEXT
  )`,

  // 11. 采购单
  `CREATE TABLE IF NOT EXISTS purchases (
    id TEXT PRIMARY KEY,
    purchase_no TEXT NOT NULL,
    supplier_name TEXT,
    items TEXT DEFAULT '',
    total_amount REAL DEFAULT 0,
    status TEXT DEFAULT 'ordered',
    payment_status TEXT DEFAULT 'unpaid',
    payment_amount REAL DEFAULT 0,
    note TEXT DEFAULT '',
    store_id TEXT DEFAULT 'default',
    created_at TEXT NOT NULL,
    updated_at TEXT
  )`,

  // 12. 调拨单
  `CREATE TABLE IF NOT EXISTS transfers (
    id TEXT PRIMARY KEY,
    transfer_no TEXT NOT NULL,
    from_store TEXT,
    to_store TEXT,
    items TEXT DEFAULT '',
    status TEXT DEFAULT 'pending',
    note TEXT DEFAULT '',
    created_by TEXT,
    receipt_code TEXT,
    received_by TEXT,
    store_id TEXT DEFAULT 'default',
    created_at TEXT NOT NULL,
    updated_at TEXT
  )`,

  // 13. 优惠券
  `CREATE TABLE IF NOT EXISTS coupons (
    id TEXT PRIMARY KEY,
    name TEXT DEFAULT '',
    code TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    type TEXT NOT NULL,
    value REAL DEFAULT 0,
    min_amount REAL DEFAULT 0,
    max_uses INTEGER DEFAULT 99999,
    use_count INTEGER DEFAULT 0,
    use_log TEXT DEFAULT '[]',
    expires_at TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_coupons_hash ON coupons(code_hash)`,

  // 14. 回访记录
  `CREATE TABLE IF NOT EXISTS followups (
    id TEXT PRIMARY KEY,
    order_id TEXT,
    note TEXT DEFAULT '',
    created_by TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_followups_order ON followups(order_id)`,

  // 15. 操作日志
  `CREATE TABLE IF NOT EXISTS activity_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    operator TEXT,
    action TEXT,
    detail TEXT DEFAULT '',
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_activity_log_time ON activity_log(created_at)`,

  // 16. 知识库
  `CREATE TABLE IF NOT EXISTS knowledge (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT DEFAULT '',
    category TEXT DEFAULT '',
    tags TEXT DEFAULT '',
    created_by TEXT,
    view_count INTEGER DEFAULT 0,
    store_id TEXT DEFAULT 'default',
    created_at TEXT NOT NULL,
    updated_at TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_knowledge_cat ON knowledge(category)`,

  // 17. 公告
  `CREATE TABLE IF NOT EXISTS bulletins (
    id TEXT PRIMARY KEY,
    content TEXT NOT NULL,
    valid_until TEXT,
    active INTEGER DEFAULT 1,
    created_at TEXT NOT NULL
  )`,

  // 18. 内部消息
  `CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    from_user TEXT,
    to_user TEXT,
    content TEXT DEFAULT '',
    conv_key TEXT,
    read INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conv_key)`,

  // 19. 考勤
  `CREATE TABLE IF NOT EXISTS attendance (
    id TEXT PRIMARY KEY,
    user_name TEXT,
    type TEXT DEFAULT 'clock_in',
    lat REAL DEFAULT 0,
    lng REAL DEFAULT 0,
    store_id TEXT DEFAULT 'default',
    created_at TEXT NOT NULL
  )`,
];

// 执行建表
console.log('[数据库] 开始建表...');
db.transaction(() => {
  tables.forEach(sql => {
    try { db.exec(sql); } catch(e) { console.error('建表失败:', e.message); }
  });
})();
console.log('[数据库] 建表完成！');

// 验证表是否存在
const tableList = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all();
console.log('[数据库] 共 ' + tableList.length + ' 张表:');
tableList.forEach(t => console.log('  - ' + t.name));

db.close();
console.log('[数据库] 初始化完成！');
