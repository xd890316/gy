const fs = require('fs');
const c = fs.readFileSync('c:/Users/Administrator/Desktop/web/app.js', 'utf-8');

// The detail route template was corrupted. We need to replace the 
// broken res.send() call that was meant to be the print template.
// Lines 583-689: detail route with corrupted template
// Find the exact boundaries and fix them.

const lines = c.split('\n');

// Find the corrupted res.send line
let corStart = -1;
let corEnd = -1;

for (let i = 583; i < 690; i++) {
  const line = lines[i];
  if (i >= 603 && corStart < 0 && line.includes('res.send')) {
    corStart = i;
  }
  if (i >= 685 && line.includes('// ====')) {
    corEnd = i - 1;
    break;
  }
}

console.log('Corrupted section: lines', corStart+1, 'to', corEnd+1);

// Replace the corrupted section with a proper html() call
// The detail route already has all variables defined (techOpts, partOpts, etc.)
// We just need to fix the res.send() call

// Build the correct res.send() call using the html() helper
// with the detail template content
const detailTemplate = [
  "  res.send(html('\u5de5\u5355\u8be6\u60c5', `",
  "  <div class=\"max-w-6xl mx-auto\">",
  "    <div class=\"flex justify-between mb-6\">",
  "      <div class=\"flex items-center gap-3\"><a href=\"/orders\" class=\"text-slate-400 hover:text-slate-600\">&larr;</a><div><h1 class=\"text-2xl font-bold\">\u5de5\u5355\u8be6\u60c5</h1><p class=\"text-slate-500 text-sm\">${order.orderNo}</p></div></div>",
  "      <div class=\"flex gap-2 no-print\">",
  "        <a href=\"/order/${order.id}/edit\" class=\"px-3 py-2 border border-blue-300 text-blue-600 rounded-lg text-sm hover:bg-blue-50\">\u7f16\u8f91</a>",
  "        <a href=\"/order/${order.id}/print\" target=\"_blank\" class=\"px-3 py-2 border rounded-lg text-sm hover:bg-slate-50\">\u6253\u5370</a>",
  "        <a href=\"/order/${order.id}/delete\" class=\"px-3 py-2 bg-red-500 text-white rounded-lg text-sm\" onclick=\"return confirm('\u786e\u8ba4\u5220\u9664\uff1f')\">\u5220\u9664</a>",
  "      </div>",
  "    </div>",
  "    <div class=\"grid grid-cols-1 lg:grid-cols-3 gap-6\">",
  "      <div class=\"lg:col-span-2 space-y-6\">",
  "        <div class=\"bg-white rounded-xl border p-6\">",
  "          <div class=\"flex justify-between mb-4\"><h2 class=\"font-semibold\">\u57fa\u672c\u4fe1\u606f</h2><span class=\"badge ${sm[order.status]||''} no-print\">${order.status}${order.slaBreached?' \u26a0\ufe0fSLA\u8d85\u65f6':''}</span></div>",
  "          <div class=\"grid grid-cols-3 gap-4 text-sm\">",
  "            <div><span class=\"text-slate-500\">\u5ba2\u6237:</span> ${order.customerName}</div>",
  "            <div><span class=\"text-slate-500\">\u7535\u8bdd:</span> ${order.customerPhone}</div>",
  "            <div><span class=\"text-slate-500\">\u8bbe\u5907:</span> ${order.deviceType||'-'} ${order.deviceModel||''}</div>",
  "            <div><span class=\"text-slate-500\">\u7ef4\u4fee\u7c7b\u578b:</span> ${order.repairType||'-'}</div>",
  "            <div><span class=\"text-slate-500\">\u7d27\u6025\u7a0b\u5ea6:</span> ${order.urgency||'\u666e\u901a'}</div>",
  "            <div><span class=\"text-slate-500\">\u5e08\u5085:</span> ${order.technician||'\u672a\u6307\u6d3e'}</div>",
  "            <div><span class=\"text-slate-500\">\u521b\u5efa\u65f6\u95f4:</span> ${new Date(order.createdAt).toLocaleString('zh-CN')}</div>",
  "            ${order.completedAt ? '<div><span class=\"text-slate-500\">\u5b8c\u6210\u65f6\u95f4:</span> '+new Date(order.completedAt).toLocaleString('zh-CN')+'</div>' : ''}",
  "            <div><span class=\"text-slate-500\">\u652f\u4ed8\u65b9\u5f0f:</span> <span class=\"font-medium text-blue-600\">${order.paymentMethod||'\u5fae\u4fe1'}</span></div>",
  "            <div><span class=\"text-slate-500\">\u652f\u4ed8\u72b6\u6001:</span> <span class=\"font-medium ${order.paymentStatus==='\u5df2\u652f\u4ed8'?'text-green-600':order.paymentStatus==='\u5f85\u652f\u4ed8'?'text-amber-600':'text-red-600'}\">${order.paymentStatus||'\u672a\u652f\u4ed8'}</span></div>",
  "          </div>",
  "          ${order.devicePassword ? '<div class=\"mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm\"><span class=\"font-medium text-yellow-700\">\u7535\u8111\u5bc6\u7801\uff1a</span><span class=\"bg-yellow-100 px-2 py-0.5 rounded\">'+order.devicePassword+'</span></div>' : ''}",
  "        </div>",
  "        <div class=\"bg-white rounded-xl border p-6\">",
  "          <h2 class=\"font-semibold mb-3\">\u6545\u969c\u63cf\u8ff0</h2>",
  "          <p class=\"text-sm whitespace-pre-wrap\">${order.faultDescription||'\u65e0\u63cf\u8ff0'}</p>",
  "          ${(order.faultPhotos||[]).length > 0 ? `<div class=\"mt-3 flex flex-wrap gap-2\">${order.faultPhotos.map(p => p.startsWith('/uploads/') ? '<a href=\"'+p+'\" target=\"_blank\"><img src=\"'+p+'\" class=\"w-24 h-24 object-cover rounded-lg border hover:opacity-80 transition cursor-pointer\" onerror=\"this.style.display=\\'none\\'\"></a>' : '<a href=\"'+p+'\" target=\"_blank\" class=\"text-xs text-blue-600 hover:text-blue-500 underline\">'+p+'</a>').join('')}</div>` : ''}",
  "          <div class=\"mt-3\">",
  "            ${order.notes ? '<div class=\"p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm\"><div class=\"flex justify-between items-start\"><div><span class=\"font-medium text-blue-700\">\u5907\u6ce8\uff1a</span><span class=\"text-blue-800 whitespace-pre-wrap\">'+order.notes+'</span></div><button onclick=\"editNotes()\" class=\"text-blue-500 hover:text-blue-700 text-xs ml-2 flex-shrink-0\">\u4fee\u6539</button></div></div>' : '<div class=\"text-sm text-slate-400 italic\">\u6682\u65e0\u5907\u6ce8 <button onclick=\"editNotes()\" class=\"text-blue-500 hover:text-blue-700 text-xs ml-1\">\u6dfb\u52a0\u5907\u6ce8</button></div>'}",
  "            <div id=\"notesEditForm\" class=\"hidden mt-2\">",
  "              <form method=\"POST\" action=\"/order/${order.id}/update-notes\" class=\"space-y-2\">",
  "                <textarea name=\"notes\" rows=\"3\" class=\"w-full border rounded-lg px-3 py-2 text-sm\">${order.notes||''}</textarea>",
  "                <div class=\"flex gap-2\">",
  "                  <button type=\"submit\" class=\"px-3 py-1.5 bg-blue-600 text-white rounded text-xs hover:bg-blue-500\">\u4fdd\u5b58</button>",
  "                  <button type=\"button\" onclick=\"cancelNotesEdit()\" class=\"px-3 py-1.5 border rounded text-xs text-slate-600 hover:bg-slate-50\">\u53d6\u6d88</button>",
  "                </div>",
  "              </form>",
  "            </div>",
  "          </div>",
  "          <div class=\"mt-3 pt-3 border-t\">",
  "            <form method=\"POST\" action=\"/order/${order.id}/upload-photos\" enctype=\"multipart/form-data\" id=\"uploadForm\">",
  "              <input type=\"file\" name=\"faultImages\" multiple accept=\"image/*\" id=\"detailFileInput\" style=\"display:none\" onchange=\"document.getElementById('uploadForm').submit()\">",
  "              <button type=\"button\" onclick=\"document.getElementById('detailFileInput').click()\" class=\"px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded text-xs transition\">+ \u4e0a\u4f20\u7167\u7247</button>",
  "              <span class=\"text-xs text-slate-400 ml-2\">\u6dfb\u52a0\u6545\u969c\u7167\u7247</span>",
  "            </form>",
  "          </div>",
  "        </div>",
  "        <div class=\"bg-white rounded-xl border p-6\">",
  "          <h2 class=\"font-semibold mb-3\">\u914d\u4ef6\u8d39\u7528</h2>",
  "          <table class=\"w-full text-sm\"><thead><tr class=\"text-left text-slate-500 bg-slate-50\"><th class=\"px-3 py-2\">\u540d\u79f0</th><th class=\"px-3 py-2\">\u89c4\u683c</th><th class=\"px-3 py-2\">\u6570\u91cf</th><th class=\"px-3 py-2\">\u5355\u4ef7</th><th class=\"px-3 py-2\">\u5c0f\u8ba1</th><th class=\"px-3 py-2\">\u64cd\u4f5c</th></tr></thead><tbody>${partsRows}<tr class=\"border-t\"><td colspan=\"4\" class=\"px-3 py-2 text-right font-medium\">\u914d\u4ef6\u8d39\u5408\u8ba1</td><td class=\"px-3 py-2 font-medium\">\u00a5${(order.partsCost||0).toFixed(2)}</td><td></td></tr><tr><td colspan=\"4\" class=\"px-3 py-2 text-right\">\u4eba\u5de5\u8d39</td><td class=\"px-3 py-2\">\u00a5${(order.laborFee||0).toFixed(2)}</td><td></td></tr>${order.useCustomPrice ? '<tr><td colspan=\"4\" class=\"px-3 py-2 text-right text-amber-600 text-xs\">\u81ea\u5b9a\u4e49\u603b\u4ef7\u8986\u76d6</td><td class=\"px-3 py-2\"></td><td></td></tr>' : ''}<tr class=\"font-bold text-lg\"><td colspan=\"4\" class=\"px-3 py-2 text-right\">\u5408\u8ba1</td><td class=\"px-3 py-2 text-blue-600\">\u00a5${(order.totalFee||0).toFixed(2)}</td><td></td></tr><tr><td colspan=\"4\" class=\"px-3 py-2 text-right text-slate-500 text-xs\">\u652f\u4ed8\u65b9\u5f0f</td><td class=\"px-3 py-2 text-xs font-medium text-blue-600\">${order.paymentMethod||'\u5fae\u4fe1'}</td><td></td></tr><tr><td colspan=\"4\" class=\"px-3 py-2 text-right text-slate-500 text-xs\">\u652f\u4ed8\u72b6\u6001</td><td class=\"px-3 py-2 text-xs font-medium ${order.paymentStatus==='\u5df2\u652f\u4ed8'?'text-green-600':order.paymentStatus==='\u5f85\u652f\u4ed8'?'text-amber-600':'text-red-600'}\">${order.paymentStatus||'\u672a\u652f\u4ed8'}</td><td></td></tr></tbody></table>",
  "          <div class=\"mt-4 pt-3 border-t\">",
  "            <form method=\"POST\" action=\"/order/${order.id}/add-part\" class=\"space-y-3\">",
  "              <div class=\"grid grid-cols-2 gap-3\">",
  "                <div><label class=\"block text-xs text-slate-500 mb-1\">\u9009\u62e9\u5df2\u6709\u914d\u4ef6</label><select name=\"partId\" class=\"border rounded px-2 py-1.5 text-sm w-full\"><option value=\"\">\u9009\u62e9...</option>${partOpts}</select></div>",
  "                <div class=\"text-xs text-slate-400 flex items-end pb-1.5\">\u6216\u5728\u4e0b\u65b9\u7684\u81ea\u5b9a\u4e49\u6dfb\u52a0</div>",
  "              </div>",
  "              <div class=\"grid grid-cols-4 gap-2\">",
  "                <div><label class=\"block text-xs text-slate-500 mb-1\">\u81ea\u5b9a\u4e49\u540d\u79f0</label><input type=\"text\" name=\"partName\" class=\"border rounded px-2 py-1.5 text-sm w-full\" placeholder=\"\u540d\u79f0\"></div>",
  "                <div><label class=\"block text-xs text-slate-500 mb-1\">\u89c4\u683c</label><input type=\"text\" name=\"partSpec\" class=\"border rounded px-2 py-1.5 text-sm w-full\" placeholder=\"\u89c4\u683c\"></div>",
  "                <div><label class=\"block text-xs text-slate-500 mb-1\">\u6570\u91cf</label><input type=\"number\" name=\"quantity\" value=\"1\" min=\"1\" class=\"border rounded px-2 py-1.5 text-sm w-full\"></div>",
  "                <div><label class=\"block text-xs text-slate-500 mb-1\">\u5355\u4ef7</label><input type=\"number\" name=\"unitPrice\" step=\"0.01\" class=\"border rounded px-2 py-1.5 text-sm w-full\" placeholder=\"0\"></div>",
  "              </div>",
  "              <button type=\"submit\" class=\"px-3 py-1.5 bg-blue-600 text-white rounded text-xs\">\u6dfb\u52a0\u914d\u4ef6</button>",
  "            </form>",
  "          </div>",
  "        </div>",
  "        <div class=\"bg-white rounded-xl border p-6\"><h2 class=\"font-semibold mb-4\">\u5904\u7406\u65f6\u95f4\u7ebf</h2><div class=\"space-y-3\">${timeline}</div></div>",
  "      </div>",
  "      <div class=\"space-y-6 no-print\">",
  "        <div class=\"bg-white rounded-xl border p-6\">",
  "          <h2 class=\"font-semibold mb-3\">\u64cd\u4f5c</h2>",
  "          <form method=\"POST\" action=\"/order/${order.id}/update\" class=\"space-y-3\">",
  "            <div><label class=\"block text-sm mb-1\">\u66f4\u65b0\u72b6\u6001</label><select name=\"status\" class=\"w-full border rounded-lg px-3 py-2 text-sm\"><option value=\"\">\u4fdd\u6301\u5f53\u524d</option><option value=\"\u5f85\u5904\u7406\">\u5f85\u5904\u7406</option><option value=\"\u7ef4\u4fee\u4e2d\">\u7ef4\u4fee\u4e2d</option><option value=\"\u5df2\u5b8c\u6210\">\u5df2\u5b8c\u6210</option><option value=\"\u5df2\u53d6\u6d88\">\u5df2\u53d6\u6d88</option></select></div>",
  "            <div><label class=\"block text-sm mb-1\">\u5907\u6ce8</label><textarea name=\"notes\" rows=\"2\" class=\"w-full border rounded-lg px-3 py-2 text-sm\"></textarea></div>",
  "            <button type=\"submit\" class=\"w-full py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm\">\u66f4\u65b0\u5de5\u5355</button>",
  "          </form>",
  "        </div>",
  "        <div class=\"bg-white rounded-xl border p-6\">",
  "          <h2 class=\"font-semibold mb-3\">\u8d39\u7528\u4e0e\u652f\u4ed8</h2>",
  "          <form method=\"POST\" action=\"/order/${order.id}/update-payment\" class=\"space-y-3\">",
  "            <div><label class=\"block text-sm mb-1\">\u652f\u4ed8\u65b9\u5f0f</label><select name=\"paymentMethod\" class=\"w-full border rounded-lg px-3 py-2 text-sm\"><option value=\"\u73b0\u91d1\" ${order.paymentMethod==='\u73b0\u91d1'?'selected':''}>\u73b0\u91d1</option><option value=\"\u5fae\u4fe1\" ${(!order.paymentMethod||order.paymentMethod==='\u5fae\u4fe1')?'selected':''}>\u5fae\u4fe1</option><option value=\"\u652f\u4ed8\u5b9d\" ${order.paymentMethod==='\u652f\u4ed8\u5b9d'?'selected':''}>\u652f\u4ed8\u5b9d</option><option value=\"\u94f6\u884c\u5361\" ${order.paymentMethod==='\u94f6\u884c\u5361'?'selected':''}>\u94f6\u884c\u5361</option><option value=\"\u5bf9\u516c\u8f6c\u8d26\" ${order.paymentMethod==='\u5bf9\u516c\u8f6c\u8d26'?'selected':''}>\u5bf9\u516c\u8f6c\u8d26</option><option value=\"\u6708\u7ed3\" ${order.paymentMethod==='\u6708\u7ed3'?'selected':''}>\u6708\u7ed3</option><option value=\"\u5176\u4ed6\" ${order.paymentMethod==='\u5176\u4ed6'?'selected':''}>\u5176\u4ed6</option></select></div>",
  "            <div><label class=\"block text-sm mb-1\">\u652f\u4ed8\u72b6\u6001</label><select name=\"paymentStatus\" class=\"w-full border rounded-lg px-3 py-2 text-sm\"><option value=\"\u672a\u652f\u4ed8\" ${order.paymentStatus==='\u672a\u652f\u4ed8'?'selected':''}>\u672a\u652f\u4ed8</option><option value=\"\u5f85\u652f\u4ed8\" ${order.paymentStatus==='\u5f85\u652f\u4ed8'?'selected':''}>\u5f85\u652f\u4ed8</option><option value=\"\u5df2\u652f\u4ed8\" ${(!order.paymentStatus||order.paymentStatus==='\u5df2\u652f\u4ed8')?'selected':''}>\u5df2\u652f\u4ed8</option></select></div>",
  "            <div><label class=\"flex items-center gap-2 cursor-pointer\"><input type=\"checkbox\" name=\"useCustomPrice\" value=\"1\" ${order.useCustomPrice?'checked':''} onchange=\"document.getElementById('cpInp').style.display=this.checked?'block':'none'\"> <span class=\"text-sm text-slate-700\">\u81ea\u5b9a\u4e49\u603b\u4ef7</span></label></div>",
  "            <div id=\"cpInp\" style=\"${order.useCustomPrice?'':'display:none'}\"><label class=\"block text-sm mb-1\">\u603b\u4ef7 (\u5143)</label><input type=\"number\" name=\"customTotalPrice\" step=\"0.01\" min=\"0\" value=\"${order.customTotalPrice||order.totalFee||0}\" class=\"w-full border rounded-lg px-3 py-2 text-sm\"></div>",
  "            <button type=\"submit\" class=\"w-full py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm\">\u4fdd\u5b58\u8d39\u7528\u8bbe\u7f6e</button>",
  "          </form>",
  "        </div>",
  "        <div class=\"bg-white rounded-xl border p-6\">",
  "          <h2 class=\"font-semibold mb-3\">\u8f6c\u8ba9\u5de5\u5355</h2>",
  "          <form method=\"POST\" action=\"/order/${order.id}/transfer\" class=\"space-y-3\">",
  "            <select name=\"technician\" class=\"w-full border rounded-lg px-3 py-2 text-sm\"><option value=\"\">\u9009\u62e9\u5e08\u5085</option>${techOpts}</select>",
  "            <button type=\"submit\" class=\"w-full py-2 bg-amber-500 hover:bg-amber-400 text-white rounded-lg text-sm\">\u786e\u8ba4\u8f6c\u8ba9</button>",
  "          </form>",
  "        </div>",
  "        <div class=\"bg-white rounded-xl border p-6\">",
  "          <h2 class=\"font-semibold mb-3\">\u670d\u52a1\u8bc4\u4ef7</h2>",
  "          ${order.rating > 0 ? '<div class=\"text-center\"><span class=\"text-yellow-500 text-2xl\">'+'\u2605'.repeat(order.rating)+'\u2606'.repeat(5-order.rating)+'</span><p class=\"text-sm text-slate-500 mt-1\">\"'+order.ratingNote+'\"</p></div>' : '<form method=\"POST\" action=\"/order/'+order.id+'/rate\" class=\"space-y-3\"><select name=\"rating\" class=\"w-full border rounded-lg px-3 py-2 text-sm\"><option value=\"5\">5\u661f - \u975e\u5e38\u6ee1\u610f</option><option value=\"4\">4\u661f - \u6ee1\u610f</option><option value=\"3\">3\u661f - \u4e00\u822c</option><option value=\"2\">2\u661f - \u4e0d\u6ee1\u610f</option><option value=\"1\">1\u661f - \u975e\u5e38\u4e0d\u6ee1\u610f</option></select><textarea name=\"ratingNote\" rows=\"2\" class=\"w-full border rounded-lg px-3 py-2 text-sm\" placeholder=\"\u8bc4\u4ef7\u5185\u5bb9...\"></textarea><button type=\"submit\" class=\"w-full py-2 bg-yellow-500 hover:bg-yellow-400 text-white rounded-lg text-sm\">\u63d0\u4ea4\u8bc4\u4ef7</button></form>'}",
  "        </div>",
  "      </div>",
  "    </div>",
  "  </div>",
  "  <script>function editNotes(){document.getElementById('notesEditForm').classList.remove('hidden')}function cancelNotesEdit(){document.getElementById('notesEditForm').classList.add('hidden')}</script>",
  "  `, req.session.user));",
];

// We also need to redefine partsRows for the detail page (without print styles)
// Currently partsRows uses print styles. We'll keep partsRows but use partsRows2 for detail.
// Actually, we need to update the partsRows declaration too.

// Method: replace the content between line 604 (res.send) and line 689 (end of route)
const newSection = detailTemplate.join('\n');
const oldSection = lines.slice(corStart, corEnd + 1).join('\n');
const newContent = c.replace(oldSection, newSection);
fs.writeFileSync('c:/Users/Administrator/Desktop/web/app.js', newContent, 'utf-8');
console.log('Detail route fixed');
