# Makers 部署验证与操作记录

## 已完成组修改与向下应用 Preview（2026-12-30）

[部署详情 dptmavpazeqy](https://console.cloud.tencent.com/edgeone/pages/project/makers-xgebpvvubqjt/deployment/dptmavpazeqy) 为 Success，UsedInProd=false。Production 仍为 dppo46gs3lp2。进行中和已结束的训练均可原地修改已完成组，向下应用包含下方已完成组。

发布前 `npm.cmd run verify` 通过（8 项工作流、72 项后端、32 项前端测试及构建），隔离目录通过 Makers 路由检查。发布后在 Edge 390×844 核对首页 200、本版 JS/CSS、health 200 和未登录训练接口 401。云端检查未写入训练数据。

2026-12-30 用户确认本次优化完成。验收状态见 [F-0004 T-14](../features/F-0004-training/verification.md#t-14-向下应用包含已完成组)。

## 组内改数与向下应用 Preview（2026-12-30）

[部署详情 dpig7j513v9b](https://console.cloud.tencent.com/edgeone/pages/project/makers-xgebpvvubqjt/deployment/dpig7j513v9b) 为 Success，UsedInProd=false。Production 仍为 dppo46gs3lp2。此版包含训练中的组内自动保存及「重量向下应用」「次数向下应用」。

发布前 `npm.cmd run verify` 通过（8 项工作流、71 项后端、30 项前端测试及构建），隔离目录通过 Makers 构建和路由检查。发布后用 Edge 390×844 确认首页 200、加载本次 JS 和 CSS、health 200、未登录训练接口 401。云端检查未修改训练数据。

## 感受与时间弹层 Preview（2026-12-30）

[部署详情 dp806qsay1f8](https://console.cloud.tencent.com/edgeone/pages/project/makers-xgebpvvubqjt/deployment/dp806qsay1f8) 为 Success，UsedInProd=false。Production 仍为 dppo46gs3lp2。此版包含起止时间并排、按开始日期归档、固定高度文本框和固定底栏。

发布前 `npm.cmd run verify` 通过（8 项工作流、70 项后端、29 项前端测试及构建），隔离目录通过 Makers 构建和路由检查。发布后用 Edge 390×844 确认首页 200、加载本次 JS 和 CSS、health 200、未登录训练接口 401。

## 动作卡片交互 Preview（2026-12-30）

[部署详情 dpxb05yz65xm](https://console.cloud.tencent.com/edgeone/pages/project/makers-xgebpvvubqjt/deployment/dpxb05yz65xm) 为 Success，UsedInProd=false。Production 仍为 dppo46gs3lp2。此版包含训练与模板动作菜单、拖动排序入口及逐组感受标签。

发布前 `npm.cmd run verify` 通过（8 项工作流、70 项后端、28 项前端测试及构建），隔离目录通过 Makers 构建及路由检查。发布后以 Edge 390×844 核对首页 200、加载本次构建的脚本、health 200、未登录训练接口 401。云端烟测未写入训练数据。

## F-0004 训练模块 Preview（2026-12-30）

[部署详情 dpdmdjojwkpw](https://console.cloud.tencent.com/edgeone/pages/project/makers-xgebpvvubqjt/deployment/dpdmdjojwkpw) 为 Success，UsedInProd=false。Production dppo46gs3lp2 保持不变。基线 19aba62 加工作区来源校验适配，沿用已绑定的隔离测试数据，无迁移。访问使用控制台签名预览，链接有时效。

Preview 保持 FITNESS_ENV=test，设置 FITNESS_VALIDATION_ENABLED=false 和 FITNESS_ORIGIN=makers-preview。要求本项目 HTTPS Origin，公开 Host 匹配时校验精确域名，内部代理替换 Host 时还要求浏览器 Sec-Fetch-Site 为 same-origin。此模式不适用于 Production。实际发布和浏览器验证见 [T-12](../features/F-0004-training/verification.md)。

## F-0002 历史发布

状态：**completed：工程已修复并发布到原项目 Preview，核心云端验证通过。** 更新时间：2026-12-29。

对应 [F-0002 spec](../features/F-0002-makers-cloud-validation/spec.md)、[plan](../features/F-0002-makers-cloud-validation/plan.md)、[tasks](../features/F-0002-makers-cloud-validation/tasks.md)、[verification](../features/F-0002-makers-cloud-validation/verification.md)。本次只验证工程，不上线完整产品。

## 本次发布结果

| 检查 | 实际结果 |
| --- | --- |
| 项目/版本 | fitnessbot-overseas / makers-xgebpvvubqjt；Preview **dpzvcnwytb1v / Success**；UsedInProd=false |
| 首页与深链接 | `/`、`/system` 均 200，包含 React 页面；后台独立 Edge 实际加载系统页成功 |
| 前端调用后端 | headless 浏览器显示“服务运行正常”和 fitnessbot-api，无错误提示；使用真实云端 API |
| FastAPI health | `/api/health` → 200，status=ok、service=fitnessbot-api，有应用 request_id |
| Python/配置 | runtime → 200；Python **3.10.11**、environment=test、标记 F-0002-20261225、database_configured=true |
| 验证访问控制 | 无 Token/错误 Token 均为应用 JSON 404；内部 helper 路径 JSON 404，未暴露源码 |
| 真实 Data API | Python HTTP 适配完成插入并查询；相同 UUID 再调用 inserted=false、query_verified=true |
| 持久化证据 | `6eb2b92c-6498-40d4-927a-69ba7c728874`，marker=fitnessbot-cloud-validation；管理 SQL 只查该 ID，返回已保存记录 |
| 原库/绑定 | fitness_bot / makers-bdp5jenm，READY/ap-singapore；原 FITNESS_PG 绑定 pgbind-qn0ey5he 保留 |
| 测试表/权限 | 原已批准 SQL 5/5；显式 pg_catalog 查询 RLS=true，anon/authenticated 无测试表 SELECT/INSERT 权限 |
| 地域/日志 | metadata.actualRegions.overseas=ap-singapore；新部署日志已读取，54 条消息，云端 Node v22.21.1 |
| Production | **仍为 dppo46gs3lp2，UsedInProd=true**；未发布/回滚 Production，未创建新项目或数据库 |

[本次控制台版本](https://console.cloud.tencent.com/edgeone/pages/project/makers-xgebpvvubqjt/deployment/dpzvcnwytb1v)。Preview 签名地址只在会话中使用，不写文档。

## 修复与验证

用户先批准 A-01～A-05（仅测试表和 Preview），2026-12-29 在排查后明确“修复并且发布”。已按该授权完成：

- backend/main.py 在业务 import 前补充入口所在目录到 sys.path，解决 Makers 按文件加载时找不到 api/fitnessbot 的问题；源码仍由生成脚本复制，不手改平台 app.py。
- 产物测试从 bundle 根使用 importlib 加载入口，不再预先加 api 目录。该测试在旧入口失败，修复后通过。
- edgeone.json 仅增加 `/system → /index.html` rewrite，保留 `/api`；[build-makers.ps1](../../scripts/build-makers.ps1)执行官方 build、generate-routes 和注册/精确 rewrite 检查。

| 本地检查 | 结果 |
| --- | --- |
| `npm.cmd run verify` | 格式、Ruff/mypy、TypeScript/Oxlint、44 Python/11 前端测试、生产构建与生成包检查全部通过 |
| `scripts/build-makers.ps1` | 官方完整 build 通过（37,954 ms），1 Python function / 20 helpers；路由生成与检查通过 |
| Python/Linux | pydantic_core wheel 为 cp310/manylinux；云端实际运行 Python 3.10.11 |
| 包尺寸 | 原生函数目录 13,594,948 bytes（未压缩）；生成源码包 22,591 bytes；平台接受部署，目录大小不等于平台计量规则 |
| 凭据扫描 | 发布前 838 个产物/修复文件无 Makers Key 或验证值字面量；产物清单摘要 9fc064b793ae073079153b4c86d2063e9e2e495e0fdb4aef350de1e1693700fe |

前一版 dpc2n71wibg0 的 API/深链接 404 已解决。云端当时已注册 API，故“未注册”的初步推断已修正；主问题是 Python helper 导入路径与缺少 SPA fallback。原 pg_tables 查询的 566 通过显式 pg_catalog 查询解决。完整失败、对照和最终证据保留在 Feature verification。

## CLI 与系统变量

Makers CLI 使用 .tools/makers-cli 中官方 @edgeone/makers 1.0.2。管理 Key 按用户授权保存在 Windows **User 级持久 MAKERS_API_TOKEN**（HKCU/Environment），供本账户下项目使用；Machine 级写入曾被 Windows 拒绝，不声称所有账户共享。

[scripts/makers.ps1](../../scripts/makers.ps1)按 User → Machine → 当前进程读取，不写项目、.env 或文档，不读取私有登录缓存。新终端继承系统变量，已有进程不会自动刷新。管理 Key 只用于控制面，不当作数据库私钥或前端变量。

在根目录使用：

```powershell
.\scripts\makers.ps1 whoami --json
.\scripts\makers.ps1 env list --mask -e preview --json
.\scripts\build-makers.ps1
.\scripts\makers.ps1 deploy .edgeone -e preview --platform skill-codex --skip-ai-gateway-sync --json
```

构建脚本清除构建进程的管理 Key；发布脚本从系统读取。发布须沿用当前关联，先核验版本和 scope，不传新项目名。env list 默认会显示值，必须 --mask 并只记录名字；本次未运行 env pull 或 db credential。

## 测试配置与复测

| Preview 变量 | 用途/当前设置 |
| --- | --- |
| FITNESS_ENV | test |
| FITNESS_VALIDATION_ENABLED | true；临时诊断源码默认关闭，当前按测试授权启用，后续可在控制台关闭并重新部署生效 |
| FITNESS_VALIDATION_MARKER | F-0002-20261225，公开合成标记 |
| FITNESS_VALIDATION_TOKEN | 用户指定口令在内存派生 SHA-256 十六进制值，Windows User 与 Preview 同名变量长度 64；不写原值/派生值到项目 |
| FITNESS_PG_URL / PUBLISHABLE_KEY / SECRET_KEY | 原 FITNESS_PG 绑定由平台注入；仅服务器使用私钥，不提取到本地/前端 |

派生满足长度格式，不增加原口令的熵；仅用于短期工程诊断，不复用为业务鉴权。浏览器只调用公开 health，不接收管理 Key、DB 私钥或验证值。

诊断要求 test + enabled + 有效 X-Validation-Token，且不出现在 OpenAPI。runtime 只返回版本/公开标记/配置存在标志；配置存在不代表连接成功，实际连接证据为本次 Data API 插入/查询。

POST `/api/v1/diagnostics/database` 只接受 run_id UUID，固定专用表/字段/marker。先查同 UUID，不存在才插入，再查保存结果；重复查询不会重写。私钥按已核对 SDK 使用 apikey 与 Bearer key，验证 Token 不转发数据库。HTTP 5 秒、整体 20 秒，无自动重试/跳转；未知写入结果须先查询同一 run_id，不换 ID 盲写。

原库绑定与专用测试表不重建，记录保留；未删除或修改任何非测试数据。Preview 版本与 Production 分开，但数据库绑定不自动隔离数据，未来业务阶段另设计资源隔离。

## 限制与待处理项

核心功能验证无未解决失败，以下为本次报告的实际边界：

- 官方 Functions：Python 3.10、Free 单函数含依赖 128 MB、请求/响应 6 MB、默认 30 秒；maxDuration 范围 10–120 秒，免费套餐实际可调上限未压测。本次无 Agent，不据小请求推断压力、并发或最大时限。
- 官方 PG：public 范围，Free 单库 100 MB、管理 SQL 15 秒/200 行、服务端 Data API 30 秒、闲置 7 天暂停；不使用 TCP 连接串或 psycopg，不用假保活/付费升级绕过限制。
- 官方 CLI 已读取部署日志；未提供本次可用的应用运行日志自动检索命令。应用 HTTP 的 request_id 已记录，可在控制台关联；不宣称已自动提取应用日志。性能/熔断/容量极限未做压力测试。
- npm audit 的 2 个 high 项来自同一开发依赖链 jsdom@26.1.0 → parse5，[GHSA-wp8c-jm64-5g84](https://github.com/advisories/GHSA-wp8c-jm64-5g84)。不影响本次业务无关的云端运行；未做 jsdom 大版本升级或 audit fix --force，留作依赖维护项。
- Preview 链接带临时签名，有访问时效和平台网络限制，不当作长期产品地址；文档不保存签名参数。

ADR-0001/0006 的已接受决策不变，验证状态已同步；ADR-0002 的业务身份/SQL RPC 方案仍 proposed。本次只验证临时表的 HTTP 协议，不代表接受业务鉴权或事务方案。
