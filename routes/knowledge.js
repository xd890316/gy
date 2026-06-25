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

// ========== 维修知识库 ==========
// ========== 维修知识库 ==========

app.get('/knowledge', requireAuth, (req, res) => {
  const data = readData();
  const kw = (req.query.keyword||'').trim().toLowerCase();
  const cat = req.query.category||'';
  let list = (data.knowledge||[]).slice().reverse();
  if (kw) list = list.filter(k => k.title.toLowerCase().includes(kw) || (k.content||'').toLowerCase().includes(kw) || (k.tags||[]).join(' ').toLowerCase().includes(kw));
  if (cat) list = list.filter(k => k.category === cat);
  const cats = [...new Set((data.knowledge||[]).map(k => k.category).filter(Boolean))];
  const catBtns = '<a href="/knowledge" class="px-3 py-1.5 rounded-lg text-xs font-medium '+(cat?'bg-slate-100 text-slate-600':'bg-cyan-600 text-white')+'">全部</a>' + cats.map(c => '<a href="/knowledge?category='+encodeURIComponent(c)+(kw?'&keyword='+encodeURIComponent(kw):'')+'" class="px-3 py-1.5 rounded-lg text-xs font-medium '+(cat===c?'bg-cyan-600 text-white':'bg-slate-100 text-slate-600 hover:bg-slate-200')+'">'+c+'</a>').join('');
  const cards = list.map(k => '<a href="/knowledge/'+k.id+'" class="block bg-white rounded-xl border p-4 hover:shadow-md transition"><div class="flex items-start justify-between"><h3 class="font-semibold text-sm text-slate-800">'+k.title+'</h3></div><div class="mt-2 flex flex-wrap gap-1">'+(k.category?'<span class="text-xs px-2 py-0.5 bg-cyan-50 text-cyan-600 rounded">'+k.category+'</span>':'')+(k.tags||[]).map(t=>'<span class="text-xs px-2 py-0.5 bg-slate-100 text-slate-500 rounded">'+t+'</span>').join('')+'</div><p class="mt-2 text-xs text-slate-400">'+(k.createdBy||'')+' · '+(k.viewCount||0)+' 次查看 · '+safeDateShort(k.createdAt)+'</p></a>').join('') || '<div class="col-span-full text-center py-12 text-slate-400">暂无知识条目</div>';
  res.send(html('维修知识库','<div class="max-w-6xl mx-auto"><div class="flex justify-between items-center mb-6"><div><h1 class="text-2xl font-bold">维修知识库</h1><p class="text-sm text-slate-500 mt-1">常见故障解决方案和经验积累</p></div><a href="/knowledge/create" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm">+ 新建知识</a></div><div class="flex flex-wrap gap-2 mb-4"><form class="flex gap-2 flex-1"><input type="text" name="keyword" value="'+(req.query.keyword||'')+'" placeholder="搜索标题/内容/标签..." class="flex-1 border rounded-lg px-3 py-2 text-sm"><button class="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm">搜索</button></form></div><div class="flex flex-wrap gap-2 mb-4">'+catBtns+'</div><div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">'+cards+'</div></div>', req.session.user));
});

app.get('/knowledge/create', requireAuth, (req, res) => {
  const data = readData();
  const cats = [...new Set((data.knowledge||[]).map(k => k.category).filter(Boolean))];
  const catOpts = cats.map(c => '<option value="'+c+'">'+c+'</option>').join('');
  res.send(html('新建知识','<div class="max-w-4xl mx-auto"><div class="flex items-center gap-3 mb-6"><a href="/knowledge" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">新建知识</h1></div></div><form method="POST" action="/api/knowledge/create" class="bg-white rounded-xl border p-6 space-y-5"><div class="grid grid-cols-3 gap-4"><div class="col-span-2"><label class="block text-sm font-medium mb-1">标题 *</label><input type="text" name="title" required class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-sm font-medium mb-1">分类</label><input type="text" name="category" list="catList" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="输入或选择"><datalist id="catList">'+catOpts+'</datalist></div></div><div><label class="block text-sm font-medium mb-1">标签（逗号分隔）</label><input type="text" name="tags" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="例: 笔记本,蓝屏,内存"></div><div><label class="block text-sm font-medium mb-1">内容 *</label><textarea name="content" rows="12" required class="w-full border rounded-lg px-3 py-2 text-sm font-mono" placeholder="支持HTML格式&#10;&lt;h3&gt;故障现象&lt;/h3&gt;&#10;&lt;p&gt;描述...&lt;/p&gt;&#10;&lt;h3&gt;解决方案&lt;/h3&gt;&#10;&lt;ol&gt;&lt;li&gt;步骤一...&lt;/li&gt;&lt;/ol&gt;"></textarea></div><div class="flex gap-2"><button type="submit" class="px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">发布</button><a href="/knowledge" class="px-5 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</a></div></form></div>', req.session.user));
});

app.post('/api/knowledge/create', requireAuth, (req, res) => {
  const data = readData();
  const tags = (req.body.tags||'').split(',').map(t=>t.trim()).filter(Boolean);
  const art = {id:Date.now().toString(), title:req.body.title||'', category:req.body.category||'', tags, content:req.body.content||'', createdBy:req.session.user.name, viewCount:0, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString()};
  if (!data.knowledge) data.knowledge = [];
  data.knowledge.push(art); saveData(data);
  logAction(req.session.user.name,'创建知识',art.title);
  res.redirect('/knowledge/'+art.id);
});

