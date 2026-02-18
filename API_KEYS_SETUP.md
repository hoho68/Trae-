# API 密钥配置指南

本指南帮助你安全地获取和配置各个服务的 API 密钥。

## ⚠️ 安全提示

- **永远不要**在代码中硬编码 API 密钥
- **永远不要**将 .env 文件上传到 GitHub/GitLab
- **永远不要**将密钥分享给他人（包括 AI 助手）
- **定期轮换**你的 API 密钥
- 本地开发和生产环境使用**不同的密钥**

## 必需的密钥（关键功能）

### 1. 豆宝 API（Doubao）- 文本/图片/视频生成

这是项目的核心，用于生成 Prompt 和解析多媒体。

#### 获取步骤：

1. 访问 [火山引擎控制台](https://console.volcengine.com/)
2. 登录或注册账户
3. 进入 **API 密钥管理** → **AK/SK**
4. 创建或复制现有的 **Access Key** 和 **Secret Key**
5. 进入 **Model Garden** 或 **Ark** 模块
6. 创建文本模型端点（Endpoint）
7. 获取端点 ID（格式：`ep-xxx`）

#### 在 .env 中配置：

```bash
# 豆宝 API 基础配置
DOUBAO_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
DOUBAO_API_KEY=<你的API密钥>
DOUBAO_MODEL=ep-<你的文本模型ID>

# 可选：如果有视觉模型
DOUBAO_IMAGE_MODEL=ep-<你的图片模型ID>
DOUBAO_VIDEO_MODEL=ep-<你的视频模型ID>
```

**获取 API 密钥的步骤**：
```
火山引擎控制台 → IAM 身份管理 → 访问密钥 → 创建密钥
```

**获取模型 ID 的步骤**：
```
火山引擎控制台 → Model Garden/Ark → 创建推理点 → 复制端点 ID
```

**文档**：https://www.volcengine.com/docs/82379

---

### 2. 火山引擎访问密钥（Volcengine AK/SK）- 视频生成

用于即梦视频生成功能。

#### 获取步骤：

1. 访问 [火山引擎 IAM](https://console.volcengine.com/iam/keymanage/)
2. 点击 **创建新的访问密钥**
3. 选择密钥类型（通常选择"长期"）
4. 复制 **Access Key ID** 和 **Secret Access Key**

#### 在 .env 中配置：

```bash
VOLC_ACCESSKEY=AK<你的访问密钥ID>
VOLC_SECRETKEY=<你的密钥>
```

⚠️ **注意**：这与 DOUBAO_API_KEY 不同！这是火山引擎的全局 AK/SK。

**文档**：https://www.volcengine.com/docs/6349/1071880

---

## 可选的密钥（特定功能）

### 3. 微信集成

用于微信公众号的搜索、提取和发布。

#### 获取步骤：

1. 前往 [微信公众平台](https://mp.weixin.qq.com/)
2. 登录你的公众号
3. 进入 **设置与开发** → **基本设置**
4. 找到 **AppID** 和 **AppSecret**
5. 在 **IP 白名单**中添加你的服务器 IP

#### 在 .env 中配置：

```bash
WECHAT_APP_ID=wx<你的AppID>
WECHAT_APP_SECRET=<你的AppSecret>
WECHAT_TOKEN=<自定义回调令牌>
```

**回调 URL 配置**：
```
URL: https://your-domain.com/wechat/callback
Token: 与 WECHAT_TOKEN 一致
加密方式: 兼容模式或安全模式
```

**文档**：https://developers.weixin.qq.com/doc/offiaccount/Getting_Started/Overview.html

---

### 4. 飞书集成

用于飞书通知、多维表格和文件上传。

#### 获取步骤：

1. 前往 [飞书开发者平台](https://open.feishu.cn/)
2. 创建新的应用（或使用现有应用）
3. 进入 **应用凭证** 页面
4. 复制 **App ID** 和 **App Secret**
5. 在**权限管理**中授予必需的权限：
   - `bitable:app:readonly` - 多维表格读权限
   - `drive:file` - Drive 文件权限
   - `message` - 消息权限

#### 获取 Webhook 地址：

1. 进入飞书群 → 开机器人
2. 复制 **Webhook 地址**

#### 在 .env 中配置：

```bash
# 应用凭证
FEISHU_APP_ID=cli_<你的AppID>
FEISHU_APP_SECRET=<你的AppSecret>

# 多维表格配置
FEISHU_BITABLE_APP_TOKEN=<多维表格AppToken>
FEISHU_BITABLE_TABLE_ID=<表格ID>

# Drive 配置
FEISHU_DRIVE_FOLDER_TOKEN=<文件夹Token>

# 机器人 Webhook
FEISHU_BOT_WEBHOOK=https://open.feishu.cn/open-apis/bot/v2/hook/...
ENABLE_FEISHU_NOTIFY=true
```

**获取多维表格信息**：
```
打开多维表格 → URL 中查看 AppToken 和 TableId
或通过 API 获取：https://open.feishu.cn/document/...
```

**文档**：https://open.feishu.cn/document/

---

### 5. 其他 AI 模型（可选）

如果需要备用的 AI 模型。

#### OpenAI (GPT-4o)

```bash
OPENAI_API_KEY=sk-<你的密钥>
OPENAI_BASE_URL=https://api.openai.com/v1
```

获取地址：https://platform.openai.com/api-keys

#### DeepSeek

```bash
DEEPSEEK_API_KEY=<你的密钥>
DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
```

获取地址：https://platform.deepseek.com/

#### Anthropic (Claude)

```bash
ANTHROPIC_API_KEY=sk-ant-<你的密钥>
```

获取地址：https://console.anthropic.com/

---

## 完整的 .env 模板

根据你拥有的服务，填入相应的密钥：

```bash
# ========== 必需（核心功能）==========

# Doubao API（文本和多媒体生成）
DOUBAO_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
DOUBAO_API_KEY=<你的API密钥>
DOUBAO_MODEL=ep-<文本模型ID>
DOUBAO_IMAGE_MODEL=ep-<图片模型ID>（可选）
DOUBAO_VIDEO_MODEL=ep-<视频模型ID>（可选）

# Volcengine Access Key（视频生成）
VOLC_ACCESSKEY=AK<你的Access Key>
VOLC_SECRETKEY=<你的Secret Key>

# ========== 可选（特定功能）==========

# 微信配置
WECHAT_APP_ID=wx<你的AppID>
WECHAT_APP_SECRET=<你的AppSecret>
WECHAT_TOKEN=<你的回调令牌>
WECHAT_SEARCH_AUTO_EXTRACT=true
WECHAT_STORE_FILE=（可选的存储文件路径）

# 飞书配置
FEISHU_APP_ID=cli_<你的AppID>
FEISHU_APP_SECRET=<你的AppSecret>
FEISHU_BITABLE_APP_TOKEN=<多维表格AppToken>
FEISHU_BITABLE_TABLE_ID=<表格ID>
FEISHU_DRIVE_FOLDER_TOKEN=<Drive文件夹Token>
FEISHU_BOT_WEBHOOK=https://open.feishu.cn/open-apis/bot/v2/hook/...
ENABLE_FEISHU_NOTIFY=false
FEISHU_NOTIFY_BOT_WEBHOOK=<通知机器人Webhook>

# OpenAI（备用）
OPENAI_API_KEY=sk-<你的密钥>
OPENAI_BASE_URL=https://api.openai.com/v1

# DeepSeek（备用）
DEEPSEEK_API_KEY=<你的密钥>
DEEPSEEK_BASE_URL=https://api.deepseek.com/v1

# Anthropic（备用）
ANTHROPIC_API_KEY=sk-ant-<你的密钥>

# ========== 服务器配置 ==========
PORT=7788
NODE_ENV=development
```

---

## 配置步骤

### 1. 编辑 .env 文件

```bash
cd /e/Trae建设
nano .env  # 或使用你喜欢的编辑器
```

### 2. 复制模板

将上面的模板复制到 .env 文件。

### 3. 填入密钥

根据你拥有的服务，填入相应的密钥：

```bash
# 示例格式（需要替换为你自己的密钥）
DOUBAO_API_KEY=your_api_key_here
DOUBAO_MODEL=your_model_endpoint_here
VOLC_ACCESSKEY=your_volcengine_access_key
VOLC_SECRETKEY=your_volcengine_secret_key
```

### 4. 验证配置

```bash
npm run build
npm run cli -- list  # 应该显示所有可用技能
npm run cli -- invoke content:rewrite:default --text="test"  # 本地技能应该工作
```

### 5. 提交到 Git（安全）

```bash
git add .env.example  # 提交示例（不提交 .env）
git commit -m "docs: update API key configuration guide"
```

---

## 常见问题

### Q：我没有所有的 API 密钥怎么办？

A：没关系！只配置你拥有的服务。未配置的功能会返回错误，但不影响其他功能。

示例 - 仅配置豆宝和火山引擎：
```bash
DOUBAO_API_KEY=...
DOUBAO_MODEL=...
VOLC_ACCESSKEY=...
VOLC_SECRETKEY=...

# 其他留空，不会影响项目运行
```

### Q：如何测试 API 密钥是否正确？

A：
```bash
# 本地技能（不需要密钥）
npm run cli -- invoke content:rewrite:default --text="test"

# 远程技能（需要密钥）
npm run cli -- invoke platform:search:douyin --q="AI"
```

### Q：密钥过期了怎么办？

A：
1. 在对应的服务平台重新生成密钥
2. 更新 .env 文件
3. 重启服务：`npm start`

### Q：生产环境如何管理密钥？

A：不要使用 .env 文件，改用：
- **Docker Secrets**（如果使用 Docker）
- **环境变量**（CI/CD 系统中配置）
- **密钥管理服务**（AWS Secrets Manager、HashiCorp Vault 等）

示例 - Docker 运行：
```bash
docker run -d \
  -e DOUBAO_API_KEY="$DOUBAO_API_KEY" \
  -e DOUBAO_MODEL="$DOUBAO_MODEL" \
  ...
  skills-platform:latest
```

### Q：如何防止误提交 API 密钥？

A：.env 已经在 .gitignore 中。额外的安全措施：
```bash
# 设置 git hook 防止提交 .env
echo "*.env" >> .git/info/exclude

# 或使用 pre-commit 框架
pip install pre-commit
# 在 .pre-commit-config.yaml 中配置
```

---

## 检查清单

在开始使用前，确认以下项目：

- [ ] 已创建 .env 文件
- [ ] 已从 .env.example 复制配置模板
- [ ] 已填入至少 DOUBAO 的必需密钥
- [ ] 已运行 `npm run cli -- list` 验证
- [ ] 已尝试调用至少一个技能
- [ ] .env 文件已添加到 .gitignore（应该已经包含）
- [ ] 未在版本控制中提交 .env 文件

---

## 支持和文档链接

- [火山引擎文档](https://www.volcengine.com/docs)
- [微信公众平台开发文档](https://developers.weixin.qq.com/doc/offiaccount/)
- [飞书开发者文档](https://open.feishu.cn/document/)
- [项目 API 文档](./API.md)
- [项目部署指南](./DEPLOYMENT.md)

---

## 立即开始

1. 获取 Doubao 的 API 密钥（最少需要这个）
2. 编辑 .env 文件填入密钥
3. 运行 `npm run build && npm run cli -- list`
4. 尝试调用技能：`npm run cli -- invoke content:rewrite:default --text="test"`

需要帮助？查看 [SETUP.md](./SETUP.md) 或 [API.md](./API.md)。
