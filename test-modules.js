const path = require('path');

// 测试加载各个技能包
const packages = [
  '@skills/processing-summarize',
  '@skills/processing-keyword',
  '@skills/data-convert',
  '@skills/content-title'
];

for (const pkg of packages) {
  try {
    const mod = require(pkg);
    console.log(`✓ ${pkg} loaded successfully`);
    console.log(`  Exports:`, Object.keys(mod));
  } catch (e) {
    console.log(`✗ ${pkg} failed:`, e.message);
  }
}
