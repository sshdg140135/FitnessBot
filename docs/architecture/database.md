# 数据与持久化架构

状态：**F-0002 已复用原新加坡库/绑定，专用测试表的真实 Python HTTP Data API 插入、查询及重复不重写通过。** 通用 Repository 的单元测试仍用 MockTransport；F-0004 已按获准的 ADR-0002 实现 PgTraining 与 [f4_ 隔离对象](../../db/README.md)，原库实测单调用提交、回滚、幂等和权限。下文其他候选模型仍为设计。新加坡/免费套餐不变。当前边界见 [开发指南](../development.md)、[部署证据](../operations/deployment.md)，关联 [ADR-0002](adr/0002-data-api-repositories.md)、[ADR-0004](adr/0004-blob-adapter.md)。

## 1. 存储分工

Makers PostgreSQL 是结构化数据、关系查询、事务和应用状态的唯一事实存储。Makers Blob 是对象正文存储，适合有必要保留的较大分析正文和人工操作归档对象；不保存不断读改写的训练列表或消息数组。

MVP 没有照片、视频、餐食库存能力。使用 Blob 不代表提前增加上传页面或多模态 Agent。普通短分析可直接保存在数据库；Blob适配已获确认，验证后再启用对象化正文，不为制造 Blob 用途而搬走小型事实数据。

## 2. HTTPS Data API 的实际访问

官方接入通过绑定注入的 `FITNESS_PG_URL`、`FITNESS_PG_PUBLISHABLE_KEY`、`FITNESS_PG_SECRET_KEY`。本项目推荐服务端私钥模式：浏览器只调用 FastAPI，Python `httpx.AsyncClient` 访问 PostgREST 兼容 HTTPS API。

不存在用于本方案的 `postgres://`/`postgresql://` 连接串、数据库账号或 TCP 连接池。不使用 SQLAlchemy 的 PostgreSQL Engine、asyncpg、psycopg、Prisma、直接 psql 或默认 LangGraph PostgreSQL saver。HTTP 连接复用只是 HTTPS 性能优化。

下面是协议设计样例，URL规范化与请求头须通过 V-03 对实际绑定验证：

```text
GET {data_api_base}/workouts
    ?select=id,training_date,version
    &owner_id=eq.{trusted_owner_uuid}
    &training_date=gte.2026-12-01
    &order=training_date.desc,id.desc
    &limit=20

apikey: <server_secret_key>
Authorization: Bearer <server_secret_key>

POST {data_api_base}/rpc/complete_workout_sets
Content-Type: application/json
Prefer: return=representation
body: 受限、类型化的命令参数
```

`data_api_base` 是绑定 URL规范化后的 REST 根；绑定 URL是否已带 `/rest/v1` 必须检查，不能重复拼接。私钥作为服务端凭据，不与最终用户 Bearer Token混用；如未来使用 RLS 用户模式，则是 publishable key + 用户 token，属于另一种身份模式。

普通表名使用 `public` 下裸表名，路径不写 `public.workouts`。通过参数字典构造过滤和编码，不拼接用户或模型提供的任意 PostgREST表达式。HTTP Adapter 明确限制表名、列名、函数名和查询范围。

分页采用有限 limit 与稳定排序；长历史使用游标/日期窗口，避免每次取整库。表写成功默认可能不返回行，需要明确 return=representation/select并验证响应；不能只用 HTTP 2xx 或空数组断言更新了目标。RPC原始 HTTP 返回形状以实测为准，JS SDK 的 `{data,error}` 外层不能直接当作 Python HTTP响应。

## 3. Repository 封装

| 业务接口 | Makers 实现内部 | 业务方得到什么 |
| --- | --- | --- |
| TrainingRepository | 训练表过滤、字段映射、命令 RPC | 完整训练聚合、最新 version、命令收据 |
| ProfileRepository | 档案、测量记录的有限读写 | 档案、日期测量对象 |
| ConversationRepository | 会话/消息/turn 查询与最终提交 RPC | 有效历史、turn 状态、待确认动作 |
| MemoryRepository | 确认记忆过滤与版本更新 | 有来源的有效记忆 |
| AnalysisRepository | 有版本的聚合查询/受限 RPC | 确定性统计、来源范围 |
| BlobRepository | 同项目 Node 适配 + 元数据 | 对象引用、读取结果、明确错误 |

