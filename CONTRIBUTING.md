# 贡献指南

感谢你对 Skills Platform 的兴趣！本文档将帮助你参与项目开发。

## 快速开始

### 1. 设置开发环境

```bash
# 按照 SETUP.md 中的说明设置环境
npm install
npm run build
```

### 2. 创建功能分支

```bash
git checkout -b feature/your-feature-name
```

## 代码规范

### TypeScript 风格

- 使用严格模式（`strict: true`）
- 显式类型注解（避免 `any`）
- 接口命名以 `I` 开头（可选）
- 函数名使用 camelCase
- 常量使用 UPPER_SNAKE_CASE

### 示例

```typescript
// 好的实践
interface ISkillConfig {
  id: string;
  name: string;
  timeout?: number;
}

async function invokeSkill(skillId: string, params: Record<string, unknown>): Promise<SkillResult> {
  // 实现
}

// 避免
async function invoke(id: any, params: any): Promise<any> {
  // 实现
}
```

### 文件结构

```
packages/my-feature/
├── src/
│   ├── index.ts          # 导出文件
│   ├── types.ts          # 类型定义
│   ├── impl.ts           # 实现
│   └── utils.ts          # 工具函数
├── dist/                 # 编译输出（不提交）
├── package.json
├── tsconfig.json
└── README.md
```

## 添加新技能

### 步骤 1: 创建新包

```bash
mkdir -p packages/platforms/my-new-skill
cd packages/platforms/my-new-skill
```

### 步骤 2: 创建 package.json

```json
{
  "name": "@skills/platforms-my-new-skill",
  "version": "0.0.1",
  "private": true,
  "main": "dist/index.ts",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc -p tsconfig.json"
  },
  "dependencies": {
    "@skills/core": "0.0.1"
  }
}
```

### 步骤 3: 创建 tsconfig.json

```json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "declaration": true
  },
  "include": ["src/**/*"]
}
```

### 步骤 4: 实现技能

创建 `src/index.ts`：

```typescript
import { Skill, SkillProvider, SkillResult } from "@skills/core";

export class MyNewSkill implements Skill {
  readonly id = "platform:search:mynew";
  readonly name = "My New Search";
  readonly provider: SkillProvider = { type: "local", id: "mynew" };
  readonly tags = ["mynew", "search"];

  async invoke(params: Record<string, unknown>): Promise<SkillResult> {
    try {
      const query = String(params.q || "");
      if (!query) {
        return { ok: false, error: "missing_q_parameter" };
      }

      // 实现搜索逻辑
      const results = await this.search(query);

      return { ok: true, data: { items: results } };
    } catch (error) {
      return { ok: false, error: String(error) };
    }
  }

  private async search(query: string): Promise<any[]> {
    // 搜索实现
    return [];
  }
}

export default MyNewSkill;
```

### 步骤 5: 注册技能

在 `packages/cli/src/index.ts` 或 `packages/server/src/index.ts` 中：

```typescript
import { MyNewSkill } from "@skills/platforms-my-new-skill";

// 在 bootstrapRegistry 函数中
registry.add(new MyNewSkill());
```

### 步骤 6: 更新配置

在 `configs/skills.config.json` 中：

```json
{
  "providers": [
    { "id": "mynew", "type": "local" }
  ],
  "skills": [
    {
      "id": "platform:search:mynew",
      "provider": "mynew",
      "tags": ["mynew", "search"]
    }
  ]
}
```

### 步骤 7: 添加依赖

在根 `package.json` 中的相应包的依赖列表（如 CLI 或 Server）：

```json
"@skills/platforms-my-new-skill": "0.0.1"
```

## 测试

### 运行你的技能

```bash
npm run build

# CLI 测试
npm run cli -- list
npm run cli -- invoke platform:search:mynew --q="test"

# HTTP 测试
npm start
curl -X POST http://localhost:7788/invoke \
  -H "Content-Type: application/json" \
  -d '{"id": "platform:search:mynew", "params": {"q": "test"}}'
```

