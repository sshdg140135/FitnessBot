# F-0002：验证方案与操作边界

关联：[spec](spec.md)、[tasks](tasks.md)、[verification](verification.md)、[操作清单](../../operations/deployment.md)。更新 2026-12-29。

用户已批准日志模块改名、A-01～A-05 与临时验证值配置，2026-12-29 再明确“修复并且发布”。全部工程修复/验证完成，新 Preview dpzvcnwytb1v 正常；原 F-0001 工程边界及业务设计不变，不更新 Production。

## 操作前已核实的对象（历史基线）

| 对象 | 实际只读结果 |
| --- | --- |
| CLI | @edgeone/makers 1.0.2，preview/--platform/db 管理能力存在；Windows User MAKERS_API_TOKEN 认证成功 |
| 项目 | fitnessbot-overseas / makers-xgebpvvubqjt；Normal；overseas；工作空间 zone-3yzf9u1zuabg 与 CLI 一致 |
| 数据库 | fitness_bot / makers-bdp5jenm；READY；ap-singapore；同工作空间 |
| 表/绑定/预览变量 | db tables、db bindings、env list --mask -e preview 均 total=0 |
| 配额/既有版本 | plan-free，数据库 Used=1/Limit=2；既有 Production 部署 dppo46gs3lp2 为 Success |

## 官方依据

