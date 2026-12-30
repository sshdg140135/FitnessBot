# 测试与验证指南

状态：effective。验收与收尾门槛见 [AGENTS.md](../AGENTS.md)；分层策略依据 [部署架构](architecture/deployment.md)。

## 当前能力

F-0001 已建立 Vitest/Testing Library、tsc strict、Oxlint/Prettier，以及 pytest、Ruff、mypy strict。根 README 维护检查命令；F-0002 将产物导入测试改为 bundle 根动态加载，已完成真实 Preview 入口/配置/浏览器与专用 Data API 验证。尚无云端 CI；F-0004 非生产身份/RPC 已单独验证。Blob/Agent、性能/最大时限仍需后续验证，不能据临时探针通过推断。

## 统一验证入口

在根目录按 [README](../README.md) 安装依赖后使用 PowerShell 的 `npm.cmd run verify`（其他环境用 `npm run verify`）。任一步失败会返回非零并停止后续脚本，后续项记未运行。修复后单跑失败项，再重跑受影响的整条链。工程检查不执行部署。

| 顺序 | 脚本 | 实际覆盖 |
| --- | --- | --- |
| 1 | verify:workflow | Node 内置测试，检查未归档 Feature 四件套、状态及模板异常样例 |
| 2 | format:check | 后端 Ruff 格式和前端、脚本、配置 Prettier |
| 3 | lint | Ruff、mypy strict、前端 tsc 与 Oxlint |
| 4 | test | pytest 单元、FastAPI TestClient 本地集成、httpx MockTransport 数据协议及隔离产物加载，Vitest 组件和 API 测试 |
| 5 | build | 从源码重新生成 cloud-functions、tsc、Vite 构建及产物检查。测试也会重建函数包，不并行运行两者 |

纯文档或轻量任务只运行适用检查。可用 `npm.cmd run verify:workflow` 检查记录，再按改动核对链接、Skill 格式和场景。遵循模板的表头、列序和 ID。最终验收表用每行一个 AC 的三列格式，逐次执行日志另表记录，至少包含一条通过的实际操作及结果。DONE 时必需验证填 pass，阻断问题填 clear，恢复点测试结果以 pass 开头，阻塞与下一步均填“无”。历史两项仅校验文档及旧状态。机器检查只验证结构与一致性，仍须审查实际授权、证据、测试适用性和业务结果。不要为让状态检查通过提前填写通过结果。

### 外部验证隔离

- 当前没有产品 Agent 或评估 runner。引入时按 [agent-evaluation](../.agents/skills/agent-evaluation/SKILL.md) 将确定性用例接入本地测试。真实模型另行核对数据、预算和授权，独立命令和结果写 plan、verification。
- 默认数据库测试使用 HTTP 替身。F-0004 独立真实验证见下。独立运行可在 backend 执行 `./.venv/Scripts/python.exe -m pytest tests/test_repository.py tests/test_deployment_validation.py`。真实数据库、第三方和模型用例置于默认发现范围之外，仅对明确授权和隔离的目标显式运行。既有环境变量、曾经成功的探针或 Preview 不能证明隔离或新授权。
- 真实联调按下表确定必要性，记录目标环境、命令、脱敏数据范围、结果和清理授权。缺必需条件标 blocked，先完成其余工作。未要求的外部项说明不适用原因，不记 pass。默认 verify 成功不等于 Feature 已验收或部署。

现有前端构建命令（项目根目录；依赖已安装）：

```powershell
npm.cmd --prefix frontend run build
```

需要安装时按根 README 执行 npm ci，避免覆盖正在运行且锁定依赖的进程。当前 build 包含独立 tsc 检查与 Vite 打包，仍不能替代行为测试或平台验证。

## 实现阶段按改动选择

| 改动 | 必需证据 |
| --- | --- |
| Service/领域规则 | 正常、边界与失败路径单元测试；按当前值完成、改数不改状态、撤销保留数值、模板取值、复制重置状态、统计排除未完成组、确认/所有权/版本/幂等按影响覆盖 |
| API/鉴权 | 请求与响应契约、401/409/422、Cookie/Origin、页面与工具共用行为 |
| 页面/TS | 类型检查、行为测试、生产构建；影响交互时浏览器验收 |
| Data API/RPC/迁移 | 独立测试库的真实协议/权限/回滚/并发；替身结果不足以通过 |
| Prompt/工具/模型/上下文/恢复 | agent-evaluation 的确定性评估；改变真实模型效果时另做已授权小样本模型评估 |
| 打包/配置/Blob | Python 3.10/Linux 兼容、唯一入口、完整导入、敏感文件排除；受影响的平台烟测 |

在 plan 写具体命令、工作目录、环境和通过标准。若缺框架，将最小必要建设纳入实现任务；不要凭空调用脚本。

当前后端可在 backend 工作目录运行：

```powershell
.\.venv\Scripts\python.exe -m pytest tests
```

先核对解释器确为 Python 3.10；本次 backend/.venv 实测为 3.10.20，py 全局启动器未注册。其他 Python 版本通过不等于云端兼容通过。前端现有 typecheck/test/lint/build 均已接入，Vite 转译不能代替 tsc。具体检查结果链接到 Feature verification。

## 执行与证据

- 先跑受影响的针对性检查，再跑相关回归；修改最终版本后重跑受影响检查。失败须定位并修复，无法完成则记录 blocker。
- verification 每条保存：AC/任务 ID、命令或操作、环境/数据来源、版本证据、预期、实际、pass/fail/not-run/blocked 和未执行原因。
- 数据库与模型联调只用明确的测试配置，不因有预览 URL 就假定数据隔离。不扩展既有授权去建库、迁移、发真实模型请求或部署。
- 保留最小脱敏证据。不要输出凭据、完整个人档案或 Prompt；工具“已提交”要有 Service/收据依据。
- 不能将模拟通过、编译成功、本地集成、真实平台验证和上线混为一谈；若必需层未运行，Feature 不得标为 DONE。

## F-0004 隔离联调

默认 verify 覆盖训练领域、TestClient、HTTP 异常与页面交互，不产生外部写入。以下两项必须独立运行。先核对 [数据库对象及授权](../db/README.md)，进程注入已核准的 FITNESS_PG_URL、FITNESS_PG_SECRET_KEY，匿名拒绝测试另需 TEST_PUBLIC（同库公开密钥）。命令只针对原新加坡隔离表，合成账号数据保留。无授权不执行。测试项目本地安装 Edge，在根目录运行 npm.cmd install --prefix .tools/browser playwright-core@1.66.1 --ignore-scripts 后从 backend 执行：

```powershell
.\.venv\Scripts\python.exe -X utf8 -m integration.live
.\.venv\Scripts\python.exe -X utf8 -m integration.mobile
```

live 检查四表匿名权限、并发重放、同版本竞争、非法行回滚、越权、历史、体重回溯、会话过期、限流和撤销。mobile 在本机 5174/8014 启动独立 Vite、FastAPI 与 390×844 无头 Edge，创建 70 分钟前的合成训练触发真实回顾检查，操作日历、录入、登录失效恢复、改数、模板、历史、补录与退出。截图仅写忽略目录。真实平台部署验证另计。

F-0004 的 integration.mobile 同时检查抽屉宽度和底部、确认框居中、复制组、完成保留展开及点勾后无多余训练 GET。耗时仅作诊断。

T-11 的 journal.test.ts 覆盖顺序、丢回执、刷新、同键重试、并发冲突和无效输入。integration.mobile 人为暂停首笔真实请求，检查第二次操作立即可见，并检查手柄拖动、刷新持久性及选择器底栏。
