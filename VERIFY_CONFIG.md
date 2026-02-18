# ✅ 配置验证检查清单

现在配置已完成，让我们验证一切是否正常工作！

按照下面的步骤一个一个测试。

---

## 第 1 步：环境检查

### 1.1 检查文件是否保存

```bash
# 确保 .env 文件已保存
cat .env | head -20

# 应该能看到你填入的值（不是空的）
DOUBAO_API_KEY=<你的值>
DOUBAO_MODEL=ep-xxx
...
```

### 1.2 检查没有语法错误

```bash
# 检查 .env 格式是否正确
# 规则：KEY=VALUE（无空格，无引号）

# ✅ 正确格式：
DOUBAO_API_KEY=548c72f7-1373-4e01-934b-905c28d8e6e2
DOUBAO_MODEL=ep-20260216161753-nqf7n

# ❌ 错误格式：
DOUBAO_API_KEY = "548c72f7..."  # 有空格、有引号
DOUBAO_MODEL='ep-xxx'            # 有引号
```

---

## 第 2 步：构建验证

### 2.1 清理构建

```bash
npm run clean
```

输出应该是：清理 dist 目录

### 2.2 重新构建

```bash
npm run build
```

**成功标志**：看到 `tsc -b` 执行完毕，没有错误信息

**如果出错**：
```bash
# 查看详细错误
npm run lint
```

---

## 第 3 步：CLI 验证（按顺序测试）

### 测试 3.1：列出所有技能

```bash
npm run cli -- list
```

**应该看到**（11 个技能）：
```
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

✅ **如果看到所有 11 个技能** → 继续第 4 步

❌ **如果看不全或出错** → 检查 .env 文件是否保存

---

### 测试 3.2：本地技能（无需密钥）

```bash
npm run cli -- invoke content:rewrite:default --text="Hello world" --style="wechat"
```

**应该返回**：
```json
{"ok":true,"data":{"text":"...改写结果..."}}
```

✅ **如果返回 ok:true** → 本地技能正常，继续第 4 步

❌ **如果返回 ok:false** → 检查改写技能的依赖

---

## 第 4 步：豆宝 API 验证（需要密钥）

### 测试 4.1：搜索功能

```bash
npm run cli -- invoke platform:search:douyin --q="AI" --limit=3
```

**成功标志**：返回搜索结果，格式如下：
```json
{
  "ok": true,
  "data": {
    "items": [
      {
        "id": "dy_...",
        "platform": "douyin",
        "url": "https://www.douyin.com/video/...",
        "topic": "AI"
      }
    ]
  }
}
```

**可能的错误和解决方案**：

| 错误 | 原因 | 解决方案 |
|------|------|---------|
| `{"ok":false,"error":"..."}` | API 密钥错误 | 检查 DOUBAO_API_KEY 是否正确 |
| `Model endpoint not found` | 模型 ID 错误 | 检查 DOUBAO_MODEL 是否正确 |
| `Unauthorized` | API 密钥无效 | 重新生成火山引擎密钥 |
| 超时 | 网络问题 | 检查网络连接 |

✅ **如果收到搜索结果** → 豆宝配置正确，继续第 5 步

❌ **如果出错** → 根据上表检查问题

---

## 第 5 步：飞书集成验证

### 测试 5.1：发送通知

```bash
npm run cli -- invoke feishu:notify:send --text="配置验证测试 ✅"
```

**成功标志**：
- 你的飞书群收到一条消息："配置验证测试 ✅"
- CLI 返回：`{"ok":true,"data":{...}}`

**可能的错误**：

| 错误 | 原因 | 解决方案 |
|------|------|---------|
| `webhook not found` | Webhook 地址错误 | 检查 FEISHU_BOT_WEBHOOK |
| `Permission denied` | 机器人没有权限 | 确保机器人已添加到群 |
| 消息没出现 | 通知未启用 | 检查 ENABLE_FEISHU_NOTIFY=true |

✅ **如果收到飞书通知** → 通知配置正确，继续第 6 步

❌ **如果失败** → 根据上表检查

---

### 测试 5.2：多维表格写入

```bash
npm run cli -- invoke feishu:bitable:write \
  --record='{"title":"测试记录","status":"验证中","source":"配置检查"}'
