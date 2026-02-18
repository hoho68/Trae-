# 安全问题与已知漏洞

## 2 个 Moderate 级别的 npm 安全漏洞

### 1. LangSmith SSRF 漏洞 (CVE)

**详情**：
- 漏洞：Server-Side Request Forgery via Tracing Header Injection
- 来源：langsmith 0.3.41 - 0.4.5
- 依赖链：stagehand → @langchain/core → langsmith
- 严重性：Moderate (CVSS 5.8)
- 链接：https://github.com/advisories/GHSA-v34v-rq6j-cj6p

**影响**：
- 理论上，恶意方可以通过注入追踪头信息来诱导系统发送请求到非预期的目标
- 在这个项目中的实际风险有限，因为：
  - stagehand 主要用于受信任的网页提取
  - 用户输入不直接用于构造追踪头信息
  - 系统通常运行在受控环境中

**缓解措施**：
1. 限制 stagehand 访问的网站范围
2. 实施网络出站防火墙规则
3. 使用私有网络处理敏感内容
4. 定期监控异常的网络请求
5. 升级依赖（等待上游修复）

**计划修复**：
当 stagehand 或 @langchain/core 发布包含补丁的新版本时，运行：
```bash
npm update
npm audit fix
```

---

## 环境兼容性问题

### Node.js 版本需求

**当前状态**：
- 已安装：Node.js v18.20.1
- 建议：Node.js v20+

**受影响的包**：
- `@google/genai@1.41.0` - 要求 Node.js >=20.0.0
- `@vercel/oidc@3.1.0` - 要求 Node.js >= 20
- `p-retry@7.1.1` - 要求 Node.js >=20

**解决方案**：
```bash
# 使用 nvm 升级 Node.js
nvm install 20
nvm use 20
npm install
npm run build
```

---

## 依赖版本冲突

### Zod 版本不匹配

**现象**：
```
npm WARN peerOptional zod@"^3.23.8" from openai@4.87.1
npm WARN Found: zod@4.3.6
```

**影响**：最小。npm 已自动处理兼容性。

**解决方案**：目前不需要操作。当 stagehand 升级其依赖时会自动解决。

---

## 安全最佳实践

### 1. 环境变量安全

✅ **现在做法**：
- API 密钥存储在 `.env` 文件中
- `.env` 已添加到 `.gitignore`
- `.env.example` 提供配置示例

⚠️ **注意**：
- 从不在代码中硬编码 API 密钥
- 从不将 `.env` 提交到版本控制
- 本地开发和生产环境使用不同的密钥

### 2. API 调用安全

✅ **当前实践**：
- 所有外部 API 调用都通过专门的集成包
- 敏感信息不在日志中记录
- 错误消息不泄露 API 端点

### 3. 输入验证

✅ **实施**：
- CLI 参数在使用前进行类型检查
- 技能参数通过 Zod schema 验证
- WeChat 回调包含签名验证

### 4. 服务器安全

⚠️ **建议**：
在生产环境中：
```typescript
// 添加速率限制
const rateLimit = require("express-rate-limit");
app.use(rateLimit({
  windowMs: 15 * 60 * 1000, // 15 分钟
  max: 100 // 限制每个 IP 100 个请求
}));

// 添加请求大小限制
app.use(express.json({ limit: "10mb" }));

// 添加 HTTPS
const https = require("https");
https.createServer(options, server).listen(port);
```

### 5. 数据存储安全

⚠️ **建议**：
- 不要在内存中存储大量用户数据
- 使用加密存储敏感信息
- 实施定期备份和恢复测试
- 限制数据访问权限

---

## 漏洞报告流程

如果发现安全问题：

1. **不要**公开发布问题
2. **立即**通知维护者（通过私密方式）
3. 提供详细的重现步骤
4. 给予合理的补丁时间（通常 90 天）
5. 等待修复发布后再公开

---

## 定期安全检查

### 每月检查项目

```bash
# 运行安全审计
npm audit

# 检查过期的依赖
npm outdated

# 更新补丁版本
npm update

# 重新构建和测试
npm run build
npm run cli -- list
```

### 更新依赖

```bash
# 安全更新（补丁版本）
npm audit fix

# 更新到最新的主要版本（需要测试）
npm update --save
npm run build
npm run test

# 或者升级特定包
npm install @langchain/core@latest
npm run build
```

---

## 已知限制

1. **WeChat 集成**：
   - 依赖于 WeChat API，可能有速率限制
   - 回调需要公网可访问的 URL
   - 消息处理延迟可能达到 5-10 秒

2. **Stagehand 网页抓取**：
   - 无头浏览器行为可能被某些网站检测
   - JavaScript 渲染可能消耗大量内存
   - 某些动态网站可能无法完全渲染

3. **并发限制**：
   - 单个服务器默认 300 秒超时
   - 建议在生产环境中使用队列系统处理长时间任务

---

## 相关资源

- [OWASP 安全编程指南](https://owasp.org/www-project-secure-coding-practices-quick-reference-guide/)
- [Node.js 安全最佳实践](https://nodejs.org/en/docs/guides/security/)
- [npm 安全文档](https://docs.npmjs.com/cli/v9/commands/npm-audit)
- [GitHub 安全公告](https://github.com/advisories)

---

## 支持与帮助

- 查看 [SETUP.md](./SETUP.md) 了解开发环境配置
- 查看 [API.md](./API.md) 了解 API 用法
- 查看 [CONTRIBUTING.md](./CONTRIBUTING.md) 了解贡献指南
