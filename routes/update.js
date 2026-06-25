// 远程更新模块 - 使用 GitHub API（git CLI 在沙箱中 HTTPS 被屏蔽）
module.exports = function(app, H) {

const { requireAdmin, logAction, hotReloadRoutes, log, api } = H;
const https = require('https');
const path = require('path');
const fs = require('fs');
const { execSync: execCmd } = require('child_process');
const APP_DIR = path.join(__dirname, '..');
const UPD_BACKUP_DIR = path.join(APP_DIR, 'backups', 'versions');
if (!fs.existsSync(UPD_BACKUP_DIR)) fs.mkdirSync(UPD_BACKUP_DIR, { recursive: true });

const OWNER = 'gylqkj';
const REPO = 'gaoyou-computer-repair';
const GH_TOKEN = process.env.GH_TOKEN || '';
const IS_GITEE = true;  // true=Gitee, false=GitHub
const VERSION_FILE = path.join(APP_DIR, '.app_version');

// 读取本地已更新版本（保存的是远程 SHA，与远程直接匹配）
function getLocalUpdateVer() {
  try {
    if (fs.existsSync(VERSION_FILE)) { var v = fs.readFileSync(VERSION_FILE, 'utf-8').trim(); if (v) return v; }
  } catch(e) {}
  // 降级：从 .git 读取
  try {
    var hf = path.join(APP_DIR, '.git', 'HEAD');
    if (!fs.existsSync(hf)) return '';
    var h = fs.readFileSync(hf, 'utf-8').trim();
    if (h.startsWith('ref: ')) { var rp = path.join(APP_DIR, '.git', h.slice(5)); if (fs.existsSync(rp)) return fs.readFileSync(rp, 'utf-8').trim().slice(0,7); }
    return h.slice(0,7);
  } catch(e) { return ''; }
}

// GitHub / Gitee API 辅助
function gitApi(method, endpoint, body) {
  return new Promise((resolve, reject) => {
    const hostname = IS_GITEE ? 'gitee.com' : 'api.github.com';
    const pathPrefix = IS_GITEE ? '/api/v5/repos/' + OWNER + '/' + REPO : '/repos/' + OWNER + '/' + REPO;
    const opts = {
      hostname,
      path: pathPrefix + endpoint,
      method,
      headers: { 
        'Authorization': GH_TOKEN ? 'Bearer ' + GH_TOKEN : '',
        'User-Agent': 'update-module', 
        'Accept': IS_GITEE ? 'application/json' : 'application/vnd.github.v3+json', 
        'Content-Type': 'application/json' 
      }
    };
    const req = https.request(opts, res => {
      let d = ''; res.on('data', c => d += c); res.on('end', () => {
        if (res.statusCode >= 400) reject(new Error('HTTP ' + res.statusCode));
        else { try { resolve(JSON.parse(d)); } catch(e) { resolve(d); } }
      });
    });
    req.on('error', reject);
    req.setTimeout(30000, () => { req.destroy(); reject(new Error('Timeout')); });
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

// 读取本地版本标记
function getLocalUpdateVer() {
  try {
    // 优先从 .app_version 读取（完整 SHA，与远程匹配）
    var verFile = path.join(APP_DIR, '.app_version');
    if (fs.existsSync(verFile)) {
      var v = fs.readFileSync(verFile, 'utf-8').replace(/\s/g, '');
      if (v && v.length >= 7) return v;
    }
  } catch(e) {}
  // 降级：从 .git/refs/heads/main 读取（并自动重建 .app_version）
  try {
    var mainRef = path.join(APP_DIR, '.git', 'refs', 'heads', 'main');
    if (fs.existsSync(mainRef)) {
      var sha = fs.readFileSync(mainRef, 'utf-8').replace(/\s/g, '');
      if (sha) { try { fs.writeFileSync(path.join(APP_DIR, '.app_version'), sha, 'utf-8'); } catch(e) {} return sha.slice(0,7); }
    }
  } catch(e) {}
  try {
    var headFile = path.join(APP_DIR, '.git', 'HEAD');
    if (!fs.existsSync(headFile)) return '';
    var head = fs.readFileSync(headFile, 'utf-8').replace(/\s/g, '');
    if (head.startsWith('ref:')) {
      var refPath = path.join(APP_DIR, '.git', head.slice(4));
      if (fs.existsSync(refPath)) {
        var sha = fs.readFileSync(refPath, 'utf-8').replace(/\s/g, '');
        if (sha) { try { fs.writeFileSync(path.join(APP_DIR, '.app_version'), sha, 'utf-8'); } catch(e) {} return sha.slice(0,7); }
      }
    }
    var h = head.slice(0,7);
    try { fs.writeFileSync(path.join(APP_DIR, '.app_version'), h, 'utf-8'); } catch(e) {}
    return h;
  } catch(e) { return ''; }
}

// 检查更新
app.get('/api/check-update', requireAdmin, function(req, res) {
  (async()=>{
    try {
      var localVer = getLocalUpdateVer();
      var hash = localVer ? localVer.slice(0,7) : '?';
      
      // 通过 GitHub API 获取远程最新 commit
      try {
        var remoteCommits = await gitApi('GET', '/commits?per_page=100');
        var latest = remoteCommits[0];
        var latestSha = latest.sha;
        var behind = 0;
        for (var c of remoteCommits) {
          if (c.sha === localVer || c.sha.startsWith(localVer)) break;
          behind++;
        }
        res.json({ ok: true, version: 'V2.0.0', hash: localVer ? localVer.slice(0,7) : '?', date: latest.commit.author.date.slice(0,10), message: latest.commit.message.split('\n')[0], behind, hasUpdate: behind > 0 });
      } catch(e) {
        res.json({ ok: true, version: 'V2.0.0', hash: localVer ? localVer.slice(0,7) : '?', date: '-', message: '无法获取远程信息，可能是 GitHub API 限流。设置 GH_TOKEN 环境变量可提升限额。', behind: 0, hasUpdate: false });
      }
    } catch(e) {
      // 最外层异常：完全无法获取本地信息
      res.json({ ok: false, hash: '?', date: '-', message: '检查更新失败', behind: 0, hasUpdate: false });
    }
  })();
});

// 执行更新
app.post('/api/do-update', requireAdmin, function(req, res) {
  (async()=>{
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
        var rDir = path.join(backupDir, 'routes');
        if (!fs.existsSync(rDir)) fs.mkdirSync(rDir, { recursive: true });
        try { fs.readdirSync(path.join(APP_DIR, 'routes')).forEach(function(f){ fs.copyFileSync(path.join(APP_DIR, 'routes', f), path.join(rDir, f)); }); } catch(e) {}
      } catch(e) {}

      // 2. 获取远程最新 commit 信息
      var remoteCommits = await gitApi('GET', '/commits?per_page=100');
      var local = getLocalUpdateVer();
      var localSha = local ? local.slice(0,7) : '';
      var behind = 0;
      var latestSha = '';
      for (var c of remoteCommits) {
        if (!latestSha) latestSha = c.sha;
        if (c.sha.startsWith(localSha)) break;
        behind++;
      }
      if (behind === 0) return res.json({ ok: true, message: '已是最新版本', reload: false });

      // 3. 获取远程 tree
      var treeData = await gitApi('GET', '/git/trees/' + latestSha + '?recursive=1');
      var files = treeData.tree.filter(function(t){return t.type === 'blob'});

      // 4. 下载并覆盖文件
      var downloaded = 0;
      for (var f of files) {
        // 只下载代码文件，跳过敏感文件
        if (f.path.startsWith('data.shard') || f.path === 'secret.key' || f.path === 'server.key' || f.path === 'server.cert') continue;
        if (f.path.startsWith('.git') || f.path.startsWith('node_modules') || f.path.startsWith('backups')) continue;
        // 只下载重要文件类型
        if (!f.path.endsWith('.js') && !f.path.endsWith('.json') && !f.path.endsWith('.ejs') && !f.path.endsWith('.md') && !f.path.endsWith('.bat') && !f.path.endsWith('.conf') && !f.path.endsWith('.css') && !f.path.startsWith('public/') && f.path !== '.gitignore') continue;
        
        try {
          var fileInfo = await gitApi('GET', '/contents/' + f.path + '?ref=' + latestSha);
          var content = Buffer.from(fileInfo.content, 'base64').toString('utf-8');
          var fullPath = path.join(APP_DIR, f.path);
          var dir = path.dirname(fullPath);
          if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(fullPath, content, 'utf-8');
          downloaded++;
        } catch(e) {}
      }

      // 5. 语法检查
      var syntaxOk = true;
      try { execCmd('"node" --check app.js', { cwd: APP_DIR, timeout: 10000 }); } catch(e) { syntaxOk = false; }
      if (!syntaxOk) {
        // 回滚
        try { fs.readdirSync(backupDir).forEach(function(f){ try { fs.copyFileSync(path.join(backupDir, f), path.join(APP_DIR, f)); } catch(e) {} }); } catch(e) {}
        return res.json({ ok: false, error: '新代码语法错误，已自动回滚' });
      }

      // 6. 写入版本标记文件
      try { fs.writeFileSync(VERSION_FILE, latestSha, 'utf-8'); } catch(e) { log.error('[更新] 版本文件写入失败', e.message); }

      logAction(req.session.user.name, '远程更新', '从 ' + behind + ' 个提交后更新');

      // 7. 判断是否需要重启（app.js 或核心配置变更则必须重启）
      var needsRestart = files.some(function(f){
        return f.path === 'app.js' || f.path === '.gitignore' || f.path === 'start.bat' || f.path.indexOf('data.shard') >= 0;
      });

      // 8. 热重载或重启
      var reloadOk = false;
      if (!needsRestart && typeof hotReloadRoutes === 'function') {
        try { hotReloadRoutes(); reloadOk = true; } catch(e) { console.error('[更新] 热重载失败:', e.message); }
      }
      if (reloadOk) {
        res.json({ ok: true, message: '更新成功（' + behind + ' 个提交），热重载生效，无需重启', reload: false });
      } else {
        var reason = needsRestart ? '涉及核心文件变更' : '热重载不可用';
        res.json({ ok: true, message: '更新成功（' + behind + ' 个提交），' + reason + '，正在重启', reload: true });
        setTimeout(function(){
          var batPath = path.join(APP_DIR, 'start.bat');
          if (fs.existsSync(batPath)) {
            try { require('child_process').spawn('cmd', ['/c','start','"维修管理系统-重启中"','/b',batPath], {detached:true,stdio:'ignore',windowsHide:true,cwd:APP_DIR,env:{...process.env}}).unref(); } catch(e) {}
            setTimeout(function(){ process.exit(0); }, 3000);
          } else {
            try { require('child_process').spawn('node', ['app.js'], {detached:true,stdio:'ignore',windowsHide:true,cwd:APP_DIR,env:{...process.env}}).unref(); } catch(e) {}
            setTimeout(function(){ process.exit(0); }, 3000);
          }
        }, 1500);
      }
    } catch(e) {
      res.json({ ok: false, error: '更新失败: ' + e.message });
    }
  })();
});

};