```

**成功标志**：
- 数据出现在你的飞书多维表格中
- CLI 返回：`{"ok":true,"data":{...}}`

**可能的错误**：

| 错误 | 原因 | 解决方案 |
|------|------|---------|
| `Table not found` | 表格 ID 错误 | 检查 FEISHU_BITABLE_TABLE_ID |
| `Permission denied` | 权限不足 | 检查应用权限配置 |
| `Field validation failed` | 字段不匹配 | 检查表格的字段名 |

✅ **如果数据写入成功** → 多维表格配置正确，继续第 7 步

❌ **如果失败** → 根据上表检查

---

### 测试 5.3：文件上传

```bash
npm run cli -- invoke feishu:drive:upload \
  --file="README.md" \
  --name="测试上传.md"
```

**成功标志**：
- 文件出现在飞书多维表格的附件区
- CLI 返回：`{"ok":true,"data":{...}}`

✅ **如果文件上传成功** → 飞书配置完全正确！

---

## 第 6 步：HTTP 服务器验证

### 6.1 启动服务器

```bash
npm start
```

**应该看到**（大约 1-2 秒）：
```
服务器已启动，监听端口 7788
```

### 6.2 在另一个终端测试 API

```bash
# 获取技能列表
curl http://localhost:7788/skills

# 应该返回 JSON 数组，包含所有 11 个技能
```

### 6.3 测试调用技能 API

```bash
curl -X POST http://localhost:7788/invoke \
  -H "Content-Type: application/json" \
  -d '{
    "id": "content:rewrite:default",
    "params": {"text": "test", "style": "wechat"}
  }'
```

**应该返回**：
```json
{"ok":true,"data":{...}}
```

✅ **如果服务器正常工作** → 所有配置都验证完成！

---

## 第 7 步：完整工作流测试（可选）

如果上面所有测试都通过了，试试完整的工作流：

```bash
#!/bin/bash
# 搜索 → 改写 → 通知 的完整流程

echo "1️⃣  搜索内容..."
npm run cli -- invoke platform:search:douyin --q="AI" --limit=1

echo ""
echo "2️⃣  改写文本..."
npm run cli -- invoke content:rewrite:default --text="人工智能改变世界" --style="douyin"

echo ""
echo "3️⃣  发送通知..."
npm run cli -- invoke feishu:notify:send --text="完整工作流测试成功！ 🎉"

echo ""
echo "4️⃣  写入表格..."
npm run cli -- invoke feishu:bitable:write \
  --record='{"title":"工作流测试","status":"成功","timestamp":"'$(date)'"}'

echo ""
echo "✅ 完整工作流测试完成！"
```

---

## 🎯 最终检查清单

完成以上所有步骤后，勾选以下项目：

- [ ] npm run build 成功
- [ ] npm run cli -- list 显示 11 个技能
- [ ] content:rewrite:default 能正常工作
- [ ] platform:search:douyin 能返回搜索结果
- [ ] feishu:notify:send 能发送群通知
- [ ] feishu:bitable:write 能写入表格
- [ ] feishu:drive:upload 能上传文件
- [ ] npm start 能启动 HTTP 服务器
- [ ] HTTP API 能正常调用技能

**全部 ✅ → 配置完全成功！**

---

## 📊 配置总结

| 功能 | 状态 | 验证命令 |
|------|------|---------|
| 构建系统 | ✅ | `npm run build` |
| CLI 工具 | ✅ | `npm run cli -- list` |
| 本地技能 | ✅ | `npm run cli -- invoke content:rewrite:default --text="test"` |
| 豆宝 API | ✅ | `npm run cli -- invoke platform:search:douyin --q="test"` |
| 飞书通知 | ✅ | `npm run cli -- invoke feishu:notify:send --text="test"` |
| 飞书多维表格 | ✅ | `npm run cli -- invoke feishu:bitable:write --record='{...}'` |
| 飞书文件上传 | ✅ | `npm run cli -- invoke feishu:drive:upload --file="README.md" --name="test.md"` |
| HTTP 服务 | ✅ | `npm start` |

---

## ❓ 遇到问题？

如果某个测试失败，告诉我：

1. **哪个测试失败了？**（例如：搜索、通知、表格）
2. **返回的错误是什么？**（复制粘贴错误信息）
3. **.env 中的相关配置**（不要粘贴真实密钥，只说格式是否正确）

我会帮你逐步排查问题。

---

## 🚀 下一步

配置和验证完成后，你可以：

1. **启动服务器**：`npm start`
2. **查看 API 文档**：[API.md](./API.md)
3. **部署到生产**：[DEPLOYMENT.md](./DEPLOYMENT.md)
4. **贡献代码**：[CONTRIBUTING.md](./CONTRIBUTING.md)

---

现在就开始验证吧！从第 1 步开始，告诉我每一步的结果。👍
