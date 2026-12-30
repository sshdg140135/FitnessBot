# 开发指南

状态：effective；当前工程范围见 [F-0001](features/F-0001-engineering-bootstrap/spec.md)。启动/常用命令唯一维护在 [根 README](../README.md)，测试策略见 [testing](testing.md)，实测结果见 [verification](features/F-0001-engineering-bootstrap/verification.md)。

F-0002 已修复并发布 Preview dpzvcnwytb1v；真实浏览器、health/runtime、Data API 插入/查询通过，Production 未改。诊断、构建和运行证据见[运维报告](operations/deployment.md)与[verification](features/F-0002-makers-cloud-validation/verification.md)。本地构建/平台 Success 和实际运行分别记录。

## 模块与运行方式

前端 `src/app/` 负责路由和应用壳，`features/system/` 负责 health 查询/展示，`shared/api/` 负责同源 HTTP、错误、请求 ID、取消和运行时解码。F-0004 在 features/training 增加个人登录、日历、动作库和训练详情。

后端依赖方向为 `api/health → services/health`；未来业务 Service 依赖 `domain + repositories Protocol`，Makers HTTP 实现位于 `infrastructure/makers_pg`。`main.py` 直接创建唯一 FastAPI 实例，bootstrap 组装 Router、配置、日志与错误响应。辅助模块不得创建可被平台识别的入口。

Makers 按文件加载入口而不加入口目录，main.py 先把该目录加入 sys.path 供旁边的 fitnessbot 包导入；产物测试只给 bundle 根，防止掩盖平台差异。edgeone.json 当前只对 /system 做精确页面 rewrite，新页面需同步其部署路由。官方本地打包/路由检查使用 `scripts/build-makers.ps1`；完整命令见运维报告。

根脚本通过项目虚拟环境运行 Python，先检查 3.10；默认 Uvicorn 单进程，修改后重启。Vite 开发代理 `/api`，只剥离一次前缀。当前非业务 health 使用 `/api/health`；未来业务仍遵循 `/api/v1/...` 设计。

## 配置

| 位置 / 变量 | 用途 |
| --- | --- |
| backend/.env.local / FITNESS_ENV | development/test/production；开发命令明确使用 development，缺省为 production |
| FITNESS_LOG_LEVEL | DEBUG/INFO/WARNING/ERROR，缺省 INFO |
| FITNESS_PG_URL、FITNESS_PG_SECRET_KEY | 可选服务器配置，示例为空；不自动构造数据库身份/连接 |
| frontend/.env.local / VITE_API_BASE_URL | 公共同源前缀，缺省 /api；拒绝跨域、反斜杠或空白地址 |
| API_PROXY_TARGET | Vite 服务端开发代理，缺省 http://127.0.0.1:8000，不进入浏览器 |
| FITNESS_PYTHON（可选进程环境） | 指定项目使用的 Python 3.10 路径，通常无需设置 |
| MAKERS_API_TOKEN（Windows User 持久变量） | 只供 scripts/makers.ps1 调用官方 CLI，读取系统变量，不放项目；不是数据库凭据 |
| FITNESS_VALIDATION_ENABLED / FITNESS_VALIDATION_TOKEN / FITNESS_VALIDATION_MARKER | F-0002 临时验证开关/独立私密 Token/公开合成标记；仅 test 环境可访问，默认关闭 |

后端 SettingsSource 只加载 backend/.env.local 和进程环境，进程值优先；不自动搜索/读取根 .env，dotenv 不进行变量插值。SecretStr 隐藏密码/密钥表示，非法配置错误不包含配置值。生产默认关闭 docs/OpenAPI。

该 SettingsSource 已通过 Makers ASGI 真实环境注入：Python 3.10.11、test/标记与绑定配置正确，实际 Data API 读写成功。不能把 JS Handler context.env 或 Makers Agents ctx 套到 FastAPI；业务仍经配置来源边界，不直接依赖平台。

## Repository 与数据库边界

`PostgresRepository.verify_access()` 是本阶段仅有的语义协议，用于显式配置的 HTTP schema 访问检查；不定义业务 CRUD、SQL 或事务。`HttpDataApiRepository` 接收经核实的 HTTPS REST 根和调用方注入的凭据头，5 秒超时、不跟随跳转、不自动重试。

没有连接/凭据头时，在发请求前抛 DatabaseNotConfigured；HTTP 拒绝、超时、非 schema 的 200 都不视为成功，错误不泄露服务商正文。它不从 FITNESS_PG_SECRET_KEY 猜认证协议，未接入 health 或任何公开数据库端点。

HTTP schema 成功只表示该请求通过，不证明迁移、行隔离或事务。通用 Repository 单元测试仍用 MockTransport；F-0002 的专用探针另有真实 Data API 证据。[ADR-0002](architecture/adr/0002-data-api-repositories.md)已于 F-0004 接受。具体运行方式见[根 README](../README.md)，业务隔离表与 RPC 见[数据库说明](../db/README.md)。

F-0002 专用 DeploymentProbeRepository/Service 与 HTTP 适配仅允许固定测试表/UUID，已按官方 SDK 协议完成真实插入、查询和同 UUID 不重写；不扩展为业务 CRUD。运行方式与未知写入结果处理只在运维报告维护。

## 日志与错误

应用输出 JSON：时间、level、事件、服务端生成的 request_id、方法、匹配路由模板、状态和耗时；未知路径只记 unmatched。响应附 X-Request-ID、Cache-Control: no-store。应用日志不记录请求头、Cookie、查询、正文、凭据或异常内容。

日志源码模块为 infrastructure/app_logging.py；Makers 会拒绝嵌套 helper logging.py 的标准库同名文件名。导入与生成副本已同步，不能通过手工改产物规避。

未处理异常在发送响应前转换为固定 INTERNAL_ERROR/500，只记录异常类型；未知 API 为 JSON NOT_FOUND/404。未来流式响应开始后的异常需单独设计，本阶段没有流式接口。Uvicorn 的启动日志与应用 JSON 日志分开，默认关闭其访问日志。

## 依赖维护与生成产物

前端用 package-lock.json 固定版本。Python requirements.in/dev.in 保存声明，requirements.txt/dev.txt 保存解析锁定结果。生产版本按 Python 3.10/Linux 解析，开发版本受生产锁定文件约束。

在项目根目录更新依赖时使用：

```powershell
uv pip compile backend/requirements.in --python-version 3.10 --python-platform linux -o backend/requirements.txt
uv pip compile backend/requirements-dev.in --python-version 3.10 -c backend/requirements.txt -o backend/requirements-dev.txt
```

变更后重新安装并跑受影响检查；不把开发依赖、venv 或测试打包到函数。现有生产依赖没有 LangChain、psycopg、ORM 或 Blob SDK。

prepare-edgeone 在安装阶段从 backend 生成 api/index.py 与完整 fitnessbot 包；先验证工作区绝对目标及非符号链接，再清理固定生成目录。源码清单只包括 Python 源码/生产 requirements；后续确需资源文件时显式扩展清单。

本地 pytest 验证生成包隔离导入；构建检查唯一入口及基础产物，不测量平台含依赖包尺寸、不替代 Makers 云端发现/路由验收。SPA 目前沿用官方自动识别设计，云端失败后再按已确认架构讨论固定 fallback，不提前添加宽泛 rewrite。
