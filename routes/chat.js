// 内部通讯模块（支持图片上传）
const path = require('path');
const fs = require('fs');
const multer = require('multer');

// 上传配置
const chatUploadDir = path.join(__dirname, '..', 'public', 'uploads', 'msg');
if (!fs.existsSync(chatUploadDir)) fs.mkdirSync(chatUploadDir, { recursive: true });
const chatStorage = multer.diskStorage({
  destination: function(req, file, cb) { cb(null, chatUploadDir); },
  filename: function(req, file, cb) { cb(null, Date.now()+'-'+Math.random().toString(36).slice(2)+path.extname(file.originalname)); }
});
const chatUpload = multer({ storage: chatStorage, limits: { fileSize: 10*1024*1024 } });

module.exports = function(app, H) {

const { requirePerm, requireTech, readData, saveData, logAction, html } = H;

// ===== 管理端 =====

app.get('/chat', requirePerm('message:*'), function(req, res) {
  const data = readData();
  const user = req.session.user;
  var contacts = [];
  (data.users||[]).filter(function(u){return u.id !== user.id}).forEach(function(u){
    contacts.push({id: u.id, name: u.name || u.username, role: '管理员', type: 'user'});
  });
  (data.technicians||[]).forEach(function(t){
    contacts.push({id: 'tech_'+t.id, name: t.name || t.phone, role: '师傅', type: 'tech'});
  });
  var opts = contacts.map(function(c){return '<option value="'+c.id+'|'+c.type+'">'+c.name+' ('+c.role+')</option>';}).join('');
  
  res.send(html('内部通讯', `
  <div class="max-w-4xl mx-auto">
    <div class="mb-6"><h1 class="text-2xl font-bold">内部通讯</h1><p class="text-sm text-slate-500 mt-1">支持文字和图片消息</p></div>
    <div class="bg-white rounded-xl border overflow-hidden">
      <div class="p-4 border-b bg-slate-50">
        <select id="contactSel" class="w-full border rounded-lg px-3 py-2 text-sm" onchange="loadMsgs()">
          <option value="">-- 选择联系人 --</option>
          ${opts}
        </select>
      </div>
      <div id="msgBox" class="p-4 space-y-3 max-h-[500px] overflow-y-auto" style="min-height:300px">
        <div class="text-center text-slate-400 text-sm py-8">选择联系人开始对话</div>
      </div>
      <div class="p-4 border-t flex gap-2 items-center">
        <input type="text" id="msgInput" placeholder="输入消息..." class="flex-1 border rounded-lg px-3 py-2 text-sm" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();sendMsg()}">
        <label class="cursor-pointer p-2 hover:bg-slate-100 rounded-lg text-slate-500"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg><input type="file" accept="image/*" id="imgInput" style="display:none" onchange="uploadImg()"></label>
        <button onclick="sendMsg()" class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium">发送</button>
      </div>
      <div id="uploadPreview" class="hidden px-4 pb-3"><div class="inline-flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-1.5 text-xs text-blue-700"><span>已选择 1 张图片</span><button onclick="clearImg()" class="text-blue-500 hover:text-blue-700">✕</button></div></div>
    </div>
  </div>
  <script>
  var curTarget='', lastTime='', firstLoad=true, pollTimer=null, pendingImg=null;
  function loadMsgs(){
    var sel=document.getElementById('contactSel'), v=sel.value;
    if(!v){curTarget='';return}
    curTarget=v; lastTime=''; firstLoad=true;
    document.getElementById('msgBox').innerHTML='<div class="text-center text-slate-400 text-sm py-4">加载中...</div>';
    doLoad();
    if(pollTimer)clearInterval(pollTimer);
    pollTimer=setInterval(doLoad,3000);
  }
  function doLoad(){
    if(!curTarget)return;
    fetch('/api/chat/msgs?t='+encodeURIComponent(curTarget)+'&a='+encodeURIComponent(lastTime))
    .then(function(r){return r.json()})
    .then(function(d){
      var box=document.getElementById('msgBox');
      if(firstLoad){box.innerHTML='';firstLoad=false}
      d.list.forEach(function(m){
        var ts=new Date(m.t), hs=ts.getHours().toString().padStart(2,'0')+':'+ts.getMinutes().toString().padStart(2,'0');
        var me=m.f==='${user.id}';
        var div=document.createElement('div');
        div.className='flex '+(me?'justify-end':'justify-start')+' items-end gap-2 mb-2';
        var contentHtml = '';
        if(m.img){contentHtml='<img src="'+m.img+'" class="max-w-[200px] rounded-lg border cursor-pointer" onclick="window.open(this.src)" style="max-height:200px">'}
        else{contentHtml='<div>'+m.c+'</div>'}
        div.innerHTML='<div class="max-w-[70%] '+(me?'bg-blue-600 text-white':'bg-slate-100 text-slate-800')+' rounded-xl px-3.5 py-2 text-sm"><div class="text-xs '+(me?'text-blue-200':'text-slate-400')+' mb-0.5">'+(me?'我':m.n||'')+'</div>'+contentHtml+'<div class="text-xs '+(me?'text-blue-300':'text-slate-400')+' text-right mt-0.5">'+hs+'</div></div></div>';
        box.appendChild(div);
        box.scrollTop=box.scrollHeight;
        if(m.t>lastTime)lastTime=m.t;
      });
    });
  }
  function uploadImg(){
    var file=document.getElementById('imgInput').files[0];
    if(!file)return;
    if(file.size>10*1024*1024){alert('图片不能超过10MB');return}
    var fd=new FormData(); fd.append('file',file);
    fetch('/api/chat/upload',{method:'POST',body:fd}).then(function(r){return r.json()}).then(function(d){
      if(d.ok){pendingImg=d.url;document.getElementById('uploadPreview').classList.remove('hidden')}
      else alert(d.error||'上传失败');
    });
  }
  function clearImg(){pendingImg=null;document.getElementById('imgInput').value='';document.getElementById('uploadPreview').classList.add('hidden')}
  function sendMsg(){
    var inp=document.getElementById('msgInput'), c=inp.value.trim();
    if((!c&&!pendingImg)||!curTarget)return;
    var body={target:curTarget,content:c};
    if(pendingImg){body.content='';body.img=pendingImg}
    fetch('/api/chat/send',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
    .then(function(r){return r.json()}).then(function(d){
      if(d.ok){inp.value='';clearImg();doLoad()}
    });
  }
  </script>`, req.session.user));
});

// ===== 师傅端 =====

app.get('/tech/chat', requireTech, function(req, res) {
  const data = readData();
  const tech = req.session.techUser;
  var contacts = [];
  (data.users||[]).forEach(function(u){contacts.push({id:u.id,name:u.name||u.username,role:'管理员',type:'user'})});
  (data.technicians||[]).filter(function(t){return t.id!==tech.id}).forEach(function(t){
    contacts.push({id:'tech_'+t.id,name:t.name||t.phone,role:'师傅',type:'tech'});
  });
  var opts = contacts.map(function(c){return '<option value="'+c.id+'|'+c.type+'">'+c.name+' ('+c.role+')</option>';}).join('');
  var ts='https://cdn.tailwindcss.com';
  res.send('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>内部通讯 - 师傅工作台</title><script src="'+ts+'"></script><style>*{font-family:-apple-system,PingFang SC,Microsoft YaHei,sans-serif}body{background:#f1f5f9}</style></head><body><div class="flex h-screen"><aside class="w-56 bg-slate-900 text-white flex flex-col flex-shrink-0"><div class="p-5 border-b border-slate-700"><h1 class="text-base font-bold text-green-400">工作台</h1><p class="text-xs text-slate-400 mt-1">'+tech.name+'</p></div><nav class="flex-1 p-3 space-y-1"><a href="/tech/dashboard" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">我的工单</a><a href="/tech/profile" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">绩效</a><a href="/tech/chat" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm bg-white/10">通讯</a><a href="/tech/purchases" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">订货</a><a href="/tech/knowledge" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">知识库</a><a href="/tech/transfers" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm hover:bg-white/10">调货</a><div class="border-t border-slate-700 my-2"></div><a href="/tech/logout" class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-red-300">退出</a></nav></aside><main class="flex-1 overflow-y-auto p-6"><div class="max-w-4xl mx-auto"><div class="mb-6"><h1 class="text-2xl font-bold text-slate-800">内部通讯</h1><p class="text-sm text-slate-500">支持文字和图片</p></div><div class="bg-white rounded-xl border overflow-hidden"><div class="p-4 border-b bg-slate-50"><select id="contactSel" class="w-full border rounded-lg px-3 py-2 text-sm" onchange="loadMsgs()">'+opts+'</select></div><div id="msgBox" class="p-4 space-y-3 max-h-[500px] overflow-y-auto"><div class="text-center text-slate-400 text-sm py-8">选择联系人开始对话</div></div><div class="p-4 border-t flex gap-2 items-center"><input type="text" id="msgInput" placeholder="输入消息..." class="flex-1 border rounded-lg px-3 py-2 text-sm" onkeydown="if(event.key===\'Enter\'&&!event.shiftKey){event.preventDefault();sendMsg()}"><label class="cursor-pointer p-2 hover:bg-slate-100 rounded-lg text-slate-500"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg><input type="file" accept="image/*" id="imgInput" style="display:none" onchange="uploadImg()"></label><button onclick="sendMsg()" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">发送</button></div><div id="uploadPreview" class="hidden px-4 pb-3"><div class="inline-flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-1.5 text-xs text-blue-700"><span>已选图片</span><button onclick="clearImg()" class="text-blue-500">✕</button></div></div></div></div></main></div><script>var curTarget=\'\',lastTime=\'\',firstLoad=true,pendingImg=null;function loadMsgs(){var sel=document.getElementById(\'contactSel\'),v=sel.value;if(!v){curTarget=\'\';return}curTarget=v;lastTime=\'\';firstLoad=true;document.getElementById(\'msgBox\').innerHTML=\'<div class="text-center text-slate-400 text-sm py-4">加载中...</div>\';doLoad();setInterval(doLoad,3000)}function doLoad(){if(!curTarget)return;fetch(\'/api/chat/msgs?t=\'+encodeURIComponent(curTarget)+\'&a=\'+encodeURIComponent(lastTime)).then(function(r){return r.json()}).then(function(d){var box=document.getElementById(\'msgBox\');if(firstLoad){box.innerHTML=\'\';firstLoad=false}d.list.forEach(function(m){var ts=new Date(m.t),hs=ts.getHours().toString().padStart(2,\'0\')+\':\'+ts.getMinutes().toString().padStart(2,\'0\');var me=m.f===\'tech_\'+'+tech.id+';var div=document.createElement(\'div\');div.className=\'flex \'+(me?\'justify-end\':\'justify-start\')+\' items-end gap-2\';var ch=\'\';if(m.img){ch=\'<img src="\'+m.img+\'" class="max-w-[200px] rounded-lg border cursor-pointer" onclick="window.open(this.src)" style="max-height:200px">\'}else{ch=\'<div>\'+m.c+\'</div>\'};div.innerHTML=\'<div class="max-w-[70%] \'+(me?\'bg-blue-600 text-white\':\'bg-slate-100 text-slate-800\')+\' rounded-xl px-3.5 py-2 text-sm"><div class="text-xs \'+(me?\'text-blue-200\':\'text-slate-400\')+\' mb-0.5">\'+(me?\'我\':m.n||\'\')+\'</div>\'+ch+\'<div class="text-xs \'+(me?\'text-blue-300\':\'text-slate-400\')+\' text-right mt-0.5">\'+hs+\'</div></div></div>\';box.appendChild(div);box.scrollTop=box.scrollHeight;if(m.t>lastTime)lastTime=m.t})});}function uploadImg(){var file=document.getElementById(\'imgInput\').files[0];if(!file)return;if(file.size>10*1024*1024){alert(\'图片不能超过10MB\');return}var fd=new FormData();fd.append(\'file\',file);fetch(\'/api/chat/upload\',{method:\'POST\',body:fd}).then(function(r){return r.json()}).then(function(d){if(d.ok){pendingImg=d.url;document.getElementById(\'uploadPreview\').classList.remove(\'hidden\')}else alert(d.error||\'上传失败\')})}function clearImg(){pendingImg=null;document.getElementById(\'imgInput\').value=\'\';document.getElementById(\'uploadPreview\').classList.add(\'hidden\')}function sendMsg(){var inp=document.getElementById(\'msgInput\'),c=inp.value.trim();if((!c&&!pendingImg)||!curTarget)return;var body={target:curTarget,content:c};if(pendingImg){body.content=\'\';body.img=pendingImg}fetch(\'/api/chat/send\',{method:\'POST\',headers:{\'Content-Type\':\'application/json\'},body:JSON.stringify(body)}).then(function(r){return r.json()}).then(function(d){if(d.ok){inp.value=\'\';clearImg();doLoad()}})}</script></body></html>');
});

// ===== API =====

// 上传图片
app.post('/api/chat/upload', chatUpload.single('file'), function(req, res) {
  if (!req.file) return res.json({ok:false, error:'请选择文件'});
  if (!req.file.mimetype.startsWith('image/')) {
    try { fs.unlinkSync(req.file.path); } catch(e) {}
    return res.json({ok:false, error:'只支持图片文件'});
  }
  res.json({ok:true, url:'/uploads/msg/'+req.file.filename, name:req.file.originalname, size:req.file.size});
});

// 发送消息（支持文字和图片）
app.post('/api/chat/send', function(req, res) {
  try {
    const data = readData();
    var senderId = '', senderName = '';
    if (req.session.user) { senderId = req.session.user.id; senderName = req.session.user.name || req.session.user.username; }
    else if (req.session.techUser) { senderId = 'tech_'+req.session.techUser.id; senderName = req.session.techUser.name; }
    else return res.json({ok:false, error:'未登录'});
    var target = req.body.target || '';
    var content = (req.body.content||'').trim();
    var img = req.body.img || '';
    if (!target || (!content && !img)) return res.json({ok:false, error:'参数不完整'});
    // 清理超过6个月的消息（180天）
    var cutoff = Date.now() - 180 * 24 * 60 * 60 * 1000;
    data.messages = (data.messages || []).filter(function(m){return new Date(m.ts).getTime() > cutoff});
    data.messages.push({
      id: Date.now().toString(),
      f: senderId, n: senderName,
      t: target,
      c: content, img: img,
      ts: new Date().toISOString(),
      r: false
    });
    saveData(data);
    res.json({ok:true});
  } catch(e) { res.json({ok:false, error:e.message}); }
});

// 获取消息
app.get('/api/chat/msgs', function(req, res) {
  try {
    const data = readData();
    var myId = '';
    if (req.session.user) myId = req.session.user.id;
    else if (req.session.techUser) myId = 'tech_'+req.session.techUser.id;
    else return res.json({list:[],total:0});
    var target = req.query.t || '';
    var after = req.query.a || '';
    if (!target) return res.json({list:[],total:0});
    var parts = target.split('|');
    var targetId = parts[0] || '';
    // 清理超过6个月的消息
    var cutoff = Date.now() - 180 * 24 * 60 * 60 * 1000;
    if (data.messages) {
      var oldCount = data.messages.length;
      data.messages = data.messages.filter(function(m){return new Date(m.ts).getTime() > cutoff});
      if (data.messages.length < oldCount) saveData(data);
    }
    var list = (data.messages||[]).filter(function(m){
      var match = (m.f === myId && m.t === targetId) || (m.f === targetId && m.t === myId);
      if (!match) return false;
      if (after && m.ts <= after) return false;
      return true;
    }).sort(function(a,b){return a.ts < b.ts ? -1 : 1});
    list.forEach(function(m){if(m.t === myId && !m.r){m.r = true}});
    saveData(data);
    res.json({list: list.map(function(m){return {f:m.f,n:m.n,c:m.c,img:m.img||'',t:m.ts}}), total:list.length});
  } catch(e) { res.json({list:[],total:0}); }
});

};
