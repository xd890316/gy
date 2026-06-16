/**
 * 维修管理系统 - 一键启动入口
 * 自动检测并安装依赖，检查端口占用，启动服务器
 */
const { execSync, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const net = require('net');
const os = require('os');

const cwd = __dirname;
const PORT = 3000;

function log(msg, color) { console.log(msg); }

console.log('');
console.log('╔══════════════════════════════════════╗');
console.log('║     电脑店售后维修管理系统          ║');
console.log('╚══════════════════════════════════════╝');
console.log('');

// 检查 Node.js
console.log(`[检查] Node.js ${process.version}`);

// 检查/安装依赖
const nmPath = path.join(cwd, 'node_modules');
const needsInstall = !fs.existsSync(nmPath) || !fs.existsSync(path.join(nmPath, 'express'));

if (needsInstall) {
  console.log('[安装] 检测到依赖未安装或损坏，正在自动安装...');
  console.log('[安装] 首次安装可能需要 1-3 分钟，请耐心等待...\n');
  try {
    execSync('npm install', { cwd, stdio: 'inherit', shell: true });
    console.log('\n[完成] 依赖安装成功！\n');
  } catch (e) {
    console.error('\n[错误] 依赖安装失败：' + e.message);
    console.error('请尝试手动执行: npm install');
    process.exit(1);
  }
} else {
  console.log('[检查] 依赖已就绪');
}

// 检查端口并释放
function killPort(callback) {
  const isWin = os.platform() === 'win32';
  const cmd = isWin
    ? `netstat -ano | findstr "LISTENING" | findstr ":${PORT}"`
    : `lsof -ti :${PORT} 2>/dev/null`;

  try {
    const result = execSync(cmd, { encoding: 'utf8', shell: true });
    if (result) {
      const pidMatch = result.match(/(\d+)\s*$/m);
      const pid = pidMatch ? pidMatch[1].trim() : null;
      if (pid) {
        console.log(`[提示] 端口 ${PORT} 已被进程 PID:${pid} 占用，正在停止...`);
        try {
          if (isWin) {
            execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' });
          } else {
            execSync(`kill -9 ${pid}`, { stdio: 'ignore' });
          }
          console.log('[完成] 已停止旧进程');
        } catch (e) {
          console.log('[提示] 无法停止旧进程，但仍可继续');
        }
        // 等待端口释放
        setTimeout(callback, 1000);
        return;
      }
    }
  } catch (e) {
    // 端口未被占用
  }
  callback();
}

killPort(() => {
  // 启动服务器
  console.log('');
  console.log('[启动] 正在启动维修管理系统...\n');
  console.log(`服务地址: http://localhost:${PORT}`);
  console.log('默认账号: admin / admin123\n');
  console.log('按 Ctrl+C 可停止服务');
  console.log('========================================\n');

  const server = spawn('node', [path.join(cwd, 'app.js')], {
    cwd, stdio: 'inherit', shell: true
  });

  server.on('close', (code) => {
    console.log(`\n服务已停止 (退出码: ${code})`);
    process.exit(code);
  });

  process.on('SIGINT', () => { server.kill(); process.exit(); });
  process.on('SIGTERM', () => { server.kill(); process.exit(); });
});
