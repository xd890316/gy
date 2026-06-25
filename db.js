/**
 * db.js — SQLite 数据库访问层
 * 封装 better-sqlite3，提供同步查询接口
 * 
 * 用法:
 *   const db = require('./db');
 *   const orders = db.query('SELECT * FROM orders WHERE status = ?', ['待处理']);
 *   const order = db.get('SELECT * FROM orders WHERE id = ?', [id]);
 *   db.run('UPDATE orders SET status = ? WHERE id = ?', ['已完成', id]);
 */
const path = require('path');
const fs = require('fs');
const log = require('./logger');

const DB_PATH = path.join(__dirname, 'data', 'system.db');

let db = null;

// 预留 checkpoint 引用，供外部按需调用
let __checkpointer = null;

// WAL checkpoint 定时任务：每60秒一次，防止 WAL 日志过度膨胀
__checkpointer = setInterval(() => {
  try {
    const conn = getDb();
    if (conn) {
      conn.pragma('wal_checkpoint(PASSIVE)');
    }
  } catch(e) {
    // checkpoint 失败不影响主流程
  }
}, 60 * 1000).unref();

/**
 * 按需执行 WAL checkpoint（对外暴露，可在每次 saveData 后调用）
 */
function checkpointWal() {
  try {
    const conn = getDb();
    if (conn) conn.pragma('wal_checkpoint(PASSIVE)');
  } catch(e) {}
}

/**
 * 获取数据库连接（懒加载）
 */
function getDb() {
  if (db) return db;
  try {
    const Database = require('better-sqlite3');
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    // 超时设置（5秒）
    db.pragma('busy_timeout = 5000');
    // 首次连接后强制 checkpoint，快速回收 WAL 空间
    try { db.pragma('wal_checkpoint(TRUNCATE)'); } catch(e) {}
    log.info('数据库连接成功');
    return db;
  } catch (e) {
    log.error('数据库连接失败: ' + e.message);
    log.info('请执行: npm install better-sqlite3');
    return null;
  }
}

/**
 * 查询多条记录
 * @param {string} sql - SQL 查询语句
 * @param {Array} params - 参数数组
 * @returns {Array} 结果数组
 */
function query(sql, params = []) {
  const conn = getDb();
  if (!conn) return [];
  try {
    return conn.prepare(sql).all(...params);
  } catch (e) {
    log.error('SQL查询失败: ' + e.message + ' SQL: ' + sql);
    return [];
  }
}

/**
 * 查询单条记录
 */
function get(sql, params = []) {
  const conn = getDb();
  if (!conn) return null;
  try {
    return conn.prepare(sql).get(...params);
  } catch (e) {
    log.error('SQL单条查询失败: ' + e.message + ' SQL: ' + sql);
    return null;
  }
}

/**
 * 执行写入操作（INSERT/UPDATE/DELETE）
 * @returns {{ changes: number, lastInsertRowid: number }}
 */
function run(sql, params = []) {
  const conn = getDb();
  if (!conn) return { changes: 0, lastInsertRowid: null };
  try {
    return conn.prepare(sql).run(...params);
  } catch (e) {
    log.error('SQL写入失败: ' + e.message + ' SQL: ' + sql);
    return { changes: 0, lastInsertRowid: null };
  }
}

/**
 * 执行事务
 * @param {Function} fn - 事务函数
 */
function transaction(fn) {
  const conn = getDb();
  if (!conn) return;
  const tx = conn.transaction(fn);
  try {
    tx();
  } catch (e) {
    console.error('[数据库] 事务失败:', e.message);
  }
}

/**
 * 关闭数据库连接
 */
function close() {
  if (db) {
    db.close();
    db = null;
  }
}

/**
 * 检查数据库是否就绪
 */
function isReady() {
  try {
    const conn = getDb();
    if (!conn) return false;
    conn.prepare('SELECT 1').get();
    return true;
  } catch (e) {
    return false;
  }
}

module.exports = { query, get, run, transaction, close, isReady, getDb, checkpointWal };
