# F-0002：验证记录

关联：[spec](spec.md)、[plan](plan.md)、[tasks](tasks.md)、[运维报告](../../operations/deployment.md)。2026-12-29 / Codex。

当前结论：**completed：批准范围内的修复、原项目 Preview 发布及真实云端验证完成。** 原 Production 未更新，测试表和合成记录保留；不代表完整产品上线。

## 验收结果

| AC | 实际证据 | 结果 |
| --- | --- | --- |
| 01 | 系统 User 变量供 CLI 使用、原关联/认证正常；发布前 838 个产物/修复文件无管理 Key/验证值字面量 | pass；Machine 写入权限限制已记录 |
| 02 | 原项目/新加坡库 READY、原 FITNESS_PG 绑定仍为 1；原 Production 保留 | pass |
| 03 | 本地全部检查及 Makers 构建通过，唯一 Python 入口；Preview 首页/深链接 200，后台真实 React API 调用成功，helper 不暴露 | pass |
| 04 | runtime 实测 Python 3.10.11、test、公开配置标记及 DB 配置；错误/缺失 Token 均 JSON 404 | pass |
| 05 | 专用表原 SQL 5/5，显式 pg_catalog 查询 RLS=true、anon/authenticated 权限 false，未改其他表 | pass |
| 06 | Python HTTP Data API 插入并查询，重复相同 UUID 不重写；管理 SQL 查询该 ID 为 1 行 | pass，真实平台数据 |
| 07 | 部署日志 54 条、真实版本/地域/包大小/请求 ID 已记录；官方限制与未做的压力/自动运行日志检索明确列出 | pass，范围及限制见下文 |
| 08 | spec、plan、tasks、verification、架构/ADR、测试、运行说明及索引同步 | pass |

## 最终本地版本

Windows、Node 24.22.1、backend/.venv Python 3.10.20。无 Git 仓库，本次未初始化或提交 Git。

| 检查 / 命令（项目根，另有注明） | 结果 |
| --- | --- |
| 产物测试按 bundle 根动态加载（修复前） | 1 failed，能暴露旧入口的导入失败；没有预加 api 目录 |
| `npm.cmd run verify`（修复后） | exit 0：格式、Ruff/mypy 21 文件、TS/Oxlint、44 Python/11 Vitest、生产构建全部通过 |
| `scripts/build-makers.ps1` | 官方 build 37,954 ms，1 Python function / 20 helpers；generate-routes 与精确 /system rewrite 检查通过 |
| 生成包检查 | 唯一 api/index.py、完整 helper、源包 22,591 bytes；开发/敏感文件排除 |
| 原生包 | 807 文件、未压缩 13,594,948 bytes；pydantic_core WHEEL 为 cp310/manylinux；不能将目录大小等同平台计量 |
| 发布前等值扫描 | 838 文件无 Makers Key/验证值匹配；清单 SHA256=9fc064b793ae073079153b4c86d2063e9e2e495e0fdb4aef350de1e1693700fe |
| 最终文档/凭据检查 | 44 份 Markdown 无失效本地链接，spec/索引均 completed、无剩余 blocked/doing 任务；929 个文档/源码/产物无管理 Key/验证值字面量 |

pytest 有第三方弃用与受限环境缓存写入警告，未影响结果；npm 有既有配置警告及 2 项开发依赖安全告警，未宣称已消除。

修复源码：main.py 在业务 import 前加入入口目录，保留唯一 FastAPI 实例；生成器继续复制源码。产物测试使用 importlib 和 bundle 根，不再人工补 api 搜索路径。edgeone.json 仅 rewrite /system，Makers 构建脚本清除构建进程管理 Key 并校验注册；不手改平台 app.py。

## 最终云端验证

发布：fitnessbot-overseas / makers-xgebpvvubqjt，**Preview dpzvcnwytb1v / Success / UsedInProd=false**。metaData 含 /api → api-python 与精确 /system rewrite，actualRegions.overseas=ap-singapore。发布仍用 --platform skill-codex，未传新项目名。

| 操作 | 实际结果 |
| --- | --- |
| GET /、GET /system | 均 200 HTML，包含 React root；深链接服务器加载正常 |
| 独立 headless Edge | Hidden 窗口、全新临时 profile；真实系统页显示“服务运行正常”、fitnessbot-api，无 error/loading，exit 0；未操作用户窗口 |
| GET /api/health | 200，status=ok/service=fitnessbot-api；request_id=27715d3b3de2464e90069431e42f64e4 |
| 带正确 Token 的 runtime | 200，Python 3.10.11、environment=test、marker=F-0002-20261225、database_configured=true；request_id=a1b3059e9aa24894826727c0a449181f |
| 无 Token/错误 Token | 404 JSON NOT_FOUND，包含应用 request_id；在请求数据库前拒绝 |
| helper 负向路径 | /api/fitnessbot/bootstrap.py → 404 JSON，未泄露源码 |
| POST database（首次） | 200，inserted=true、query_verified=true；request_id=a67243a2798c4b88b9fdc7af46c8d2cb |
| POST database（相同 UUID） | 200，inserted=false、query_verified=true；request_id=9162c0a382d44c8599e8788a100f6fee |
| 管理 SQL 独立核对 | 只 SELECT id/marker/created_at，WHERE 本次 UUID；1 行，marker 正确，保存于 2026-12-29T02:17:33.579Z |
| 新部署日志 | 官方 LogUrl 200、54 条消息；Node v22.21.1，复用已生成 routes.json，Functions completed 19420 ms，部署阶段成功 |
| 版本历史 | 新 Preview dpzvcnwytb1v、旧失败 Preview dpc2n71wibg0、原 Production dppo46gs3lp2；仅原 Production UsedInProd=true |

