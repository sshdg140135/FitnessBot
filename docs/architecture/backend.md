# 后端架构

状态：**最小 Python/FastAPI 工程已通过 F-0002 Preview 验证：health、配置、真实 Data API 探针与浏览器 API 调用正常；F-0004 个人登录和训练已在本地与非生产库联调。** 唯一入口补充自身目录供 helper 导入，产物测试从 bundle 根加载，避免补偿平台差异。数据身份/事务按已接受的 ADR-0002。当前实现见 [开发指南](../development.md)、[部署证据](../operations/deployment.md)；关联 [ADR-0001](adr/0001-project-and-entry.md)、[ADR-0002](adr/0002-data-api-repositories.md)、[ADR-0005](adr/0005-personal-authentication.md)。

## 1. 实际入口与两层路由

Makers 官方 Python 文档明确识别 `app = FastAPI(...)`，并将文件路由前缀剥离后交给 ASGI 应用。推荐保留实际部署入口 `cloud-functions/api/index.py`，其中直接创建 FastAPI 实例并挂载 Router。不能只写 `from module import app` 或 `app = create_app()`，然后假设静态识别器一定支持。

| 外部请求 | Makers 入口 | FastAPI 内部路由 |
| --- | --- | --- |
| `/api/health`（已实现） | `cloud-functions/api/index.py` | `/health` |
| `/api/v1/workouts/{id}` | 同上 | `/v1/workouts/{id}` |
| `/api/v1/conversations/{id}/turns` | 同上 | `/v1/conversations/{id}/turns` |

所有业务 Router 使用 `/v1` 前缀，不重复添加 `/api`，不通过 FastAPI `root_path` 再修补路由匹配。OpenAPI 的 server 地址和代理前缀另行验证；本地可开启 `/docs`，生产建议关闭文档 UI并限制 schema 访问。

无需在部署入口运行 Uvicorn 或绑定监听端口，平台负责 ASGI 执行。本地从 `backend` 目录运行 Uvicorn 才需要本地服务进程。

## 2. 源码与生成产物

当前已建立 api/health、services/health、domain/errors、repositories/postgres 与 infrastructure/settings/logging/makers_pg；下面其余业务模块仍为目标结构。health 是无数据库依赖的进程存活检查。

```text
backend/                         唯一 Python 源码
  main.py                        薄入口，直接 app = FastAPI(...)
  fitnessbot/
    bootstrap.py                 挂载 Router、组装服务与配置
    api/                         APIRouter、请求/响应 DTO、依赖
    services/                    training、profile、analysis、conversation、memory
    domain/                      业务对象、值对象、规则、业务错误
    repositories/                Repository Protocol 与语义结果
    agent/                       runner、tools、prompts、context
    infrastructure/
      makers_pg/                 HTTPS、协议与行映射
      makers_blob/               Python 到 Node 的签名适配
      models/                    模型厂商适配
      settings/                  本地/平台配置来源
  requirements.txt               生产依赖锁定
  requirements-dev.txt           开发测试依赖，后续再创建
  tests/                         不进入云函数包

cloud-functions/                 构建生成，不维护业务副本
  requirements.txt
  api/
    index.py                     从 backend/main.py 生成
    fitnessbot/                  完整辅助包，和入口同级
  storage/v1/objects.js           ADR-0004 已确认的唯一 Blob 适配入口
```

入口同级放置 fitnessbot 辅助包，不依赖本机工作目录/仓库根。F-0002 证实 Makers 按文件加载时只加入 bundle 根，源码入口必须补自身目录；产物测试不能预加 api 目录掩盖差异。该导入方式已在 Preview 通过 V-02 的工程检查，不把业务揉进单文件。

## 3. 避免内部模块变成 HTTP API

官方说只有含入口标记的 Python 文件才注册路由，辅助模块不会注册。建议采用三道约束：

