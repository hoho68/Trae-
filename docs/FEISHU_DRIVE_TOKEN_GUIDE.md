# 📁 飞书文件夹 Token 获取 - 简易指南

## ⚠️ 重要说明

你说得对！飞书的文件夹概念确实特殊。好消息是：**你不需要单独配置 Drive 文件夹**。

---

## 🎯 最简单的方案：直接复用多维表格 Token

你已经有 `FEISHU_BITABLE_APP_TOKEN` 了，直接用它作为文件夹 Token：

```bash
# .env 文件中

# 你的多维表格 Token（已经有了）
FEISHU_BITABLE_APP_TOKEN=basXXXXXXXXXXXXXXXXXXXX

# 文件上传：直接用同一个 Token
FEISHU_DRIVE_FOLDER_TOKEN=basXXXXXXXXXXXXXXXXXXXX
```

**就这样！零额外操作。**

---

## 📋 为什么这样做？

在飞书中：
- 多维表格（Bitable）可以存储附件
- 上传的文件会自动保存到多维表格的附件区
- **不需要额外的 Drive 文件夹**

优点：
- ✅ 简单（用一个 Token）
- ✅ 安全（文件和数据在一起）
- ✅ 方便管理（在同一个表格里）

---

## ✅ 配置清单

在你的 `.env` 文件中：

```bash
# 这两个用同一个 Token 值
FEISHU_BITABLE_APP_TOKEN=basXXXXXXXXXXXXXXXXXXXX
FEISHU_DRIVE_FOLDER_TOKEN=basXXXXXXXXXXXXXXXXXXXX  # ◄── 一样的

# 其他飞书配置...
FEISHU_APP_ID=cli_...
FEISHU_APP_SECRET=...
FEISHU_BITABLE_TABLE_ID=tbl_...
```

---

## 🧪 测试一下

配置完成后，试试上传一个文件：

```bash
npm run cli -- invoke feishu:drive:upload \
  --file="README.md" \
  --name="测试文件.md"
```

如果返回 `{"ok":true,...}`，说明配置正确了！

文件会出现在你的多维表格的附件区。

---

## ❓ 如果你一定要用真正的 Drive 文件夹

如果一定要这样做，可以在多维表格里创建一个"文件夹"，然后：

1. 在多维表格中右键这个文件夹
2. 点"复制链接"
3. 从链接中提取 Token（格式：`fld****`）
4. 填入 `FEISHU_DRIVE_FOLDER_TOKEN`

但**我们强烈建议**直接用多维表格 Token，简单得多。

---

## ✨ 总结

```
旧方案：找 Drive 文件夹 → 复制链接 → 提取 Token
新方案：用你已经有的多维表格 Token

选新方案，省事！
```

---

## 🎯 下一步

在 `.env` 中设置：

```bash
FEISHU_BITABLE_APP_TOKEN=basXXXXXXXXXXXXXXXXXXXX
FEISHU_DRIVE_FOLDER_TOKEN=basXXXXXXXXXXXXXXXXXXXX  # 一样的值
```

然后就可以用了！有问题就问。👍
