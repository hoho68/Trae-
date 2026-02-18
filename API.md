# API 文档

## 概述

Skills Platform 提供两种使用技能的方式：

1. **CLI 命令行工具** - 用于本地开发和脚本
2. **HTTP API** - 用于服务集成和远程调用

## CLI 接口

### 通用语法

```bash
npm run cli -- <command> [options]
```

### list 命令 - 列出所有技能

列出所有已注册的技能。

```bash
npm run cli -- list
```

**输出格式**：
```
<技能ID>  <技能名称>  <提供者类型>
```

**示例**：
```bash
$ npm run cli -- list

platform:search:douyin Douyin Search remote
platform:extract:douyin Douyin Extract remote
platform:publish:douyin Douyin Publish remote
platform:search:wechat Wechat Search remote
platform:extract:wechat Wechat Extract remote
platform:publish:wechat Wechat Publish remote
content:rewrite:default Content Rewrite local
analytics:metrics:aggregate Metrics Aggregate local
feishu:bitable:write Feishu Bitable Write remote
feishu:drive:upload Feishu Drive Upload remote
feishu:notify:send Feishu Notify Send remote
```

---

### search 命令 - 搜索技能

根据关键词搜索技能（支持模糊匹配）。

```bash
npm run cli -- search <keyword>
```

**参数**：
- `<keyword>` (必需) - 搜索关键词

**示例**：
```bash
npm run cli -- search wechat
npm run cli -- search rewrite
npm run cli -- search douyin
```

**输出**：匹配的技能列表

---

### invoke 命令 - 调用技能

调用指定的技能并传递参数。

```bash
npm run cli -- invoke <skillId> [--key=value ...]
```

**参数**：
- `<skillId>` (必需) - 技能 ID（可通过 list 或 search 获取）
- `--key=value` (可选) - 技能参数，可指定多个

**返回值**：
```json
{
  "ok": true,
  "data": { ... },
  "error": null
}
```

或者错误时：
```json
{
  "ok": false,
  "error": "error message"
}
```

---

## 技能详解

### 搜索类技能

#### platform:search:douyin - 抖音搜索

在抖音平台搜索内容。

**参数**：
- `q` (必需) - 搜索关键词
- `limit` (可选，默认 10) - 返回结果数量

**示例**：
```bash
npm run cli -- invoke platform:search:douyin --q="AI趋势" --limit=5
```

**返回值**：
```json
{
  "ok": true,
  "data": {
    "items": [
      {
        "id": "dy_17713...",
        "platform": "douyin",
        "url": "https://www.douyin.com/video/...",
        "topic": "AI趋势"
      }
    ]
  }
}
```

---

#### platform:search:wechat - 微信搜索

在微信平台搜索内容。

**参数**：
- `q` (必需) - 搜索关键词
- `limit` (可选，默认 10) - 返回结果数量
- `source` (可选) - 数据源（"real" 为实时，"api" 为缓存）

**示例**：
```bash
npm run cli -- invoke platform:search:wechat --q="区块链" --limit=3
```

**返回值**：
```json
{
  "ok": true,
  "data": {
    "items": [
      {
        "id": "wx_123_0",
        "platform": "wechat",
        "url": "https://mp.weixin.qq.com/s/...",
        "title": "区块链最新动态"
      }
    ]
  }
}
```

---

### 提取类技能

#### platform:extract:douyin - 抖音内容提取

从抖音视频链接提取文本内容。

**参数**：
- `url` (必需) - 抖音视频链接
- `options` (可选) - 提取选项

**示例**：
```bash
npm run cli -- invoke platform:extract:douyin --url="https://www.douyin.com/video/..."
```

**返回值**：
```json
{
  "ok": true,
  "data": {
    "title": "视频标题",
    "text": "视频描述...",
    "sourceUrl": "https://..."
  }
}
```

---

#### platform:extract:wechat - 微信内容提取

从微信文章链接提取文本内容。

**参数**：
- `url` (必需) - 微信文章链接

**示例**：
```bash
npm run cli -- invoke platform:extract:wechat --url="https://mp.weixin.qq.com/s/..."
```

**返回值**：
```json
{
  "ok": true,
  "data": {
    "title": "文章标题",
    "text": "文章内容...",
    "sourceUrl": "https://..."
  }
}
```