1. 只有生成的 `api/index.py` 含有可识别入口。辅助包仅定义 `APIRouter`、普通类、函数、Protocol，不创建 Flask/FastAPI 实例，不定义 `handler(BaseHTTPRequestHandler)` 或 Django application。
2. 构建前检查辅助包的 AST/入口标记；生成目录使用明确文件清单，只复制包源码和必要资源，排除测试、脚本、虚拟环境、缓存、密钥。不能依赖下划线命名或“目录看起来内部”来隐藏 API。
3. Makers 构建产物只应出现一个 Python 函数。部署后检查 `/api/fitnessbot/services/training` 等内部路径和未知 `/api/v1/...` 返回拒绝或 JSON 404，既不触发内部执行，也不返回源码。

构建计数只是一个证据，不能代替实际路由负向验证。辅助模块中导入 FastAPI 的 Router 不等于入口，但实际识别行为仍须以 V-01 为准。

`bootstrap.py` 接受已创建的 app 并注册依赖，不在模块内部另建实例。测试中的独立 app 放在不会复制的 `tests/` 中。生成脚本应清理已验证为工作区内的旧生成目录，避免遗留旧业务文件成为路由。

## 4. 调用与依赖方向

```text
HTTP Router / Agent Tool
          ↓
    Application Service
          ↓
    Domain + Repository Protocol
          ↑
    Makers Adapter 实现
```

Router 处理认证、解析、DTO、HTTP 状态；Service 负责业务编排和规则；Repository 负责业务数据读写契约；Adapter 负责 PostgREST 参数、HTTP 状态、数据库字段映射。Agent Tool 是另一种业务入口，不访问底层数据库，也不通过 HTTP 调用本进程的业务 API。

建议语义接口示例：`TrainingRepository.get_workout(actor, id)`、`complete_sets(actor, command)`、`confirm_preparation(actor, command)`；`ConversationRepository.load_context(actor, conversation_id)`；`MemoryRepository.list_confirmed(actor, category)`。这里的 actor 来自服务器认证，command 是业务 DTO，不是任意字典或数据库 query builder。

返回领域对象或明确的 `NotFound / Conflict / PermissionDenied / Unavailable / UnknownOutcome` 结果。Service 不知道 Makers 的 URL、apikey、`eq.`、表名或网关错误码。测试通过实现同一个 Protocol 的替身验证业务规则。

跨表事务由 Repository 的一个语义方法触发一个 SQL RPC。禁止在 Service 中对多个 REST 写请求包一层假的 Python `transaction()`，详见 [数据库文档](database.md)。

## 5. 服务职责与接口候选

| 服务 | 主要职责 | HTTP 接口候选，均待实现 |
| --- | --- | --- |
| TrainingService | 查询历史/模板、保存待确认方案、确认安排、修改组数值、标记与撤销完成 | `/v1/workouts`、`/v1/preparations`、`/v1/actions/{id}/confirm` |
| ProfileService | 五项身体信息与日期测量记录 | `/v1/profile`、`/v1/body-measurements` |
| AnalysisService | 获取确定性统计与可追溯的分析输入/结果 | `/v1/dashboard`、`/v1/analyses` |
| ConversationService | 会话、消息、turn、上下文与结果查询 | `/v1/conversations`、`/v1/conversations/{id}/turns` |
| MemoryService | 已确认跨会话记忆、候选与来源管理 | 复用待确认动作通道；记忆维护范围待确认 |
| AuthenticationService | 数据库账号密码验证、登录/登出、数据库登录态过期校验 | `/v1/auth/session` |

[训练起止与回顾补录](../product/training-workflow.md)的产品规则已确认。TrainingService 在查询当前训练、创建新训练或读取相关统计时统一检查超时。已实现 /v1/training，Service 处理超时和版本，domain 负责汇总。具体契约见 [F-0004 plan](../features/F-0004-training/plan.md)。统计计算由 AnalysisService 或有版本的数据库聚合函数完成，LLM 负责解读，不负责充当计算器。

