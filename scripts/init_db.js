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
    phone TEXT DEFAULT '',
    position TEXT DEFAULT 'staff',
    store_id TEXT DEFAULT 'default',
    created_at TEXT NOT NULL
  )`,

  // 4. 师傅
  `CREATE TABLE IF NOT EXISTS technicians (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT,
    password TEXT DEFAULT '',
    skills TEXT DEFAULT '',
    join_date TEXT,
    type TEXT DEFAULT 'technician',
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
    device_type TEXT DEFAULT '',
    device_model TEXT DEFAULT '',
    last_visit TEXT,
    points_history TEXT DEFAULT '[]',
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
    serial_number TEXT DEFAULT '',
    barcode TEXT DEFAULT '',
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
    serial_numbers TEXT DEFAULT '[]',
    timeline TEXT DEFAULT '[]',
    order_type TEXT DEFAULT 'repair',
    store_id TEXT DEFAULT 'default',
    created_at TEXT NOT NULL,
    updated_at TEXT,
    completed_at TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(customer_phone)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at)`,

  // 9. 送货单（含完整工单字段，与 orders 结构一致）
  `CREATE TABLE IF NOT EXISTS deliveries (
    id TEXT PRIMARY KEY,
    order_no TEXT,
    customer_name TEXT,
    customer_phone TEXT,
    device_type TEXT DEFAULT '',
    device_model TEXT DEFAULT '',
    device_password TEXT DEFAULT '',
    fault_description TEXT DEFAULT '',
    repair_type TEXT DEFAULT '',
    urgency TEXT DEFAULT '普通',
    status TEXT DEFAULT 'pending',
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
    order_type TEXT DEFAULT 'delivery',
    customer_type TEXT DEFAULT '个人客户',
    paid TEXT DEFAULT '0',
    payment TEXT DEFAULT '',
    settlement TEXT DEFAULT '现结',
    delivery TEXT DEFAULT '{}',
    timeline TEXT DEFAULT '[]',
    serial_numbers TEXT DEFAULT '[]',
    created_by TEXT DEFAULT '',
    completed_at TEXT,
    remind_at TEXT,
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
    total_discount REAL DEFAULT 0,
    free_service_count INTEGER DEFAULT 0,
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

  // 20. 销售单
  `CREATE TABLE IF NOT EXISTS sales (
    id TEXT PRIMARY KEY,
    sale_no TEXT,
    customer_name TEXT,
    customer_phone TEXT,
    customer_type TEXT DEFAULT '',
    items TEXT DEFAULT '[]',
    total_amount REAL DEFAULT 0,
    total_profit REAL DEFAULT 0,
    payment TEXT DEFAULT '现金',
    notes TEXT DEFAULT '',
    coupon_code TEXT DEFAULT '',
    coupon_discount REAL DEFAULT 0,
    created_by TEXT DEFAULT '',
    store_id TEXT DEFAULT 'default',
    created_at TEXT,
    updated_at TEXT
  )`,

  // 21. 退货单
  `CREATE TABLE IF NOT EXISTS returns (
    id TEXT PRIMARY KEY,
    return_no TEXT,
    sale_id TEXT,
    sale_no TEXT,
    customer_name TEXT,
    customer_phone TEXT,
    items TEXT DEFAULT '[]',
    return_amount REAL DEFAULT 0,
    reason TEXT DEFAULT '',
    is_damaged INTEGER DEFAULT 0,
    is_used INTEGER DEFAULT 0,
    notes TEXT DEFAULT '',
    logs TEXT DEFAULT '[]',
    created_by TEXT DEFAULT '',
    store_id TEXT DEFAULT 'default',
    created_at TEXT,
    updated_at TEXT
  )`,

  // 22. 回收站
  `CREATE TABLE IF NOT EXISTS trash (
    id TEXT PRIMARY KEY,
    type TEXT,
    data TEXT DEFAULT '{}',
    deleted_by TEXT,
    created_at TEXT
  )`,

  // 23. 门店库存
  `CREATE TABLE IF NOT EXISTS store_parts (
    id TEXT PRIMARY KEY,
    part_name TEXT,
    spec TEXT DEFAULT '',
    store_id TEXT DEFAULT 'default',
    quantity INTEGER DEFAULT 0
  )`,

  // 24. 微信绑定
  `CREATE TABLE IF NOT EXISTS wechat_bindings (
    id TEXT PRIMARY KEY,
    open_id TEXT,
    user_id TEXT,
    created_at TEXT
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

// ===== 迁移：为已有表补充缺失字段 =====
console.log('[数据库] 检查字段迁移...');
function migrateTable(table, columns) {
  // 获取当前表的所有列名
  var existing = db.prepare('PRAGMA table_info(' + table + ')').all().map(function(c){ return c.name; });
  columns.forEach(function(col) {
    if (existing.indexOf(col.name) === -1) {
      try {
        db.exec('ALTER TABLE ' + table + ' ADD COLUMN ' + col.name + ' ' + col.type + ' DEFAULT ' + (col.default || 'NULL'));
        console.log('  新增列: ' + table + '.' + col.name);
      } catch(e) {
        console.log('  跳过列 ' + table + '.' + col.name + ': ' + e.message.substring(0,30));
      }
    }
  });
}

// 送货单补充字段（老数据库升级用）
migrateTable('deliveries', [
  {name:'device_type', type:'TEXT', default:"''"},
  {name:'device_model', type:'TEXT', default:"''"},
  {name:'device_password', type:'TEXT', default:"''"},
  {name:'fault_description', type:'TEXT', default:"''"},
  {name:'repair_type', type:'TEXT', default:"''"},
  {name:'urgency', type:'TEXT', default:"'普通'"},
  {name:'parts_cost', type:'REAL', default:'0'},
  {name:'labor_fee', type:'REAL', default:'0'},
  {name:'total_fee', type:'REAL', default:'0'},
  {name:'use_custom_price', type:'INTEGER', default:'0'},
  {name:'custom_total_price', type:'REAL', default:'0'},
  {name:'payment_method', type:'TEXT', default:"'微信'"},
  {name:'payment_status', type:'TEXT', default:"'未支付'"},
  {name:'rating', type:'INTEGER', default:'0'},
  {name:'rating_note', type:'TEXT', default:"''"},
  {name:'order_type', type:'TEXT', default:"'delivery'"},
  {name:'customer_type', type:'TEXT', default:"'个人客户'"},
  {name:'paid', type:'TEXT', default:"'0'"},
  {name:'payment', type:'TEXT', default:"''"},
  {name:'settlement', type:'TEXT', default:"'现结'"},
  {name:'delivery', type:'TEXT', default:"'{}'"},
  {name:'timeline', type:'TEXT', default:"'[]'"},
  {name:'created_by', type:'TEXT', default:"''"},
  {name:'completed_at', type:'TEXT'},
  {name:'address', type:'TEXT', default:"''"},
  {name:'items', type:'TEXT', default:"''"},
  {name:'note', type:'TEXT', default:"''"},
]);

// 优惠券补充字段
migrateTable('coupons', [
  {name:'total_discount', type:'REAL', default:'0'},
  {name:'free_service_count', type:'INTEGER', default:'0'},
  {name:'min_amount', type:'REAL', default:'0'},
  {name:'use_log', type:'TEXT', default:"'[]'"},
]);

// 工单 timeline 字段（兼容旧数据）
migrateTable('orders', [
  {name:'timeline', type:'TEXT', default:"'[]'"},
]);
migrateTable('deliveries', [
  {name:'timeline', type:'TEXT', default:"'[]'"},
]);
console.log('[数据库] 字段迁移完成！');

// 验证表是否存在
const tableList = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all();
console.log('[数据库] 共 ' + tableList.length + ' 张表:');
tableList.forEach(t => console.log('  - ' + t.name));

db.close();
console.log('[数据库] 初始化完成！');
