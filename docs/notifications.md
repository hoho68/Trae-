# 内容流水线通知规范（事件→模板→字段）

## 目标
- 建立统一的内容生产通知语言，覆盖发现/抽取/仿写/调度/发布/指标/沉淀/告警
- 便于运营同学无需了解技术细节即可理解状态、定位问题与复盘
- 与飞书群机器人集成，通过模板渲染自动推送消息

## 事件与模板
- discovered：发现候选内容
- extracted：完成详情抽取与结构化
- rewritten：完成仿写与去重、风格化
- scheduled：进入排期队列
- published_success：发布成功
- published_failed：发布失败
- metrics_report：指标回传与快照
- sinked：沉淀到知识库/素材盘
- alert_violation：违规或风险提示
- alert_publish_retry：发布重试提示
- alert_system_error：系统异常提示

## 字段规范
- 平台：`platform`（如 douyin/xhs/tiktok/wechat）
- 内容标识：`contentId`（源内容或内部ID）
- 主题/话题：`topic`（关键词、专题）
- 抽取链接：`url`（源详情链接）
- 作者昵称：`author`（可选）
- 负责人：`owner`（当前处理人）
- 队列位置：`queuePos`（如 3/20）
- 时段：`slot`（如 20:00-21:00）
- 指标：`views/likes/comments/shares`（可选）
- 重试次数：`retry`（数字）
- 原因：`reason`（失败或告警原因）
- 知识库位置：`sink`（如 Bitable 表名/Drive 文件夹）

## 模板示例（与 configs/feishu.templates.json 一致）
- discovered：`已发现内容：${platform} ${contentId} 主题：${topic}`
- extracted：`已抽取：${platform} ${contentId} 链接：${url} 作者：${author}`
- rewritten：`已仿写：${platform} ${contentId} 风格：${style} 负责人：${owner}`
- scheduled：`已排期：${platform} ${contentId} 时段：${slot} 队列：${queuePos}`
- published_success：`发布成功：${platform} 内容 ${contentId} 已发布，链接：${url}`
- published_failed：`发布失败：${platform} 内容 ${contentId}，原因：${reason} 重试：${retry}`
- metrics_report：`最新指标：${platform} 内容 ${contentId} 浏览：${views} 点赞：${likes} 评论：${comments} 分享：${shares}`
- sinked：`已沉淀：${platform} ${contentId} 位置：${sink}`
- alert_violation：`违规警告：${platform} ${contentId} 原因：${reason} 负责人：${owner}`
- alert_publish_retry：`发布重试：${platform} ${contentId} 第 ${retry} 次，原因：${reason}`
- alert_system_error：`系统异常：${platform} ${contentId} 原因：${reason} 请关注`

## 使用方法
- 直接文本：`invoke feishu:notify:send --text="消息"`
- 模板渲染：`invoke feishu:notify:send --templateId=<ID> --vars=<JSON>`
- 推荐在流水线每个节点调用对应模板，并传入规范字段

## 环境变量
- `FEISHU_WEBHOOK_URL`：群机器人地址
- 可选扩展：不同群聊使用不同 Webhook，以运营/技术分群

## 运营落地建议
- 创建「内容生产通知群」，设置管理员与值班表
- 将失败/告警类消息用群规则高亮与@责任人
- 每日定时触发 `metrics_report` 汇总，形成看板节奏
