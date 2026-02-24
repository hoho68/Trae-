# Doubao API 配置和技能测试指南

## 📋 环境配置

### 1. Doubao API 配置

编辑 `configs/.env` 文件，确保以下配置已正确设置：

```bash
# Doubao API (火山引擎 Ark)
DOUBAO_API_KEY=你的_API_KEY
DOUBAO_MODEL=你的_Endpoint_ID
DOUBAO_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
```

#### 获取 API Key 和 Endpoint ID:

1. 访问 [火山引擎控制台](https://console.volcengine.com/ark/region:ark+cn-beijing/model)
2. 创建或使用现有的 API Key
3. 创建一个模型端点（Endpoint），获取其 ID
4. 将这些值填入 `.env` 文件

### 2. 其他可选配置

```bash
# 飞书集成
FEISHU_APP_ID=你的_应用ID
FEISHU_APP_SECRET=你的_应用密钥

# 火山引擎视觉和视频模型
DOUBAO_IMAGE_MODEL=你的_视觉模型ID
DOUBAO_VIDEO_MODEL=你的_视频模型ID
```

---

## 🧪 技能测试

### 本地技能（无需 API）

这些技能可以直接使用，不需要外部 API：

#### 1. CSV/JSON 转换
```bash
npm run cli -- invoke data:convert:csv-json \
  --csv="name,age
张三,28
李四,32"
```

#### 2. 数据验证
```bash
npm run cli -- invoke data:validate:default \
  --data='{"name":"test","age":25}' \
  --schema='{"type":"object","properties":{"name":{"type":"string"},"age":{"type":"number"}}}'
```

#### 3. 数据聚合
```bash
npm run cli -- invoke data:aggregate:default \
  --data='[{"sales":100},{"sales":200}]' \
  --field="sales" \
  --operations="sum,avg"
```

#### 4. 报告生成
```bash
npm run cli -- invoke data:report:generate \
  --data='[{"date":"2025-01-01","value":100}]' \
  --title="日报"
```

#### 5. Webhook 触发
```bash
npm run cli -- invoke notify:webhook:trigger \
  --url="https://example.com/hook" \
  --method="POST" \
  --payload='{"message":"hello"}'
```

---

### Doubao API 技能（需要 API Key）

#### 1. 文本摘要
```bash
npm run cli -- invoke content:summarize:default \
  --content="长文本内容..."
```

#### 2. 关键词提取
```bash
npm run cli -- invoke content:keyword:extract \
  --text="文本内容..."
```

#### 3. 情感分析
```bash
npm run cli -- invoke content:sentiment:analyze \
  --text="感情文本..."
```

#### 4. 文本分类
```bash
npm run cli -- invoke content:classify:default \
  --text="要分类的文本..."
```

#### 5. 标题生成
```bash
npm run cli -- invoke content:title:generate \
  --topic="主题..."
```

#### 6. 描述生成
```bash
npm run cli -- invoke content:description:generate \
  --subject="产品信息..."
```

#### 7. SEO 优化
```bash
npm run cli -- invoke content:seo:optimize \
  --content="网页内容..."
```

#### 8. 广告文案
```bash
npm run cli -- invoke content:copywriting:generate \
  --product="产品描述..."
```

---

## 📊 技能列表

### A 类 - 文本处理（Doubao AI）
- `content:summarize:default` - 文本摘要
- `content:keyword:extract` - 关键词提取
- `content:sentiment:analyze` - 情感分析
- `content:classify:default` - 文本分类

### B 类 - 数据处理（本地）
- `data:convert:csv-json` - CSV/JSON 转换
- `data:validate:default` - 数据验证
- `data:aggregate:default` - 数据聚合
- `data:report:generate` - 报告生成

### C 类 - 内容生成（Doubao AI）
- `content:title:generate` - 标题生成
- `content:description:generate` - 描述生成
- `content:seo:optimize` - SEO 优化
- `content:copywriting:generate` - 广告文案

### D 类 - 集成（本地）
- `notify:webhook:trigger` - Webhook 触发

### 原有技能
- 平台技能：Douyin/微信 搜索、提取、发布
- 分析功能：指标统计
- 飞书集成：多维表格、文件上传、机器人通知

---

## 🔍 故障排除

### 问题：API Key 无效
**解决方案**：
1. 检查 `configs/.env` 中的 `DOUBAO_API_KEY` 值
2. 确认 API Key 未过期
3. 确认 Endpoint ID 正确

### 问题：技能加载失败
**解决方案**：
1. 运行 `npm run build` 确保编译成功
2. 检查 `npm run cli -- list` 是否显示技能
3. 查看错误日志获取详细信息

### 问题：参数解析错误
**解决方案**：
1. 确保 JSON 参数正确转义
2. 使用引号包围复杂参数
3. 查看技能的 invoke 方法了解参数要求

---

## ✅ 快速验证

运行以下命令快速验证环境：

```bash
# 列出所有可用技能
npm run cli -- list

# 搜索特定技能
npm run cli -- search "title"

# 测试本地技能
npm run cli -- invoke data:convert:csv-json --csv="a,b\n1,2"

# 查看统计信息
npm run cli -- stats
```

---

## 📝 注意事项

1. **API 调用成本**：使用 Doubao API 技能会产生成本，建议在生产环境前充分测试
2. **速率限制**：API 可能有速率限制，建议在请求之间添加延迟
3. **超时设置**：长文本处理可能需要更长的超时时间
4. **错误处理**：网络错误时技能会返回 `ok: false`，建议在应用中实现重试逻辑

---

## 🚀 下一步

- 集成到应用中使用这些技能
- 创建工作流组合多个技能
- 自定义技能以满足特定需求
