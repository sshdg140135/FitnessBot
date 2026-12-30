# 开发、验证与部署架构

状态：**F-0002 完成 TS/FastAPI 工程的 Preview 验证。F-0004 已在原库的隔离表、函数及合成账号上通过验证，训练交互已发布到 [Makers Preview](../operations/deployment.md)。** edgeone.json 保留原安装/构建/输出配置，仅补精确 /system rewrite；完整包与官方路由检查由脚本生成。组织/Blob/新加坡/免费套餐决定不变。命令见 [根 README](../../README.md)，证据见 [F-0002 verification](../features/F-0002-makers-cloud-validation/verification.md)，关联 [ADR-0001](adr/0001-project-and-entry.md)、[ADR-0004](adr/0004-blob-adapter.md)、[ADR-0006](adr/0006-region-and-resource-baseline.md)。

F-0002 completed：入口导入路径和页面 rewrite 修复已由新 Preview 验证，health/runtime/真实浏览器/Data API 正常；实际 Python 3.10.11、函数地域 ap-singapore，原 Production 保留。测试记录保留，限制与历史失败唯一维护在[运维报告](../operations/deployment.md)。

## 1. 项目根与构建组织

Makers导入整个仓库，项目根选择 `FitnessBot/`，不要只选择 frontend。前端产物 `frontend/dist` 与 `cloud-functions`共同构成全栈部署。

当前 `edgeone.json` 的安装阶段已运行 `scripts/prepare-edgeone.mjs`，再执行 Vite构建。此前项目经验表明函数需要在构建器选择前生成；官方文档未完整承诺该内部阶段顺序，后续通过干净检出首次构建验证。

未来生成脚本应：复制唯一薄入口、完整 `fitnessbot`包、生产 requirements与必要资源，以及已确认的唯一Node Blob适配入口；排除 .env、测试、缓存和虚拟环境；检查只存在一个Python入口。业务源码只在 backend，禁止手工修改生成产物。

Python生产依赖由平台根据 `cloud-functions/requirements.txt`安装，版本明确锁定。已确认的Blob适配所需Node SDK放在仓库根的最小package.json与lockfile中，与frontend/package.json分离；安装阶段先安装根Node函数依赖，再安装前端依赖和生成函数。平台对根依赖的实际打包与混合运行时发现仍需V-04验证，不采用未经确认的嵌套函数package.json方案。不能假设前端npm安装就使云函数可用，也不能把全部前端依赖塞进Python包。

## 2. 配置提案

保留现有 install/build/output/nodeVersion，仅在授权实现后改动。资源配置示意：

```json
{
  "cloudFunctions": {
    "python": { "maxDuration": 120 },
    "nodejs": { "maxDuration": 30 }
  }
}
```

上述是待确认/待套餐验证的配置，不是当前文件内容。官方支持10–120秒、默认30秒，Cloud Functions概览同时提示实际最大值随套餐而异。先确认实际 entitlement并验收生效，再选择 [Agent预算](agent.md)。

延续本目录当前海外项目关联，不在本轮切换项目或区域。Cloud Function海外默认地域官方为新加坡，数据库地域已确定为新加坡，且仅使用免费套餐；实际函数地域与绑定环境仍待核对。免费版不支持修改函数地域。项目加速区域与数据库地域是两个不同设置。

以下为 F-0002 之前的历史计划，原库现已绑定且有数据，不得据此删除。用户已有一个认为尚未绑定项目的空库。后续先核对库ID、工作空间、地域、内容和绑定；符合新加坡要求则复用并绑定，否则在免费配额内替换。用户已授权必要时删除此前提及的原空库，实际删除前核实准确目标、空库状态及无其他依赖；本轮不执行这些操作。

## 3. 本地开发

F-0001 实测开发机 Node 24.22.1、backend/.venv Python 3.10.20 可用；根命令检查 3.10，默认后端单进程，Vite 单独运行。py 全局启动器未注册解释器，使用 uv 管理环境即可。Makers Node 配置仍为 22.21.1；实际云端兼容验证尚未执行，不以本地结果冒充。