app.get('/knowledge/:id', requireAuth, (req, res) => {
  const data = readData();
  const art = (data.knowledge||[]).find(x => x.id === req.params.id);
  if (!art) return res.send(html('错误','<div class="text-center py-12"><h2>知识不存在</h2><a href="/knowledge" class="text-blue-600 mt-4 inline-block">返回列表</a></div>',req.session.user));
  art.viewCount = (art.viewCount||0)+1; saveData(data);
  const cats = [...new Set((data.knowledge||[]).map(k => k.category).filter(Boolean))];
  const related = (data.knowledge||[]).filter(k => k.id !== art.id && (k.category === art.category || (k.tags||[]).some(t => (art.tags||[]).includes(t)))).slice(0,4);
  res.send(html(art.title,'<div class="max-w-4xl mx-auto"><div class="flex items-center justify-between mb-6 no-print"><div class="flex items-center gap-3"><a href="/knowledge" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-xl font-bold">'+art.title+'</h1><p class="text-xs text-slate-400">'+(art.createdBy||'')+' · '+safeDate(art.createdAt)+' · '+(art.viewCount||0)+' 次查看</p></div></div><div class="flex gap-2"><a href="/knowledge/'+art.id+'/edit" class="px-3 py-1.5 border rounded-lg text-sm hover:bg-slate-50">编辑</a><a href="/knowledge/'+art.id+'/delete" class="px-3 py-1.5 border border-red-200 text-red-500 rounded-lg text-sm hover:bg-red-50" onclick="return confirm(\'确认删除？\')">删除</a></div></div>'+(art.category?'<div class="mb-4"><span class="text-xs px-2 py-1 bg-cyan-50 text-cyan-600 rounded">'+art.category+'</span>'+(art.tags||[]).map(t=>'<span class="text-xs px-2 py-1 bg-slate-100 text-slate-500 rounded ml-1">'+t+'</span>').join('')+'</div>':'')+'<div class="bg-white rounded-xl border p-6 mb-6 prose prose-sm max-w-none">'+(art.content||'')+'</div>'+(related.length?'<div class="mb-6"><h3 class="text-sm font-semibold mb-3">相关文章</h3><div class="grid grid-cols-2 gap-3">'+related.map(r=>'<a href="/knowledge/'+r.id+'" class="block bg-white rounded-xl border p-3 hover:shadow-sm text-sm">'+r.title+'<span class="text-xs text-slate-400 block mt-1">'+safeDateShort(r.createdAt)+'</span></a>').join('')+'</div></div>':'')+'</div>', req.session.user));
});

app.get('/knowledge/:id/edit', requireAuth, (req, res) => {
  const data = readData();
  const art = (data.knowledge||[]).find(x => x.id === req.params.id);
  if (!art) return res.redirect('/knowledge');
  const cats = [...new Set((data.knowledge||[]).map(k => k.category).filter(Boolean))];
  const catOpts = cats.map(c => '<option value="'+c+'" '+(c===art.category?'selected':'')+'>'+c+'</option>').join('');
  res.send(html('编辑知识','<div class="max-w-4xl mx-auto"><div class="flex items-center gap-3 mb-6"><a href="/knowledge/'+art.id+'" class="text-slate-400 hover:text-slate-600">&larr;</a><div><h1 class="text-2xl font-bold">编辑知识</h1></div></div><form method="POST" action="/api/knowledge/update" class="bg-white rounded-xl border p-6 space-y-5"><input type="hidden" name="id" value="'+art.id+'"><div class="grid grid-cols-3 gap-4"><div class="col-span-2"><label class="block text-sm font-medium mb-1">标题</label><input type="text" name="title" value="'+art.title.replace(/"/g,'&quot;')+'" required class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-sm font-medium mb-1">分类</label><input type="text" name="category" value="'+(art.category||'')+'" list="catListE" class="w-full border rounded-lg px-3 py-2 text-sm"><datalist id="catListE">'+catOpts+'</datalist></div></div><div><label class="block text-sm font-medium mb-1">标签（逗号分隔）</label><input type="text" name="tags" value="'+((art.tags||[]).join(','))+'" class="w-full border rounded-lg px-3 py-2 text-sm"></div><div><label class="block text-sm font-medium mb-1">内容</label><textarea name="content" rows="12" class="w-full border rounded-lg px-3 py-2 text-sm font-mono">'+((art.content||'').replace(/</g,'&lt;').replace(/>/g,'&gt;'))+'</textarea></div><div class="flex gap-2"><button type="submit" class="px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">保存</button><a href="/knowledge/'+art.id+'" class="px-5 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm">取消</a></div></form></div>', req.session.user));
});

app.post('/api/knowledge/update', requireAuth, (req, res) => {
  const data = readData();
  const art = (data.knowledge||[]).find(x => x.id === req.body.id);
  if (!art) return res.redirect('/knowledge');
  art.title = req.body.title||art.title;
  art.category = req.body.category||'';
  art.tags = (req.body.tags||'').split(',').map(t=>t.trim()).filter(Boolean);
  art.content = req.body.content||art.content;
  art.updatedAt = new Date().toISOString();
  saveData(data); logAction(req.session.user.name,'更新知识',art.title);
  res.redirect('/knowledge/'+art.id);
});

app.get('/knowledge/:id/delete', requireAuth, (req, res) => {
  const data = readData();
  const k = (data.knowledge||[]).find(x => x.id === req.params.id);
  if (k) moveToTrash('knowledge', k, req.session.user);
  data.knowledge = (data.knowledge||[]).filter(k => k.id !== req.params.id);
  saveData(data);
  res.redirect('/knowledge');
});





}; // end module.exports
