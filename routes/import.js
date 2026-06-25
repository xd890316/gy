// 自动生成 — 由 restore-missing-routes.js 从备份恢复
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { execSync: execCmd } = require('child_process');
const axios = require('axios');

module.exports = function(app, H) {
const {
  requireAuth, requirePerm, requireAdmin, requireAnyUser, requireTech,
  readData, saveData, savePartial, logAction, hasPermission, sanitize, html,
  renderTimeline, renderItems, deriveConvKey, encryptMsg, decryptMsg,
  APP_VERSION, PORT, HTTPS_PORT,
  upload, loginLimiter, tailwindSrc,
  DATA_FILE, POSITIONS, POSITION_MAP, POSITION_PERMS, PUBLIC_DIR,
  moveToTrash, log, api, ALL_PERM_ITEMS, getPosPerms, audit
} = H;

const APP_DIR = path.join(__dirname, '..');

function safeDate(d, locale, opts) {
  if (!d) return '—';
  try { var dt = new Date(d); if (isNaN(dt.getTime())) return '—'; return opts ? dt.toLocaleString(locale||'zh-CN', opts) : dt.toLocaleString(locale||'zh-CN'); } catch(e) { return '—'; }
}
function safeDateShort(d) {
  if (!d) return '—';
  try { var dt = new Date(d); if (isNaN(dt.getTime())) return '—'; return dt.toLocaleDateString('zh-CN'); } catch(e) { return '—'; }
}

// ========== 数据批量导入 ==========
// ========== 数据批量导入 ==========
app.get('/import', requirePerm('import:*'), (req, res) => {
  res.send(html('数据导入', '<div class="max-w-3xl mx-auto"><div class="bg-white rounded-xl border p-6 mb-6"><h2 class="font-semibold mb-4">批量导入客户</h2><form method="POST" action="/api/import/customers" enctype="multipart/form-data" class="space-y-4"><div><label class="block text-sm mb-1">选择 CSV 文件</label><input type="file" name="file" accept=".csv" required class="w-full border rounded-lg px-3 py-2 text-sm"></div><div class="text-xs text-slate-400">CSV格式: 姓名,电话,地址(可选),备注(可选)</div><button type="submit" class="px-5 py-2 bg-blue-600 text-white rounded-lg text-sm">导入</button></form></div><div class="bg-white rounded-xl border p-6"><h2 class="font-semibold mb-4">批量导入配件</h2><form method="POST" action="/api/import/parts" enctype="multipart/form-data" class="space-y-4"><div><label class="block text-sm mb-1">选择 CSV 文件</label><input type="file" name="file" accept=".csv" required class="w-full border rounded-lg px-3 py-2 text-sm"></div><div class="text-xs text-slate-400">CSV格式: 名称,品牌,规格,单价,库存,分类(可选)</div><button type="submit" class="px-5 py-2 bg-blue-600 text-white rounded-lg text-sm">导入</button></form></div></div>', req.session.user));
});





}; // end module.exports
