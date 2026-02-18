FROM node:24.13.1-alpine

WORKDIR /app

# 安装依赖（包括 devDependencies，因为需要 TypeScript 构建）
COPY package*.json ./
RUN npm ci

# 复制源代码
COPY . .

# 构建项目
RUN npm run build

# 删除不需要的文件以减小镜像大小
RUN npm prune --production && \
    rm -rf .git .github docs scripts drafts MyObsidianVault skills-library

# 暴露端口
EXPOSE 7788

# 启动应用
CMD ["npm", "start"]