Repository Protocol放在应用侧，Makers类实现该接口。Domain、Service与 Agent不使用 Data API SDK/query builder，避免将服务商字段传播到业务。测试替身只用于单元测试，不作为生产内存数据库。

适配层统一转换：401/403配置或权限错误、409/唯一约束冲突、零行版本冲突、429频率/容量限制、503暂时不可用、网络写入结果未知。区分 `DATABASE_STORAGE_FULL` 与普通 rate limit：存储已满不能靠反复重试恢复。

只读请求可在预算内少量退避重试；写请求必须使用稳定幂等键并能查收据后再决定是否重试。数据库 HTTP异常不暴露原始 Key、数据库 URL查询细节或完整 SQL给前端。

## 4. 原子性、幂等与并发

每个 Data API 请求是一个数据库语句/事务边界，多次 HTTPS请求不会自动组成一个事务。跨表原子操作放到少量 `public` SQL函数，通过 `/rpc/{name}` 一次调用：

| 原子命令 | 事务内必须完成的事项 |
| --- | --- |
| 确认准备方案 | 验证 owner/action/revision/有效期，创建训练及动作/组快照，消费 action，写收据 |
| 完成一组/一个动作 | 锁定训练聚合并核对 version，仅对未完成组沿用当前值或应用明确修改并标记完成，递增 version，写收据 |
| 修改组数值或撤销完成 | 校验允许状态与 expected_version，改数保留状态，撤销保留数值，递增 version，写收据 |
| 取得/结束 Agent turn | 短期租约和 generation 的原子检查；最终消息与 turn状态一起提交 |

函数先检查 owner、版本、幂等标识与 payload_hash；相同标识相同载荷返回已有结果，不同载荷返回冲突。涉及同一个训练的写入锁父训练行，避免页面与 Agent 在不同组上写入时打破聚合版本规则。锁只持续于 SQL函数内部，不覆盖模型推理。

建议以默认 invoker安全模式使用服务端调用，明确 schema限定和固定 search_path。撤销数据库默认 `PUBLIC` 的函数 EXECUTE，并不给 anon/authenticated 授予业务函数执行权限；不能只撤销表权限却留下可写的公开 RPC。F-0004 已核对函数角色与权限，证据见其 verification。

数据库函数只承载原子持久化与必要并发检查，业务服务仍负责外层语义和编排。无 DDL、任意 SQL执行、通用管理员 RPC给 Agent。

## 5. 逻辑表模型

以下是候选逻辑表；“待细则”不是授权创建全部功能。UUID作为主键，业务时间与审计时间分离。各表按所有权设计，不通过未来多用户需求引入组织/租户层。