## 6. 正确性与异常

写操作使用 `request_id/operation_id`、`expected_version` 和服务端可信 actor。页面与 Agent 共用一套组数值。完成时校验版本并沿用服务端当前值，若用户同时指定修改则与完成状态原子保存。整动作完成只处理未完成组。直接改数不切换状态，撤销完成保留数值。复制训练或套用模板时新组均未完成。

统一错误体建议包含 `code`、可读 `message`、`request_id`、`retryable` 与必要的当前 version。401 会话失效；409 版本/幂等/确认冲突；422 参数或业务字段不合法；429 资源/频率限制；503 依赖不可用。网络断开后的写入结果未知须返回或记录可查询状态，不能断言“没有保存”。

批量完成与确认训练是原子命令；对话整轮不是一个覆盖模型调用的长事务。模型等待期间不占有数据库事务或行锁。

日志仅记录 request_id、turn_id、耗时、错误码、影响对象和模型用量摘要；不打印私钥、Cookie、完整身体档案、完整 Prompt 或带签名的 URL。生产数据响应默认 `Cache-Control: no-store`，静态资源按构建指纹缓存。

## 7. 配置与运行时

建议配置契约：`FITNESS_PG_URL`、`FITNESS_PG_SECRET_KEY`、模型厂商 Key/型号/预算、登录态有效时长、Blob 操作签名密钥、环境标识。账号和密码哈希存数据库；初始账号仅在初始化时安全配置，运行期登录读取数据库，可信owner来自已验证登录态。

登录流程按ADR-0005：数据库账号验证通过后生成随机登录令牌，数据库存令牌哈希和过期时间，浏览器Cookie携带原始令牌。每个业务请求检查登录态；过期返回401并要求重新登录。第一版不做注册、第三方登录或复杂账号管理。

JS Cloud Function 的配置读取使用其 `context.env`。Python FastAPI 是 ASGI 模式，**不能假设它接受 JS 风格 `context.env`，也不能把 Makers Agents 的 `ctx` 注入契约直接套过来**。本轮官方 Python 页面没有明确其环境注入的完整访问方式；技能通用规则也不能证明 ASGI 的配置契约。

SettingsSource 是平台适配边界：本地读取 .env.local/进程环境，F-0002 已验证 FastAPI 在 Makers 接收进程环境中的测试配置/绑定。业务只接收已校验 Settings，缺失配置明确失败，不以空 Key 请求；敏感值不进入源码/生成文件。

HTTP 客户端可复用连接以减少延迟，但只作为可丢弃资源。初始化需兼容冷启动和 FastAPI lifespan 的平台行为；会话状态、历史、锁和记忆不能存全局变量。Python 3.10 使用明确兼容的语法和依赖，不采用 3.11 才有的 `asyncio.timeout` 作为基础能力。

## 8. 官方依据

- [Makers Python](https://pages.edgeone.ai/document/python)：入口识别、前缀剥离、辅助模块、依赖与排除目录。
- [Makers Cloud Functions](https://pages.edgeone.ai/document/cloud-functions)：运行时和限制。
- [FastAPI 多模块应用](https://fastapi.tiangolo.com/tutorial/bigger-applications/)：APIRouter 与依赖组织；本轮网络正文读取不完整，具体写法在实现前核对。
- [LangChain Tools](https://docs.langchain.com/oss/python/langchain/tools)：包装应用服务、使用可信运行上下文。

F-0004 的 POST /api/v1/training 支持 duplicate，按 action 和 index 在源组后插入未完成组。逐组命令成功可附 update（workout、locked、recent、today、now）。幂等回放可仅返回 id 和 version，客户端重新读取。

T-11 手动 create、copy（含套用模板）直接 ready，旧草稿仍可保存，模板与补录生命周期不变。move、remove、start、cancel 同样返回 update，沿用原有 owner、版本、请求指纹和原子提交。
