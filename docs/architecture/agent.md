# Agent 架构

状态：**ADR-0003推荐方案已确认，未实现。** LangChain 负责模型、工具调用与单轮 Agent 循环；应用服务负责业务正确性。产品未决细则与平台验证仍按文中标记处理。关联 [ADR-0003](adr/0003-agent-execution-and-memory.md)。

## 1. 执行形态与选择

推荐一个请求内的 `create_agent` + 有类型业务工具，异步调用选定模型，结果由应用转换为稳定 JSON 契约。LangChain 内部可以使用其依赖的 LangGraph 执行机制，但第一版不另外搭建图服务，不使用 Makers 专用 `agents/` 目录与其自动会话存储。

备选 Makers Agents 能提供专用会话、工具和执行能力，但其 `handler(ctx)`、`ctx.store` 等契约不同于 FastAPI Python Cloud Functions，并增加两套生命周期和业务复用验证。当前需求是有界的个人训练助手，推荐优先一套 FastAPI 入口。

备选自定义 LangGraph + HTTPS checkpointer 可以做跨请求节点恢复，但必须适配 checkpoint、pending writes、版本和并发语义；第一版不需要为此建立复杂基础。模型与集成包的 Python 3.10 兼容版本、工具调用准确性和延迟仍待验证。

## 2. 组件与调用链

```text
ConversationService
  → 校验会话所有权、稳定 request_id、取得 turn 租约
  → ContextBuilder 加载消息、确认记忆、页面关联对象
  → AgentRunner 调用 LangChain
  → ToolAdapter 调用 Training/Profile/AnalysisService
  → Repository 保存命令事实、工具结果、最终消息与 turn 状态
```

ContextBuilder 组装系统提示、有限历史、历史摘要、已确认长期记忆和必要业务事实。工具参数与结果是普通类型化数据，不包含 FastAPI Request、数据库客户端或模型可调用的任意 HTTP 客户端。

可信运行上下文至少包括 owner_id、conversation_id、turn_id、request_id、剩余时间预算，以及已验证的当前训练标识。它由服务器注入，不能出现在模型可修改的工具入参中。前端传入 workout_id 也只是一条定位线索，服务端必须验证所有权。

## 3. 工具契约候选

以下是工具设计，不是已创建的 API。每个工具经 Pydantic/类型校验，并调用对应业务服务。

| 工具 | 模型可提供的主要参数 | 业务服务与结果 |
| --- | --- | --- |
| `query_training_history` | 日期范围、部位/动作筛选、有限条数 | TrainingService；返回记录 ID、实际表现与来源 |
| `prepare_workout` | 目标日期、历史/模板 ID或待补充动作 | TrainingService；返回 action_id、revision、待确认方案 |
| `revise_preparation` | action_id、expected_revision、具体调整 | TrainingService；返回新 revision 与确认卡片 |
| `get_current_workout` | 可选 workout_id | TrainingService；返回可定位动作、组 ID与当前 version |
| `complete_sets` | workout_id、set_ids、可选重量/次数修改、expected_version | TrainingService；原子完成，返回各组当前数值、完成状态与新 version |
| `update_set` | set_id、重量和/或次数、expected_version | TrainingService；返回最新数值、原完成状态和新 version |
| `query_body_measurements` | 日期范围 | ProfileService；体重、可空体脂率和来源日期 |
| `get_dashboard_facts` | 日期范围、动作/部位筛选 | AnalysisService；确定性指标、口径版本与数据缺失情况 |
| `propose_memory` | 类别、用户明确表达的事实、来源消息 | MemoryService；返回待确认候选，不直接成为长期事实 |

记录身体信息的写工具可在同一服务上增加，但必填、校验、同日处理规则先确认。任意 SQL、任意表 CRUD、Shell、网络搜索、任意 URL fetch 不进入第一版工具集。工具参数缺失或歧义返回结构化结果，不让模型猜测 ID 或实际数据。

