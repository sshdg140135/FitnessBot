# F-0004 验证与收尾

关联 [spec](spec.md)、[plan](plan.md)、[tasks](tasks.md)。2026-12-30 从文档交接恢复，已授权研发和隔离测试。版本为 ab03848 加当前未提交工作区，未部署。

## 最终验收

| AC | 结果 | 最终证据 |
| --- | --- | --- |
| AC-01 | pass | Home 同日双卡与跨月，test_copy_template_isolation_and_manual_finish 未来与改期，跨日和补录时间边界，Edge 上月补录 100 kg |
| AC-02 | pass | 搜索、筛选、重复与取消选择、收藏、首次零组与复制组通过，Edge 手动加组与真实库批量沿用。Q-02 首版目录已由用户确认 |
| AC-03 | pass | Edge 自建动作补录后锁定；test_catalog_review_and_snapshots、前端锁定与复制、内置保护、逻辑删除和快照通过 |
| AC-04 | pass | Edge 训练保存模板、使用及历史复制；模板调整、重命名路径共用 edit，独立复制、逻辑删除与重置见 test_training.py |
| AC-05 | pass | 草稿禁止、确认、手动起止与取消、自动开始和撤销保值、移动删除、实绩纠正见领域测试与 Edge |
| AC-06 | pass | Edge 两行汇总、按需半屏历史、适中；重复完成保留时间、确认删除与可选感受见 test_training.py |
| AC-07 | pass | 领域 59:59 和 60:00 边界、无记录恢复、提前结束、跨日、停止提醒；Edge 70 分钟合成训练触发回顾并补全 |
| AC-08 | pass | 九组参数化统计、训练日及之前体重、未来值排除、无体重与纠正撤销；Edge 225 → 250 kg |
| AC-09 | pass | TestClient 401/403/404/409/422、过期重登、真实并发回滚和跨账号隔离、页面收据重试、刷新恢复及冲突不重放 |

| 完成条件 | 结论 | 依据 |
| --- | --- | --- |
| 必需验证 | pass | 统一检查、真实库、Edge 移动视口通过，动作清单已确认 |
| 阻断问题 | clear | 复审无阻断级问题，动作目录已通过 |

## 验收与回归证据

