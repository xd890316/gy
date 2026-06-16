const fs = require('fs');
let js = fs.readFileSync('D:\\web\\app.js', 'utf-8');

// Find the transfer detail page and add edit functionality
// Replace the script section at the end of the template
const oldScript = 'function updateTStatus(v){if(!v)return;var labels={approved:"核准出库",shipped:"标记运输中",received:"确认收货",cancelled:"取消调货"};if(v==="cancelled"&&!confirm("确认取消此调货单？"))return;fetch("/api/transfer/status",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:"id=\'+t.id+\'&status="+v}).then(function(){location.reload()})}</script>';

const newScript = `function updateTStatus(v){if(!v)return;if(v==="cancelled"&&!confirm("确认取消此调货单？"))return;fetch("/api/transfer/status",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:"id=`+t.id+`&status="+v}).then(function(r){return r.json()}).then(function(d){if(d.ok)location.reload()})}
function showEditModal(){
  var modal=document.getElementById("editModal");
  if(modal)modal.style.display="flex";
}
function hideEditModal(){
  var modal=document.getElementById("editModal");
  if(modal)modal.style.display="none";
}
function saveEditTransfer(){
  var items=[];var rows=document.querySelectorAll("#editItems .item-row");
  rows.forEach(function(row){
    items.push({
      name:row.querySelector(".inp-name").value,
      spec:row.querySelector(".inp-spec").value,
      unit:row.querySelector(".inp-unit").value,
      qty:parseInt(row.querySelector(".inp-qty").value)||1
    });
  });
  var notes=document.getElementById("editNotes").value;
  fetch("/api/transfer/update",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:"id=`+t.id+`&notes="+encodeURIComponent(notes)+"&items="+encodeURIComponent(JSON.stringify(items))}).then(function(r){return r.json()}).then(function(d){
    if(d.ok)location.reload();
    else alert(d.error||"保存失败");
  });
}</script>`;

if (js.includes(oldScript)) {
  js = js.replace(oldScript, newScript);
  fs.writeFileSync('D:\\web\\app.js', js, 'utf-8');
  console.log('✓ Script replaced');
} else {
  console.log('✗ Script not found, trying alternate approach');
  // Try JSON.stringify the old text for matching
  console.log('First 50 chars of oldScript:', oldScript.substring(0, 50));
}

// Now add the edit button and modal to the toolbar
// Find the toolbar section
const toolbarMarker = '<button onclick="window.print()" class="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm">打印</button>';
const editButton = '<button onclick="showEditModal()" class="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm">编辑</button>';
if (js.includes(toolbarMarker)) {
  // Check if edit button already added
  if (!js.includes('showEditModal()')) {
    js = js.replace(toolbarMarker, editButton + toolbarMarker);
    console.log('✓ Edit button added');
  } else {
    console.log('= Edit button already exists');
  }
}

// Add the edit modal HTML before the final </div><script>
const modalMarker = '</div><script>function updateTStatus';
const editModal = `<!-- Edit Modal -->
<div id="editModal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:99;align-items:center;justify-content:center" onclick="if(event.target===this)hideEditModal()">
  <div style="background:#fff;border-radius:16px;padding:24px;width:600px;max-width:90vw;max-height:85vh;overflow-y:auto" onclick="event.stopPropagation()">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px"><h3 style="font-size:16px;font-weight:700">编辑调货单</h3><button onclick="hideEditModal()" style="border:none;background:none;font-size:20px;cursor:pointer;color:#94a3b8">&times;</button></div>
    <div style="margin-bottom:12px">
      <label style="display:block;font-size:13px;font-weight:500;margin-bottom:4px">备注</label>
      <textarea id="editNotes" rows="3" style="width:100%;border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;font-size:13px"></textarea>
    </div>
    <div style="margin-bottom:12px">
      <label style="display:block;font-size:13px;font-weight:500;margin-bottom:4px">调货项目</label>
      <div id="editItems"></div>
      <button onclick="addEditItem()" style="margin-top:6px;font-size:12px;color:#2563eb;border:none;background:none;cursor:pointer">+ 添加项目</button>
    </div>
    <button onclick="saveEditTransfer()" style="width:100%;padding:10px;background:#2563eb;color:#fff;border:none;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer">保存修改</button>
  </div>
</div>
<script>
var transferItems = [];
function loadEditData(){
  // Read items from table
  transferItems = [];
  document.querySelectorAll("table tbody tr").forEach(function(row){
    var cells=row.querySelectorAll("td");
    if(cells.length>=5){
      transferItems.push({
        name:cells[1]?cells[1].textContent.trim():"",
        spec:cells[2]?cells[2].textContent.trim():"",
        unit:cells[3]?cells[3].textContent.trim():"",
        qty:parseInt(cells[4]?cells[4].textContent.trim():1)||1
      });
    }
  });
  document.getElementById("editNotes").value=document.querySelector(".bg-slate-50.rounded-lg p.text-sm")?document.querySelector(".bg-slate-50.rounded-lg p.text-sm").textContent:"";
  renderEditItems();
}
function renderEditItems(){
  var html="";
  transferItems.forEach(function(it,i){
    html+='<div class="item-row" style="display:flex;gap:6px;margin-bottom:6px;align-items:center">';
    html+='<input class="inp-name" value="'+escHtml(it.name)+'" placeholder="名称" style="flex:2;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;font-size:12px">';
    html+='<input class="inp-spec" value="'+escHtml(it.spec||"")+'" placeholder="规格" style="flex:1;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;font-size:12px">';
    html+='<input class="inp-unit" value="'+escHtml(it.unit||"")+'" placeholder="单位" style="width:50px;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;font-size:12px">';
    html+='<input class="inp-qty" value="'+it.qty+'" type="number" min="1" style="width:50px;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;font-size:12px">';
    html+='<button onclick="removeEditItem('+i+')" style="border:none;background:none;color:#ef4444;cursor:pointer;font-size:16px">&times;</button></div>';
  });
  document.getElementById("editItems").innerHTML=html;
}
function addEditItem(){transferItems.push({name:"",spec:"",unit:"",qty:1});renderEditItems();}
function removeEditItem(i){transferItems.splice(i,1);renderEditItems();}
function escHtml(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
function showEditModal(){loadEditData();document.getElementById("editModal").style.display="flex";}
function hideEditModal(){document.getElementById("editModal").style.display="none";}
function saveEditTransfer(){
  var notes=document.getElementById("editNotes").value;
  fetch("/api/transfer/update",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:"id=`+t.id+`&notes="+encodeURIComponent(notes)+"&items="+encodeURIComponent(JSON.stringify(transferItems))}).then(function(r){return r.json()}).then(function(d){
    if(d.ok)location.reload();
    else alert(d.error||"保存失败");
  });
}`;

if (js.includes(modalMarker)) {
  js = js.replace(modalMarker, editModal + '\n' + '<script>function updateTStatus');
  console.log('✓ Modal and edit functions added');
} else {
  console.log('✗ Modal marker not found');
}

fs.writeFileSync('D:\\web\\app.js', js, 'utf-8');
console.log('Done');
