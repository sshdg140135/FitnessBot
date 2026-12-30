# F-0004 实现方案

关联 [spec](spec.md)、[tasks](tasks.md)、[verification](verification.md)。2026-12-30，基线 ab03848 加当前未提交文档。此处记录交付依赖，T-02 已核对 Python 3.10.20、Node 24.22.1、脚本及生成器。

## 影响与方案

| AC | 拟涉及模块 | 交付责任 |
| --- | --- | --- |
| AC-09、全模块 | 登录鉴权、数据访问 | 按 [ADR-0005](../../architecture/adr/0005-personal-authentication.md) 提供可信身份。先处理 Q-01，未接受的数据库方案不得直接落地 |
| AC-02、03 | 动作库 | 维护分类、收藏、动作定义、快照及已使用属性限制，处理 Q-02 |
| AC-01、04–08 | 训练业务、页面、模板、回顾 | 按[架构总览](../../architecture/overview.md)复用业务 Service，覆盖移动端交互与数据一致性 |

## 决策与风险

已确认范围及 Q-01。开发前核对实际源码、工作区、接口、版本与幂等、权限校验、数据写入和失败恢复。按依赖分批交付，若拆独立 Feature 则双向关联并保留本模块总验收。不得把临时表探针当作业务身份与事务证据。

## 验证计划

根目录执行 `npm.cmd run verify`，分层要求见[测试指南](../../testing.md)。详见下文。构建、替身和流程检查不能代替真实业务验收。

## T-02 设计与执行门槛

| 原话 | 条目与效力 | 影响 |
| --- | --- | --- |
| 每组只有一套重量和次数，首次零组 | 训练 §2–4 已确认 | AC-01–08 共用 domain/training，复制只取数值，快照与永久锁分离 |
| 折叠卡片，按需历史 | §2 已确认 | frontend/src/features/training 共用详情与选择器，模板隐藏实绩，日期窗口与历史分页 |
| 不使用模拟数据交付 | ADR-0002 本次接受，0005 已接受 | AC-09 FastAPI /v1 → services → repositories Protocol → infrastructure/makers_pg。无配置拒绝服务。 |
| 清单集中审核 | Q-02 已确认 | 采用首版 120 项，表外变体不推定系数 |

个人账号固定配置业务时区。按 owner 保存动作设置、训练/模板聚合（有序动作快照和组）、版本和收据。每次命令以 request_id + expected_version 绑定载荷摘要，按账号串行校验并提交变化，代价是并行页可能冲突。比多次 HTTP 写更易保证一致性。只读日历按月，历史分批。页面提交后取服务端结果，401 重新登录保留表单，409 提示核对，422 拒绝非法状态，超时先查收据再同键重试。手动或自动开始以服务端时间为准。Agent 无变化。

- AC-01–09 在 backend 运行 .\.venv\Scripts\python.exe -m pytest tests，验证状态机、统计、权限与失败。根目录 npm.cmd run test:frontend、npm.cmd run lint、npm.cmd run verify 验证交互、严格类型与构建。
- AC-09 根目录 scripts/makers.ps1 db sql makers-bdp5jenm -f db/001-training.sql --json，仅原库新增 f4_ 隔离对象。先验证受限函数，再验证匿名拒绝、重复、并发唯一成功、异常回滚、过期及跨 owner。禁部署和清理。按 db/README.md 顺序，backend 下 .\.venv\Scripts\python.exe -X utf8 -m integration.live 单独运行，平台不支持则记录证据并提案。
- AC-01–09 根目录 npm.cmd run dev:backend 与 npm.cmd run dev:frontend，独立验收以 backend 下 .\.venv\Scripts\python.exe -X utf8 -m integration.mobile 启动 5174/8014，真实移动视口浏览器使用合成账号走登录、日历、动作维护、逐组完成、改数、刷新、历史模板、补录、回顾、退出与错误恢复。逐 AC 核对 spec。替身仅用于本地回归。

