const fs = require('fs');
let code = fs.readFileSync('D:/web/app.js', 'utf8');

// Wrap fault description section with delivery check
code = code.replace(
  '<div class="bg-white rounded-xl border p-6">\n          <h2 class="font-semibold mb-3">故障描述</h2>',
  '${order.orderType !== \'delivery\' ? \'<div class="bg-white rounded-xl border p-6">\\n          <h2 class="font-semibold mb-3">故障描述</h2>'
);
// Close the delivery check at the end of upload photos section
code = code.replace(
  '</details>\n          </div>\n        </div>\n        <div class="bg-white rounded-xl border p-6">\n          <h2 class="font-semibold mb-3">配件费用</h2>',
  '</details>\n          </div>\n        </div>\' : \'\'}\n        <div class="bg-white rounded-xl border p-6">\n          <h2 class="font-semibold mb-3">配件费用</h2>'
);

// Wrap parts section
code = code.replace(
  '<div class="bg-white rounded-xl border p-6">\n          <h2 class="font-semibold mb-3">配件费用</h2>',
  '${order.orderType !== \'delivery\' ? \'<div class="bg-white rounded-xl border p-6">\\n          <h2 class="font-semibold mb-3">配件费用</h2>'
);
// Close after the fee section (before the right sidebar)
code = code.replace(
  '          </div>\n        </div>\n      </div>\n      <div class="lg:col-span-1 space-y-6">\n        <div class="bg-white rounded-xl border p-6">\n          <h2 class="font-semibold mb-3">维修进度</h2>',
  '          </div>\n        </div>\' : \'\'}\n      </div>\n      <div class="lg:col-span-1 space-y-6">\n        ${order.orderType !== \'delivery\' ? \'<div class="bg-white rounded-xl border p-6">\\n          <h2 class="font-semibold mb-3">维修进度</h2>'
);
// Close right sidebar repair sections (timeline, fee settings, transfer) before delivery section
code = code.replace(
  '</details>\n          </div>\n        </div>\n        <div class="bg-white rounded-xl border p-6">\n          <h2 class="font-semibold mb-3">送货管理</h2>',
  '</details>\n          </div>\n        </div>\' : \'\'}\n        <div class="bg-white rounded-xl border p-6">\n          <h2 class="font-semibold mb-3">送货管理</h2>'
);

// Close right sidebar evaluation section before the closing div
code = code.replace(
  '</form>\\' : \\'\\'}\n        </div>\n      </div>\n    </div>\n  </div>',
  '</form>\\' : \\'\\'}\\n        </div>\\n      </div>\\n    </div>\\n  </div>'
);

fs.writeFileSync('D:/web/app.js', code, 'utf8');
console.log('Done');
