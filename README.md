# Skills Platform 🚀

一个灵活、可扩展的技能框架，用于统一调用和管理多个平台（抖音、微信等）的内容操作，包括搜索、提取、发布和改写。

## ✨ 特点

- **插件化架构** - 基于技能（Skill）的模块化设计，轻松扩展新功能
- **多平台支持** - 开箱即用支持抖音、微信、飞书等主流平台
- **灵活的技能调用** - 支持 CLI 命令行和 HTTP API 两种方式
- **智能内容处理** - 支持内容改写、提取、搜索、发布等多个环节
- **集成与自动化** - 与飞书、MCP、Shell、Python 等多个系统集成
- **完整的工作流** - 支持搜索→提取→改写→发布的完整流程

## 🚀 快速开始

### 1. 环境要求

- **Node.js** v20 或更高版本
- **npm** v10 或更高版本
- 现代操作系统（Windows、macOS、Linux）

### 2. 安装和配置

```bash
# 克隆或进入项目目录
cd /e/Trae建设

# 安装依赖
npm install

# 配置环境变量
# 复制 .env 示例并填入 API 密钥
cp configs/.env.example .env
# 编辑 .env 文件，填入必需的 API Key

# 构建项目
npm run build

# 验证安装
npm run cli -- list
```

### 3. 基础使用

```bash
# 列出所有可用技能
npm run cli -- list

# 搜索微信文章
npm run cli -- invoke platform:search:wechat --q="区块链"

# 改写文本
npm run cli -- invoke content:rewrite:default --text="Hello world"

# 启动 HTTP 服务器
npm start
```

## 📚 文档导览

| 文档 | 说明 |
|------|------|
| **[SETUP.md](./SETUP.md)** | 📖 详细的开发环境设置指南 |
| **[API.md](./API.md)** | 🔌 完整的 API 接口文档和使用示例 |
| **[DEPLOYMENT.md](./DEPLOYMENT.md)** | 🚀 部署指南（Docker、PM2、Nginx 等） |
| **[SECURITY.md](./SECURITY.md)** | 🔐 安全问题、已知漏洞和最佳实践 |
| **[CONTRIBUTING.md](./CONTRIBUTING.md)** | 🤝 贡献指南和开发规范 |
| **[docs/README.md](./docs/README.md)** | 📋 项目结构和简明指南 |

## 🎯 核心概念

### 技能（Skill）

技能是平台的核心单位，代表一个可调用的功能。每个技能有：

- **ID** - 唯一标识符（如 `platform:search:douyin`）
- **名称** - 人类可读的名称
- **参数** - 输入参数
- **返回值** - 输出结果
- **提供者** - 执行环境（本地或远程）

### 技能类型

| 类型 | 示例 | 说明 |
|-----|------|------|
| **搜索** | `platform:search:*` | 在平台中搜索内容 |
| **提取** | `platform:extract:*` | 从 URL 提取页面内容 |
| **发布** | `platform:publish:*` | 发送内容到平台 |
| **处理** | `content:rewrite:*` | 内容改写和优化 |
| **集成** | `feishu:*` | 与其他服务集成 |
| **分析** | `analytics:*` | 数据统计和聚合 |

## 📋 可用技能列表

```
平台技能：
  ✓ platform:search:douyin      - 抖音搜索
  ✓ platform:extract:douyin     - 抖音内容提取
  ✓ platform:publish:douyin     - 抖音发布
  ✓ platform:search:wechat      - 微信搜索
  ✓ platform:extract:wechat     - 微信内容提取
  ✓ platform:publish:wechat     - 微信发布

处理技能：
  ✓ content:rewrite:default     - 文本改写

分析技能：
  ✓ analytics:metrics:aggregate - 指标聚合

集成技能：
  ✓ feishu:bitable:write        - 飞书多维表格写入
  ✓ feishu:drive:upload         - 飞书文件上传
  ✓ feishu:notify:send          - 飞书消息通知
```

## 🔧 常用命令

