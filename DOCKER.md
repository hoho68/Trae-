# Docker 部署指南

本项目包含 Docker 配置，可以轻松在任何地方部署运行应用。

## 快速开始

### 方式 1：使用 Docker Compose（推荐）

最简单的方式，自动处理所有配置：

```bash
# 复制环境变量配置
cp configs/.env.example configs/.env
# 编辑 configs/.env，填入你的 API 密钥

# 启动应用
docker-compose up -d

# 查看日志
docker-compose logs -f app

# 停止应用
docker-compose down
```

### 方式 2：使用 Docker 命令直接构建和运行

```bash
# 构建镜像
docker build -t trae-jianshе:latest .

# 运行容器
docker run -d \
  --name trae-app \
  -p 7788:7788 \
  -v $(pwd)/configs:/app/configs:ro \
  trae-jianshе:latest

# 查看日志
docker logs -f trae-app

# 停止容器
docker stop trae-app
docker rm trae-app
```

## 配置说明

### 环境变量

应用会从 `configs/.env` 读取配置，支持以下变量：

```
# Doubao API
DOUBAO_API_KEY=your_api_key
DOUBAO_API_HOST=api.doubao.com

# Feishu
FEISHU_APP_ID=your_app_id
FEISHU_APP_SECRET=your_app_secret
FEISHU_BOT_WEBHOOK=your_webhook_url

# 等等（完整列表见 configs/.env.example）
```

在 Docker 容器中，这些变量会自动加载。

### 持久化配置

`docker-compose.yml` 中配置了以下挂载：

```yaml
volumes:
  - ./configs:/app/configs:ro
```

这意味着：
- 容器内的 `/app/configs` 映射到本地 `./configs` 目录
- `:ro` 表示只读，防止容器意外修改配置文件

### 健康检查

Docker Compose 配置了健康检查：

```bash
# 查看容器健康状态
docker-compose ps

# 或手动测试
curl http://localhost:7788/skills
```

## 生产环境部署

### 使用 Docker Hub 的私有仓库

```bash
# 登录 Docker Hub
docker login

# 标记镜像
docker tag trae-jianshе:latest yourusername/trae-jianshе:latest

# 推送到 Docker Hub
docker push yourusername/trae-jianshе:latest
```

### 在服务器上部署

```bash
# SSH 到服务器
ssh user@your-server.com

# 克隆仓库
git clone https://github.com/yourusername/trae-jianshе.git
cd trae-jianshе

# 配置环境变量
cp configs/.env.example configs/.env
# 编辑 configs/.env

# 启动应用
docker-compose up -d

# 监控运行状态
docker-compose ps
docker-compose logs -f app
```

## 镜像优化

当前使用的是 `node:24.13.1-alpine`，这是一个轻量级基础镜像：

- **大小**：约 200MB（比完整 Node.js 镜像小很多）
- **安全性**：基于 Alpine Linux，最小化攻击面
- **性能**：启动，更快的部署时间

### 多阶段构建（可选）

如果你想进一步优化镜像大小，可以使用多阶段构建：

```dockerfile
# 构建阶段
FROM node:24.13.1-alpine AS builder
WORKDIR /build
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# 运行阶段
FROM node:24.13.1-alpine
WORKDIR /app
COPY --from=builder /build/packages ./packages
COPY --from=builder /build/package*.json ./
RUN npm ci --only=production
EXPOSE 7788
CMD ["npm", "start"]
```

## 常见问题

### Q: 如何查看实时日志？

```bash
docker-compose logs -f app
```

### Q: 如何更新应用？

```bash
# 拉取最新代码
git pull

# 重新构建镜像
docker-compose build --no-cache

# 重启应用
docker-compose up -d
```

### Q: 如何在容器内执行命令？

```bash
# 进入容器 shell
docker-compose exec app sh

# 运行测试
docker-compose exec app npm test

# 运行构建
docker-compose exec app npm run build
```

### Q: 如何持久化数据？

如果应用生成的数据需要保存，可以添加 volumes：

```yaml
# 在 docker-compose.yml 中
volumes:
  - ./data:/app/data
  - ./logs:/app/logs
```

### Q: 如何设置环境变量？

方式 1：编辑 `configs/.env` 文件（推荐）

方式 2：在 `docker-compose.yml` 中添加：

```yaml
environment:
  NODE_ENV: production
  DOUBAO_API_KEY: ${DOUBAO_API_KEY}
```

然后运行：

```bash
DOUBAO_API_KEY=xxx docker-compose up -d
```

## 与 GitHub Actions 集成

当你推送代码到 GitHub 时，GitHub Actions 会自动：

1. 构建 Docker 镜像
2. 运行测试
3. 推送到 Docker Hub（如果配置了）

参考 `.github/workflows/ci.yml` 了解详情。

## 故障排除

### 构建失败

```bash
# 查看详细构建日志
docker-compose build --no-cache --progress=plain

# 清除缓存后重试
docker system prune -a
docker-compose up -d
```

### 容器启动失败

```bash
# 查看错误日志
docker-compose logs app

# 进入容器调试
docker-compose run --rm app sh

# 检查依赖
docker-compose run --rm app npm ls
```

### 端口被占用

```bash
# 查看谁占用了 7788 端口
netstat -tlnp | grep 7788

# 或在 docker-compose.yml 中改为其他端口
ports:
  - "8000:7788"
```

---

配置时间：2026-02-18
