# 文档管理规范

状态：effective。AI 行为与确认门槛以 [AGENTS.md](../AGENTS.md) 为准；[索引](README.md)维护当前导航。

## 目录与命名

```text
AGENTS.md                         协作规则唯一来源
CLAUDE.md                         引入 AGENTS.md
.agents/skills/<skill-name>/SKILL.md 项目工作流程唯一源码
docs/
  README.md                       导航、效力、ADR 和当前 Feature 状态
  governance.md                   本规范
  testing.md                      测试能力与执行方法
  product/                        长期产品规则；decisions.md 留确认依据
  architecture/                   长期架构；adr/ 留决策历史
  templates/
    feature/{spec,plan,tasks,verification}.md
    adr.md
  features/README.md               Feature 目录入口，状态摘要在根索引
  features/F-NNNN-short-name/      真实 Feature 的四份文档
    evaluations/                  按需保存 Agent 评估集与结果
  examples/                       演练/示例，显式标记非生效
  archive/features/F-NNNN-short-name/ 已结束 Feature，四份整组归档
```

- 目录和文件名用英文小写 kebab-case；Feature 前缀 `F-0001` 起，扫描活动与归档目录中的最大编号递增，编号永久保留、不复用。标题可用中文。
- ADR 沿用 `architecture/adr/NNNN-short-name.md`，下一号为 0007；模板不占号。编号不包含日期。
- 日期使用 `YYYY-MM-DD`；多次评估证据使用 `YYYY-MM-DD-short-name`，必要时加序号。正文相对链接；不写本机绝对路径、密钥、Cookie 或带签名 URL。
- 模板提供结构，不复制业务规则。创建文件后替换占位符并修正相对链接；不要求为无关领域填充冗余段落，可写“不涉及：理由”。

## 各文档只回答一个问题

| 文档 | 权威内容 |
| --- | --- |
| 产品领域 | 跨 Feature 的业务规则与边界 |
| 产品 decisions | 开放问题、实际确认结论与来源 |
| 架构领域 | 当前设计与实现/平台验证差距 |
| ADR | 为什么作出长期决策，何时接受及怎样被替代 |
| spec | 本 Feature 做什么、范围、验收、状态及确认依据 |
| plan | 怎么实现、契约、取舍、风险与重大决策依据 |
| tasks | 状态快照、阶段、任务依赖、决定、阻塞、测试摘要及下一步 |
| verification | 最终版本验证结果、限制、文档/测试同步检查 |
| docs/README | 导航与状态摘要；不复制以上细节 |

领域规则在对应产品文件更新，spec 引用并记录本 Feature 的适用范围；跨 Feature 架构结论同步领域架构和 ADR，plan 只记录本次落地。API 契约以受控 FastAPI OpenAPI 为源，Feature 补充语义/错误场景；未实现接口须标“设计”。

## 状态与确认

spec 元信息是范围、确认和 Feature 状态的权威来源。tasks 保存恢复快照，docs/README 保存导航摘要，两处都与 spec 一致。常规路径如下。

| 状态 | 进入条件及下一步 |
| --- | --- |
| DISCUSSING | 尚未确认范围、非目标和 AC。可用对话或受托草案，纯想法不占编号 |
| APPROVED | 用户已确认上述范围，记录日期、来源及限制。建立或更新四份文件并登记索引 |
| PLANNING | 自主设计、验证计划与任务拆分，普通方案无需二次确认 |
| IMPLEMENTING | 按依赖实施、测试或修复 |
| REVIEWING | 审查实现与证据，修复回 IMPLEMENTING，再复审 |
| VERIFYING | 对最终版本逐 AC 验收并同步知识库，缺口返回相关阶段 |
| BLOCKED | 有明确阻塞且已无可推进工作，记录原阶段、阻塞项与恢复条件。解除后恢复原阶段 |
| DONE | 满足 AGENTS.md 全部门槛，发布状态另记 |
| CANCELLED | 用户明确取消，保留原因和已做工作 |

真实 Feature 建档即备齐四份文件，未开始部分标待规划或 not-run。spec 范围确认用 pending / approved，部分确认写清边界。无回复、示例和技术实测不算批准。plan 引用确认依据并单列另需授权的重大事项。变更请求保留原 AC 和确认历史，未确认部分返回讨论，不覆盖仍有效的授权。

每次切换先核对任务与证据，更新 spec、tasks 恢复点及索引。记录时间、版本、当前任务、决定及来源、失败与复验、阻塞和下一步可执行动作。任务状态独立用 todo / doing / done / blocked / cancelled。中断导致不一致时，以 spec 确认范围和实际产物、证据为准，先修正再推进，缺证据不能提升状态。重开失效任务保留旧证据和原因。

F-0001、F-0002 的 completed 等同 DONE，保留原文及历史演练。新记录按模板保留元信息和恢复点的字段名、任务与证据表列序，单元格内避免竖线。

ADR 使用 `proposed / accepted / rejected / deprecated / superseded`：提案、接受、否决、已接受后废弃且无后继、被另一 accepted ADR 替代。决策状态与实现/验证状态分列。旧 ADR 不强行套新格式，索引映射其实际正文状态；下次实质修订再补齐元信息。

替代时先接受新 ADR，双向写 `supersedes / superseded-by`；旧 ADR 保留原结论和依据，仅补状态及替代理由。废弃/否决也保留记录。接受、废弃、替代的人工门槛见 AGENTS.md。

## 更新与归档

1. 需求/决定/实现/验证变化时，更新权威正文、确认来源和更新时间，再更新索引摘要。最终方案变更后旧测试证据不能继续代表新版本。
2. 每次 Feature 开发完成都执行 AGENTS.md 的收尾门槛，在 verification 填完整同步矩阵。文档只需变化的部分更新；“无需更新”必须写理由。
3. Feature 只有 DONE 或 CANCELLED（含旧版对应状态）才可归档；BLOCKED 保留活动目录。归档不代表部署，也不自动批准删除业务数据。
4. 归档时整组移动到 `archive/features/`，保留 ID、验收、执行与确认证据；修正相对链接和所有入链，更新根索引与 archive/README。新的长期规则必须先沉淀到产品/架构，不能仅藏在归档 Feature 中。
5. ADR 始终留在 architecture/adr，不搬进 archive；正文历史不删除，索引展示接受、废弃与替代关系。模板和 Skills 不随 Feature 归档。
6. 没有 Git 时记录修改文件/基线哈希和证据日期；有 Git 后使用 commit/diff 作为版本证据，不要求现在初始化 Git。验证日志只保留必要摘要与脱敏附件。

归档后若重开相同未交付范围，可恢复同一 ID 并记录原因；新增能力建立新 Feature，链接前作。禁止覆写旧 verification 为新版本的通过记录。
