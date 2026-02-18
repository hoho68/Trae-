# 部署指南

本文档提供 Skills Platform 的部署和生产环境配置指南。

## 目录

- [快速开始](#快速开始)
- [Docker 部署](#docker-部署)
- [PM2 守护进程](#pm2-守护进程)
- [Nginx 反向代理](#nginx-反向代理)
- [环境配置](#环境配置)
- [监控和日志](#监控和日志)
- [故障恢复](#故障恢复)

---

## 快速开始

### 1. 准备服务器

**最低要求**：
- CPU：2 核
- 内存：2GB
- 存储：10GB
- Node.js：v20+

**推荐配置**（生产环境）：
- CPU：4+ 核
- 内存：8GB+
- 存储：50GB+
- 网络：稳定的公网连接

### 2. 克隆和安装

```bash
# 克隆项目
git clone <repository-url> /opt/skills-platform
cd /opt/skills-platform

# 安装依赖
npm install --production

# 构建项目
npm run build
```

### 3. 配置环境

```bash
# 复制配置文件
cp configs/.env.example .env

# 编辑环境变量
nano .env

# 验证配置
npm run cli -- list
```

### 4. 启动服务

```bash
# 直接启动（测试）
npm start

# 或使用 PM2（生产推荐）
pm2 start packages/server/dist/index.js --name "skills-server"
```

---

## Docker 部署

### 创建 Dockerfile

```dockerfile
# 构建阶段
FROM node:20-alpine AS builder

WORKDIR /app

# 复制文件
COPY package*.json ./
COPY packages ./packages
COPY configs ./configs
COPY tsconfig.json .

# 安装依赖和构建
RUN npm ci --production && npm run build

# 运行阶段
FROM node:20-alpine

WORKDIR /app

# 安装 dumb-init（正确处理信号）
RUN apk add --no-cache dumb-init

# 创建应用用户
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# 从构建阶段复制文件
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nodejs:nodejs /app/packages ./packages
COPY --from=builder --chown=nodejs:nodejs /app/configs ./configs

# 切换用户
USER nodejs

# 暴露端口
EXPOSE 7788

# 健康检查
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD node -e "require('http').get('http://localhost:7788/skills', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"

# 使用 dumb-init 启动
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "packages/server/dist/index.js"]
```

### 构建和运行

```bash
# 构建镜像
docker build -t skills-platform:latest .

# 运行容器
docker run -d \
  --name skills-server \
  -p 7788:7788 \
  -e DOUBAO_API_KEY="your-key" \
  -e VOLC_ACCESSKEY="your-ak" \
  -e VOLC_SECRETKEY="your-sk" \
  --restart=always \
  skills-platform:latest

# 查看日志
docker logs -f skills-server

# 停止容器
docker stop skills-server
```

### Docker Compose

```yaml
# docker-compose.yml
version: '3.8'

services:
  skills-server:
    build: .
    ports:
      - "7788:7788"
    environment:
      PORT: 7788
      DOUBAO_API_KEY: ${DOUBAO_API_KEY}
      DOUBAO_MODEL: ${DOUBAO_MODEL}
      VOLC_ACCESSKEY: ${VOLC_ACCESSKEY}
      VOLC_SECRETKEY: ${VOLC_SECRETKEY}
      WECHAT_TOKEN: ${WECHAT_TOKEN}
      FEISHU_BOT_WEBHOOK: ${FEISHU_BOT_WEBHOOK}
    volumes:
      - ./logs:/app/logs
      - ./configs:/app/configs
    restart: always
    healthcheck:
      test: ["CMD", "node", "-e", "require('http').get('http://localhost:7788/skills')"]
      interval: 30s
      timeout: 3s
      retries: 3

  # 可选：Nginx 反向代理
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./ssl:/etc/nginx/ssl:ro
    depends_on:
      - skills-server
    restart: always
```

运行：
```bash
# 启动所有服务
docker-compose up -d

# 查看日志
docker-compose logs -f

# 停止服务
docker-compose down
```

---

## PM2 守护进程

### 安装 PM2

```bash
npm install -g pm2
```

### 配置 PM2

创建 `ecosystem.config.js`：

```javascript
module.exports = {
  apps: [
    {
      name: "skills-server",
      script: "./packages/server/dist/index.js",
      instances: 4,
      exec_mode: "cluster",
      env: {
        NODE_ENV: "production",
        PORT: 7788,
        DOUBAO_API_KEY: process.env.DOUBAO_API_KEY,
        DOUBAO_MODEL: process.env.DOUBAO_MODEL,
        VOLC_ACCESSKEY: process.env.VOLC_ACCESSKEY,
        VOLC_SECRETKEY: process.env.VOLC_SECRETKEY,
      },
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      error_file: "./logs/err.log",
      out_file: "./logs/out.log",
      max_memory_restart: "1G",
      watch: false,
      ignore_watch: ["node_modules", "logs"],
      max_restarts: 10,
      min_uptime: "10s",
    },
  ],
};
```

### 常用命令

```bash
# 启动应用
pm2 start ecosystem.config.js

# 查看状态
pm2 status

# 查看日志
pm2 logs skills-server

# 重启应用
pm2 restart skills-server

# 重载应用（无停机更新）
pm2 reload skills-server

# 停止应用
pm2 stop skills-server

# 删除应用
pm2 delete skills-server

# 设置开机自启
pm2 startup
pm2 save
```

---

## Nginx 反向代理

### 基本配置

创建 `nginx.conf`：

```nginx
upstream skills_backend {
    server localhost:7788;
    server localhost:7789;
    server localhost:7790;
    keepalive 32;
}

server {
    listen 80;
    server_name skills.example.com;

    # 重定向到 HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name skills.example.com;

    # SSL 证书
    ssl_certificate /etc/nginx/ssl/cert.pem;
    ssl_certificate_key /etc/nginx/ssl/key.pem;

    # SSL 优化
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # 日志
    access_log /var/log/nginx/skills_access.log;
    error_log /var/log/nginx/skills_error.log;

    # 限制请求大小
    client_max_body_size 10m;

    # 反向代理
    location / {
        proxy_pass http://skills_backend;
        proxy_http_version 1.1;

        # 代理头配置
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # 连接设置
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;

        # WebSocket 支持
        proxy_set_header Connection "";
        proxy_http_version 1.1;
    }

    # 健康检查端点
    location /health {
        proxy_pass http://skills_backend/skills;
        access_log off;
    }
}
```

### 启动 Nginx

```bash
# 检查配置
nginx -t

# 启动
nginx

# 重新加载配置（无停机）
nginx -s reload

# 停止
nginx -s stop
```

---

## 环境配置

### 必需的环境变量

```bash
# API 密钥
DOUBAO_API_KEY=your-api-key
DOUBAO_MODEL=your-model-id

VOLC_ACCESSKEY=your-access-key
VOLC_SECRETKEY=your-secret-key

# 可选：微信和飞书配置
WECHAT_APP_ID=your-app-id
WECHAT_APP_SECRET=your-app-secret
WECHAT_TOKEN=your-token

FEISHU_APP_ID=your-app-id
FEISHU_APP_SECRET=your-app-secret
FEISHU_BOT_WEBHOOK=your-webhook-url

# 服务器配置
PORT=7788
```

### 安全实践

```bash
# ✅ 使用环境变量文件（本地开发）
export $(cat .env | xargs)
npm start

# ✅ 使用 systemd 设置环境变量（生产）
# /etc/systemd/system/skills.service
[Service]
EnvironmentFile=/opt/skills-platform/.env.prod
ExecStart=/usr/bin/node /opt/skills-platform/packages/server/dist/index.js

# ✅ 使用加密的密钥存储
# 不要在 .env 中存储真实的 API 密钥，改用密钥管理服务
```

---

## 监控和日志

### 日志管理

```javascript
// packages/server/src/logger.ts
import * as fs from "fs";
import * as path from "path";

class Logger {
  private logDir = path.join(process.cwd(), "logs");

  constructor() {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  log(message: string, level: "info" | "error" | "warn" = "info") {
    const timestamp = new Date().toISOString();
    const logFile = path.join(this.logDir, `${level}.log`);
    const line = `[${timestamp}] ${message}\n`;

    // 写入文件
    fs.appendFileSync(logFile, line);

    // 同时输出到控制台
    console[level === "error" ? "error" : "log"](line.trim());
  }

  info(message: string) { this.log(message, "info"); }
  error(message: string) { this.log(message, "error"); }
  warn(message: string) { this.log(message, "warn"); }
}

export default new Logger();
```

### 性能监控

```bash
# 安装 pm2 监控
pm2 install pm2-auto-pull
pm2 install pm2-logrotate

# 查看实时监控
pm2 monit

# 生成监控报告
pm2 report
```

### 告警配置

```javascript
// 监控服务可用性
setInterval(async () => {
  try {
    const response = await fetch("http://localhost:7788/skills");
    if (!response.ok) {
      sendAlert("Server health check failed", "error");
    }
  } catch (error) {
    sendAlert(`Server unreachable: ${error}`, "critical");
  }
}, 60000); // 每分钟检查一次

function sendAlert(message: string, level: "info" | "error" | "critical") {
  // 发送到飞书、Slack 等
  console.log(`[${level}] ${message}`);
}
```

---

## 故障恢复

### 自动重启

```bash
# PM2 自动重启
pm2 start ecosystem.config.js
pm2 save
pm2 startup

# Docker 自动重启
docker run --restart=always ...

# Systemd 自动重启
# /etc/systemd/system/skills.service
[Service]
Restart=always
RestartSec=10
```

### 备份和恢复

```bash
# 备份关键数据
tar -czf backup-$(date +%Y%m%d).tar.gz \
  configs/ \
  logs/ \
  node_modules/

# 恢复
tar -xzf backup-20240218.tar.gz
npm install
npm run build
npm start
```

### 滚动部署

```bash
#!/bin/bash
# 使用 PM2 的滚动部署

# 1. 更新代码
cd /opt/skills-platform
git pull origin main

# 2. 安装依赖
npm install --production

# 3. 构建
npm run build

# 4. 无停机重载
pm2 reload skills-server

# 5. 验证
sleep 5
curl http://localhost:7788/skills || pm2 restart skills-server
```

---

## 性能优化

### 1. 缓存策略

```javascript
const cache = new Map();

app.get("/skills", (req, res) => {
  if (cache.has("skills")) {
    return res.json(cache.get("skills"));
  }

  const skills = registry.list();
  cache.set("skills", skills);

  // 每 5 分钟清除缓存
  setTimeout(() => cache.delete("skills"), 5 * 60 * 1000);

  res.json(skills);
});
```

### 2. 连接池

```javascript
// 连接重用
const http = require("http");
const agent = new http.Agent({
  keepAlive: true,
  maxSockets: 50,
  maxFreeSockets: 10,
  timeout: 60000,
});
```

### 3. 内存管理

```bash
# 监控内存使用
node --max-old-space-size=2048 packages/server/dist/index.js

# 或在 PM2 中配置
max_memory_restart: "1G"
```

---

## 检查清单

部署前检查：

- [ ] Node.js v20+ 已安装
- [ ] 所有环境变量已配置
- [ ] npm install 成功完成
- [ ] npm run build 成功完成
- [ ] npm run cli -- list 返回技能列表
- [ ] 防火墙允许必需的端口（7788、80、443）
- [ ] SSL 证书已获取和配置
- [ ] 日志目录存在且可写
- [ ] 备份策略已制定
- [ ] 监控工具已配置

---

## 故障排除

### 服务无法启动

```bash
# 检查端口占用
lsof -i :7788

# 检查日志
pm2 logs skills-server
# 或
tail -f logs/err.log

# 检查权限
ls -la /opt/skills-platform
chmod -R 755 /opt/skills-platform
```

### 内存泄漏

```bash
# 启用堆快照
node --inspect packages/server/dist/index.js

# 连接 Chrome DevTools
# chrome://inspect
```

### 连接超时

```bash
# 增加超时时间
PORT=7788 NODE_ENV=production node packages/server/dist/index.js

# 检查上游连接
curl -v https://api.example.com/endpoint
```

---

## 相关资源

- [Node.js 生产指南](https://nodejs.org/en/docs/guides/nodejs-docker-webapp/)
- [PM2 文档](https://pm2.keymetrics.io/)
- [Nginx 反向代理指南](https://nginx.org/en/docs/)
- [Docker 最佳实践](https://docs.docker.com/develop/dev-best-practices/)

---

## 支持

- 查看 [SETUP.md](./SETUP.md) 了解开发环境
- 查看 [API.md](./API.md) 了解 API 用法
- 查看 [SECURITY.md](./SECURITY.md) 了解安全问题
