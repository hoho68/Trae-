# 阿里云 ECS 部署 Skills Server（本次实操教程）

适用对象：第一次上手服务器的同学（按步骤做即可）。

本教程目标：
- 在阿里云 ECS（Alibaba Cloud Linux 3）上部署 skills-server
- 开启 Token 鉴权：不带 Token 返回 401；带 Token 返回 200
- 支持公网访问 `http://<公网IP>:7788`
- 服务用 systemd 托管，开机自启

---

## 0. 你需要准备什么

- 一台 ECS，已绑定公网 IP（示例：`8.148.192.100`）
- 能登录阿里云控制台并编辑安全组
- 你本地电脑（Windows）能运行 PowerShell
- 你本地项目路径（示例）：`E:\Trae建设\openclwd Ali\repo`

---

## 1. 安全组（关键：端口为什么一会儿通一会儿不通）

安全组里“访问来源”要写成 CIDR。
- 单个 IP：必须写成 `x.x.x.x/32`
- 全网：`0.0.0.0/0`（不安全，只建议临时排障）

### 1.1 真实出口 IP 以 SSH_CONNECTION 为准

很多网络存在“访问不同站点走不同出口”的情况，所以 `ipify` 查到的 IP 可能不是 SSH 真实出口。

登录服务器后执行：

```bash
echo $SSH_CONNECTION
```

输出示例：

```
180.143.163.208 9539 172.29.46.47 2222
```

其中第一个 IP（示例 `180.143.163.208`）就是安全组应放行的真实出口 IP。

### 1.2 推荐端口策略

本次实操采用：
- SSH 改到 `2222`（降低被扫）
- skills-server 端口 `7788`

安全组入方向建议最终只保留：
- TCP 2222/2222 来源 `你的真实出口IP/32`
- TCP 7788/7788 来源 `你的真实出口IP/32`

---

## 2. 把 SSH 从 22 改成 2222（服务器端）

前提：你能通过 Workbench 或临时放行 22 进入服务器。

在服务器执行：

```bash
cp -a /etc/ssh/sshd_config /etc/ssh/sshd_config.bak
sed -i 's/^#Port 22/Port 2222/' /etc/ssh/sshd_config
systemctl restart sshd
ss -lntp | grep -E ':(22|2222)\b'
```

确认看到 `:2222` 监听即可。

本地连接方式：

```powershell
ssh -p 2222 root@8.148.192.100
```

---

## 3. 磁盘空间（根盘 20G 满了怎么办）

本次实操根盘 `/` 20G 被 Docker 占满，Node 构建需要空间。
选择方案 B：新增并挂载 60G 数据盘到 `/data`，把项目放到 `/data` 上。

### 3.1 挂载新盘到 /data

在服务器执行（会格式化新盘）：

```bash
mkfs.ext4 -F /dev/nvme1n1
mkdir -p /data
mount /dev/nvme1n1 /data
df -h | egrep '/$|/data'
```

### 3.2 设置开机自动挂载

```bash
blkid /dev/nvme1n1
```

把输出里的 UUID 写入 `/etc/fstab`（用你自己的 UUID 替换）：

```bash
echo 'UUID=你的UUID  /data  ext4  defaults,nofail  0  2' >> /etc/fstab
mount -a
df -h | egrep '/$|/data'
```

---

## 4. 把本地代码打包上传到服务器（解决 GitHub 仓库不完整的问题）

本次实操发现：直接 clone 的 GitHub 仓库编译时报 TS2307（缺 workspace 包），所以用“本地源码上传”的方式部署。

### 4.1 本地打包（Windows）

在本地项目目录执行（只打包必要文件，避免几十 GB）：

```powershell
cd "E:\Trae建设\openclwd Ali\repo"
tar -czf skills-platform-src.tgz package.json package-lock.json tsconfig.json configs packages scripts server.js *.html docs *.md
```

检查包大小（正常应很小）：

```powershell
dir .\skills-platform-src.tgz
```

### 4.2 上传到服务器

