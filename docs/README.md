# 项目文档索引

F-0002 已 completed，2026-12-29 发布原项目 Preview，页面/health/配置/真实浏览器/Data API 验证通过。训练研发已启动，Agent 未启动；证据以正文为准。

## 哪类问题看哪里

| 问题或影响范围 | 先读 | 按需补读 |
| --- | --- | --- |
| AI 任务边界、确认、协作流程 | [AGENTS.md](../AGENTS.md) | [文档管理](governance.md)、相关 Skill |
| 需求讨论进度、新会话接手 | [产品目录与进度](product/README.md) | [确认记录和开放问题](product/decisions.md) |
| 产品价值、MVP 内外、规则是否确认 | [产品定义](product/product-definition.md) | [产品目录](product/README.md)、[开放问题](product/decisions.md) |
| 训练准备、复用、每组数值与完成状态 | [训练流程](product/training-workflow.md) | [后端](architecture/backend.md)、[数据](architecture/database.md)、[前端](architecture/frontend.md)；涉及自然语言再读 Agent |
| 身体字段、缺失、历史记录 | [身体信息](product/body-profile.md) | 后端、数据、前端；涉及分析再读大盘 |
| 趋势、统计口径、分析与建议 | [大盘产品](product/analysis-dashboard.md) | 数据、[Agent](architecture/agent.md)、前端 |
| 页面、TS、状态刷新、前后端契约 | [前端](architecture/frontend.md) | 对应产品领域、后端；写入再读数据 |
| 路由、鉴权、Service、Repository | [后端](architecture/backend.md) | 数据、[ADR-0001](architecture/adr/0001-project-and-entry.md)、[ADR-0005](architecture/adr/0005-personal-authentication.md) |
| Data API、事务、迁移、所有权 | [数据](architecture/database.md) | [ADR-0002](architecture/adr/0002-data-api-repositories.md)、后端、部署；Blob 再读 ADR-0004 |
| Prompt、工具、记忆、确认、超时恢复 | [Agent](architecture/agent.md) | 对应产品领域、后端、数据、[ADR-0003](architecture/adr/0003-agent-execution-and-memory.md) |
| 构建、资源、地域、Blob、云端验证 | [部署](architecture/deployment.md) | [根 README](../README.md)、[ADR-0004](architecture/adr/0004-blob-adapter.md)、[ADR-0006](architecture/adr/0006-region-and-resource-baseline.md) |
| 跨领域设计、选型状态 | [架构总览](architecture/overview.md) | 相关领域及 ADR 正文 |
| 新需求、功能变更及中断恢复 | [feature-development](../.agents/skills/feature-development/SKILL.md)、[Feature 模板](templates/feature/spec.md) | 产品、架构、相关 ADR |
| 编码、测试、审查、Agent 评估 | 当前 Feature 四份文档、[测试指南](testing.md) | 对应 Skill、实际源码和脚本 |
| 当前工程启动、配置、日志、依赖与产物 | [根 README](../README.md)、[开发指南](development.md) | 对应架构领域、F-0001 verification |
| Makers 系统变量、部署、数据库验证与操作审批 | [部署验证/运维报告](operations/deployment.md) | F-0002 四份文档及 ADR-0001/0002/0006 |

所有任务的最小必读集合由 AGENTS.md 定义。这里按“行为 + 模块 + 数据 + 调用方 + 平台”路由领域阅读，不能只依据目录名跳过相关规则。

## 正式生效与证据边界

| 文档组 | 当前效力 |
| --- | --- |
| [AGENTS.md](../AGENTS.md)、[CLAUDE.md](../CLAUDE.md) | 正式工程协作入口；规则仅在 AGENTS.md |
| [文档管理](governance.md)、[测试指南](testing.md) | 正式文档与验证规范；测试指南区分现有能力和未来要求 |
| 下表 5 个 Skills | 正式项目工作流程，按任务读取，不是业务实现 |
| [Feature 四模板](templates/feature/spec.md)、[ADR 模板](templates/adr.md) | 正式创建格式；模板中的占位符与状态不是实际决策 |
| product/ 下目录、定义、训练、身体、大盘、decisions | 已确认条目正式生效；待决策/提议不生效。文中“本轮”描述历史产品讨论，不代表当前工程阶段 |
| architecture/ 总览及前端、后端、数据、Agent、部署 | 架构参考生效；仅已接受决策及明确约束有约束力。推荐库、候选 API/表、预算与待验证协议不自动成为确认结果 |
| accepted ADR | 对应决策正式生效；接受不代表已实现或平台已验证 |
| [根 README](../README.md)、[开发指南](development.md)、[部署验证报告](operations/deployment.md) | 当前工程操作、真实 Preview/Data API 证据与限制；测试表/记录保留，Production 未更新 |
| [Feature 演练](examples/feature-workflow/README.md)、product/references/ | 示例/参考，不是生效需求、用户档案或验收结果 |