结果契约建议为：`status`（ok/needs_clarification/needs_confirmation/conflict/unavailable）、`data`、`source_refs`、`affected_resources`、`warning`。只有 Service 返回已提交事实后，Agent 才能说“已记录”。

## 4. 两种写入授权

**准备正式训练：** 模型生成建议 → Service 保存 pending_action → 页面展示完整方案与 revision → 用户明确确认 → 独立确认通道校验 owner、action_id、revision、过期时间 → 原子创建正式训练并消费 action。调整之后旧 revision 失效。未确认的方案不进入正式训练和大盘。

第一版采用已确认推荐方案中的确认卡片按钮；纯自然语言确认规则待产品决策。模型输出“确认了”、ToolResult 文本、聊天摘要都不是授权。Agent 本身不持有能够跳过确认校验的通用提交工具。

**训练中完成记录：** 用户明确要求完成某组或某动作，本身就是已确认产品流程中的操作意图；不为每个完成按钮额外增加确认弹窗。服务端检查目标、所有权、version 和当前训练状态。仅当“这组/练完了”无法唯一定位时澄清。定位规则未确认前不擅自采用“第一未完成组”。

每组只维护一套数值。仅改数时保持完成状态；完成时沿用服务端当前值或原子应用用户明确的修改。整动作完成保留已有完成记录，撤销完成保留数值。见[训练记录规则](../product/training-workflow.md)。

## 5. 对话、记忆与事实

| 类型 | 保存位置 | 使用方式 |
| --- | --- | --- |
| 会话消息与工具调用 | PostgreSQL `conversations`、`conversation_messages`、`agent_turns` | 每轮服务器加载有限历史；保留 tool_call_id 与对应结果关系 |
| 对话摘要 | conversations 的有版本摘要及覆盖序号 | 缩短上下文；不能作为训练事实或用户确认凭证 |
| 跨会话长期记忆 | `long_term_memories` | 按 owner、类别、有效状态检索；目标/限制/偏好需要明确来源与确认 |
| 训练、身体事实 | 专门业务表 | 查询实时事实；仅已完成组用于训练表现分析，优先于模型或聊天摘要 |
| 长分析正文/归档对象 | Blob，索引与来源版本在 PostgreSQL | 不承担会话状态或训练账本 |

推荐自行加载历史后传入 `ainvoke`，一轮结束后保存本轮新增消息；单轮内部图状态只活在该请求中，不使用生产 `InMemorySaver` 持久化。数据库保存完整的有效对话轮次和业务工具收据，但不承诺在云函数终止后从模型图节点精确续跑。

官方 PostgreSQL checkpointer、PostgresStore 示例依赖 `postgresql://` 和 psycopg，不能直接用于 Makers Data API。也不把本地 SQLite、全局内存或 Blob JSON 数组作为替代的训练/消息数据库。

长期记忆建议保存已确认目标、现实限制、表达偏好等少量结构化事实，不自动把“如果我减脂”“举个例子”或 AI 推测写成用户档案。自动提取、保存确认、覆盖和保留期限尚待产品决策。第一版可采用用户主动确认的候选，不做 embedding；按类别、关键词与最近有效版本检索已经足够。

## 6. 幂等、并发与超时恢复

每次发送携带稳定 request_id。同 owner + conversation + request_id 唯一：成功轮直接返回已存结果；运行中返回状态；失败/中断轮先返回已知事实，不盲目重新运行全部写工具。

一个会话同一时刻只运行一轮。通过短 SQL RPC 原子取得 `in_flight_turn_id`、lease_expires_at 和 generation；模型运行期间不持有行锁。写工具的业务 RPC 校验 turn/generation 与有效租约，阻止过期执行者继续写入。租约到期后由后续请求将旧轮标成 interrupted，再开始新轮，不需要常驻清理进程。

业务命令 operation_id 由服务端生成或绑定稳定请求，不由模型选取。对同一请求、同一目标、同一语义操作采用稳定标识并保存 payload_hash；重复命令返回原收据，不同载荷复用标识返回冲突。训练业务修改与 command_receipt 在同一个 RPC 事务里提交。

