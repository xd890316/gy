/**
 * logger.js — 统一日志系统
 * 
 * 轻量级日志，零外部依赖，按日期滚动。
 * 未来可无缝替换为 winston（接口相同）。
 * 
 * 用法:
 *   const log = require('./logger');
 *   log.info('服务器启动', { port: 80 });
 *   log.error('数据库连接失败', err);
 *   log.warn('磁盘空间不足');
 */

const fs = require('fs');
const path = require('path');

const LOG_DIR = path.join(__dirname, 'logs');
const MAX_LOG_FILES = 30; // 保留最近30天的日志

// 确保日志目录存在
function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    try { fs.mkdirSync(LOG_DIR, { recursive: true }); } catch(e) {}
  }
}

// 获取今天的日志文件路径
function getLogFile() {
  ensureLogDir();
  const date = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  return path.join(LOG_DIR, date + '.log');
}

// 格式化日志行
function formatLog(level, msg, extra) {
  const time = new Date().toISOString();
  const extraStr = extra ? ' ' + (typeof extra === 'object' ? JSON.stringify(extra) : extra) : '';
  return `[${time}] [${level.padEnd(5)}] ${msg}${extraStr}`;
}

// 写入日志文件
function writeToFile(line) {
  try {
    const file = getLogFile();
    fs.appendFileSync(file, line + '\n', 'utf-8');
  } catch(e) {
    // 日志文件写入失败时降级到 console
    console.error('[日志] 写入失败:', e.message);
  }
}

// 自动清理过期日志
function cleanupOldLogs() {
  try {
    ensureLogDir();
    const files = fs.readdirSync(LOG_DIR)
      .filter(f => f.endsWith('.log'))
      .sort();
    while (files.length > MAX_LOG_FILES) {
      const old = files.shift();
      try { fs.unlinkSync(path.join(LOG_DIR, old)); } catch(e) {}
    }
  } catch(e) {
    // 清理失败不影响主流程
  }
}

// 启动时清理一次
cleanupOldLogs();
// 每天检查一次过期日志
setInterval(cleanupOldLogs, 86400000).unref();

const logger = {
  info(msg, extra) {
    const line = formatLog('INFO', msg, extra);
    console.log('\x1b[36m%s\x1b[0m', line);  // 青色
    writeToFile(line);
  },

  warn(msg, extra) {
    const line = formatLog('WARN', msg, extra);
    console.warn('\x1b[33m%s\x1b[0m', line); // 黄色
    writeToFile(line);
  },

  error(msg, extra) {
    const line = formatLog('ERROR', msg, extra);
    console.error('\x1b[31m%s\x1b[0m', line); // 红色
    writeToFile(line);
  },

  debug(msg, extra) {
    if (process.env.DEBUG) {
      const line = formatLog('DEBUG', msg, extra);
      console.log('\x1b[90m%s\x1b[0m', line); // 灰色
      writeToFile(line);
    }
  },

  // 原样输出（保留现有 console.log 风格，带时间戳）
  print(msg) {
    const time = new Date().toISOString();
    console.log(`[${time}] ${msg}`);
  }
};

module.exports = logger;
