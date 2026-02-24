const cli = require('./packages/cli/dist/index.js');

// 覆盖 process.argv
process.argv = ['node', 'cli', 'list'];

// 运行并捕获错误
setTimeout(() => {}, 1000);
