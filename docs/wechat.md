# 微信公众号接入配置

- 环境变量配置：在 `configs/.env` 或系统环境设置以下变量：
  - `WECHAT_APP_ID`：公众号 AppID
  - `WECHAT_APP_SECRET`：公众号 AppSecret
  - `WECHAT_TOKEN`：服务器消息校验 Token
- 技能映射：`configs/skills.config.json` 已包含 `platform:search:wechat`、`platform:extract:wechat`、`platform:publish:wechat` 三技能，默认参数支持 `${ENV:*}` 注入。
- 回调地址：在公众平台设置服务器地址为 `http://<host>:7788/wechat/callback`，使用上述 `WECHAT_TOKEN` 完成签名校验。
- 构建：在仓库根目录执行 `npm run build`；CLI 通过 `skills invoke <id>` 调用技能。
