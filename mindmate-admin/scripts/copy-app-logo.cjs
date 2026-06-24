const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = path.join(root, '..', 'MindMate', 'assets', 'logo.png');
const targets = [
  path.join(root, 'public', 'logo.png'),
  path.join(root, 'logo.png'),
];

if (!fs.existsSync(src)) {
  console.error('Source logo not found:', src);
  process.exit(1);
}

fs.mkdirSync(path.join(root, 'public'), { recursive: true });
for (const dest of targets) {
  fs.copyFileSync(src, dest);
  console.log('Copied to', dest);
}