## 提交代码

### 检查代码

```bash
npm run lint
npm run build
```

### 提交信息格式

```
<type>: <subject>

<body>

<footer>
```

**类型**：
- `feat:` - 新功能
- `fix:` - 修复
- `docs:` - 文档
- `refactor:` - 重构
- `test:` - 测试
- `chore:` - 构建/依赖

**示例**：
```
feat: add new douyin extraction skill

- Implement video metadata extraction
- Support multiple video formats
- Add unit tests

Closes #123
```

### 提交前检查

```bash
# 1. 构建成功
npm run build

# 2. 没有 TypeScript 错误
npm run lint

# 3. 所有技能可以调用
npm run cli -- list
```

## Pull Request (PR) 流程

### 1. 创建 PR

提供清晰的描述：

```markdown
## 描述
简要描述你的改动

## 类型
- [ ] 新功能
- [ ] 修复
- [ ] 文档
- [ ] 重构

## 关键改动
- 改动1
- 改动2

## 测试方法
描述如何测试你的改动

## 检查清单
- [ ] 代码已构建
- [ ] 无 TypeScript 错误
- [ ] 已测试新功能
- [ ] 更新了文档
```

### 2. 代码审查

- 等待维护者审查
- 根据反馈进行修改
- 保持分支最新

### 3. 合并

代码审查通过后即可合并。

## 项目结构说明

### packages/core
核心框架，定义所有基础接口：
- `Skill` - 技能接口
- `SkillRegistry` - 技能注册表
- `Orchestrator` - 技能编排
- `SecurityManager` - 安全管理

### packages/integrations/*
集成其他服务的适配器：
- `feishu` - 飞书集成
- `wechat` - 微信集成
- `mcp-client` - MCP 客户端

### packages/platforms/*
特定平台的技能实现：
- `douyin-*` - 抖音相关
- `wechat-*` - 微信相关

### packages/processing/*
内容处理技能：
- `rewrite` - 文本改写

### packages/cli
命令行工具入口

### packages/server
HTTP 服务器

## 常见问题

### 如何添加新的 API Key？

1. 在 `configs/.env.example` 中添加说明
2. 在 `SETUP.md` 的环境变量表中记录
3. 在相关技能中使用 `process.env[key]`

### 如何测试远程技能？

远程技能由服务器返回模拟数据。如果需要测试真实集成，请：

1. 配置相应的 API 密钥
2. 在配置中更改 provider 类型
3. 实现实际的 API 调用逻辑

### 如何处理错误？

```typescript
async invoke(params: Record<string, unknown>): Promise<SkillResult> {
  try {
    // 验证参数
    const q = String(params.q || "");
    if (!q) {
      return { ok: false, error: "missing_q_parameter" };
    }

    // 执行业务逻辑
    const results = await this.fetchData(q);

    return { ok: true, data: results };
  } catch (error) {
    // 记录错误
    console.error("Skill error:", error);
    return { ok: false, error: error instanceof Error ? error.message : "unknown_error" };
  }
}
```

## 性能优化建议

1. **缓存** - 对频繁请求的数据进行缓存
2. **批量处理** - 支持批量操作以提高效率
3. **超时控制** - 设置合理的超时时间
4. **异步处理** - 充分利用异步特性

## 安全考虑

1. **输入验证** - 总是验证用户输入
2. **API 密钥** - 永远不要在代码中硬编码 API 密钥
3. **错误信息** - 不要泄露敏感信息在错误消息中
4. **速率限制** - 实施速率限制保护上游 API

## 文档编写

新功能需要相应的文档：

1. 更新相关的 `.md` 文件
2. 在 `API.md` 中添加技能说明
3. 提供使用示例

## 获取帮助

如有问题，请：

1. 查看现有的文档和示例
2. 查看类似功能的实现
3. 提交 Issue 讨论

感谢你的贡献！