| AC / 任务 | 检查与命令/操作（含目录） | 预期 | 实际与证据 | 结果 |
| --- | --- | --- | --- | --- |
| T-01 文档交接 | 2026-12-30 根目录 npm.cmd run verify:workflow | 四件套、状态及流程校验通过 | ab03848 加交接文档，8 项通过，含 F-0004-training。仅文档检查 | pass |
| T-09 最终 | 根目录 npm.cmd run verify，Python 3.10.20 / Node 24.22.1 | 格式、类型、测试、构建 | 退出 0，8 工作流、63 pytest、20 Vitest。Vite index-D_mkYKVZ.js，唯一入口、28 辅助模块 65607 字节。npm always-auth 配置与两项上游弃用警告 | pass |
| T-02 | 根目录 git status、Makers db list、pg_catalog 分查 | 核对原库和隔离前缀 | 合并查询 HTTP 566，分查确认新加坡绑定 READY，f4 表及函数空，三角色存在 | pass |
| T-03 | db/000-capability.sql + HTTP POST | 匿名拒绝、服务角色成功 | 401/42501 与 200/4。原脚本 19/27 返回 566，前 18 条已提交，pg_class 核对四表 RLS；拆分后登录、读取、提交函数各 566 | fail |
| T-04 | catalog.md 对照 domain/catalog.py | 80–120 项 | 源码和审核表逐项一致，测试通过。目录确认单列 Q-02 | pass |
| T-03 | PGlite 本地加载 001-training、002-login、002-actor、003-query、004-commit | 语法通过 | 本地五文件加载成功。云端拆分 f4_actor/session/failure/access 成功，原版及 rate/attempt 566，不作为事务通过证据 | pass |
| T-03–08 | Ruff、mypy、加载 builtins | 类型通过及数量 | Ruff 格式后首次 mypy 报感受 Literal，改为 SetRow 校验。内置加载 120。分解后的 f4_login 和 f4_commit 创建成功，聚合读取仍 566 | fail |
| T-03、05 | backend 下 .venv/Scripts/python.exe -X utf8 -m integration.live，原库隔离合成账号 | 跨账号拒绝、失败无部分写、并发与历史 | 初次冲突断言失败，再测登录失败，第三轮冲突 409 通过但读取 ReadTimeout。仅查询增加一次传输错误重试，未知写入查收据。复测退出码 0，双账号、故意非法行 HTTP 400 回滚、并发重放与同版本竞争、跨账号、250kg 与历史、撤销均通过。pg_proc 17 个函数 anon/authenticated execute 均 false | pass |
| T-05–08 | backend 下 .venv/Scripts/python.exe -X utf8 -m pytest tests/test_training.py tests/test_training_api.py -q | 规则和 API | D-09 用例先触发计量校验，改为合法配对。无 Origin 的 422 用例先返回 403，补合法来源，保留 403 断言。PowerShell 通配符未展开，显式文件名复测 16 passed | pass |
| T-09 | 根目录 npm.cmd run verify | 全部通过 | Ruff import 修复后，60 Python、16 前端、单入口 28 模块、生产构建通过。含弃用警告 | pass |
| T-06、09 | backend 下 .venv/Scripts/python.exe -X utf8 -m integration.mobile | 390×844 Edge | 独立 Vite 超时，改同进程组 5174/8014。Client 拒绝查询串，修复后另遇初始化 503，按账号核查。再测已通过登录、225 kg、纠正 250 kg 刷新、模板及手动取消，余项继续 | fail |
| T-09 首审 | 追踪 AC-01–09、数据库和登录 | 问题可定位 | services/training.py:76、128 按日期或动作循环 HTTP，慢网超时风险高。Home.tsx:79 按钮名称含箭头导致退出验收超时。Detail.tsx:43 位置只存动作，补录新组未预填。Training.tsx:80 子面板 401 未统一恢复。进入修复 | fail |
| T-09 修复复验 | integration.live 和 integration.mobile | 真实库与浏览器 | 005 批量 RPC 代替循环，热实例复用连接。匿名权限检查初次超时，延长独立探针超时后 4 表 401、两账号隔离、冲突与回滚、批量动作与训练日体重、过期、5 次错误后 429、注销通过。一次 522 走同键核查恢复。390×844 Edge 全流程退出 0，含回顾、历史、模板、补录自定义锁、注销，503 走页面重试 | pass |
| T-09 复审 | services/training.py:36、Detail.tsx:43 | 新建和位置恢复 | 原先同次请求内超时推进了版本导致新建 409，改为新建时原子提交超时项，外部过期版本仍断言 409。恢复细化到组，新增回归断言展开上次操作卡片并滚动到保存的组。过期登录由 Edge 实测，新建事务及过期版本由 pytest 覆盖 | pass |
| T-09 复验 | 原库 integration.live、integration.mobile、根 npm.cmd run verify | 登录恢复与事务 | 最终代码匿名 4×401、错误行 400、重放 409 冲突、并发/体重/过期/限流/注销均符合预期；19 个函数公开角色不可执行、service_role 可执行。Edge 手机清除会话后保存返回 401，登录恢复 22.5 kg、逐组确认、修改刷新 250 kg、半屏历史、模板、回顾、自建锁定、补录和退出，mobile passed。verify 首轮复审 60+16、单入口通过 | pass |

## code-review 复审

基线 ab03848 加 git diff 与未跟踪文件，按九项 AC 检查 Home/Picker/Detail/Panels → Client → api/training → TrainingService、workouts、domain → PgTraining → db 脚本。Router 负责会话与来源，Service 负责编排，动作和模板共用快照、组编辑与重置逻辑，统计由后端计算，SQL 负责账号锁、版本、权限和原子提交。本轮未改产品 Agent。

- 高：services/training.py 原逐动作及逐日期 HTTP 放大超时，改批量 previous/weights，单次多选、不同日期和 owner 隔离已重测。创建时超时版本自冲突已合并到一次提交并保留外部旧版本拒绝测试。
- 中：shared/api/client.ts 原校验拒绝查询串，修复后保持同源约束。子面板 401 统一触发登录。原输入在清除测试会话后成功重登保存，409 显示冲突且不自动重放。
- 中：Panels.tsx 补录追加预填上一组；Detail.tsx 增加组位置恢复。Home.tsx 明确“我的”可访问名称。Edge 全流程复验通过。
- 限制：未模拟极端单月大数据与多用户压测。按账号版本会令并行标签页产生冲突。远程库出现过超时和 522，保留错误与同键重试。开发环境回环 HTTP 验收不覆盖部署后 HTTPS。尚未进行实体手机测试。

## 问题与限制

