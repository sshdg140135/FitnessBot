# F-0003 执行任务

关联 [spec](spec.md)、[plan](plan.md)、[verification](verification.md)。

| 恢复点 | 内容 |
| --- | --- |
| Feature 状态 | DONE |
| 当前阶段 | T-05 已验收并同步，最终版本见 verification 摘要，2026-12-29 |
| 已确认决策 | spec 范围已明确授权。采用 plan 的本地方案 |
| 阻塞与恢复条件 | 无 |
| 测试结果 | pass，5 个 Skill 格式与首轮 6 项流程、44 Python、11 前端及构建通过。加严后 6/7，spec 两表同名已改 Q-ID，复测 7/7，全量通过 |
| 下一步 | 无 |

| ID | 状态 | 任务 | AC / 依赖 | 证据 |
| --- | --- | --- | --- | --- |
| T-01 | done | 盘点与方案 | 全部 / 无 | spec、plan、基线 |
| T-02 | done | 主入口、专项分工、恢复协议和模板 | AC-01、AC-02 / T-01 | AGENTS、Skills、governance 和四模板 |
| T-03 | done | 本地验证、负例与指南 | AC-03 / T-02 | scripts/workflow.test.mjs，首轮 6 项通过 |
| T-04 | done | 场景演练、审查、修复与回归 | 全部 / T-03 | verification R1–R4、V2–V5 |
| T-05 | done | 验收、同步及交付 | 全部 / T-04 | verification V1–V5、同步矩阵 |
