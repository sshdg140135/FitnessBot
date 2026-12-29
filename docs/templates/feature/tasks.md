# F-NNNN 执行任务

关联 [spec](spec.md)、[plan](plan.md)、[verification](verification.md)。以下为 spec 状态快照。每次阶段切换、重要决定、任务完成、失败、复验或暂停时更新。

| 恢复点 | 内容 |
| --- | --- |
| Feature 状态 | DISCUSSING |
| 当前阶段 | YYYY-MM-DD，阶段、当前任务 ID、已修改文件及版本或快照 |
| 已确认决策 | 无，确认后引用 spec、plan 或 ADR，注明适用范围与权限限制 |
| 阻塞与恢复条件 | 无 |
| 测试结果 | not-run，完成时以 pass 开头，附版本、失效项和 verification 证据位置 |
| 下一步 | T-01，明确首个可执行动作和依赖，完成后写无 |

| ID | 状态 | 任务 / 交付文件 | AC / 依赖 | 完成证据 |
| --- | --- | --- | --- | --- |
| T-01 | todo | 确认范围、非目标和 AC | 全部 / 无 | 实际确认来源 |
| T-02 | todo | 方案、验证计划与任务拆解 | 全部 / T-01 | plan |
| T-03 | todo | 实现并补边界及失败测试，按单元拆分 | AC-01 / T-02 | 文件与版本 |
| T-04 | todo | 必要回归及适用的 Agent 评估 | AC-01 / T-03 | verification |
| T-05 | todo | 审查、修复、复验与复审 | 全部 / T-04 | 问题与复验结果 |
| T-06 | todo | 逐 AC 验收、同步知识库与索引 | 全部 / T-05 | verification 同步矩阵 |

受阻时在恢复点写具体问题、任务、尝试及结果、等待条件和原阶段。DONE 时阻塞与下一步均填“无”。任务使用 todo / doing / done / blocked / cancelled，证据存在才 done。保留任务 ID 和历史。取消须给用户依据。恢复时先核对 doing 的实际产物、证据版本和外部回执，再按依赖继续。
