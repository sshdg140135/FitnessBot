# EXAMPLE-weight-history：模拟任务拆解

关联：[spec](spec.md)、[plan](plan.md)、[verification](verification.md)。以下状态表示真实执行情况，桌面走读不将编码任务标 done。

| ID | 状态 | 任务 / 交付 | AC / 依赖 | 证据或恢复条件 |
| --- | --- | --- | --- | --- |
| T-01 | blocked | 实际确认本 Feature 范围和方案 | 全部 / Q-01 | 合成输入不算确认；演练不会请求用户批准业务开发 |
| T-02 | todo | 准备 3.10、测试框架和 TS 检查，落实完整包/鉴权依赖 | 全部 / T-01 | 后续授权 Feature 范围；实际脚本与环境证据 |
| T-03 | todo | Service/Repository Protocol、API/Tool 共用与分页 DTO | AC-01–05 / T-02 | plan 的 Markdown 草案仅供走读 |
| T-04 | blocked | Data API Repository 与真实隔离/分页测试 | AC-01、04 / T-03、Q-02 | 接受 ADR-0002 相关选型并验证测试资源 |
| T-05 | todo | 页面日期查询、null/空结果展示 | AC-02、03 / T-03 | TS/行为/构建结果 |
| T-06 | todo | 单元、契约、相关回归、Agent 评估与审查修复 | 全部 / T-03–05 | 分层结果与最终版本 |
| T-07 | todo | 六项同步门槛、索引与完成判断 | 全部 / T-06 | 完整 verification；不自动发布 |
| D-01 | done | 本次文档演练：分析、方案、任务与验证设计 | 全部 / 无 | 四份示例文件与流程记录 |

真实任务未执行；D-01 属文档演练完成，不代表业务 Feature 完成。
