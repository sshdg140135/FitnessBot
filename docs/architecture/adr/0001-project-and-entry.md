# ADR-0001：单项目全栈与唯一 FastAPI 入口

决策状态：**已确认，采用推荐方案。** 用户已明确“按你推荐来”。架构确认本身不等于编码或部署授权。

实施进展（2026-12-25）：用户本轮已单独授权最小工程初始化；[F-0001](../../features/F-0001-engineering-bootstrap/spec.md)已落地唯一入口/完整辅助包，并通过本地隔离导入与产物检查。原决策不变，Makers 云端发现/路径等仍未验证。

F-0002 实测（2026-12-29）：logging.py 已改名。旧 Preview API 404 实为入口缺少 helper 搜索路径，云端 API 当时已注册；原产物测试预加 api 目录掩盖差异。用户明确“修复并且发布”后，源码入口补自身目录、测试从 bundle 根加载、精确页面 rewrite 和官方打包/注册检查均完成。新 Preview dpzvcnwytb1v 的 health、Python 3.10.11/配置、真实浏览器与 Data API 通过。accepted 单项目/唯一入口决策不变，Production 未更新，历史及限制见[操作报告](../../operations/deployment.md)。

## 背景

第一版个人使用，技术指定React/TypeScript/Vite和Python3.10/FastAPI。现有项目已按仓库根部署SPA与单个Python函数，但生成脚本仅复制一个Python文件。业务扩展后必须可靠打包内部模块，并避免文件路由误暴露。

官方[Python文档](https://pages.edgeone.ai/document/python)说明：`app = FastAPI(...)` 是入口标记，文件前缀会被剥离，不含入口标记的文件作为helper复制。

## 提议

- 一个Makers应用项目，仓库根作为项目根；frontend/dist作为静态输出。
- backend是唯一Python源码，生成cloud-functions/api/index.py与完整fitnessbot辅助包。
- 仅index.py直接创建FastAPI实例，所有业务路径使用内部 `/v1/...`。
- Router、Service、Repository、Agent都是同进程模块；内部包不得创建可识别的应用实例。
- 保留安装阶段生成函数的现有方式，干净首次构建验证唯一入口和完整导入。

## 备选与取舍

| 方案 | 优点 | 代价与结论 |
| --- | --- | --- |
| 推荐：一个入口+helper包 | 一套鉴权/配置，页面和工具复用业务，发布简单 | 全包要控制大小与冷启动；需验证helper导入 |
| 每个业务一个文件函数 | 单函数依赖可更小 | 更易误暴露、重复初始化，跨入口业务复用与鉴权复杂，不推荐 |
| 前后端拆Makers项目 | 可独立发布 | 增加域名、CORS、环境和发布管理，个人第一版无必要 |
| 业务全放单文件 | 打包直观 | 随业务增长难测试和维护，不推荐 |

## 待验证与确认结果

F-0002 已验证辅助包/导入路径、唯一入口、内部路径不暴露及已实现页面/API 路由。跨业务路由、生产鉴权/docs、回滚或未实现模块仍按总览 V-01/V-02/V-07 后续验证，不以工程烟测推断全部场景完成。

确认结果：采用单项目、唯一FastAPI入口和源码/生成产物分离的组织方式。Blob同项目Node适配方案也已确认，见[ADR-0004](0004-blob-adapter.md)。

已同步[backend](../backend.md)与[deployment](../deployment.md)，实现与平台验证留到后续阶段。
