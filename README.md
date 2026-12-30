# FitnessBot

当前工程采用 React + TypeScript + Vite SPA、Python 3.10 + FastAPI，按 EdgeOne Makers 单项目/唯一 Python 入口组织。F-0004 已接入个人登录、训练日历、逐组记录、动作库、模板及回顾。已部署到[原项目 Preview](docs/operations/deployment.md)，Production 未变。首版 120 项内置动作已确认，完整验收见 [F-0004](docs/features/F-0004-training/verification.md)。

文档统一从 [docs/README.md](docs/README.md)进入；AI 协作见 [AGENTS.md](AGENTS.md)。自然语言新增、修改或恢复功能走 [feature-development](.agents/skills/feature-development/SKILL.md)。确认范围、非目标和验收后连续研发，单独的讨论或轻量修复按意图处理。完整开发与配置说明见 [开发指南](docs/development.md)，初始化证据见 [F-0001 verification](docs/features/F-0001-engineering-bootstrap/verification.md)，本轮真实云端/构建结果与限制见 [部署验证报告](docs/operations/deployment.md)。

## 准备依赖

需要 Node.js 22.12+（推荐 24）、Python 3.10 和 uv。Makers 构建仍使用 edgeone.json 的 Node 22.21.1。

在项目根目录执行以下 PowerShell 命令。新环境用 uv 创建 3.10 虚拟环境；已存在可用的 backend/.venv 时复用。

```powershell
uv venv --python 3.10 backend/.venv
uv pip install --python backend/.venv/Scripts/python.exe -r backend/requirements-dev.txt
npm.cmd --prefix frontend ci
```

uv 可按 [官方安装说明](https://docs.astral.sh/uv/getting-started/installation/)安装。macOS/Linux 使用 backend/.venv/bin/python 和 npm。本项目运行脚本检查后端解释器必须为 3.10；不要求全局 py 启动器已注册它。

仅 health 可无数据库启动。需要调整时复制示例，不覆盖已有本地配置：

```powershell
Copy-Item backend/.env.example backend/.env.local
Copy-Item frontend/.env.example frontend/.env.local
```

真实值只写本地忽略文件或服务器环境，不能写 .env.example 或 VITE_*。应用不读取根 .env；无数据库凭据也能运行 health，数据库访问不会伪装成功。

Makers CLI Key 已按用户授权保存为 Windows User 级持久 `MAKERS_API_TOKEN`；机器级写入权限不足。项目 [scripts/makers.ps1](scripts/makers.ps1)读取 Windows 变量供 CLI 使用，不将值保存到项目。作用域、用法和已验证的部署流程见 [部署验证记录](docs/operations/deployment.md)。数据库仍使用独立凭据。

## 训练模块配置

1. 使用明确授权的非生产库，按 [隔离脚本与安装顺序](db/README.md)核对。原新加坡测试库已建表，不要重复执行。
2. 在后端进程环境或忽略的 backend/.env.local 配置 FITNESS_ENV=development、FITNESS_ORIGIN=http://127.0.0.1:5173、FITNESS_PG_URL 和 FITNESS_PG_SECRET_KEY。URL、私钥只通过安全配置注入，不在终端打印或发给浏览器。管理 Key 与 Data API 私钥分开。固定业务时区 FITNESS_OFFSET_MINUTES 默认为 480，请按个人设置明确配置。FITNESS_SESSION_SECONDS 默认 604800。
3. 已有账号直接登录。仅在获准初始化个人账号后，从根目录运行 `backend/.venv/Scripts/python.exe backend/provision.py`，交互核对数据库主机、输入账号和不回显密码。只新增，不重置。当前仅创建验收用随机账号，没有默认个人密码。
4. 启动下列两个进程，打开首页登录。根路径查询参数 day、id 定位日期与详情。会话过期可重新登录，写入中断使用原页重试。/system 可单独检查进程。

## 本地启动

两个终端都从项目根目录启动：

```powershell
npm.cmd run dev:backend
```

```powershell
npm.cmd run dev:frontend
```

打开 <http://127.0.0.1:5173/>。系统状态页 <http://127.0.0.1:5173/system> 通过统一 API Client 调用 `/api/health`，显示实际结果；包含刷新检查与客户端 404 路由。

后端默认单进程，不启用热重载；修改 Python 后重启。前端使用 Vite 热更新。本地 API 文档：<http://127.0.0.1:8000/docs>。

```powershell
Invoke-RestMethod -Uri http://127.0.0.1:8000/health -NoProxy
Invoke-RestMethod -Uri http://127.0.0.1:5173/api/health -NoProxy
```

两者均返回 `{"status":"ok","service":"fitnessbot-api"}`。`/api/health` 是外部地址，Vite/Makers 剥离一次 `/api` 后交给内部 `/health`。它只表示进程存活，不检测数据库或模型。

## 测试、检查与构建

```powershell
npm.cmd run test
npm.cmd run lint
npm.cmd run format:check
npm.cmd run build
```

统一入口 `npm.cmd run verify` 先做工作流检查，再顺序执行以上本地检查。仅验证 Feature 记录和模板可运行 `npm.cmd run verify:workflow`。外部数据库、模型和部署的验证边界见[测试指南](docs/testing.md)。`npm.cmd run format` 应用格式化。前端：Vitest、Testing Library、tsc strict、Oxlint、Prettier。后端：pytest、Ruff、mypy strict。构建执行 TypeScript 检查、Vite 生产打包、Python 完整包生成与产物检查。

## 源码与 Makers 产物

```text
frontend/src/               app 路由、features/system、shared/api
backend/main.py             唯一 FastAPI 实例
backend/fitnessbot/          api、services、domain、repositories、infrastructure
backend/tests/              仅本地测试
scripts/backend.mjs         Python 3.10 开发/测试/检查命令
scripts/prepare-edgeone.mjs  从唯一后端源码生成完整函数包
cloud-functions/            生成产物，不手工编辑，不入库
```

Makers 项目根选整个仓库根，不选 frontend。edgeone.json 在安装阶段生成函数，前端输出 frontend/dist。生成器检查固定工作区目标后清理旧产物，只复制入口、完整 Python 辅助包和生产依赖；检查唯一入口及开发/敏感文件排除。

已按用户批准修复入口导入路径与 /system rewrite，发布到 fitnessbot-overseas 的 **Preview dpzvcnwytb1v**。首页/系统页/health 均 200，后台真实浏览器 API 调用成功，运行时为 Python 3.10.11。原新加坡库 FITNESS_PG 的专用测试表已通过 Python HTTP Data API 插入/查询/重复不重写验证，记录保留；Production 仍为原版本。

F-0002 时的 44 项 Python/11 项前端测试、静态/格式检查及官方 Makers 构建通过。`scripts/build-makers.ps1` 执行构建、官方路由生成和注册/精确 rewrite 检查，构建时清除管理 Key；发布命令与实际结果唯一维护在[部署报告](docs/operations/deployment.md)。本地构建、平台 Success 和真实运行分别记录。

F-0002 临时诊断源码默认关闭，Preview 测试开关在 F-0002 曾启用，T-12 已关闭，错误/缺失验证值均被拒绝。FITNESS_VALIDATION_TOKEN 按用户授权派生，保存在 Windows User 及 Preview，同名变量供后台读取，值不写项目。部署日志/限制已记录，未做资源极限压力测试；2 项 jsdom→parse5 开发依赖安全告警仍为维护项，见报告。

官方依据：[Makers Python](https://pages.edgeone.ai/document/python)、[官方 FastAPI 模板](https://github.com/TencentEdgeOne/python-fastapi-template)、[Vite react-ts 模板](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts)。
