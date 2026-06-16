// 远程更新模块 - 通过 require('./routes/update')(app, helpers) 加载
module.exports = function(app, H) {

const { requireAdmin, logAction } = H;
const path = require('path');
const fs = require('fs');
const { execSync: execCmd } = require('child_process');
const APP_DIR = path.join(__dirname, '..');
const UPD_BACKUP_DIR = path.join(APP_DIR, 'backups', 'versions');
if (!fs.existsSync(UPD_BACKUP_DIR)) fs.mkdirSync(UPD_BACKUP_DIR, { recursive: true });

const GIT_CMD = (function(){
  try { return execCmd('where git', {timeout:3000, shell:'cmd.exe'}).toString().trim().split('\r\n')[0].trim(); }
  catch(e) { return 'C:\\Users\\Administrator\\.workbuddy\\vendor\\PortableGit\\bin\\git.exe'; }
})();

function gitRun(args, opts) {
  return execCmd(GIT_CMD + ' ' + args, { cwd: APP_DIR, timeout: (opts?.timeout||15000), stdio: 'pipe', ...opts });
}

app.get('/api/check-update', requireAdmin, function(req, res) {
  try {
    try { gitRun('fetch origin', { timeout: 15000 }); } catch(e) {}
    let hash = 'dev', date = '-', msg = '-';
    try { hash = gitRun('rev-parse --short HEAD', { timeout: 5000 }).toString().trim(); date = gitRun('log -1 --format=%cd --date=short', { timeout: 5000 }).toString().trim(); msg = gitRun('log -1 --format=%s', { timeout: 5000 }).toString().trim(); } catch(e) {}
    let behind = 0;
    try { behind = parseInt(gitRun('rev-list HEAD..origin/main --count', { timeout: 10000 }).toString().trim()) || 0; } catch(e) {}
    res.json({ ok: true, version: 'V1.0.0', hash, date, message: msg, behind, hasUpdate: behind > 0 });
  } catch(e) { res.json({ ok: true, version: 'V1.0.0', hash: 'dev', date: '-', message: '非 Git 模式', behind: 0, hasUpdate: false }); }
});

app.post('/api/do-update', requireAdmin, function(req, res) {
  try {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupDir = path.join(UPD_BACKUP_DIR, 'snap_' + stamp);
    if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });

    // 1. 备份
    var copied = 0;
    try {
      fs.readdirSync(APP_DIR).filter(function(f){
        if (f.startsWith('.') || f === 'node_modules' || f === 'backups' || f === '.git') return false;
        if (f.startsWith('data.shard') || f === 'secret.key' || f === 'server.key' || f === 'server.cert') return false;
        return fs.statSync(path.join(APP_DIR, f)).isFile();
      }).forEach(function(f) { try { fs.copyFileSync(path.join(APP_DIR, f), path.join(backupDir, f)); copied++; } catch(e) {} });
      // 备份 routes/
      var rDir = path.join(backupDir, 'routes');
      if (!fs.existsSync(rDir)) fs.mkdirSync(rDir, { recursive: true });
      try { fs.readdirSync(path.join(APP_DIR, 'routes')).forEach(function(f){ fs.copyFileSync(path.join(APP_DIR, 'routes', f), path.join(rDir, f)); }); } catch(e) {}
    } catch(e) {}

    // 2. 暂存本地修改 → 拉取 → 硬重置到远程
    try { gitRun('stash', { timeout: 5000 }); } catch(e) {}
    gitRun('fetch origin', { timeout: 30000 });
    var behind = 0;
    try { behind = parseInt(gitRun('rev-list HEAD..origin/main --count', { timeout: 10000 }).toString().trim()) || 0; } catch(e) {}
    if (behind === 0) {
      try { gitRun('stash pop', { timeout: 5000 }); } catch(e) {}
      return res.json({ ok: true, message: '已是最新版本', reload: false });
    }
    gitRun('reset --hard origin/main', { timeout: 30000 });

    // 3. 语法检查
    var syntaxOk = true;
    try { execCmd('"node" --check app.js', { cwd: APP_DIR, timeout: 10000 }); } catch(e) { syntaxOk = false; }
    if (!syntaxOk) {
      if (fs.existsSync(path.join(backupDir, 'app.js'))) fs.copyFileSync(path.join(backupDir, 'app.js'), path.join(APP_DIR, 'app.js'));
      return res.json({ ok: false, error: '语法错误，已自动恢复' });
    }

    // 4. 恢复临时修改
    try { gitRun('stash pop', { timeout: 5000 }); } catch(e) {}

    logAction(req.session.user.name, '远程更新', '从 ' + behind + ' 个提交后更新');
    res.json({ ok: true, message: '更新成功（' + behind + ' 个提交），系统即将重启', reload: true });
    setTimeout(function(){ process.exit(0); }, 1500);
  } catch(e) {
    res.json({ ok: false, error: '更新失败: ' + e.message });
  }
});

};
