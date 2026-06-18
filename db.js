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

const DB_PATH = path.join(__dirname, 'data', 'system.db');

let db = null;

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
    console.log('[数据库] 连接成功');
    return db;
  } catch (e) {
    console.error('[数据库] 加载失败:', e.message);
    console.error('[数据库] 请执行: npm install better-sqlite3');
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
    console.error('[数据库] 查询失败:', e.message, 'SQL:', sql);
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
    console.error('[数据库] 查询失败:', e.message, 'SQL:', sql);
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
    console.error('[数据库] 写入失败:', e.message, 'SQL:', sql);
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

module.exports = { query, get, run, transaction, close, isReady, getDb };
