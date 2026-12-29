# F-0001：最小工程初始化

| 元信息 | 内容 |
| --- | --- |
| 状态 | completed |
| 负责人 / 更新时间 | Codex / 2026-12-25 |
| 需求来源 | 用户本轮“现在开始初始化工程”，技术栈、初始化范围及五项验证要求 |
| 范围确认 | approved；本轮明确授权工程初始化，按已确认架构实施；不含云端发布或业务开发 |
| 关联 | [plan](plan.md)、[tasks](tasks.md)、[verification](verification.md) |

## 范围与依据

将现有 HelloWorld 迁移为可本地运行、可生成 Makers 产物的 React/TypeScript/Vite + Python 3.10/FastAPI 工程。包括基础首页/系统状态/404 路由、统一 API Client、环境示例、配置/日志、模块边界、Repository Protocol 与 HTTP Data API 基础适配，以及测试/格式化/静态检查。

只提供无敏感信息的进程存活 health；不实现训练、饮食、身体档案、鉴权业务、Blob 或 Agent，不安装/接入 LangChain，不建库、迁移、绑定、部署或修改云端资源。

依据：[架构总览](../../architecture/overview.md)、[前端](../../architecture/frontend.md)、[后端](../../architecture/backend.md)、[数据](../../architecture/database.md)、[部署](../../architecture/deployment.md)、[ADR-0001](../../architecture/adr/0001-project-and-entry.md)。用户指定外部 health 路径为 `/api/health`，内部为 `/health`；未来业务仍保留 `/api/v1/...` 设计。

## 验收

| ID | 可观察结果 | 来源 |
| --- | --- | --- |
| AC-01 | 前端以 TS/TSX 启动，首页、系统状态及客户端 404 路由可用 | 用户 Frontend/验证 1 |
| AC-02 | Python 3.10 后端启动；GET 外部 `/api/health` 经代理返回 200 与 `{status: "ok", service: "fitnessbot-api"}`；直接后端 `/health` 同义 | 用户 Backend/验证 2 |
| AC-03 | 前端统一 API Client 请求相对 `/api/health`，显示实际成功或失败；经过 Vite 代理成功调用后端 | 用户验证 3 |
| AC-04 | TS 类型检查与生产构建通过；生成完整 Python 包且只有唯一可识别入口；产物不含测试、缓存、配置密钥 | 用户验证 4、ADR-0001 |
| AC-05 | 基础 Python/TypeScript 测试、格式化检查、静态检查通过；覆盖 health、API 失败/取消、配置和日志、缺数据库凭据与 HTTP 适配错误 | 用户 Engineering/验证 5 |
| AC-06 | Repository 接口与 HTTP 适配分离；缺少连接配置时明确拒绝访问，health 不报告数据库连接成功；无 psycopg/直连及真实凭据 | 用户 Database、安全要求 |
| AC-07 | README、开发指南、架构实现状态、任务与 verification 同步矩阵对齐实际结果 | 用户交付、AGENTS.md |

## 未决边界

ADR-0002 仍为 proposed：本阶段仅实现可注入 URL/凭据头的 HTTP 访问边界，不决定数据库身份模式、不实现 SQL RPC、不连接真实库。Makers Python 云端配置注入/lifespan、真实入口扫描与 SPA fallback 仍需以后平台验证；本阶段以本地与产物检查交付，不声称云端通过。

范围变更：无。技术工具为可逆实现取舍，记录在 plan；不新增长期 ADR。