Q-01 与 Q-02 均已解除。用户确认现有 [120 项初始化清单](catalog.md)先通过，源码与已验收版本一致。未部署，已新增授权隔离对象。

## 开发完成后的同步矩阵

| 必查项 | 结论 | 文件/证据及理由 |
| --- | --- | --- |
| spec | 已更新 | 状态、原范围与 Q-01/Q-02 |
| plan | 已更新 | 实际命令、接口、配置与事务边界 |
| tasks | 已更新 | 任务、依赖、恢复点 |
| verification | 已更新 | 真实证据、失败复验、AC 与审查 |
| 架构文档及 ADR | 已更新 | overview、frontend、backend、database、deployment、ADR-0002/0005 已同步；其余决策无变化 |
| 相关测试与 Agent 评估集 | 已更新 | pytest、Vitest、真实联调及测试指南；未改产品 Agent，无评估集变更 |
| 产品领域 / 接口契约 / 运行说明 | 已更新 | 训练文档链接已确认目录、接口见 plan 和受控 OpenAPI、README 与 db/README；既有统计公式不变 |
| docs 索引 / 归档入链 | 已更新 | docs/README 和产品索引，未归档无需新增归档入链 |

## 交付判断

AC-01 至 AC-09 全部通过。工程、真实非生产库、移动端及复审门槛满足，F-0004 完成。部署状态独立保留。

## T-10 试用回归

2026-12-30 当前工作区。首次类型检查发现把增量响应误用于普通刷新，Edge 登录超时，修正后恢复 GET 并按 Prettier 修复格式。npm.cmd run verify 最终通过（8 工作流、64 后端、20 前端及构建）。backend 下 .venv/Scripts/python.exe -X utf8 -m integration.mobile 通过，Edge 390×844，真实授权隔离库合成数据。检查历史与动作库滚到底、宽度和可视范围，复制及删除、已完成删除居中取消、感受、全部完成后仍展开。领域用例覆盖复制位置、实绩清空和无效下标。

AC-05/06/09 复审通过。Service 复用统计方法，增量仅在版本连续且目标一致时应用，重试仍查收据。点勾到测试等待结束样本 3045 ms，无追加训练 GET。单独合成无效会话读取返回 401，耗时 806、235、1312、1684 ms，不代表提交耗时。保留写锁，未承诺即时响应。同步矩阵沿用上表，本次四件套、训练规则、前后端说明、测试及索引已同步，运行方式、库结构、ADR、Agent 无变化。未部署。

## T-11 连续训练

2026-12-30 工作区 ab03848 加未提交修改。AC-02、05、06、09。首次 npm.cmd run verify 的两个创建重试用例仍假设草稿，改为待训练并断言无确认入口，保留重试次数及请求体断言。冲突测试复用已消费 Response，改为每次创建独立响应。最终 npm.cmd run verify 退出 0，8 工作流、65 后端、25 前端，生产构建通过。backend 下 .venv/Scripts/python.exe -X utf8 -m integration.live 通过，真实隔离库验证并发冲突、同键回放、回滚、会话隔离与自动进入待训练。

code-review 覆盖 Training、Journal、Detail、Picker、样式、Service、API 与持久化回执。发现拖动手柄缺少 handle 类，Edge 定位超时，已恢复 touch-action 和位置反馈。首轮数据库登录遇到 503，另一次 503 重试后页面正确恢复至 225 kg 和适中，收据查询触发零额外 GET 断言，保留原检查复验。Journal 集中管理请求标识、预览、按序提交与暂停；Service 继续复用原子提交和统计。预览不推断缺失体重，统计以服务端为准。未实现完整离线训练，关闭标签页无法保证未提交操作恢复。

最终 backend 下 .venv/Scripts/python.exe -X utf8 -m integration.mobile 退出 0，Edge 390×844，保持原零额外 GET 断言。拦住第一次请求，点完成与适中到界面显示两笔待保存用时 162 ms，非数据库提交时间。确认新建及模板直接可开始、选择底栏独立、拖动时卡片跟手且落位后刷新仍正确。实际 503 重试后改数刷新为 250 kg，重登后恢复通过。移动视口使用指针模拟拖动，未测物理手机。复审无阻断项。

同步矩阵沿用上表。T-11 更新 spec、plan、tasks、verification、前后端架构、产品流程与决定、测试指南和索引。新增 Journal、领域与浏览器测试，服务端暂不改数据库结构。ADR、启动配置、Agent 评估无需调整。已更新本地服务，未部署。
