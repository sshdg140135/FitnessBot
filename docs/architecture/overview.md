# 第一版技术架构总览

状态：**最小 TS/FastAPI 工程、配置日志、Repository/HTTP 边界与完整包已通过 F-0002 Preview 验证；F-0004 训练已在本地连接真实隔离表，Production 未更新。** ADR-0001、0003、0004、0005、0006 已确认，ADR-0002 于 2026-12-30 接受并验证。当前实现见 [开发指南](../development.md)、[F-0002 verification](../features/F-0002-makers-cloud-validation/verification.md)；下文业务目录、接口、表与预算仍为设计。

F-0002 completed：入口路径/精确页面 rewrite 已按授权修复并发布 Preview dpzvcnwytb1v；页面、health、Python 3.10.11/配置、真实浏览器和 Data API 插入/查询通过。历史失败和当前限制见[部署报告](../operations/deployment.md)；accepted ADR 不变，0002 不自动接受。

## 1. 范围与设计依据

第一版服务个人使用，交付训练准备与记录、普通页面和 Agent 查询、四块趋势大盘、综合分析与调整建议，以及五项基础身体信息。页面操作与 Agent 操作必须落在同一套业务服务、同一份训练事实数据上。

依据：[产品定义](../product/product-definition.md)、[训练流程](../product/training-workflow.md)、[身体信息](../product/body-profile.md)、[大盘](../product/analysis-dashboard.md)、[开放问题](../product/decisions.md)。

产品已确认“每组仅一套重量与次数，完成状态区分安排与实绩”“正式训练安排须经用户确认”。同日可有多次训练，整次历史补录直接记录实际值。训练模板管理、训练日期、起止、修改撤销及补录规则见[训练准备与记录流程](../product/training-workflow.md)。同日身体测量规则、统计公式和建议边界仍待产品决策。

## 2. 推荐方案

一个代码仓库、一个 Makers 应用项目、一个 Python 业务部署入口。前端为 React + TypeScript + Vite 静态 SPA，FastAPI 为模块化单体，LangChain 在 FastAPI 请求内运行；PostgreSQL 保存可查询的事实和应用状态，Blob 保存需要对象存储的分析正文或归档对象。

Blob 官方现有 SDK 是 Node.js SDK，因此增加一个**同项目内、只做对象存储协议适配的 Node Cloud Function**。训练、鉴权、分析和 Agent 业务仍归 Python；这不增加独立服务、独立部署项目或消息系统。该适配例外已通过 [ADR-0004](adr/0004-blob-adapter.md)确认，具体运行行为仍待验证。

```mermaid
flowchart TD
  Browser[React TypeScript SPA] -->|同域 /api/v1| API[唯一 FastAPI 入口]
  API --> Services[训练 身体信息 查询 分析业务服务]
  API --> Runner[LangChain Agent Runner]
  Runner --> Tools[有类型的业务工具]
  Tools --> Services
  Services --> Ports[Repository 接口]
  Ports --> DataAPI[Python HTTPS Data API Adapter]
  DataAPI --> PG[(Makers PostgreSQL)]
  Ports --> BlobAdapter[Python BlobRepository]
  BlobAdapter -->|有签名的有限操作| NodeBlob[同项目 Node Blob 适配函数]
  NodeBlob --> Blob[(Makers Blob)]
  Runner --> Model[选定模型厂商 HTTPS API]
```

Redis、MQ、向量数据库、微服务、常驻后台 Worker、平台沙箱和多 Agent 团队都不进入第一版。

## 3. 现有项目与目标的差异

工程初始化后的实际状态：

| 项目现状 | 架构阶段的处理 |
| --- | --- |
| `frontend/src/` 已为 TS/TSX，含 app、system、shared/api | 基础路由/API Client、tsc、测试与检查已实现；训练及登录页面已接入 |
| `backend/main.py` 薄入口 + `fitnessbot` 分层包 | 外部 `/api/health`；内部 `/health`；配置/日志与基础边界已实现 |
| `scripts/prepare-edgeone.mjs` 已复制完整 Python 包与生产锁定依赖 | 本地隔离导入/唯一入口/产物检查通过；云端发现仍待验证 |
| `cloud-functions/api/index.py` 是生成文件 | 继续由构建生成，不在这里维护另一套业务源码 |
| `edgeone.json` 在安装阶段生成函数，输出 `frontend/dist` | 延续已使用的组织方式，增加资源预算和必要配置 |
| `.edgeone/project.json` 关联 `fitnessbot-overseas` | 延续当前关联；当前云端运行状态未在本轮重新验收 |
| 已接入 Git | F-0004 基线 ab03848，保留未提交文档 |

