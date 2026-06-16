const { spawn } = require('child_process');
const http = require('http');

const PORT = 80;

// 尝试用 serveo.net 建立 SSH 隧道
function startTunnel() {
  return new Promise((resolve) => {
    const ssh = spawn('ssh', [
      '-o', 'StrictHostKeyChecking=no',
      '-o', 'ServerAliveInterval=30',
      '-o', 'ExitOnForwardFailure=yes',
      '-R', '80:localhost:' + PORT,
      'serveo.net'
    ], { stdio: ['pipe', 'pipe', 'pipe'] });

    let urlFound = false;

    ssh.stdout.on('data', (data) => {
      const text = data.toString();
      const match = text.match(/https:\/\/[^\s]+/);
      if (match && !urlFound) {
        urlFound = true;
        console.log('\n');
        console.log('╔═══════════════════════════════════════════════╗');
        console.log('║           外网映射已就绪！                    ║');
        console.log('║                                               ║');
        console.log('║  ' + match[0].padEnd(43) + '║');
        console.log('║                                               ║');
        console.log('║  将此地址发给客户即可远程访问系统              ║');
        console.log('╚═══════════════════════════════════════════════╝');
        console.log('\n');
        resolve(match[0]);
      }
    });

    ssh.stderr.on('data', (data) => {
      const text = data.toString();
      const match = text.match(/https:\/\/[^\s]+/);
      if (match && !urlFound) {
        urlFound = true;
        console.log('\n');
        console.log('╔═══════════════════════════════════════════════╗');
        console.log('║           外网映射已就绪！                    ║');
        console.log('║                                               ║');
        console.log('║  ' + match[0].padEnd(43) + '║');
        console.log('║                                               ║');
        console.log('║  将此地址发给客户即可远程访问系统              ║');
        console.log('╚═══════════════════════════════════════════════╝');
        console.log('\n');
        resolve(match[0]);
      }
    });

    ssh.on('close', (code) => {
      if (!urlFound) {
        console.log('[隧道] SSH 连接已断开（退出码: ' + code + '）');
        resolve(null);
      }
    });

    ssh.on('error', (err) => {
      if (!urlFound) {
        console.log('[隧道] SSH 启动失败: ' + err.message);
        resolve(null);
      }
    });

    // 10秒超时
    setTimeout(() => {
      if (!urlFound) {
        console.log('[隧道] 连接超时，外网映射不可用');
        resolve(null);
      }
    }, 10000);
  });
}

// 如果直接运行此脚本
if (require.main === module) {
  startTunnel();
}

module.exports = { startTunnel };
