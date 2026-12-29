# F-0001：工程初始化方案

关联：[spec](spec.md)、[tasks](tasks.md)、[verification](verification.md)。

方案确认：approved（本轮用户明确要求按已确认架构开始工程初始化；以下可逆工具选择由 AI 在授权范围内落实）。日期 2026-12-25。当前无 Git，源码/构建配置基线保存为忽略目录 `.tools/engineering-baseline-20261225.json`。

## 官方核对与现状

- 已读取 [Makers Python 官方文档](https://pages.edgeone.ai/document/python)和 [官方 FastAPI 模板](https://github.com/TencentEdgeOne/python-fastapi-template)的 README、`cloud-functions/api/[[default]].py`、requirements。模板直接创建 FastAPI，内部 `/health`；本项目沿用已接受的 `api/index.py` 组织，不复制模板的 Next.js 前端或演示业务。
- 已读取 [Vite react-ts 官方模板](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts)的 package、app/node tsconfig。现有 React 19.3.1、Vite 8.4.6 与插件 6.4.0 保留，启用独立 tsc 检查。
- 实际源码为三个 JSX/CSS 文件和 backend/main.py；生成脚本只复制一个文件。实际 Node 为 24.22.1，已有 backend/.venv 为 Python 3.10.20；Windows 使用 npm.cmd，避免 PATH 中不可执行的同名 npm。

## 模块与契约

| AC | 文件/模块 | 实施 |
| --- | --- | --- |
| 01、03 | frontend/src/app、features/system、shared/api | React Router 客户端路由；fetch Client 统一 HTTP/解析/取消处理；health 运行时校验、加载/失败/刷新 |
| 01、04、05 | TS/Vite、测试与格式配置 | TS strict；Vitest + Testing Library；官方模板 Oxlint；Prettier；生产 build 前 tsc |
| 02、05 | backend/main.py、fitnessbot/bootstrap、api/health、services/health | 唯一 app 入口；Router → HealthService → 受控 DTO；仅存活检查，不依赖数据库 |
| 05、06 | domain/errors、repositories/postgres、infrastructure/makers_pg | 语义 Protocol 与可注入连接/HTTP 客户端的只读访问探测；缺配置先报错；MockTransport 验证请求及安全错误映射，非真实数据库连接 |
| 05 | infrastructure/settings、infrastructure/logging | SettingsSource 显式加载配置，开发只读 backend/.env.local/进程环境；JSON 日志仅方法/安全路径/状态/耗时/request_id，不打印请求头、查询或错误正文 |
| 04 | scripts/prepare-edgeone.mjs、产物检查 | 明确源码清单复制入口与完整 fitnessbot 包；检查目标绝对路径在工作区内后清理旧产物；拒绝辅助入口；测试与 .env 不打包 |
| 07 | README、docs/development.md、架构及本 Feature | 对齐本地命令、依赖、health 路径、实现/平台差距与最终证据 |

health 外部 `/api/health` → 本地 Vite/平台剥离 `/api` → FastAPI `/health`。成功 JSON 固定 status/service，不返回版本、配置或数据库状态。未知 API 返回 JSON 404。前端变量仅公共 API 前缀/开发代理地址；服务器密钥不进入 VITE_*。

Repository 不开放业务 CRUD 或任意 SQL。HTTP 探测仅访问配置的 HTTPS REST 根并检查有效 JSON 响应，凭据头显式注入；不从环境私钥猜认证协议。其成功仅代表该 HTTP 请求通过，不等于迁移、行隔离或事务验证。

## 取舍与限制

客户端路由 + 原生 fetch 足够当前两个页面，不引入 SSR、查询缓存或全栈平台适配器。按现有已确认架构先保留 SPA 自动识别，不预加宽泛 rewrite；云端深链接待验。

Python 生产/开发依赖分别锁定，开发用 pytest、Ruff（格式/静态）、mypy strict；uv 安装适用于当前无 pip 的已存在虚拟环境。前端依赖由 lockfile 固定。LangChain/Blob/业务表不进入依赖或产物。

SettingsSource 保持平台边界；本地环境读取不作为 Makers 云端环境注入证据，缺数据库参数不会阻止无数据库的 health，但访问 Repository 明确失败。默认无自动重试，避免误报连接与副作用。

最终本地后端命令采用单进程 Uvicorn，不默认启用热重载；Windows 受限环境实测重载子进程命名管道失败，修改 Python 后手动重启即可。前端同源地址校验拒绝反斜杠与空白，避免浏览器 URL 规范化改变目标来源。

## 验证计划（项目根目录）

| AC | 命令/操作 | 通过标准 |
| --- | --- | --- |
| 01、03 | npm run dev:frontend + 浏览器 `/`、`/system`、未知页面；真实 fetch | 页面加载、health 实际成功、路由正常 |
| 02、03 | npm run dev:backend；直接 `/health` 与 Vite `/api/health` | 200/JSON 与契约一致 |
| 04 | npm run build；生成包隔离导入及唯一入口/敏感文件检查 | TS/打包通过，完整包可导入，唯一入口，原有残留不保留 |
| 05 | npm run test；npm run lint；npm run format:check | pytest/TS 测试、Ruff/mypy/Oxlint、Prettier 全通过 |
| 06 | 缺配置、HTTP 成功/超时/错误 MockTransport 用例 | 无请求/明确错误；HTTP 替身不冒充真实连接 |
| 07 | 文档链接、同步矩阵、审查与最终源文件哈希 | 权威正文与证据一致，状态不夸大 |

本阶段不执行 makers deploy、数据库/Blob 操作或模型调用。真实云端与数据库集成不在本 Feature 的批准验收范围。