```bash
# 开发
npm run dev          # 监听模式编译
npm run build        # 构建项目
npm run lint         # 检查 TypeScript 错误
npm run cli -- <cmd> # 运行 CLI 工具

# 运行
npm start           # 启动 HTTP 服务器
npm run cli -- list # 列出技能

# 示例
npm run cli -- invoke platform:search:douyin --q="AI"
npm run cli -- invoke content:rewrite:default --text="Hello"
npm run cli -- invoke feishu:notify:send --text="消息"
```

更多命令详见 [SETUP.md](./SETUP.md)。

## 📂 项目结构

```
├── packages/              # 各个功能包（Monorepo）
│   ├── core/             # 核心框架
│   ├── cli/              # 命令行工具
│   ├── server/           # HTTP 服务器
│   ├── integrations/     # 集成模块
│   ├── platforms/        # 平台技能
│   ├── processing/       # 内容处理
│   └── analytics/        # 分析模块
├── configs/              # 配置文件
├── docs/                 # 项目文档
├── scripts/              # 辅助脚本
├── SETUP.md             # 开发环境设置
├── API.md               # API 文档
├── DEPLOYMENT.md        # 部署指南
├── SECURITY.md          # 安全指南
├── CONTRIBUTING.md      # 贡献指南
└── package.json         # 项目配置
```

详见 [docs/README.md](./docs/README.md)。

## 🌐 HTTP API

启动服务器后，可通过 HTTP 接口调用技能：

```bash
npm start
# 服务器监听 http://localhost:7788

# 示例：获取技能列表
curl http://localhost:7788/skills

# 示例：调用技能
curl -X POST http://localhost:7788/invoke \
  -H "Content-Type: application/json" \
  -d '{
    "id": "platform:search:douyin",
    "params": { "q": "AI" }
  }'
```

详见 [API.md](./API.md)。

## 🔐 安全与隐私

- ✅ 所有 API 密钥存储在 `.env` 文件中
- ✅ `.env` 已添加到 `.gitignore`
- ✅ 支持 WeChat 签名验证
- ⚠️ 查看 [SECURITY.md](./SECURITY.md) 了解已知问题和最佳实践

## 🚀 部署

支持多种部署方式：

- **Docker** - 容器化部署（推荐）
- **PM2** - Node.js 守护进程管理
- **Nginx** - 反向代理和负载均衡
- **原生** - 直接运行（仅限开发）

详见 [DEPLOYMENT.md](./DEPLOYMENT.md)。

## 🤝 贡献

欢迎提交 Pull Request 或 Issue！

贡献流程：
1. Fork 项目
2. 创建功能分支
3. 提交代码变更
4. 提交 Pull Request

详见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

## 📊 项目状态

- **版本**：0.0.1（早期开发）
- **许可证**：待定
- **Node.js**：≥ v20
- **npm**：≥ v10

## ❓ 常见问题

### Q：如何添加新的平台支持？

A：查看 [CONTRIBUTING.md](./CONTRIBUTING.md) 中的"添加新技能"部分。

### Q：如何在生产环境部署？

A：查看 [DEPLOYMENT.md](./DEPLOYMENT.md)。

### Q：如何处理 API 密钥？

A：在 `.env` 文件中配置，查看 `configs/.env.example` 获取说明。

### Q：项目安全吗？

A：查看 [SECURITY.md](./SECURITY.md) 了解已知问题和安全实践。

## 📞 获取帮助

- 📖 查看详细文档：[SETUP.md](./SETUP.md)
- 🔌 API 使用：[API.md](./API.md)
- 🚀 部署问题：[DEPLOYMENT.md](./DEPLOYMENT.md)
- 🔐 安全问题：[SECURITY.md](./SECURITY.md)
- 🤝 贡献/开发：[CONTRIBUTING.md](./CONTRIBUTING.md)

## 📝 更新日志

### v0.0.1 (当前)
- ✨ 初始发布
- 🎯 支持抖音、微信、飞书等平台
- 📚 完整文档和示例
- 🔧 CLI 和 HTTP API
- 🚀 Docker 部署支持

---

**开始使用**：[SETUP.md](./SETUP.md) → [API.md](./API.md) → [DEPLOYMENT.md](./DEPLOYMENT.md)

**获取帮助**：查看 [docs/](./docs/) 目录或相应的指南文档