每个工具调用记录紧凑结果。最终消息与 turn 的最终状态通过短 RPC 一起提交。若工具已经保存但最终消息尚未保存就被平台终止，后续查询可从命令收据显示实际完成情况；不能把整轮显示为“什么都没发生”。恢复阶段重建新的上下文，不重新执行无法确定状态的写入。

数据库租约与 generation 不是任务队列：只有真实 HTTP 请求负责运行。不能先返回 202，再依赖 FastAPI BackgroundTasks、异步 fire-and-forget 或进程内线程完成长任务。

## 7. 时间、上下文与费用预算

预算是设计初值，须按 V-05/V-06 实测调整：

| 项目 | 若平台实际可用 120 秒 | 若实际仅可用 30 秒 |
| --- | --- | --- |
| 应用整体 deadline | 90 秒 | 20 秒 |
| 单次模型等待上限 | 20 秒，且不超过剩余预算 | 10 秒，且不超过剩余预算 |
| 单轮模型调用次数 | 最多 3 次 | 最多 1 次，无法完成则提示改用表单/下一次明确请求 |
| 工具调用次数 | 最多 4 个，写工具串行 | 最多 1 个；结果保存后可由应用生成操作反馈 |
| 持久化与响应预留 | 至少 10 秒 | 至少 5 秒 |
| 业务查询单次期限 | 建议 5 秒，按剩余预算缩短 | 建议 3 秒，按剩余预算缩短 |

同时限制最近消息条数、摘要大小、工具结果条数、模型输出 token 与总费用。建议历史窗口先取最近 20 条完整消息/工具配对、上下文约 8k tokens、输出最多约 2k tokens，具体上限取模型与业务需要的较小值。不得裁掉单独的 tool_call 或 ToolMessage 后生成非法消息序列。

摘要压缩可以在后续对话请求中进行，失败时使用更小的完整轮次窗口；不增加无保证的后台摘要任务。分析工具传确定性聚合与必要样本，不传整库原始记录。剩余预算不足时停止新模型调用与新写入，保存已知状态并返回可操作提示。

模型 Key只在服务器；厂商超时、429、预算超限不能使普通表单失效。模型重试只用于确定无业务副作用的调用，并计入整体 deadline。LangChain recursion_limit 与模型调用/工具计数不是同一个概念，需要分别限制。

## 8. 提示与结果处理要求

系统提示明确：先查事实、不得编造记录；正式安排先展示并确认；用户 ID来自可信上下文；按完成状态区分安排与实绩；缺失数据主动说明；目标可质疑，但不擅自生成固定阈值和训练处方。食物、补剂和睡眠的专门记录模块没有获批，不因提示词而扩展 MVP。

分析输入包含数据范围、实际组记录、身体数据日期、口径版本和数据缺失。输出建议拆成可观察变化、可能解释和下一步建议；这是沿用产品文档中的待确认原则，不提前标记已确认。

答案输出在服务端校验类型和 source_refs。工具失败时输出准确的失败/未知状态；不同工具结果不能混为已保存结论。页面刷新依赖 `affected_resources`，不依赖解析中文回答。

## 9. 验证范围与官方依据

后续验证应覆盖：无确认不创建训练、过期 revision、指代歧义、默认值竞争、重复写入、页端/Agent 冲突、工具成功后模型失败、平台硬终止、租约过期和旧执行者写入、历史压缩与跨会话记忆、没有身体数据时的分析。

官方资料：[Agents](https://docs.langchain.com/oss/python/langchain/agents)、[Tools](https://docs.langchain.com/oss/python/langchain/tools)、[短期记忆](https://docs.langchain.com/oss/python/langchain/short-term-memory)、[长期记忆](https://docs.langchain.com/oss/python/langchain/long-term-memory)。本轮读取相关 Markdown 段落；具体包版本、完整 checkpointer 适配语义及模型集成待验证。
