#!/usr/bin/env node

/**
 * Doubao API 技能测试脚本
 * 测试所有依赖 Doubao API 的技能
 */

const { spawn } = require('child_process');

// 测试用例
const testCases = [
  {
    name: '文本摘要 (Summarize)',
    skillId: 'content:summarize:default',
    params: {
      content: '人工智能（AI）正在改变世界。它被应用于医疗、教育、金融等多个领域。AI 技术能够处理大量数据，识别模式，做出预测。虽然 AI 带来了很多好处，但也带来了隐私和安全的担忧。人们需要在享受 AI 带来的便利的同时，建立合适的监管框架。'
    }
  },
  {
    name: '关键词提取 (Keyword Extract)',
    skillId: 'content:keyword:extract',
    params: {
      text: '云计算是现代 IT 基础设施的重要组成部分。它提供了可扩展的计算资源、存储和网络服务。主要的云服务提供商包括 AWS、Azure 和阿里云。'
    }
  },
  {
    name: '情感分析 (Sentiment Analyze)',
    skillId: 'content:sentiment:analyze',
    params: {
      text: '这个产品真的太棒了！我非常满意，强烈推荐给大家！'
    }
  },
  {
    name: '文本分类 (Classify)',
    skillId: 'content:classify:default',
    params: {
      text: '苹果公司发布了新款 iPhone 15，采用 A17 Pro 芯片，拍照能力更强。'
    }
  },
  {
    name: '标题生成 (Title Generate)',
    skillId: 'content:title:generate',
    params: {
      topic: '如何选择合适的云服务提供商'
    }
  },
  {
    name: '描述生成 (Description Generate)',
    skillId: 'content:description:generate',
    params: {
      subject: '一款高效的项目管理工具，支持团队协作、任务跟踪和时间管理'
    }
  },
  {
    name: 'SEO 优化 (SEO Optimize)',
    skillId: 'content:seo:optimize',
    params: {
      content: '我们的在线商店提供各种产品，包括电子产品、衣服和家居用品。'
    }
  },
  {
    name: '广告文案 (Copywriting)',
    skillId: 'content:copywriting:generate',
    params: {
      product: '无线蓝牙耳机，续航 48 小时，主动降噪，触控操作'
    }
  }
];

// 运行单个测试
function runTest(testCase) {
  return new Promise((resolve) => {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🧪 测试: ${testCase.name}`);
    console.log(`📌 技能 ID: ${testCase.skillId}`);
    console.log(`${'='.repeat(60)}`);

    const params = Object.entries(testCase.params)
      .map(([k, v]) => `--${k}=${v}`)
      .join(' ');

    const child = spawn('npm', ['run', 'cli', '--', 'invoke', testCase.skillId, ...params.split(' ')], {
      cwd: process.cwd(),
      stdio: ['pipe', 'pipe', 'pipe']
    });

    let output = '';
    let error = '';

    child.stdout.on('data', (data) => {
      output += data.toString();
    });

    child.stderr.on('data', (data) => {
      error += data.toString();
    });

    child.on('close', (code) => {
      if (code === 0) {
        try {
          const result = JSON.parse(output);
          if (result.ok) {
            console.log('✅ 成功');
            console.log('📤 结果:', JSON.stringify(result.data, null, 2));
          } else {
            console.log('❌ 失败');
            console.log('❌ 错误:', result.error);
          }
        } catch (e) {
          console.log('⚠️ 无法解析结果');
          console.log(output);
        }
      } else {
        console.log('❌ 执行出错');
        console.log(error || output);
      }
      resolve();
    });
  });
}

// 主函数
async function main() {
  console.log('\n');
  console.log('╔' + '═'.repeat(58) + '╗');
  console.log('║' + ' '.repeat(58) + '║');
  console.log('║' + '  Doubao API 技能测试套件'.padEnd(58) + '║');
  console.log('║' + ' '.repeat(58) + '║');
  console.log('╚' + '═'.repeat(58) + '╝');
  console.log('\n');

  // 显示配置信息
  console.log('🔑 环境配置检查:');
  console.log(`  • DOUBAO_API_KEY: ${process.env.DOUBAO_API_KEY ? '✅ 已设置' : '❌ 未设置'}`);
  console.log(`  • DOUBAO_MODEL: ${process.env.DOUBAO_MODEL ? '✅ ' + process.env.DOUBAO_MODEL : '❌ 未设置'}`);
  console.log(`  • DOUBAO_BASE_URL: ${process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3'}`);

  if (!process.env.DOUBAO_API_KEY) {
    console.log('\n⚠️  警告: DOUBAO_API_KEY 未设置，以下测试可能失败。');
    console.log('   请在 configs/.env 中设置 DOUBAO_API_KEY\n');
  }

  // 运行所有测试
  console.log(`\n📊 即将运行 ${testCases.length} 个测试...\n`);

  let passed = 0;
  let failed = 0;

  for (const testCase of testCases) {
    await runTest(testCase);
    // 延迟 2 秒，避免 API 限流
    await new Promise(resolve => setTimeout(resolve, 2000));
  }

  console.log('\n');
  console.log('╔' + '═'.repeat(58) + '╗');
  console.log('║' + '  测试完成'.padEnd(58) + '║');
  console.log('╚' + '═'.repeat(58) + '╝');
  console.log('\n');
}

main().catch(console.error);