本次合成 UUID：`6eb2b92c-6498-40d4-927a-69ba7c728874`。不删除表或记录，不处理非测试数据。真实凭据只由系统变量/平台绑定提供，未提取 DB 私钥；Preview 签名 URL 不保存到文档。

## 历史失败与原因修正

- 首次 Makers build 拒绝 logging.py 标准库同名文件；已按用户批准改为 app_logging.py、同步引用并重新生成。
- 旧 Preview 首页 200、API/系统页 404，平台 Success 不等于正常运行。2026-12-29 MetaData 证明当时 API 已注册，之前“未注册”的猜测已修正。
- 实际平台加载器只加入 bundle 根，helper 在 api/fitnessbot；隔离运行复现 No module named fitnessbot。补入口路径的独立副本 health=200，最终新 Preview 也为 200，根因修复得到云端确认。
- 原产物测试主动预加 api 目录，掩盖平台差异；最终测试已移除该补偿。
- SPA needsFallback=false 且无 rewrite，/system 无对应静态文件；精确 rewrite 后云端/后台浏览器均通过。
- 原未限定 pg_tables 查询被网关拒绝（566）；同样条件改 pg_catalog.pg_tables/pg_class 均通过，RLS=true。内部网关拒绝规则未公开，不宣称所有 catalog 都不支持。

隔离排查副本位于 .tools/diagnostics：route-analysis-b529744e14、native-loader-daef90f992、native-entry-bootstrap-577fd7013a。仅用于分析，不关联/发布另一项目；原始日志/签名地址不进仓库。

## 审查与实际限制

入口 bootstrap 仅由固定 __file__ 决定路径，未引入请求驱动的模块路径。Router → Service → Repository Protocol → HTTP 方向清晰，Service 不处理 URL/认证头；专用表/UUID/marker 固定，重复/冲突/未知写入结果和诊断拒绝路径已有测试。未引入业务模块、Agent、直连驱动或新架构，未发现阻断本次验收的问题。

只完成本次工程验证，不推断 RPC 事务/业务所有权已通过；ADR-0002 仍 proposed。官方 Free 包 128 MB、body 6 MB、默认 30 秒和 PG 100 MB/闲置暂停等已在运维报告记录。本次没有压力测试/最大时限验证，不能承诺并发、最大可调时限或长期地址可用性。

已读取部署日志，未提供可用的官方 CLI 应用运行日志自动检索命令；HTTP 返回的真实 request_id 已记录供控制台关联，不宣称已自动提取运行日志。此限制不等同于未运行应用：health/诊断/真实 Data API/真实浏览器均已运行。

2 项 high 来自 jsdom→parse5 开发依赖链，仍为依赖维护项；未执行不兼容大版本升级或 audit fix --force。临时 Preview 验证开关仍按测试授权为 true，可由用户后续关闭并重新部署。数据库绑定不自动提供测试/生产隔离。

## 同步矩阵

| 必查项 / 受影响项 | 最终状态与依据 |
| --- | --- |
| spec | 已更新：最新修复/发布授权、最终行为与验收通过，状态 completed；未缩减产品范围 |
| plan | 已更新：实际入口路径、精确 rewrite、构建/检查流程和原项目 Preview 发布，旧猜测已修正 |
| tasks | 已更新：T-01～09 交付状态与证据；T-06/07/09 完成，不遗留审批阻塞 |
| verification | 已更新：最终版本本地、真实平台/浏览器/Data API 证据及历史失败/限制，未将替身当平台 |
| 架构 / ADR | 已更新：overview/deployment/backend、ADR-0001/0002/0006 验证状态；accepted 决策不变，0002 仍 proposed |
| 相关测试 | 已更新：真实加载方式的产物检查；旧版本失败/最终 44 Python 和 11 前端通过；无 Agent 变化，不需 Agent 评估 |
| 产品规则 | 无需更新：未开发训练、饮食、登录或 Agent，不改变产品/业务规则 |
| API/配置/运行说明/索引 | 已更新：源入口、edgeone.json、build-makers、README/development/operations 和 docs 索引；诊断默认关闭且不出 OpenAPI |

Feature completed 表示批准工程范围交付及验证完成；仅发布 Preview，尚未归档，不代表 Production 或完整产品上线。
