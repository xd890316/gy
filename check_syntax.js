const fs = require('fs');
const lines = fs.readFileSync('D:\\web\\app.js', 'utf-8').split('\n');
const line = lines[6529];
console.log('Last 100:', line.substring(line.length - 100));
console.log('Quote count:', (line.match(/'/g)||[]).length);
// Check for potential issues
const issues = [];
// Check if line ends with the continuation
if (!line.endsWith("');") && !line.endsWith("' +") && !line.endsWith("+'") && !line.endsWith("+ '") ) {
  issues.push('Unexpected ending');
}
console.log('Issues:', issues);
