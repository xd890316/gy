/**
 * migrate_to_sqlite.js — JSON → SQLite 数据迁移脚本
 * 运行: node scripts/migrate_to_sqlite.js
 * 功能: 读取所有 data.shard.*.json 文件，逐表插入 SQLite
 */
const path = require('path');
const fs = require('fs');

// 配置
const DATA_DIR = path.join(__dirname, '..');
const DB_PATH = path.join(DATA_DIR, 'data', 'system.db');
const MIGRATED_FLAG = path.join(DATA_DIR, 'data', '.MIGRATED');

// 分片 → 表名 映射
const SHARD_TABLE_MAP = {
  'core': null,        // 特殊处理
  'orders': 'orders',
  'customers': 'customers',
  'parts': 'parts',
  'suppliers': 'suppliers',
  'technicians': 'technicians',
  'users': 'users',
  'deliveries': 'deliveries',
  'quotations': 'quotations',
  'purchases': 'purchases',
  'transfers': 'transfers',
  'knowledge': 'knowledge',
  'messages': 'messages',
  'bulletins': 'bulletins',
  'attendance': 'attendance',
  'activityLog': 'activity_log',
  'coupons': 'coupons',
  'followups': 'followups',
  'trash': null,       // 暂不迁移回收站
  'sales': null,       // 暂不迁移
};

// 特殊字段映射（JSON键名 → SQL列名）
const FIELD_MAPS = {
  'activity_log': { 'activityLog': 'table_ref' }, // 特殊处理
};

// 需要从core中提取的表
const CORE_TABLES = ['users', 'technicians', 'stores'];

let db;
try {
  const Database = require('better-sqlite3');
  db = new Database(DB_PATH);
  // 启用WAL
  db.pragma('journal_mode = WAL');
} catch (e) {
  console.error('请先安装 better-sqlite3: npm install better-sqlite3');
  process.exit(1);
}

console.log('========================================');
console.log('  JSON → SQLite 数据迁移工具');
console.log('========================================\n');

// 解密配置（与 app.js 保持一致）
const crypto = require('crypto');
const ALGO = 'aes-256-gcm';
const KEY_LEN = 32;
const IV_LEN = 16;
const KEY_FILE = path.join(DATA_DIR, 'secret.key');

function getEncryptionKey() {
  if (!fs.existsSync(KEY_FILE)) return null;
  return Buffer.from(fs.readFileSync(KEY_FILE, 'utf-8').trim(), 'hex');
}

function decryptData(encrypted) {
  const key = getEncryptionKey();
  if (!key) return encrypted;
  const parts = encrypted.split(':');
  if (parts.length !== 3) return encrypted; // 兼容旧数据
  try {
    const iv = Buffer.from(parts[0], 'hex');
    const tag = Buffer.from(parts[1], 'hex');
    const ct = parts[2];
    const decipher = crypto.createDecipheriv(ALGO, key, iv);
    decipher.setAuthTag(tag);
    let decrypted = decipher.update(ct, 'hex', 'utf-8');
    decrypted += decipher.final('utf-8');
    return decrypted;
  } catch(e) {
    return encrypted; // 解密失败返回原始内容
  }
}

// 读取JSON数据（支持加密格式）
function loadJSON(name) {
  const fp = path.join(DATA_DIR, `data.shard.${name}.json`);
  if (!fs.existsSync(fp)) return null;
  try {
    let raw = fs.readFileSync(fp, 'utf-8').trim();
    // 解密（加密数据格式: iv:tag:ciphertext）
    if (raw.includes(':')) {
      raw = decryptData(raw);
    }
    return JSON.parse(raw);
  } catch (e) {
    console.error(`  读取 ${name} 失败:`, e.message.substring(0, 50));
    return null;
  }
}

// 迁移单个表
function migrateTable(shardName, tableName, data) {
  if (!data || (Array.isArray(data) && data.length === 0)) return 0;

  const items = Array.isArray(data) ? data : [data];
  
  // 获取表结构
  let columns;
  try {
    const colInfo = db.prepare(`PRAGMA table_info(${tableName})`).all();
    columns = colInfo.map(c => c.name);
  } catch (e) {
    console.error(`  获取表结构失败 ${tableName}:`, e.message);
    return 0;
  }

  if (columns.length === 0) {
    console.error(`  表 ${tableName} 不存在，跳过`);
    return 0;
  }

  let inserted = 0;
  const insertBatch = db.transaction((batch) => {
    batch.forEach(item => {
      // 只插入表结构中存在的字段
      const validCols = columns.filter(col => item[col] !== undefined);
      if (validCols.length === 0) return;
      
      const names = validCols.join(', ');
      const placeholders = validCols.map(() => '?').join(', ');
      const values = validCols.map(col => {
        const v = item[col];
        // JSON数组/对象序列化
        if (Array.isArray(v) || (typeof v === 'object' && v !== null)) {
          return JSON.stringify(v);
        }
        return v;
      });

      try {
        db.prepare(`INSERT OR IGNORE INTO ${tableName} (${names}) VALUES (${placeholders})`).run(...values);
        inserted++;
      } catch (e) {
        // 跳过单条失败
      }
    });
  });

  // 分批插入，每批500条
  for (let i = 0; i < items.length; i += 500) {
    insertBatch(items.slice(i, i + 500));
  }

  return inserted;
}

// 开始迁移
let totalMigrated = 0;

// 1. 迁移core中的数据
console.log('[1/3] 迁移核心数据...');
const coreData = loadJSON('core');
if (coreData) {
  // 设置表（键值对）
  if (coreData.settings) {
    const insertSetting = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
    const tx = db.transaction(() => {
      Object.entries(coreData.settings).forEach(([k, v]) => {
        insertSetting.run(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
      });
    });
    tx();
    totalMigrated += Object.keys(coreData.settings).length;
    console.log('  ✅ settings: ' + Object.keys(coreData.settings).length + ' 条');
  }

  // 门店
  if (coreData.stores && coreData.stores.length > 0) {
    const n = migrateTable('stores', 'stores', coreData.stores);
    totalMigrated += n;
    console.log('  ✅ stores: ' + n + ' 条');
  }

  // 用户
  if (coreData.users && coreData.users.length > 0) {
    const n = migrateTable('users', 'users', coreData.users);
    totalMigrated += n;
    console.log('  ✅ users: ' + n + ' 条');
  }

  // 师傅
  if (coreData.technicians && coreData.technicians.length > 0) {
    const n = migrateTable('technicians', 'technicians', coreData.technicians);
    totalMigrated += n;
    console.log('  ✅ technicians: ' + n + ' 条');
  }
}

// 2. 迁移各分片
console.log('\n[2/3] 迁移业务数据...');
Object.entries(SHARD_TABLE_MAP).forEach(([shard, table]) => {
  if (!table) return; // 跳过不需要迁移的
  // core已处理，跳过
  if (shard === 'core') return;
  
  const data = loadJSON(shard);
  if (!data || (Array.isArray(data) && data.length === 0)) {
    console.log(`  ⏭ ${table}: 无数据`);
    return;
  }
  
  const n = migrateTable(shard, table, data);
  totalMigrated += n;
  console.log(`  ${n > 0 ? '✅' : '⏭'} ${table}: ${n} 条`);
});

// 3. 写入完成标记
console.log('\n[3/3] 完成...');
fs.writeFileSync(MIGRATED_FLAG, new Date().toISOString());
console.log(`\n========================================`);
console.log(`  迁移完成！共迁移 ${totalMigrated} 条数据`);
console.log(`  标记文件: data/.MIGRATED`);
console.log(`========================================`);

db.close();
