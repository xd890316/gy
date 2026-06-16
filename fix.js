const fs = require('fs');
let code = fs.readFileSync('D:/web/app.js', 'utf8');
// Replace the plain urgency text in admin order detail with colored version
const old = '\\\\u7d27\\\\u6025\\\\u7a0b\\\\u5ea6:<\\\\/span> \\\\${order.urgency||\'\\\\u666e\\\\u901a\'}';
const repl = '\\\\u7d27\\\\u6025\\\\u7a0b\\\\u5ea6:<\\\\/span> \\\\${order.urgency === \'\\\\u7279\\\\u6025\' ? \'<span class=\\\\"text-red-600 font-semibold\\\\">\\\\ud83d\\\\udd34 \\\\u7279\\\\u6025<\\\\/span>\' : order.urgency === \'\\\\u7d27\\\\u6025\' ? \'<span class=\\\\"text-orange-600 font-semibold\\\\">\\\\ud83d\\\\udfe0 \\\\u7d27\\\\u6025<\\\\/span>\' : \'<span class=\\\\"text-slate-500\\\\">\\\\u666e\\\\u901a<\\\\/span>\'}';
fs.writeFileSync('D:/web/fix.js', code.replace(old, repl));
console.log('Patched');