| 表 | 核心数据 | 范围与说明 |
| --- | --- | --- |
| `user_profiles` | owner_id、height、age、gender、timezone、updated_at | 单用户档案；必填/单位/年龄更新待细则 |
| `body_measurements` | id、owner_id、measurement_date、weight、body_fat_pct可空、version | 日期记录；同日是否唯一待决策，暂不设 UNIQUE(owner,date) |
| `exercise_definitions` | id、name、aliases、主次肌群、器械、记录方式、重量计量与容量规则 | 稳定动作标识。服务端执行[动作属性限制 D-09](../product/training-workflow.md)，属性修改与首次完成并发时仍需保证一致性 |
| `training_templates` | id、owner_id、name、version、内容快照 JSONB | 首版支持[模板管理](../product/training-workflow.md)。创建训练时复制内容，模板变更或删除不影响已有训练 |
| `workouts` | id、owner_id、training_date、状态、主题/部位、整次训练感受（可选文本）、version、created_at | 正式训练；[训练起止规则](../product/training-workflow.md)已确认，具体存储设计待定；不限制同日次数 |
| `workout_exercises` | id、workout_id、exercise_id、名称/主次肌群/器械/记录与计量规则快照、position | 保留当次动作顺序。历史统计使用当次快照，修改目录不追溯重算 |
| `workout_sets` | id、workout_exercise_id、position、weight、reps、completed、completed_at、每组感受（可选单选值） | 每组一套数值，按 completed 判断是否计入实绩，补录允许无完成时间；感受选项见[训练记录规则](../product/training-workflow.md) |
| `conversations` | id、owner_id、summary、summary_until_seq、summary_version、in_flight_turn_id、lease_expires_at、generation | 会话上下文与短租约，不是模型图 checkpoint |
| `conversation_messages` | id、conversation_id、turn_id、seq、role、content、tool_calls/结果结构、created_at | 保留工具配对；UNIQUE(conversation_id,seq) |
| `agent_turns` | id、owner_id、conversation_id、request_id、status、deadline、结果、错误与用量摘要 | UNIQUE(owner,conversation,request_id)；状态可为 running/succeeded/failed/interrupted |
| `pending_actions` | id、owner_id、conversation_id、类型、payload、revision、确认/过期状态、source_refs | 未确认训练方案与候选记忆；不计入正式训练 |
| `long_term_memories` | id、owner_id、类别、内容、状态、source_message_id、valid_from/to、version | 用户确认事实；推测不自动生效；保留/删除策略待决策 |
| `command_receipts` | owner_id、operation_id、payload_hash、目标、结果、source、turn_id、created_at | UNIQUE(owner,operation_id)，与业务修改同事务 |
| `blob_objects` | id、owner_id、用途、key、状态、size、hash、schema/口径/来源版本 | 对象索引；正文在 Blob；可由业务请求推进状态 |
| `auth_users` | id、username唯一、password_hash/算法参数、是否启用、created_at/updated_at | 已确认数据库账号；第一版初始化一个账号，id作为业务owner |
| `auth_sessions` | id、owner_id、token_hash、created_at、expires_at、revoked_at | 已确认数据库登录态；不保存明文会话令牌，过期需重新登录 |
| `auth_login_state` | 固定登录主体、窗口起点、失败计数、允许重试时间 | 单行限速状态；短RPC原子更新，不保留无限登录日志 |

```mermaid
erDiagram
  WORKOUTS ||--o{ WORKOUT_EXERCISES : contains
  WORKOUT_EXERCISES ||--o{ WORKOUT_SETS : contains
  EXERCISE_DEFINITIONS ||--o{ WORKOUT_EXERCISES : references
  CONVERSATIONS ||--o{ CONVERSATION_MESSAGES : contains
  CONVERSATIONS ||--o{ AGENT_TURNS : contains
  AGENT_TURNS ||--o{ COMMAND_RECEIPTS : produces
  CONVERSATIONS ||--o{ PENDING_ACTIONS : proposes
  CONVERSATION_MESSAGES ||--o{ LONG_TERM_MEMORIES : sources
```

## 6. 数据准确性与分析

重量用明确精度的 numeric，次数用整数，不能用浮点累加作为训练账本。训练重量以 kg 保存录入值。单侧训练两侧共用一条组记录，保存单侧重量和次数。按动作库的计量方式[计算容量](../product/analysis-dashboard.md)，双侧同步哑铃与单侧训练各自只乘二一次，杠铃总重不翻倍。不将自重、时间型动作自动算作普通公斤次数。年龄保存当前手动值及更新时间，不能借架构额外采集出生日期。

训练日期和测量日期是 date；审计和实际操作时间是 UTC timestamptz。用户时区来自明确设置，不来自服务器新加坡地域。每组仅保存当前重量与次数，不保存独立计划副本或编辑历史。并发控制用的 version 和幂等收据仍按原设计处理。

完成数、训练次数、训练量、动作和部位比较由确定性计算产生，并附 `metric_policy_version`、日期区间、数据完整性和来源水位。具体公式、周期、有效训练标准、动作映射未确定时不能生成“最终正确”的指标实现。LLM只解释结果，不代替数据库进行精确统计。

初期实时按窗口查询/聚合，不引入独立分析库或缓存基础设施。按日期和 owner索引训练、身体记录，按会话和 seq索引消息，按 owner/category/status索引记忆，幂等键使用唯一索引。大盘查询限定时间范围，不依赖默认无限分页或全表扫描。

