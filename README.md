# 伴宠 CoPet · P0 MVP

人宠双向陪伴平台一期小程序的 P0 闭环实现：登录建档 → 首页待办 → 记录成长 → 设置提醒 → AI 问答 → 我的资料。

本仓库由 **P0 Agent** 交付，覆盖项目分工文档 4.3 节中 P0-A ~ P0-H 全部任务包。

## 目录结构

```text
backend/            零依赖 Node.js 后端（http 内置模块 + JSON 文件存储）
  src/              领域模块、基础设施
  data/             运行时数据（JSON，自动生成，已 gitignore）
  test/             主链路冒烟测试
  API.md            接口文档
  server.js         入口
  seed.js           演示数据
miniprogram/        微信小程序原生前端
  pages/            P0 页面
  utils/            请求、鉴权、格式化工具
docs/               交付报告、埋点清单、权限用例
```

## 快速开始

### 后端

```bash
cd backend
cp .env.example .env        # 按需填写 AI_API_KEY 等
node seed.js                # 可选：写入演示宠物/记录
node server.js              # 默认 http://127.0.0.1:3000
node test/smoke.js          # 运行主链路冒烟测试
```

后端零依赖，无需 `npm install`，直接 `node server.js` 即可启动。

### 小程序

用微信开发者工具导入 `miniprogram/` 目录。修改 `miniprogram/utils/config.js` 中的 `baseUrl` 指向后端地址。

## 验收对照

详见 [docs/P0_完成报告.md](docs/P0_完成报告.md)。