| 模式 | 用途 | 数据来源 |
| --- | --- | --- |
| Vite + Uvicorn 双进程 | 快速开发页面和业务 | 测试Repository/模型替身，或显式配置的独立测试数据库 |
| Makers `dev` | 验证生成入口、平台路由、Node Blob与运行时差异 | 绑定测试项目/数据库；有凭据的存储联调需官方登录与关联 |
| Makers build/云端预览 | 验证真实打包、运行时和资源限制 | 测试环境，禁止自动使用真实训练数据 |

双进程模式未来仍可采用当前README的启动思路；Vite剥离一次 `/api`，Uvicorn从backend加载 `main:app`。`npm run preview`只预览静态产物，不代表Python/Blob可用。

配置文件不入库。测试数据库与正式数据库独立，尽量在同一工作空间创建；Free当前最多2库，但实际剩余配额待核实。没有可用测试库时单元测试仍可进行，真实Data API验收不能标为通过。CLI管理操作不输出密钥到聊天或构建日志。

## 4. 测试策略

不为每个DTO写机械测试；重点覆盖架构风险与已确认规则：

1. **业务单元测试：** 按当前值完成、改数并完成、已完成组直接纠正、撤销保留数值、复制重置状态、未完成组不计入表现、未确认不建正式训练、所有权、版本冲突、重复命令。
2. **API契约：** 同一服务的页面/工具输入、错误体、会话Cookie、Origin校验、未知路径、结果未知查询。
3. **Data API集成：** 独立测试库；Python请求头、URL、字段、分页、零行、RPC回滚、执行权限、幂等与并发。
4. **Agent测试：** 模型替身验证工具选择/错误恢复路径；选定厂商后做少量真实中文工具调用与预算测试。
5. **产物验证：** Linux/Python3.10依赖、包尺寸、唯一入口、完整helper导入、敏感文件排除。
6. **云端烟测：** SPA深链接、API前缀、内部模块负向路径、真实配置、Blob适配、超时与重试。

训练起止与误触恢复按[已确认的产品规则](../product/training-workflow.md)验收。未决的统计阈值等不以测试假设补齐。真正的平台验证不能由本地TestClient替代。

## 5. 发布流程

架构/ADR确认 → 产品实现范围明确 → 准备兼容环境和独立测试资源 → 编码与针对性测试 → 生成/检查产物 → 测试环境迁移 → Makers构建/预览 → 数据库/Agent/Blob烟测 → 生产兼容迁移 → 发布 → 生产有限烟测。

未来CLI发布前检查已安装版本与实际help能力、当前工作空间及项目关联；沿用官方技能要求的 `PAGES_SOURCE=skills` 和部署平台归因参数。文档不执行登录、绑定、建库或部署命令。

数据库绑定后需要重新部署，绑定不会即时注入正在运行版本。预览与生产数据库/模型Key如何隔离必须验证，不把有预览域名理解为自动隔离数据。架构阶段不擅自创建额外云端项目。

首轮优先显式CLI迁移；自动 `integrations.postgres.migrations` 未经本轮官方字段与行为验证，不作为发布依赖。数据库迁移先兼容旧应用，再发布新应用；破坏性删列/收紧字段放到后续独立决策。

## 6. 限制与应对

| 平台限制或未决项 | 官方当前信息 | 第一版设计 |
| --- | --- | --- |
| 单函数包 | Free128MB，Pro250MB，包含依赖 | 以Free128MB为保守上限，建议产物目标小于100MB留余量；实际压缩/计量方式待验证 |
| 请求/响应体 | 6MB | 应用JSON入口建议限制256KiB；单条用户消息建议8KiB；普通响应分页并控制体积 |
| 最大执行 | 默认30秒，配置范围10–120秒，套餐实际额度待验证 | 有界同步；90/20秒应用预算；写入预留；不能认为开启SSE后不受时限 |
| Python | 3.10 | 依赖与语法锁定；Linux兼容wheel；不带本机venv |
| 数据库容量 | Free100MB | 有限工具日志、明确保留策略、监测容量；不能无限保存全量推理材料 |
| Data API语句超时 | Free服务端30秒；Pro/商业120秒；管理SQL15秒 | 应用查询期限更短，按日期/owner索引和分页，不做长事务 |
| 闲置暂停 | Free连续7天无请求暂停 | 仅使用免费套餐；暂停时提示并按官方方式恢复，不靠虚假保活掩盖使用体验 |
| Blob配额 | 当前已读官方页未给出完整容量/单对象/频率额度 | 控制台核实；不把技能旧数值写成承诺；对象写入失败可恢复 |
| 内存、并发、请求频率、出网、构建时限 | 本轮未完整确认 | V-05测量/核实；不宣称无限制或自行填写数值 |