## 已实现的接口与取舍

本地受控 OpenAPI 以 backend/fitnessbot/api/training.py 注册的路由和 domain/training.py 的 Command 为准。外部前缀 /api/v1，内部分别为 /v1/login、/v1/logout、/v1/training。POST 登录只接受 username、password，注销撤销当前摘要。训练 GET 以 day 定位月，target 补充详情，receipt 查同账号收据，exercise 和 offset 分页已完成历史。返回版本、业务时间、动作库及训练、模板，每个动作的 stats 只计算实绩。POST 命令四类如下。

- define、archive、favorite 操作 action 指向的动作定义，复制不传原 ID。definition.rule 同时表达录入和容量策略，双侧限同步哑铃。锁定记录存于个人库，不因撤销解除。
- create、copy、backfill、template 创建独立记录。target 可指定复制来源，plan 可调整模板组。edit、delete 更新或逻辑删除，删除要求 confirmed。add 按 ids 顺序快照，move、remove 使用当次动作实例 ID。
- append、drop、values、complete、undo、feel 以实例和零基 index 操作，complete 省略 index 表示整动作。confirm、start、cancel、finish 为状态命令。fill、dismiss 处理回顾。补录源不写入当前时刻。
- 所有业务命令由服务端注入 owner。expected_version 与 request_id 必填。成功返回 id、version；错误体含 code、message、request_id。UI 保存失败保留输入，结果未知先查询收据。跨日期或多动作使用 005 批量读取，避免逐条 HTTP。

[数据库脚本](../../../db/README.md)按依赖安装。实际对象为 f4_users、f4_sessions、f4_records、f4_receipts。单个账号粗粒度版本以个人使用为前提。超时由读取或命令触发，新建与待结算记录一起提交。默认固定 UTC+08:00 可配置，独立于函数区域。Cookie 有效期默认七天。当前从授权测试数据读取 weight，不增加身体档案业务。

T-10 复用 change_item 和 CAS。逐组写成功附目标训练和动作索引，收据回放仍重读。运行 npm.cmd run verify 和 backend 下 .venv/Scripts/python.exe -m integration.mobile，检查请求数与弹层边界。

T-11 使用同标签页暂存未确认命令，按训练隔离，固定请求 ID 和版本，串行提交，失败先查收据，冲突停队核对。服务端仍为唯一账本。执行 npm.cmd run verify、backend 下 .venv/Scripts/python.exe -X utf8 -m integration.mobile 与队列回归。

T-12 用户授权云端部署。沿用原 Preview 与隔离库，不更新 Production。test 环境显式配置 FITNESS_ORIGIN=makers-preview。浏览器 Origin 须为本项目 HTTPS 部署域名。公开 Host 可见时精确匹配，代理替换 Host 时额外要求 Sec-Fetch-Site 为 same-origin。固定来源配置不变。执行 npm.cmd run verify、scripts/build-makers.ps1 和运维报告 Preview 发布命令，核对版本、健康、登录及跨来源拒绝。

T-13 训练中使用原生数字输入，离开字段或按 Enter 提交合法值。组菜单分开提供重量、次数的向下应用。增加 `apply_down` 命令，按动作实例和零基来源组从当前版本读取单一字段，一次聚合提交全部目标。沿用现有版本、收据、增量回执及前端 Journal。无自定义键盘、数据库结构变更或部署。

T-13 从根目录执行 `npm.cmd run verify`，覆盖领域与 TestClient、前端组件与 Journal 以及构建。在 Edge 390×844 验证输入失焦保存、完成顺序、从已完成组发起两次独立向下应用及跨过已完成目标组。数据库隔离联调与部署单独记录。

T-14 复用 `apply_down`、组内数值输入、增量回执和统计，放开下方已完成组及训练已结束状态。根目录执行 `npm.cmd run verify`，用 TestClient 与 Journal 校验已完成组纳入更新、记录元数据保留、统计重算，并用 Edge 移动视口验收已结束训练。
