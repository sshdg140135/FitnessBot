---
name: feature-spec
description: 供 feature-development 调用或单独委托需求分析、spec、plan 和任务拆解时使用。完整研发由主流程推进。
---

# Feature 分析与设计

输入：用户需求、当前工作区、已有 Feature（若有）。先按根 [AGENTS.md](../../../AGENTS.md)读取必读和相关领域文档；格式/状态以 [governance](../../../docs/governance.md)为准。

## 工作流程

1. **定位需求。** 查 [索引](../../../docs/README.md)及活动/归档 Feature，判断是新 Feature、已有范围变更还是局部修复；纯想法不占号，进入真实文档阶段才分配唯一 F 编号。列出受影响行为、模块、数据、调用方与平台，据此补读领域正文和 ADR。
2. **提取规则。** 建立“用户原话 → 产品条目 → 已确认/提议/未决 → 影响”表。检查本次相关的训练确认、每组数值与完成状态、身体缺失、鉴权和 MVP 排除项。不要把示例数字、未确认统计公式或候选表结构转成规则。
3. **界定范围。** 向用户呈现场景、范围、非目标和 AC，已有明确确认则直接引用。确认后或受托写草案时从 [spec 模板](../../../docs/templates/feature/spec.md)创建文件，写纳入/排除、可观察的 AC-ID、失败路径和确认来源。关键未知写成 Q-ID，列推荐选项与具体阻塞任务；优先澄清阻断范围，继续不依赖回答的分析。
4. **生成 plan。** 确认范围后自主设计，单独委托的未确认草案保留 pending。检查实际代码/脚本后设计最小调用链；明确 Router/Tool → Service → Repository 的职责、可信 actor、契约、异常及数据/页面刷新。AC 映射到拟改文件，区分现有和未来路径。列备选/风险/验证命令，按根规则判断是否需要 ADR，并读取 [ADR 模板](../../../docs/templates/adr.md)。未决 ADR 的依赖不可写成已可执行选型。
5. **拆分 tasks。** 用 [plan](../../../docs/templates/feature/plan.md)、[tasks](../../../docs/templates/feature/tasks.md)、[verification](../../../docs/templates/feature/verification.md)补齐四件套。每项任务有交付物、AC、依赖和证据；把测试环境/框架缺口、实现、审查、Agent 评估（若适用）、同步收尾列为任务。verification 先写 not-run。
6. **自检并返回主流程。** 检查每个 AC 有方案、任务和验证方法，未决项有恢复条件，索引已登记。范围和 AC 已确认即由 [主流程](../feature-development/SKILL.md) 继续常规实现。仅文档委托在此交付。重要未决项仅阻断依赖任务。

输出：四份 Feature 文档、按需 proposed ADR、更新后的索引；明确真实确认与待决策边界。演练写到 docs/examples 并标模拟，不占真实编号或获得实现授权。
