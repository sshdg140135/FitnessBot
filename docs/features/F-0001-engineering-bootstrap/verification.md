# F-0001：验证与收尾

关联：[spec](spec.md)、[plan](plan.md)、[tasks](tasks.md)。

日期/执行者：2026-12-25 / Codex。结论：批准的最小工程范围通过，具备 completed 条件；未部署。

环境：Windows、Node 24.22.1、Python 3.10.20（backend/.venv）、TypeScript 7.1.2、React 19.3.1、Vite 8.4.6、Vitest 5.1.2、pytest 9.2.0。真实本地服务 + HTTP/浏览器检查；数据库测试明确使用 MockTransport，没有数据库/模型/云端证据。

无 Git：初始文件基线保存在 `.tools/engineering-baseline-20261225.json`，最终 55 份源码/测试/配置/依赖文件清单保存在 `.tools/engineering-verified-20261225.json`。最终清单 SHA-256：`1A43E51DD41FA7737D402DB65EEF4B52633F427A972D8CAC98F65C7CC48085C5`；这些文件是本机忽略的证据，关键结果保留在本文。

## 验收与最终证据

以下 npm 命令均在项目根目录执行；Python 子命令由 scripts/backend.mjs 切到 backend 并校验 3.10。

| AC / 任务 | 命令或操作 | 最终实际结果 | 结果 |
| --- | --- | --- | --- |
| 01 / T-02、05 | npm.cmd run dev:frontend；真实浏览器首页/system/未知路径 | Vite 启动；首页、状态页、客户端 404 与导航正常 | pass |
| 02 / T-03、05 | npm.cmd run dev:backend；HTTP GET localhost:8000/health | 单进程 Uvicorn 启动；200，固定 status=ok/service=fitnessbot-api | pass |
| 03 / T-05 | HTTP GET localhost:5173/api/health；浏览器 /system | 代理返回相同 200/JSON；页面显示服务运行正常及服务名 | pass |
| 01、03 / T-05 | 浏览器重新检查、/system 深链接刷新，读取页面错误日志 | 刷新/重试成功；最后 API Client 修复后再刷新通过；页面 error 日志为空 | pass |
| 02 / T-05 | GET localhost:5173/api/missing | 404、application/json、NOT_FOUND 与 request_id；没有 SPA HTML | pass |
| 04 / T-04、05 | npm.cmd run build（最终 API Client 改动后重跑） | tsc + Vite 成功；生成 1 个入口、15 个 helper；产物检查通过 | pass |
| 04 / T-05 | pytest 的 test_artifacts：生成目录插入旧文件再生成；Python -I 隔离导入 | 旧产物清理；无配置/测试；只有 api/index.py 创建 FastAPI；不依赖 backend 导入成功并返回 health 200 | pass |
| 05 / T-05 | npm.cmd run test（Python 最终结果）；npm.cmd run test:frontend（审查修复后） | Python 24/24；TypeScript 11/11，总计 35 项通过 | pass |
| 05 / T-05 | npm.cmd run lint；修复后 npm.cmd run lint:frontend | Ruff 全通过；mypy strict 16 份源码无问题；tsc strict/Oxlint 通过 | pass |
| 05 / T-05 | npm.cmd run format:check（最终版本） | 21 份 Python 文件已格式化；前端/根脚本 Prettier 检查通过 | pass |
| 06 / T-03、05 | Repository MockTransport 测试；配置/日志/HTTP 错误测试 | 缺配置零 HTTP 请求；401/403/跳转/429/503/超时/非法 schema 不误报成功；无秘密正文；health 不接数据库 | pass |
| 06、07 / T-07 | 文件检查、GitIgnoreSpec、JSON/TOML 和文档链接检查 | 真实配置/venv/产物被忽略，3 份 env.example 可维护；凭据模式扫描无命中；文档链接与格式检查通过 | pass |

额外工程检查：`uv pip check --python backend/.venv/Scripts/python.exe --cache-dir .tools/uv-cache` 验证 31 个已安装包全部兼容。最终文档检查为 45 份 Markdown / 242 个本地链接通过，Feature/索引状态一致，7 项任务 done，55 份验证文件未变化。

