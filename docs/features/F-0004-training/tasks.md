# F-0004 执行任务

关联 [spec](spec.md)、[plan](plan.md)、[verification](verification.md)。

| 恢复点 | 内容 |
| --- | --- |
| Feature 状态 | DONE |
| 当前阶段 | 2026-12-30，T-11 与 AC-01 至 AC-09 已验收。基线 ab03848，保留原工作区修改。 |
| 已确认决策 | [spec](spec.md) 范围、非目标和九项 AC 已定稿。Q-01 已接受并完成授权隔离验证，Q-02 首版清单已确认。 |
| 阻塞与恢复条件 | 无 |
| 测试结果 | pass，verify 8 工作流、65 后端、25 前端、生产构建、integration.live、integration.mobile 通过 |
| 下一步 | 无 |

| ID | 状态 | 任务 / 交付文件 | AC / 依赖 | 完成证据 |
| --- | --- | --- | --- | --- |
| T-01 | done | 范围定稿及文档交接 | 全部 | [确认记录](../../product/decisions.md)、[spec](spec.md) |
| T-02 | done | 补齐方案、测试命令、任务依赖与阻塞预检 | 全部 / T-01 | plan，原库 f4 前缀预检为空 |
| T-03 | done | 数据访问、个人登录与鉴权 | AC-09 / T-02、Q-01 | 真实库登录、事务、隔离、撤销通过，API 回归通过 |
| T-04 | done | 动作库、初始化清单及保护规则 | AC-02、03 / T-02、Q-02 | catalog.md 120 项，尺寸及源码映射已检查，用户确认 |
| T-05 | done | 训练核心业务与统计 | AC-01、05、08、09 / T-02 | services/workouts、training，领域测试通过 |
| T-06 | done | 日历首页与训练详情 | AC-01、02、05、06 / T-02 | Home、Detail、Panels，移动端通过 |
| T-07 | done | 历史复用与训练模板 | AC-01、04、06 / T-02 | 历史、模板已通过 Edge 实测 |
| T-08 | done | 自动结束与回顾补录 | AC-07、08 / T-02 | expire 和回顾，领域边界通过 |
| T-09 | done | 集成、真实验收、审查修复、回归、知识库同步及交付 | 全部 / T-03 至 T-08 | 逐项验收、真实库、移动端、复审和同步通过，见 verification |
| T-10 | done | 试用反馈，抽屉、组菜单、确认与保存 | AC-05、06、09 / T-09 | 见 verification T-10，Edge 与工程检查通过 |
| T-11 | done | 连续操作、保存即确认、跟手排序与选择动作 | AC-02、05、06、09 / T-10 | 工程、真实库、Edge 及复审通过，见 verification |
