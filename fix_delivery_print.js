const fs = require('fs');
let code = fs.readFileSync('D:/web/app.js', 'utf8');

// Add print link to delivery table
code = code.replace(
  "'+o.id+'\\" class=\\"text-blue-600 text-xs hover:underline\\">\\u8be6\\u60c5</a>",
  "'+o.id+'\\" class=\\"text-blue-600 text-xs hover:underline\\">\\u8be6\\u60c5</a><a href=\\"/order/'+o.id+'/delivery-print\\" target=\\"_blank\\" class=\\"text-green-600 text-xs hover:underline ml-2\\">\\u6253\\u5370</a>"
);

// Add print link to the order detail delivery section
// Find the 送货管理 section and add print button
code = code.replace(
  "标记已送达",
  "打印送货单</a><a href=\"/order/'+order.id+'/delivery-print\" target=\"_blank\" class=\"px-3 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-500\">📄 打印送货单</a>"
);

fs.writeFileSync('D:/web/app.js', code, 'utf8');
console.log('Done');