## ADR 状态登记

| ADR | 决策状态 | 实现/验证状态 |
| --- | --- | --- |
| [0001 项目与入口](architecture/adr/0001-project-and-entry.md) | accepted（已接受） | 唯一入口/加载路径修复已在新 Preview 验证，页面/health/runtime 正常 |
| [0002 Data API 与事务](architecture/adr/0002-data-api-repositories.md) | accepted（2026-12-30） | 临时表的 Python HTTP 协议/插入/查询已实测；F-0004 非生产原库已验证身份、并发、权限与回滚 |
| [0003 Agent 执行与记忆](architecture/adr/0003-agent-execution-and-memory.md) | accepted | 未实现，自然语言确认细则仍待产品决定 |
| [0004 Blob 薄适配](architecture/adr/0004-blob-adapter.md) | accepted | 未实现/未验证 |
| [0005 个人鉴权](architecture/adr/0005-personal-authentication.md) | accepted（按用户补充修订） | F-0004 已实测本地 Cookie、数据库登录态与过期撤销，未部署 |
| [0006 地域与免费套餐](architecture/adr/0006-region-and-resource-baseline.md) | accepted | 原新加坡库/函数地域已核实，绑定/测试表保留；实际包部署通过，最大时限/压力未压测 |

目前无 rejected（否决）、deprecated（废弃）或 superseded（被替代）ADR。0005 的原文修订不是另一份被替代 ADR；不虚构替代关系。状态定义和后续登记规则见文档管理。

## 当前 Feature

训练模块需求已定稿，开发会话从 [F-0004 恢复点](features/F-0004-training/tasks.md)接手。已授权研发和非生产隔离测试。F-0001/F-0002 沿用历史状态。

| Feature | 状态（取自 spec） | 范围/阻塞 |
| --- | --- | --- |
| [F-0001 最小工程初始化](features/F-0001-engineering-bootstrap/spec.md) | completed | 本地初始化已交付，历史证据见 verification；其工程云端结果由 F-0002 记录 |
| [F-0002 Makers 云端验证](features/F-0002-makers-cloud-validation/spec.md) | completed | Preview dpzvcnwytb1v；44 Python/11 前端、本地构建、真实浏览器/health/runtime/Data API 通过；Production 未更新 |
| [F-0003 自主研发工作流](features/F-0003-feature-development/spec.md) | DONE | 本地协作、恢复和验证 |
| [F-0004 训练模块](features/F-0004-training/spec.md) | DONE | AC-01 至 AC-09 与 T-11 连续训练通过，含真实非生产库和 Edge 移动端，[120 项动作清单](features/F-0004-training/catalog.md)已确认。未部署 |

[Feature 目录入口](features/README.md)。演练 `EXAMPLE-weight-history` 不占 F 编号，不进入真实开发队列。

后续在此登记每个未归档 Feature 的 ID、名称、spec 链接、状态和阻塞项；状态读取 spec，不独立定义。多个并行 Feature 全部列出。归档后转入 [归档目录](archive/README.md)，更新链接。

## 项目 Skills 与模板

| 工作 | 唯一入口 | 输出 |
| --- | --- | --- |
| 自主研发与恢复 | [feature-development](../.agents/skills/feature-development/SKILL.md) | 需求确认、阶段推进、修复复验与最终交付 |
| 需求分析与设计 | [feature-spec](../.agents/skills/feature-spec/SKILL.md) | spec、plan、tasks、verification 骨架与确认项 |
| 实现与复测 | [feature-implementation](../.agents/skills/feature-implementation/SKILL.md) | 源码、针对性测试、修复与执行证据 |
| 代码审查 | [code-review](../.agents/skills/code-review/SKILL.md) | 有位置/影响/证据的问题及限制 |
| Agent 行为评估 | [agent-evaluation](../.agents/skills/agent-evaluation/SKILL.md) | 评估集、工具/状态断言、指标与失败案例 |

创建时复制 [spec](templates/feature/spec.md)、[plan](templates/feature/plan.md)、[tasks](templates/feature/tasks.md)、[verification](templates/feature/verification.md) 或 [ADR](templates/adr.md)，填写后修正相对链接。完整目录/命名/更新/归档规则只维护在 [governance.md](governance.md)。