[CLI](https://makers.edgeone.link/document/makers-cli)、[Python](https://pages.edgeone.ai/document/python)、[Functions](https://pages.edgeone.ai/document/cloud-functions)、[edgeone.json](https://pages.edgeone.ai/document/edgeone-json)、[React](https://react.dev/learn/build-a-react-app-from-scratch)、[Vite 静态部署](https://vite.dev/guide/static-deploy.html)、[PG SDK](https://makers.edgeone.link/document/postgresql-sdk-reference)、[权限](https://makers.edgeone.link/document/postgresql-permissions-and-security)、[限制](https://makers.edgeone.link/document/postgresql-management-and-limitations)。React/Vite 网页传输不完整后已读取其官方仓库 Markdown 正文。

官方已发布 @edgeone/makers-pg 0.0.2 的 apikey/缺省 Bearer key 与 /rest/v1 已核对；本次 Python 专用测试适配在真实平台插入、查询和重复查询均通过。仅使用绑定的服务器私钥，诊断 Token 不转发；不据临时表协议验证接受业务身份/SQL RPC 方案。

## 本地实现

- scripts/makers.ps1 从 Windows User → Machine → 当前进程环境读取 MAKERS_API_TOKEN，只给 CLI 进程使用，不写项目文件；完整转发 CLI 参数。
- Settings 新增 validation_enabled、validation_token、validation_marker。默认关闭，仅环境为 test 且有有效私密 Token 才开放 `/api/v1/diagnostics/runtime` 和 POST `/api/v1/diagnostics/database`；health 契约不变。
- 诊断 Router → ValidationService → 专用 Repository Protocol → HTTP 适配。表名、marker、字段和查询固定；请求只接收 run_id UUID，不接受 URL/SQL/表名。每个 HTTP 期限 5 秒、不跟随跳转、不自动重试。
- 整体诊断执行期限 20 秒，给默认 30 秒平台时限留余量；整体超时也返回 unknown 并要求查询同一 run_id。
- 先查询 UUID，已存在且 marker 匹配则直接返回；不存在才插入，再按 UUID 校验。写入超时或写后查询失败报告 unknown，后续同 UUID 先查询；不能把多次 HTTP 说成一个事务。
- 新建表 SQL 只操作该测试表；不用 IF NOT EXISTS 掩盖名称冲突。托管 SQL 逐条提交，创建/权限步骤全部通过才启用诊断；不自动清理表或数据。
- 日志模块为 infrastructure/app_logging.py，规避 Makers 对嵌套 helper 标准库同名文件的限制；bootstrap 与诊断 Router 引用同步，生成副本通过脚本更新。

## 本地平台实测与调整

首次 Makers build 在发现 1 个 Python function 后拒绝 logging.py，依用户要求暂停并提出改名。明确获批后执行改名，Python 44 项测试、Ruff/mypy、格式复验通过；第二次官方 `build --mode prod --json` 完整通过（43,365 ms）。生成路由仅 /api，20 个 helper；React TypeScript/Vite 构建通过。

uv 日志显示本机安装解释器为 Python 3.12.9，但产物 pydantic_core WHEEL 标记 cp310/cp310/manylinux2014_x86_64，原生库文件为 cpython-310-x86_64-linux-gnu.so，目标为 Python 3.10/Linux。不能据安装工具解释器推断云端运行版本；实际版本、配置注入与路由仍由 Preview 验收确认。控制台 Node 设置与本地配置的差异、安全告警详见运维报告，不擅自降级或改云端设置。

## 已批准云端步骤与当前进展

1. 在已确认项目绑定已有 fitness_bot，alias=FITNESS_PG；不创建/删除库，不改地域或套餐。绑定会由平台注入数据库变量，不提取密钥。
2. 在该库执行 [专用建表 SQL](../../operations/sql/f-0002-probe-table.sql)；开启 RLS，撤销 PUBLIC/anon/authenticated 对此表的访问。创建前复核表名仍不存在。
3. 用户随后明确指定临时口令由 AI 配置：在内存派生 SHA-256 十六进制值，保存到本机 Windows User 与 Preview 同名 FITNESS_VALIDATION_TOKEN；配置公开测试变量，保持现有长度校验。FITNESS_PG_* 由平台绑定管理，不把 MAKERS_API_TOKEN 当数据库私钥。
4. 复核本地完整产物和项目关联后，用 `deploy .edgeone -e preview --platform skill-codex --skip-ai-gateway-sync --json` 上传本次已构建产物；官方 CLI 支持目录部署，无需在带管理 Key 的发布进程重新 npm ci。只发已有项目 Preview，不传新项目名称，不更新 Production 版本。
5. 核验 SPA/health/内部路径、运行配置及一次合成记录插入/查询；读取日志/限制；发现架构不符立即停并提交调整建议。测试表和记录保留作证据，不擅自清理。

Preview 与 Production 的应用发布分开，但数据库绑定不等于数据自动隔离。操作前已有库无表；本次只新增/访问专用测试表。正式业务阶段另落实测试/生产资源隔离。

首次版本 dpc2n71wibg0 曾出现 API/深链接 404，按要求暂停并排查；修复后 1～5 已完成。新 Preview dpzvcnwytb1v 页面/health/runtime 正常，真实 Data API 校验成功，Production 仍为 dppo46gs3lp2。显式 pg_catalog 查询 RLS=true，匿名/登录角色权限 false；旧未限定目录查询的 566 不代表数据库失败。

## 平台不符后的修复方案（approved）

批准依据：2026-12-29 用户在排查报告后明确“修复并且发布”。实施入口 bootstrap、真实加载方式的产物测试、精确 /system rewrite 和官方本地构建/路由生成检查，发布原项目 Preview，继续 A-05。Production、库绑定和测试表不重建。

本轮命令：先运行后端产物测试确认旧入口失败；修复后执行 `npm.cmd run verify`，再运行 `scripts/build-makers.ps1`（新增：官方 build → generate-routes → 原生注册/精确 rewrite 检查，构建进程清除 Makers 管理 Key）。发布使用现有 `scripts/makers.ps1 deploy .edgeone -e preview --platform skill-codex --skip-ai-gateway-sync --json`。云端验证首页/深链接/health/runtime、关闭或错误 Token 失败路径、固定测试 UUID 插入/查询/重复查询、部署日志与资源说明。前端实际 API 调用尽量通过后台浏览器验证，不操作用户正在使用的窗口。

2026-12-29 排查修正：云端 Deployment.MetaData 已含 /api → api-python，因此不能以缺少本地 routes.json 解释 API 404。实际 Makers 加载器只加入 bundle 根，而 helper 在 api/fitnessbot；隔离运行该加载器复现 No module named fitnessbot。只在副本为入口补充所在目录后，ASGI 识别与 health=200。/system 的 fallback 缺失独立成立；新签名复验故障仍在。

最终实现：backend/main.py 在业务 import 前补充入口目录，生成器继续复制源码；产物测试从 bundle 根按文件动态导入，不预加 api 目录。edgeone.json 仅精确 /system rewrite，build-makers.ps1 完成官方构建、路由生成/检查并清除构建进程管理 Key。新 Preview 已通过真实浏览器、health/runtime、受限 Data API 与部署日志检查；库/表不重建，accepted 架构不变。

验证命令：已有 `node scripts/backend.mjs test/lint/format:check`；官方 `build --mode prod --json`，路由生成及产物检查；Preview 只读 health/页面/诊断与已授权 Data API。先加入能暴露旧导入布局的失败检查，再验证源码入口修复。SQL 目录复核已通过显式 pg_catalog 名称，RLS=true；Node 实际 v22.21.1。

## 验证计划

本地：新增诊断关闭/鉴权/配置、固定 HTTP 路径与请求头、已有/新记录、并发冲突、写超时/结果未知测试；Ruff/mypy、生产构建与生成包隔离导入。Makers 本地 build 验证真实打包选择，必要时临时停止本项目 Vite 避免 Windows 锁定，完成后恢复。

云端：仅审批后执行操作单；变量值由用户配置，脚本只读取，不回显。记录部署 ID、环境、代码摘要、HTTP/浏览器结果、request_id、合成 run_id 与日志摘要；签名 URL/密钥不进文档。缺真实证据不得标通过。
