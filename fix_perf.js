const fs = require('fs');
const path = require('path');
let code = fs.readFileSync('D:/web/app.js', 'utf8');

const PUBLIC_DIR = path.join('D:/web', 'public');
const hasLocalTW = fs.existsSync(path.join(PUBLIC_DIR, 'js/tailwind.js'));

// 1. Replace all hardcoded CDN tailwind with local fallback
const twCheck = "fs.existsSync(path.join(__dirname, 'public/js/tailwind.js'))?'/js/tailwind.js':'https://cdn.tailwindcss.com'";

// Replace in tech dashboard (simple CDN href)
code = code.replace(
  '<script src="https://cdn.tailwindcss.com"></script>',
  '<script src=' + (hasLocalTW ? "'/js/tailwind.js'" : "'https://cdn.tailwindcss.com'") + '></script>'
);

// 2. Remove Google Fonts from renderTechLogin (first occurrence, around line 302-304)
code = code.replace(
  '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&family=Noto+Sans+SC:wght@300;400;500;600;700&display=swap" rel="stylesheet">\n<style>',
  '<style>'
);

// 3. Remove Google Fonts from renderLogin (second occurrence, around line 728-730)  
code = code.replace(
  '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Noto+Sans+SC:wght@300;400;500;600;700&display=swap" rel="stylesheet">\n<style>\n/* ===== 设计系统（浅色） ===== */',
  '<style>\n/* ===== 设计系统（浅色） ===== */'
);

// 4. Update font-family to use system fonts (remove Outfit/Noto Sans SC dependency)
code = code.replace(
  "--font-display:'Outfit','Noto Sans SC',system-ui,sans-serif;--font-body:'Noto Sans SC','Outfit',system-ui,sans-serif",
  "--font-display:system-ui,'PingFang SC','Microsoft YaHei',sans-serif;--font-body:system-ui,'PingFang SC','Microsoft YaHei',sans-serif"
);
code = code.replace(
  "--font-display:'Outfit','Noto Sans SC',system-ui,sans-serif",
  "--font-display:system-ui,'PingFang SC','Microsoft YaHei',sans-serif"
);

fs.writeFileSync('D:/web/app.js', code, 'utf8');
console.log('Done - optimized login and tech page font/Tailwind loading');
