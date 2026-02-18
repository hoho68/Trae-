# 开发环境设置指南

## 前置要求

- **Node.js**：v20 或更高版本（推荐 v20.11 以上）
  - 使用 nvm 快速切换版本：
    ```bash
    nvm install 20
    nvm use 20
    ```
- **npm**：v10 或更高版本（通常随 Node.js 一起安装）
- **Git**：用于版本控制

## 快速开始

### 1. 克隆和安装依赖

```bash
# 进入项目目录
cd /e/Trae建设

# 安装所有依赖
npm install
```

### 2. 配置环境变量

复制并编辑 `.env` 文件，填入必要的 API 密钥：

```bash
# 查看示例配置
cat configs/.env.example

# 编辑 .env 文件并填入真实的 API Key
# 必需的配置：
# - DOUBAO_API_KEY (用于文本生成、图片分析)
# - VOLC_ACCESSKEY 和 VOLC_SECRETKEY (用于视频生成)

# 可选的配置（如果需要特定功能）：
# - WECHAT_APP_ID, WECHAT_APP_SECRET, WECHAT_TOKEN (微信集成)
# - FEISHU_APP_ID, FEISHU_APP_SECRET (飞书集成)
```

### 3. 构建项目

```bash
# 编译所有 TypeScript 包
npm run build

# 或者使用监听模式（开发时自动重编译）
npm run dev
```

### 4. 验证安装

```bash
# 列出所有可用的技能
npm run cli -- list

# 搜索特定技能
npm run cli -- search wechat

# 调用一个技能
npm run cli -- invoke content:rewrite:default --text="Hello world"
```

## 常用命令

```bash
# 构建项目
npm run build

# 清理构建输出
npm run clean

# 监听模式开发（自动编译）
npm run dev

# 运行 CLI 工具
npm run cli -- [command] [options]

# 启动 HTTP 服务器
npm start

# 代码检查（检查 TypeScript 错误）
npm run lint

# 运行测试
npm run test

# 生成 UI
npm run ui
```

## CLI 工具使用

### 列出所有技能

```bash
npm run cli -- list
```

输出格式：
```
<技能ID>  <技能名称>  <提供者类型>
platform:search:douyin Douyin Search remote
platform:extract:douyin Douyin Extract remote
...
```

### 搜索技能

```bash
npm run cli -- search <关键词>

# 示例
npm run cli -- search wechat
npm run cli -- search rewrite
```

### 调用技能

```bash
npm run cli -- invoke <技能ID> [--key=value ...]

# 示例：搜索抖音
npm run cli -- invoke platform:search:douyin --q="AI"

# 示例：改写文本
npm run cli -- invoke content:rewrite:default --text="Hello world" --style="wechat"

# 示例：搜索微信
npm run cli -- invoke platform:search:wechat --q="区块链"

# 示例：发送飞书通知
npm run cli -- invoke feishu:notify:send --text="部署完成 ✅"
```

### 查看执行统计

```bash
npm run cli -- stats
```

### 同步注册表

```bash
npm run cli -- registry sync
```

## 服务器运行

启动 HTTP 服务器（默认监听 7788 端口，可通过 PORT 环境变量修改）：

```bash
npm start
```

服务器提供的端点：

- `GET /skills` - 列出所有技能
- `POST /invoke` - 调用技能
  ```json
  {
    "id": "platform:search:douyin",
    "params": { "q": "AI" }
  }
  ```
- `GET /wechat/callback` - 微信验证
- `POST /wechat/callback` - 微信消息处理
- `GET /wechat/admin` - 管理界面
- `GET /wechat/history` - 查看历史记录
- `GET /metrics` - 查看执行指标

## 项目结构

```
packages/
├── core/                 # 核心框架 (SkillRegistry, Orchestrator)
├── cli/                  # 命令行工具
├── server/               # HTTP 服务器
├── workflow/             # 工作流引擎
├── datastore/            # 数据存储接口
├── integrations/         # 集成模块
│   ├── feishu/          # 飞书集成
│   ├── wechat/          # 微信集成
│   ├── mcp-client/      # MCP 客户端
│   ├── harmony-hvigor/  # 鸿蒙集成
│   ├── node/            # Node.js 集成
│   ├── python/          # Python 集成
│   └── shell/           # Shell 集成
├── platforms/            # 平台特定技能
│   ├── douyin-search/   # 抖音搜索
│   ├── douyin-extract/  # 抖音提取
│   ├── douyin-publish/  # 抖音发布
│   ├── wechat-search/   # 微信搜索
│   ├── wechat-extract/  # 微信提取
│   └── wechat-publish/  # 微信发布
├── processing/           # 内容处理
│   └── rewrite/         # 内容改写
└── analytics/            # 分析模块
    └── metrics/         # 指标聚合

configs/
├── skills.config.json    # 技能配置
├── .env                  # 环境变量（本地）
├── .env.example          # 环境变量示例
├── wechat.rules.json     # 微信规则
└── wechat.events.json    # 微信事件
```

## 故障排除

### Node.js 版本错误

如果看到类似 "engine not compatible" 的错误：

```bash
# 检查当前 Node.js 版本
node --version

# 升级到 v20
nvm install 20
nvm use 20
npm install
```

### 依赖安装失败

```bash
# 清理缓存
npm cache clean --force

# 重新安装
rm -rf node_modules package-lock.json
npm install
```

### 构建失败

```bash
# 清理之前的构建
npm run clean

# 重新构建
npm run build

# 查看详细错误
npm run lint
```

### 找不到技能

```bash
# 确保项目已构建
npm run build

# 查看所有技能是否已注册
npm run cli -- list

# 查看错误日志
npm run cli -- list 2>&1 | head -50
```

## 环境变量详解

| 变量名 | 说明 | 必需 | 示例 |
|--------|------|------|------|
| `DOUBAO_API_KEY` | 豆宝 API 密钥 | ✓ | `548c72f7-...` |
| `DOUBAO_MODEL` | 豆宝文本模型 ID | ✓ | `ep-20260216...` |
| `DOUBAO_IMAGE_MODEL` | 豆宝图片模型 ID | ✗ | `ep-20260217...` |
| `DOUBAO_VIDEO_MODEL` | 豆宝视频模型 ID | ✗ | `ep-20260217...` |
| `VOLC_ACCESSKEY` | 火山引擎访问密钥 | ✓ | `AKLTM2Qx...` |
| `VOLC_SECRETKEY` | 火山引擎密钥 | ✓ | `NWIz...` |
| `WECHAT_APP_ID` | 微信应用 ID | ✗ | `wx...` |
| `WECHAT_APP_SECRET` | 微信应用密钥 | ✗ | `abc...` |
| `WECHAT_TOKEN` | 微信回调令牌 | ✗ | `token...` |
| `FEISHU_APP_ID` | 飞书应用 ID | ✗ | `cli_...` |
| `FEISHU_APP_SECRET` | 飞书应用密钥 | ✗ | `secret...` |
| `PORT` | 服务器端口 | ✗ | `3001` |

## 编辑器配置

### VS Code

推荐扩展：
- TypeScript Vue Plugin (Volar)
- ESLint
- Prettier

在 `.vscode/settings.json` 中：
```json
{
  "editor.formatOnSave": true,
  "[typescript]": {
    "editor.defaultFormatter": "esbenp.prettier-vscode"
  }
}
```

## 下一步

- 查看 [API.md](./API.md) 了解如何调用技能
- 查看 [docs/README.md](./docs/README.md) 了解项目结构
- 查看 [CONTRIBUTING.md](./CONTRIBUTING.md) 了解如何贡献