```powershell
scp -P 2222 ".\skills-platform-src.tgz" root@8.148.192.100:/data/
```

### 4.3 服务器解压到 /data/skills-platform

在服务器执行：

```bash
rm -rf /data/skills-platform && mkdir -p /data/skills-platform
tar -xzf /data/skills-platform-src.tgz -C /data/skills-platform
ls -la /data/skills-platform/package.json
```

---

## 5. 配置 Token（不需要手动粘贴到聊天里）

在服务器执行（自动生成 Token 并写入 `.env`）：

```bash
cd /data/skills-platform
mkdir -p configs
TOKEN="$(openssl rand -hex 32)"
printf "SKILLS_PORT=7788\nSERVER_AUTH_TOKEN=%s\nCORS_ORIGINS=*\n" "$TOKEN" > configs/.env
echo "TOKEN=$TOKEN"
```

---

## 6. 安装依赖与构建（npm 缓存放到 /data，避免根盘满）

在服务器执行：

```bash
cd /data/skills-platform
mkdir -p /data/npm-cache /data/tmp
npm_config_cache=/data/npm-cache TMPDIR=/data/tmp npm install
npm run build
```

确认产物存在：

```bash
ls -la /data/skills-platform/packages/server/dist/index.js
```

---

## 7. 启动服务并验证（401/200）

### 7.1 先前台启动（便于排错）

```bash
cd /data/skills-platform
set -a && source configs/.env && set +a
node packages/server/dist/index.js
```

如果提示 `EADDRINUSE`，说明 7788 被占用：

```bash
ss -lntp | grep ':7788'
```

杀掉占用进程（示例 pid）：

```bash
kill <pid>
```

### 7.2 服务器本机验证

不带 Token：

```bash
curl -i http://127.0.0.1:7788/skills
```

带 Token（从 `.env` 读取，不会泄露）：

```bash
TOKEN="$(grep '^SERVER_AUTH_TOKEN=' /data/skills-platform/configs/.env | cut -d= -f2)"
curl -i -H "Authorization: Bearer $TOKEN" http://127.0.0.1:7788/skills | head -n 1
```

期望：
- 401 Unauthorized
- 200 OK

### 7.3 本地电脑验证（复用 verify-auth.mjs）

先确认公网端口通：

```powershell
Test-NetConnection 8.148.192.100 -Port 7788
```

然后用 SSH 从服务器读取 token，直接跑验证脚本（不用手动复制 token）：

```powershell
$env:VERIFY_BASE_URL="http://8.148.192.100:7788";
$env:VERIFY_TOKEN=(ssh -p 2222 root@8.148.192.100 "grep '^SERVER_AUTH_TOKEN=' /data/skills-platform/configs/.env | cut -d= -f2").Trim();
node "E:\Trae建设\openclwd Ali\repo\scripts\verify-auth.mjs"
```

期望输出：
- `NOAUTH 401`
- `AUTH 200`

---

## 8. 用 systemd 托管（后台常驻 + 开机自启）

在服务器执行：

```bash
cat > /etc/systemd/system/skills-server.service <<'EOF'
[Unit]
Description=skills-server
After=network.target

[Service]
Type=simple
WorkingDirectory=/data/skills-platform
EnvironmentFile=/data/skills-platform/configs/.env
ExecStart=/usr/bin/node /data/skills-platform/packages/server/dist/index.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable --now skills-server
systemctl status skills-server --no-pager
```

常用命令：

```bash
systemctl status skills-server --no-pager
systemctl restart skills-server
journalctl -u skills-server -f
```

---

## 9. 修改 Token（以后要换 token 就按这个做）

在服务器执行：

```bash
sed -i "s/^SERVER_AUTH_TOKEN=.*/SERVER_AUTH_TOKEN=$(openssl rand -hex 32)/" /data/skills-platform/configs/.env
systemctl restart skills-server
```

然后在本地再跑一次验证脚本即可（脚本会自动从服务器读取最新 token）。