README 记录的既往 HelloWorld 部署只证明此前的单文件链路，不证明 LangChain、多模块、数据库或 Blob 已可用。

## 4. 官方文档核对结果

本轮直接读取了以下官方页面；技能资料作为补充，没有把其示例当作当前项目已验证的行为。

| 事项 | 当前结论 | 依据与证据级别 |
| --- | --- | --- |
| 同项目全栈 | Python 函数可与静态前端部署在同项目 | [Python](https://pages.edgeone.ai/document/python)，官方明确 |
| FastAPI 入口 | 文件中 `app = FastAPI(...)` 是识别标记；运行时剥离文件路由前缀 | 同上，官方明确 |
| 内部模块 | 不含入口标记的 Python 文件是辅助模块，复制到产物而不注册路由 | 同上，官方明确；实际包导入需验证 |
| Python 运行时 | Python 3.10 | [Cloud Functions](https://pages.edgeone.ai/document/cloud-functions)，官方明确 |
| 数据库连接 | HTTPS Data API；没有用于应用 TCP 直连的连接串 | [权限与安全](https://makers.edgeone.link/document/postgresql-permissions-and-security)、[SDK](https://makers.edgeone.link/document/postgresql-sdk-reference)，官方资料与 SDK 协议补充 |
| 数据库隔离 | Data API 仅开放 `public`；服务端私钥绕过 RLS | 同上，官方明确 |
| 数据库资源 | Beta；Free 单库 100 MB，连续 7 天无请求暂停；地域创建后不可修改 | [管理与限制](https://makers.edgeone.link/document/postgresql-management-and-limitations)，官方明确 |
| Blob | 当前仅有 Node.js SDK；支持强一致读取、预签名 PUT 上传 | [Blob](https://pages.edgeone.ai/document/blob-storage)，官方明确；Python 原生接入未证实 |
| 函数限制 | Free 单函数包 128 MB、Pro 250 MB；请求与响应体上限 6 MB；默认执行 30 秒 | [Cloud Functions](https://pages.edgeone.ai/document/cloud-functions)，官方明确 |
| 时长配置 | `cloudFunctions.python.maxDuration` 范围 10–120 秒；具体套餐可用额度需核对 | [edgeone.json](https://pages.edgeone.ai/document/edgeone-json)，官方明确与套餐待验证 |
| SPA 路由 | 常规 SPA 自动识别；必要时官方固定 fallback 规则优先匹配静态文件与函数 | 同上；技能中“必须 rewrite”的表述与当前官方文档不同，以官方为准 |
| Agent | `create_agent` 支持模型与有类型工具；工具可包装同进程业务服务 | [Agents](https://docs.langchain.com/oss/python/langchain/agents)、[Tools](https://docs.langchain.com/oss/python/langchain/tools)，已读取相关官方 Markdown 段落 |
| Agent 记忆 | 默认数据库 checkpointer/store 示例需要直连 PostgreSQL，不能照搬到 Makers | [短期记忆](https://docs.langchain.com/oss/python/langchain/short-term-memory)、[长期记忆](https://docs.langchain.com/oss/python/langchain/long-term-memory)，已读取相关官方段落 |

LangChain 文档下载有分块传输不完整问题，本轮已读到 Agent 核心、业务工具包装和记忆入口相关段落；未覆盖段落与具体依赖版本不作为已验证结论。

## 5. 六份设计文档与问题覆盖

| 用户问题 | 主要文档 | 核心设计 |
| --- | --- | --- |
| A 项目组织 | [frontend](frontend.md)、[deployment](deployment.md) | 仓库根作为 Makers 根，SPA 与函数一起发布 |
| B 入口与路由 | [backend](backend.md) | `/api` 文件前缀 + `/v1/...` FastAPI 内部路由 |
| C 内部模块 | [backend](backend.md)、[deployment](deployment.md) | 只一个入口带实例标记，辅助包只定义 Router/Service/Repository |
| D HTTPS 数据库 | [database](database.md) | `httpx` Data API Adapter，无 `DATABASE_URL` 直连假设 |
| E Repository | [backend](backend.md)、[database](database.md) | 业务依赖语义接口，HTTP/PostgREST 在基础设施层 |
| F Agent 调服务 | [agent](agent.md) | 类型化工具调用服务；可信身份由服务器注入 |
| G 三类持久化 | [database](database.md)、[agent](agent.md) | 对话、长期记忆、训练记录分开；数据库事实优先 |
| H 开发测试发布 | [deployment](deployment.md) | 分层本地开发、平台构建、独立测试库、云端烟测 |
| I 限制 | [deployment](deployment.md)、[agent](agent.md) | 有界同步请求、预算收缩、分页、小依赖、幂等恢复 |

## 6. 重大决策与当前状态

| ADR | 方案 | 状态与剩余事项 |
| --- | --- | --- |
| [0001 项目与入口](adr/0001-project-and-entry.md) | 一个项目、唯一 FastAPI 入口、完整包生成 | 已确认；F-0002 唯一入口/加载路径/Preview 页面与 API 已实测 |
| [0002 数据访问](adr/0002-data-api-repositories.md) | 服务端 Data API + Repository；跨表事务用 SQL RPC | 已接受，F-0004 合成数据隔离、幂等、并发和回滚通过；已删去常规概念的冗长解释 |
| [0003 Agent 执行与记忆](adr/0003-agent-execution-and-memory.md) | 有界同步 JSON；应用保存历史；中断后检查业务结果；确认卡片 | 已确认推荐方案；纯自然语言确认细则与平台验证留到后续 |
| [0004 Blob 适配](adr/0004-blob-adapter.md) | 同项目薄 Node 函数使用官方 SDK | 已确认推荐方案；待实施验证 |
| [0005 个人鉴权](adr/0005-personal-authentication.md) | 数据库账号/密码哈希 + 有过期时间的数据库登录态 + Cookie | 已实现，默认 7 天，见 ADR-0005 |
| [0006 资源与地域](adr/0006-region-and-resource-baseline.md) | 延续 overseas；新加坡；仅免费套餐 | 已确认；F-0002 已复用原库/绑定、核实函数新加坡地域；额度/最大压力限制见报告 |

用户提供的原库已由 F-0002 核实并复用，保留原 FITNESS_PG 绑定、专用表和合成记录；没有创建/删除数据库或付费升级。此前关于原空库的授权不扩大为删除当前库/记录。

模型厂商、模型、费用上限与发送给模型的数据范围仍待选择。推荐以中文工具调用准确性、目标地区可访问性、响应时间、Python 3.10 支持和费用做小样本比较；不在文档中替用户指定型号。

用户技术背景与后续沟通方式已记录在项目根[AGENTS.md](../../AGENTS.md)：按Java后端开发者的水平沟通，重点解释Python、前端和Makers的平台差异。

## 7. 实现前的验证门槛

以下保留跨阶段验证清单。F-0002 已完成 V-01、V-02 的最小工程导入/配置、V-03 的临时 HTTP 协议与权限、V-07 的已实现页面/API 检查；其他业务、RPC、Cookie/Origin、Blob/Agent、回滚与极限额度仍未验证，不据临时探针通过推断全部清单完成：

1. V-01：在 Python 3.10 环境构建完整包，Makers 只识别一个 Python 入口；内部模块 URL 不能触发执行或返回源码。
2. V-02：确认辅助包实际落盘位置、import 搜索路径、FastAPI lifespan 和 Python 配置注入方式。
3. V-03：绑定测试数据库后，验证 Python HTTPS 的 URL、私钥请求头、分页、返回形状、RPC、权限撤销和原子回滚。
4. V-04：验证同项目 Python + Node 构建、Blob 运行时凭据、强一致读写、签名操作校验与失败恢复。
5. V-05：确认账户套餐、`maxDuration` 的实际生效值、包尺寸计量方式、内存/并发/频率等未确认额度。
6. V-06：选定兼容 Python 3.10 的 LangChain 和模型集成包版本，测冷启动、工具调用、多次写入幂等与超时。
7. V-07：测试 SPA 深链接、未匹配 API 的 JSON 404、Cookie/Origin、部署回滚与真实用户网络访问。

如果验证失败，按对应 ADR 的备选方案调整，不把“待验证”变成默认存在的能力。
