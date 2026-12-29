# Feature 流程演练

## 现行流程（2026-12-29）

使用 [feature-development](../../../.agents/skills/feature-development/SKILL.md)。五个场景与结果见 [F-0003 验证记录](../../features/F-0003-feature-development/verification.md)。以下保留 2026-12-25 旧版演练，原有双确认、工程基线和旧状态仅供历史对照。

## 历史演练

性质：文档演练，非生效需求、非开发授权。这里的 `EXAMPLE-weight-history` 不占 F 编号。

## 模拟输入

> 希望按明确起止日期查询自己已记录的体重和可选体脂率，普通页面和 Agent 共用查询；缺失体脂率显示未记录，没有记录返回空列表。本次只查询，不录入、不纠正、不合并同日记录、不判断进步。

这段话是用于检验规范的合成输入，用户没有真实提出或批准该 Feature。依据是产品已确认的身体字段、普通页面/Agent 查询方向和已有架构；查询最低范围仍属产品开放问题，不能借演练关闭。

## 执行记录

| 步骤 / 使用流程 | 演练产物 | 观察结果 |
| --- | --- | --- |
| 读取与领域路由 | 产品定义、decisions、身体信息；总览、前端、后端、数据、Agent；ADR-0002/0003/0005 | 能定位字段已确认、具体查询范围待决定、数据库方案仍提案 |
| feature-spec：分析 | [spec](spec.md)的 AC 和 Q | 不推定同日唯一、缺失为零、默认周期或进步公式 |
| feature-spec：设计/拆解 | [plan](plan.md)、[tasks](tasks.md) | AC → 模块 → 任务 → 验证贯通；真实实现停在确认/平台依赖前 |
| feature-implementation：桌面走读 | plan 中的代码草案和执行顺序 | 能指导 Service/Tool 共用、可信 actor、边界校验与前端空值显示；未创建业务源码 |
| code-review：静态审阅草案 | [verification](verification.md)的审阅记录 | 识别 Repository/鉴权接入尚未实现，不把 Protocol 当持久化能力 |
| agent-evaluation：设计样本 | verification 的评估样本 | 分清可断言行为与未运行的真实模型效果 |
| 收尾检查 | verification 同步矩阵 | 六项必查可逐项解释；未实现/未测试阻止真实 completed |

演练中仅为走读后续步骤假设“未来用户批准 spec/plan”；该假设不写成 approved，也不授权当前编码。桌面走读不是实现测试。

## 结论与边界

规则足以产出需求分析、技术设计、依赖任务、实现草案和验证路径，并能在缺少决定或证据时停止依赖工作。真实端到端开发可执行性仍需未来授权的 Feature 验证；本次没有运行应用、建库、迁移、模型调用或部署。

工程规范自身的检查记录（2026-12-25）：4 个 Skills 均通过 skill-creator 的 quick_validate.py；全项目 Markdown 本地链接/代码围栏检查通过；Python 片段只做 Python 3.10 语法解析，不执行业务逻辑。前后对比 13 份现有源码/依赖/构建及生成文件的 SHA-256，均未改变。本次未运行 build 或业务测试，符合仅创建规范和文档模板的范围。