依赖优先FastAPI/Pydantic、httpx、LangChain核心和单个模型厂商集成；不引入 pandas/numpy、Torch、Playwright、多个模型SDK全集或本地嵌入模型。统计先用SQL与Python标准库。若依赖超包：裁剪依赖、选择较小兼容集成或调整第一版能力；不得购买/升级付费套餐，也不悄悄移到另一平台。

256KiB、8KiB、100MB都是应用建议值，非Makers硬限制。请求实际读取时执行字节上限，不能只信Content-Length。大文件未来若获批使用预签名直传；文件传输与模型分析的整体时长仍分别受约束。

## 7. 超时与恢复

应用deadline必须小于平台hard timeout。开始时创建turn并记录期限；预算不足停止新操作。已提交写入通过数据库收据查询；最终消息未写入的中断轮由后续请求识别。每轮结果查询读取数据库，不触发新的推理。

单条分析范围过大时缩小窗口/样本或明确无法在本轮完成。不能用BackgroundTasks、线程或返回202后继续执行来绕过平台限制。若未来确需长期后台任务，应先单独提出新架构决策，当前不引入队列。

普通训练/身体表单不依赖模型可用性。数据库失效时明确不能保存并保留用户输入；Blob不可用时短分析仍可返回，长期正文保存状态不得误报成功。

## 8. Blob薄适配运行方式

Python BlobRepository调用同项目 `/storage/v1/objects`，Node只校验固定操作、短时签名、对象前缀和大小，再调用官方SDK。签名涵盖owner、用途、对象key、操作、content_hash、有效期与请求标识；不可作为通用网关。

MVP是Python到Node的受限内部对象读写。第一版无需浏览器上传接口；若未来确认上传功能，Python鉴权后可发受限操作票据，Node生成预签名PUT，字节直接到Blob。不能给浏览器Makers平台Token。

本地调用如果需要SDK的projectId/token，只由开发配置提供；云端使用SDK支持的Makers运行时能力，不在函数代码硬编码平台管理Token。Python/Node同项目发现、凭据注入、签名算法互通、同域回调及出网路径都是V-04验证项。

## 9. 日志、回滚与运维

使用Makers现有日志/指标，不增加独立监控设施。关注API耗时/错误、模型调用和token、工具失败、RPC冲突、数据库容量、Blobpending对象、冷启动与deadline终止。结构化日志用request_id/turn_id关联，错误响应不含密钥或完整个人数据。

发布记录保存代码/依赖版本、schema版本、口径版本和目标项目。应用回滚使用平台部署回滚能力；**回滚代码不等于回滚数据库数据或迁移**。采用向后兼容迁移，回滚前检查新数据是否能被旧版本读取。恢复演练在独立测试库进行。

F-0002 已验证原 overseas 项目的签名 Preview、云端 health 与后台浏览器 API 调用。临时签名/网络限制仍存在，不能把本次通过当作永久公开地址承诺；后续真实使用网络或域名方案单独核对。

## 10. 官方依据

- [Python](https://pages.edgeone.ai/document/python)：入口、helper、依赖与排除目录。
- [Cloud Functions](https://pages.edgeone.ai/document/cloud-functions)：运行时、包大小、请求/响应体、地域。
- [edgeone.json](https://pages.edgeone.ai/document/edgeone-json)：maxDuration、地域配置、SPA fallback。
- [PostgreSQL管理与限制](https://makers.edgeone.link/document/postgresql-management-and-limitations)：绑定、配额、超时与暂停。
- [Blob](https://pages.edgeone.ai/document/blob-storage)：NodeSDK、运行时、外部访问与预签名上传。
