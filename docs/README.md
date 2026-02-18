# Skills Platform 文档索引

## 快速入口
- 构建：`npm run build`
- 列出技能：`node packages/cli/dist/index.js list`
- 搜索技能：`node packages/cli/dist/index.js search douyin`
- 调用技能：`node packages/cli/dist/index.js invoke <skillId> [--k=v]`
- 飞书通知脚本：`.\scripts\feishu-notify.ps1 -Text "消息"` 或 `-TemplateId ... -VarsJson ...`

## 环境变量
- `FEISHU_WEBHOOK_URL`：飞书群机器人地址
- `FEISHU_APP_ID`、`FEISHU_APP_SECRET`：应用凭证
- `FEISHU_BITABLE_APP_TOKEN`、`FEISHU_BITABLE_TABLE_ID`：多维表格标识
- 可选：`FEISHU_DRIVE_FOLDER_TOKEN`：Drive 文件夹

## 关键文件
- `configs/skills.config.json`：技能映射与默认参数（支持 `${ENV:*}`）
- `configs/feishu.templates.json`：飞书通知模板（事件→文本）
- `packages/integrations/feishu/src/index.ts`：飞书客户端与技能
- `packages/cli/src/index.ts`：CLI 注册、ENV 默认合并与调用
- `docs/notifications.md`：通知规范（事件→模板→字段）
- `scripts/feishu-notify.ps1`：通知触发脚本

## 使用示例
- 文本通知：`node packages/cli/dist/index.js invoke feishu:notify:send --text="飞书机器人已联通 ✅"`
- 模板通知：`node packages/cli/dist/index.js invoke feishu:notify:send --templateId=published_success --vars='{"platform":"douyin","contentId":"dy_123","url":"https://..."}'`
- Bitable 写入：`node packages/cli/dist/index.js invoke feishu:bitable:write --record='{"title":"示例","channel":"抖音","status":"published"}'`

## 目录结构（简）
- 平台：`packages/platforms/* (douyin-search/extract/publish)`
- 处理：`packages/processing/rewrite`
- 集成：`packages/integrations/* (feishu/mcp/harmony/shell/node/python)`
- 分析：`packages/analytics/metrics`
- 工作流：`packages/workflow`
- 数据层：`packages/datastore`
- CLI：`packages/cli`
- Server：`packages/server`

## 运营落地
- 建立通知群并设置值班表，失败/告警类模板@负责人
- 每日定时 `metrics_report` 汇总，形成看板