生产依赖按 Python 3.10/Linux 解析锁定，开发锁定约束使用同一生产版本；不把 Windows 本地通过称为 Linux/Makers 运行通过。生成源文件约 12 KB，仅源码计数，不是含依赖的平台包大小。

## 审查与修复

使用 code-review 流程审查 API/Service/Repository 依赖、前端请求/状态、配置/日志、生成安全与测试证据。

| 编号 / 影响 | 触发与后果 | 最终修复与复验 |
| --- | --- | --- |
| R-01 / 中 | API Client 的相对路径校验允许反斜杠；浏览器 URL 规范化可能改变目标来源 | client.ts:14 起的基址/端点校验拒绝反斜杠和空白；增加“拒绝且不发请求”测试，TS 11 项、类型/静态、构建、最终页面通过 |
| R-02 / 本地启动阻断 | Windows 受限环境下 Uvicorn --reload 子进程命名管道失败，不能用启动日志代表 API 可用 | scripts/backend.mjs:17 起默认单进程；宿主环境实际启动与直接/代理 health 均 200 |

结构/复用：页面 HTTP 集中于 shared/api，响应解码属于 system；Router 只转交 HealthService，数据库协议和 HTTP 实现在应用/基础设施两侧，可信连接由外部注入，不给 Service 暴露任意 SQL。当前规模无需引入查询缓存、通用 CRUD 或额外运行服务。没有剩余验收阻断项。

首轮 Ruff Depends 参数告警已改为 Annotated；两项日志测试的捕获方式改为显式 StringIO，实际 JSON 日志断言通过。pytest 保留 2 个 FastAPI/Starlette 第三方弃用提示；npm 保留本机既有 always-auth 配置提示，没有修改全局设置或隐藏告警。

## 明确未执行与限制

- Makers 云端入口发现、helper 实际落盘、ASGI 配置注入/lifespan、平台 SPA fallback 与完整依赖包尺寸：not-run；本阶段未发布云端，保留架构验证项。
- 真实 Data API 身份、数据库连接、行隔离、SQL RPC/事务、迁移、Blob、模型：not-run；不在本 Feature 批准的最小工程范围，ADR-0002 仍 proposed。
- 本地自动化初次受 Windows 沙箱子进程/回环访问限制；最终服务通过宿主环境启动，并以无代理 HTTP/真实浏览器验证。常规开发默认命令已采用单进程。

## 开发完成后的同步矩阵

| 必查项 | 结论 | 文件/依据 |
| --- | --- | --- |
| spec | 已更新 | 最终范围、health 路径、排除项与 completed 条件对齐 |
| plan | 已更新 | 官方来源、最终分层/工具、单进程启动、URL 校验与平台差距 |
| tasks | 已更新 | T-01 至 T-07 交付与最终验证证据齐全 |
| verification | 已更新 | 最终版本 35 项测试、构建/格式/静态、真实 HTTP/浏览器、审查及限制齐全 |
| 架构文档与 ADR | 已更新 | 总览、前端、后端、数据、部署的当前实现状态；ADR-0001 仅更新实施证据，不改变决策；其他 ADR 无需改变 |
| 相关测试/Agent 评估集 | 已更新 / Agent 不适用 | backend/tests 与前端 2 个测试文件对齐最终行为；本阶段无 Agent/Prompt/工具执行 |
| 产品/契约/运行说明 | 已更新 / 产品无需更新 | README、development、testing 及 health 契约对齐；没有新增业务规则，无需改产品文档 |
| docs 索引/归档 | 已更新 / 不归档 | 当前工程 Feature 标 completed；保留活动目录供审阅，未启动后续 Feature |

## 交付判断

用户要求的前端启动、health、前端调用后端、构建、基础测试全部有实际通过证据；格式/静态与同步矩阵已完成。F-0001 为 completed，完成表示本地工程初始化交付；部署状态为未部署。未开发训练、饮食、登录、Blob 或 Agent，未安装 LangChain、psycopg 或 ORM，未写入真实凭据。
