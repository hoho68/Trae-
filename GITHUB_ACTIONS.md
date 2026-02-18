# GitHub Actions CI/CD

这个项目配置了两个自动化工作流：

## 1. CI 工作流 (`.github/workflows/ci.yml`)

**触发条件：**
- 在 `main` 或 `develop` 分支上 push 代码
- 创建 pull request 到 `main` 或 `develop` 分支

**执行步骤：**
1. 在 Node.js 20.x 和 22.x 上分别运行（矩阵构建）
2. 安装依赖 (`npm ci`)
3. 构建项目 (`npm run build`)
4. 运行代码检查 (`npm run lint`)
5. 运行测试 (`npm test`)
6. 生成覆盖率报告 (`npm run test:coverage`)
7. 上传覆盖率到 Codecov

**工作流状态：**
你可以在 GitHub 仓库的 "Actions" 标签页查看每次运行的状态。

## 2. Release 工作流 (`.github/workflows/release.yml`)

**触发条件：**
- 创建 GitHub Release（打 git tag 并 push）

**执行步骤：**
1. 安装依赖
2. 构建项目
3. 运行测试
4. 创建 GitHub Release
5. 上传相关文件

**如何发布新版本：**
```bash
git tag v1.0.0
git push origin v1.0.0
```

## 本地开发工作流

在提交代码前，建议先在本地运行这些命令：

```bash
# 安装依赖
npm install

# 运行完整检查（和 CI 中一样）
npm run build      # 构建
npm run lint       # 代码检查
npm test           # 运行测试

# 或者使用监视模式开发
npm run dev        # 开发模式（TypeScript watch）
npm run test:watch # 测试监视模式
```

## 环境变量

CI 流程会自动使用 GitHub Secrets 来处理敏感信息。

如果需要在 CI 中使用环境变量：

1. 在 GitHub 仓库设置中添加 Secrets：
   - 打开 Settings → Secrets and variables → Actions
   - 点击 "New repository secret"
   - 添加你的密钥（如 API_KEY、DB_PASSWORD 等）

2. 在 workflow 文件中使用：
   ```yaml
   env:
     API_KEY: ${{ secrets.API_KEY }}
   ```

## 故障排除

### 构建失败
- 检查 Node.js 版本兼容性
- 查看 workflow 运行日志：Actions → 选择工作流 → 点击失败的运行
- 本地重现错误：使用相同的 Node.js 版本

### 测试失败
- 运行 `npm test` 检查本地是否通过
- 查看测试日志获取详细信息

### 缓存问题
- GitHub 会自动缓存 npm 依赖
- 如果遇到缓存问题，可以清除缓存后重新运行

## 跳过 CI

在某些情况下，你可能想跳过 CI（不推荐）：

在 commit message 中添加 `[skip ci]`：
```bash
git commit -m "小改动 [skip ci]"
```

---

配置时间：2026-02-18