---

### 发布类技能

#### platform:publish:douyin - 抖音发布

发送内容到抖音（通常是入队待发布）。

**参数**：
- `article` (必需) - 文章对象，包含：
  - `title` - 标题
  - `text` - 内容

**示例**：
```bash
npm run cli -- invoke platform:publish:douyin --article='{"title":"新文章","text":"内容..."}'
```

**返回值**：
```json
{
  "ok": true,
  "data": {
    "status": "queued",
    "id": "task_..."
  }
}
```

---

#### platform:publish:wechat - 微信发布

发送内容到微信公众号（通常是入队待发布）。

**参数**：
- `article` (必需) - 文章对象，包含：
  - `title` - 标题
  - `text` - 内容

**示例**：
```bash
npm run cli -- invoke platform:publish:wechat --article='{"title":"微信文章","text":"正文..."}'
```

**返回值**：
```json
{
  "ok": true,
  "data": {
    "status": "queued"
  }
}
```

---

### 处理类技能

#### content:rewrite:default - 内容改写

对文本进行改写（改变风格、优化表达等）。

**参数**：
- `text` (必需) - 待改写的文本
- `style` (可选，默认 "neutral") - 改写风格
  - `neutral` - 中立风格
  - `wechat` - 微信公众号风格
  - `douyin` - 抖音评论风格
  - `professional` - 专业学术风格

**示例**：
```bash
npm run cli -- invoke content:rewrite:default --text="Hello world" --style="wechat"
```

**返回值**：
```json
{
  "ok": true,
  "data": {
    "text": "neutral:Hello world"
  }
}
```

---

### 集成类技能

#### feishu:notify:send - 飞书通知

发送消息到飞书机器人或应用。

**参数**：
- `text` (可选) - 纯文本消息
- `templateId` (可选) - 消息模板 ID
- `vars` (可选) - 模板变量对象

**示例**：
```bash
# 发送简单文本
npm run cli -- invoke feishu:notify:send --text="部署完成 ✅"

# 发送模板消息
npm run cli -- invoke feishu:notify:send \
  --templateId="deploy_success" \
  --vars='{"version":"1.0.0","duration":"5分钟"}'
```

**返回值**：
```json
{
  "ok": true,
  "data": {
    "messageId": "...",
    "timestamp": 1707...
  }
}
```

---

#### feishu:bitable:write - 飞书多维表格写入

写入数据到飞书多维表格。

**参数**：
- `record` (必需) - 记录对象，包含表字段
- `tableId` (可选) - 表格 ID（如果配置中未指定）

**示例**：
```bash
npm run cli -- invoke feishu:bitable:write \
  --record='{"title":"任务1","status":"完成","assignee":"张三"}'
```

**返回值**：
```json
{
  "ok": true,
  "data": {
    "recordId": "rec_...",
    "created": true
  }
}
```

---

#### feishu:drive:upload - 飞书云文档上传

上传文件到飞书 Drive。

**参数**：
- `file` (必需) - 文件路径或内容
- `name` (可选) - 文件名
- `folder` (可选) - 目标文件夹 Token

**示例**：
```bash
npm run cli -- invoke feishu:drive:upload \
  --file="/path/to/file.pdf" \
  --name="report.pdf"
```

**返回值**：
```json
{
  "ok": true,
  "data": {
    "fileToken": "...",
    "url": "https://..."
  }
}
```

---

### 分析类技能

#### analytics:metrics:aggregate - 指标聚合

获取技能执行的统计指标。

**参数**：
- `groupBy` (可选) - 分组字段（skillId、provider、status）

**示例**：
```bash
npm run cli -- invoke analytics:metrics:aggregate --groupBy="skillId"
```

**返回值**：
```json
{
  "ok": true,
  "data": {
    "total": 1250,
    "success": 1200,
    "failed": 50,
    "avgDuration": 245,
    "bySkill": { ... }
  }
}
```

---

## HTTP API

### 启动服务器

```bash
npm start

# 或自定义端口
PORT=8080 npm start
```

默认监听 `http://localhost:7788`

### GET /skills - 列出技能

```bash
curl http://localhost:7788/skills
```