## 7. 权限

Data API只能访问 `public`。服务端专用表仍需位于 public，不可移到 private后期待服务私钥照常 REST访问。撤销 anon/authenticated 的表访问与业务函数权限，不向浏览器分发数据库 Key。

服务私钥绕过 RLS，所以“开启 RLS”不能替代业务鉴权。每个 Repository查询和写命令都验证 trusted owner；子表通过父训练/会话验证所有权；不能仅凭子对象 UUID信任请求。未来多用户若改用 publishable + 用户 token + RLS，应单独做 ADR与权限验收。

Makers没有自动替本应用提供账号注册登录，个人鉴权方案见 [ADR-0005](adr/0005-personal-authentication.md)。数据库控制平面 Key只用于 CLI/管理，不给运行中的 Agent执行建表或 SQL管理权限。

## 8. Blob 一致性与失败恢复

推荐固定 namespace 与不可变对象键，例如 `owners/{owner}/analyses/{id}/{content_hash}.json`。对象元数据以数据库为准，Node SDK始终使用 `getStore({name, consistency:'strong'})`。强一致读取不等于支持跨数据库事务或原子读改写。

采用可重试的两阶段业务协议：数据库登记 pending对象 → BlobRepository以稳定键写入并核验 → 数据库标记 ready。不能宣称 PostgreSQL与 Blob原子提交。失败保持 pending/failed；后续真实请求或人工维护操作重试、检查或清理孤儿对象。

旧分析正文是带来源版本的快照，不自动代表最新大盘。数据库记录过期来源或失效状态。删除动作必须按业务所有权和对象引用执行；没有后台进程负责“保证最终清理”。

官方确认 `createUploadUrl` 支持预签名 PUT；若未来获批大文件上传可让客户端直接上传，不走6 MB函数请求体。官方资料未确认通用预签名下载接口，本版不虚构 `createDownloadUrl`。当前小正文通过鉴权适配读取，若需要大下载再验证流式读取的响应限制。

## 9. 迁移、容量与备份

后续 schema用版本化 SQL文件管理，通过官方 `makers db sql <db> -f <file> --json` 执行，禁止运行期建表。没有直连数据库的 Alembic环境。每个文件明确顺序、幂等条件、前置检查和失败后恢复办法；CLI多语句逐条提交，不能假设整个文件是一个事务。

技能提及 `integrations.postgres.migrations` 自动部署迁移，但本轮官方 edgeone.json页面没有检索到此字段；**自动迁移触发、排序、重复执行和失败阻断语义待验证**。第一版推荐明确 CLI迁移步骤，验证后再考虑自动化。

Free单库100 MB包括表和索引；消息与工具结果需要条数/长度限制，不能长期保存全量 Prompt和模型内部日志。保留期限、归档和删除要求待用户决定，不擅自删除历史。达到容量后写入失败应明确提示且保留未提交输入。

备份建议先做人工导出方案：按表分页导出有版本的 JSON/CSV清单，再在独立测试库演练恢复。仅在暂停写入/记录一致快照边界后做可信备份；普通多次REST导出不是数据库一致快照。Blob可以保存导出对象，但同平台副本不是独立灾备。平台备份保留期和可恢复点待官方/控制台核实，不把闲置自动备份当作完整备份承诺。

## 10. 官方依据

- [PostgreSQL SDK](https://makers.edgeone.link/document/postgresql-sdk-reference)：身份、查询、写入与错误。
- [权限与安全](https://makers.edgeone.link/document/postgresql-permissions-and-security)：public范围、RLS、服务私钥与登录职责。
- [管理与限制](https://makers.edgeone.link/document/postgresql-management-and-limitations)：绑定、地域、容量、超时与暂停。
- [Blob](https://pages.edgeone.ai/document/blob-storage)：SDK、强一致、对象和预签名 PUT。
- Python HTTP请求头、URL规范化和RPC细节同时参考官方发布的 `@edgeone/makers-pg` 协议说明；完整实际响应仍待V-03验证。
