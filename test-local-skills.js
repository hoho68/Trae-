#!/usr/bin/env node

const { SkillRegistry } = require('./packages/core/dist/index.js');
const { loadConfig } = require('./packages/core/dist/config.js');

async function testSkills() {
  const registry = new SkillRegistry();
  const conf = loadConfig();

  // 动态加载所有技能
  const supportedSkills = {
    "data:convert:csv-json": () => {
      try {
        return new (require('./packages/data/convert/dist/index.js').ConvertSkill)();
      } catch { return null; }
    },
    "data:validate:default": () => {
      try {
        return new (require('./packages/data/validate/dist/index.js').ValidateSkill)();
      } catch { return null; }
    },
    "data:aggregate:default": () => {
      try {
        return new (require('./packages/data/aggregate/dist/index.js').AggregateSkill)();
      } catch { return null; }
    },
    "data:report:generate": () => {
      try {
        return new (require('./packages/data/report/dist/index.js').ReportSkill)();
      } catch { return null; }
    },
    "notify:webhook:trigger": () => {
      try {
        return new (require('./packages/integrations/webhook/dist/index.js').WebhookSkill)();
      } catch { return null; }
    }
  };

  // 注册技能
  for (const [id, factory] of Object.entries(supportedSkills)) {
    const skill = factory();
    if (skill) registry.add(skill);
  }

  console.log('\n╔' + '═'.repeat(58) + '╗');
  console.log('║' + '  本地技能测试'.padEnd(58) + '║');
  console.log('╚' + '═'.repeat(58) + '╝\n');

  // 测试 1: CSV to JSON
  console.log('✅ 测试 1: CSV 转 JSON');
  console.log('-'.repeat(60));
  const csvData = 'name,age,city\n张三,28,北京\n李四,32,上海';
  const result1 = await registry.get('data:convert:csv-json')?.invoke({ csv: csvData });
  console.log('输入:', csvData);
  console.log('输出:', JSON.stringify(result1?.data, null, 2));
  console.log('');

  // 测试 2: 数据聚合
  console.log('✅ 测试 2: 数据聚合');
  console.log('-'.repeat(60));
  const data = [
    { name: '产品A', sales: 100 },
    { name: '产品B', sales: 200 },
    { name: '产品C', sales: 150 }
  ];
  const result2 = await registry.get('data:aggregate:default')?.invoke({
    data: data,
    field: 'sales',
    operations: 'sum,avg,max'
  });
  console.log('输入:', JSON.stringify(data));
  console.log('输出:', JSON.stringify(result2?.data, null, 2));
  console.log('');

  // 测试 3: 报告生成
  console.log('✅ 测试 3: 报告生成');
  console.log('-'.repeat(60));
  const reportData = [
    { date: '2025-01-01', metric: '访问量', value: 1000 },
    { date: '2025-01-02', metric: '访问量', value: 1200 },
    { date: '2025-01-03', metric: '访问量', value: 1100 }
  ];
  const result3 = await registry.get('data:report:generate')?.invoke({
    data: reportData,
    title: '每日访问统计报告'
  });
  console.log('输入:', JSON.stringify(reportData));
  console.log('输出:');
  console.log(result3?.data?.report || result3?.error);
  console.log('');

  console.log('╔' + '═'.repeat(58) + '╗');
  console.log('║' + '  测试完成！'.padEnd(58) + '║');
  console.log('╚' + '═'.repeat(58) + '╝\n');
}

testSkills().catch(e => {
  console.error('❌ 测试失败:', e);
  process.exit(1);
});