**返回值**：
```json
[
  {
    "id": "platform:search:douyin",
    "name": "Douyin Search",
    "provider": "remote",
    "tags": ["douyin", "search"]
  },
  ...
]
```

---

### POST /invoke - 调用技能

```bash
curl -X POST http://localhost:7788/invoke \
  -H "Content-Type: application/json" \
  -d '{
    "id": "platform:search:douyin",
    "params": {
      "q": "AI"
    }
  }'
```

**请求体**：
```json
{
  "id": "string (必需) - 技能ID",
  "params": "object (可选) - 技能参数"
}
```

**响应**：
```json
{
  "ok": true,
  "data": { ... },
  "error": null
}
```

---

### GET /metrics - 查看指标

```bash
curl http://localhost:7788/metrics
```

**返回值**：
```json
{
  "total": 1000,
  "success": 950,
  "failed": 50,
  "avgDuration": 234,
  "skills": { ... }
}
```

---

### GET /wechat/callback - 微信回调验证

微信配置时的验证接口（自动处理）。

---

### POST /wechat/callback - 微信消息处理

接收并处理微信消息。

---

### GET /wechat/admin - 管理界面

访问微信消息管理后台（Web UI）。

```
http://localhost:7788/wechat/admin?q=&type=&user=
```

**查询参数**：
- `q` - 搜索关键词
- `type` - 消息类型过滤
- `user` - 用户过滤

---

### GET /wechat/history - 查看历史

```bash
curl 'http://localhost:7788/wechat/history?offset=0&limit=10'
```

**查询参数**：
- `offset` - 偏移量（默认 0）
- `limit` - 返回数量（默认 100）
- `q` - 搜索关键词
- `type` - 类型过滤

---

## 错误处理

所有 API 返回统一的错误格式：

```json
{
  "ok": false,
  "error": "error_code",
  "data": null
}
```

**常见错误码**：
- `invalid_params` - 参数错误
- `skill_not_found` - 技能不存在
- `timeout` - 执行超时
- `provider_error` - 提供者错误
- `invalid_signature` - 签名验证失败（WeChat）

---

## 完整示例

### 示例 1：搜索 → 提取 → 改写 → 发送

```bash
#!/bin/bash

# 1. 搜索微信文章
SEARCH_RESULT=$(npm run cli -- invoke platform:search:wechat --q="AI应用" --limit=1)
URL=$(echo $SEARCH_RESULT | jq '.data.items[0].url' -r)

# 2. 提取文章内容
EXTRACT_RESULT=$(npm run cli -- invoke platform:extract:wechat --url="$URL")
TEXT=$(echo $EXTRACT_RESULT | jq '.data.text' -r)

# 3. 改写文本
REWRITE_RESULT=$(npm run cli -- invoke content:rewrite:default --text="$TEXT" --style="douyin")
NEW_TEXT=$(echo $REWRITE_RESULT | jq '.data.text' -r)

# 4. 发送通知
npm run cli -- invoke feishu:notify:send --text="已完成处理：$NEW_TEXT"

# 5. 保存到飞书表格
npm run cli -- invoke feishu:bitable:write \
  --record="{\"source\":\"wechat\",\"url\":\"$URL\",\"status\":\"completed\"}"
```

### 示例 2：HTTP API 调用

```bash
# 调用搜索技能
curl -X POST http://localhost:7788/invoke \
  -H "Content-Type: application/json" \
  -d '{
    "id": "platform:search:douyin",
    "params": { "q": "区块链", "limit": 5 }
  }'

# 查看所有技能
curl http://localhost:7788/skills | jq '.'

# 查看执行指标
curl http://localhost:7788/metrics | jq '.data'
```

---

## 最佳实践

1. **错误处理** - 始终检查返回的 `ok` 字段
2. **超时** - 对长时间运行的操作设置超时（默认 5 分钟）
3. **参数验证** - 在调用前验证必需参数
4. **日志记录** - 记录所有技能调用用于审计
5. **缓存** - 对重复搜索结果进行缓存
6. **速率限制** - 实施速率限制以保护上游 API

---

## 下一步

- 查看 [SETUP.md](./SETUP.md) 了解开发环境配置
- 查看 [docs/README.md](./docs/README.md) 了解项目结构
