# F-0003 自主研发工作流验收

关联 [spec](spec.md)、[plan](plan.md)、[tasks](tasks.md)。2026-12-29，Codex 主审及独立只读审查，Windows PowerShell、Node 24.22.1、npm 11.19.1、Python 3.10.20。以下命令在项目根目录执行。无 Git，基线见 plan，最终版本用 SHA-256 标识。

## 最终验收

| AC | 结果 | 最终证据 |
| --- | --- | --- |
| AC-01 | pass | V1，五项职责与触发条件走查，R1、R4 已修复 |
| AC-02 | pass | V2，F-0003 使用恢复点，模板和异常记录测试，R2、R3 已修复 |
| AC-03 | pass | V2–V4，核对 package.json 调用链，真实失败退出及修复后重新验证 |
| AC-04 | pass | V5，五场景演练、文件清单及使用示例 |

| 完成条件 | 结论 | 依据 |
| --- | --- | --- |
| 必需验证 | pass | V1–V5，现有本地工程回归及流程验收 |
| 阻断问题 | clear | R1–R4 已复审关闭。未改产品 Agent，产品行为评估不适用 |

## 验收与回归证据

| AC / 任务 | 检查与命令/操作（含目录） | 预期 | 实际与证据 | 结果 |
| --- | --- | --- | --- | --- |
| V1 / T-02 | 对五个项目 Skill 分别用 skill-creator 的 `quick_validate.py <Skill 目录>`，读 AGENTS、CLAUDE、frontmatter 和流程正文 | 格式有效，入口和职责一致 | 五项均返回 Skill is valid。校验器依赖 PyYAML 通过 uv 隔离获取，修复后离线重跑。项目依赖未改 | pass |
| V2 / T-04 | `npm.cmd run verify:workflow`，审查后首次加严 | 模板两种表可分别定位 | 首轮旧检查 6/6，加严后 6/7 并退出 1。spec 两张表共用 ID，导致验收解析报错 | fail |
| V2 / T-04 | 区分 Q-ID 后重新执行 `npm.cmd run verify:workflow` | 模板、实际记录和反例均符合预期 | 7/7。覆盖 3 份实际记录、未批准规划、快照冲突和空阻塞、任务编号、完成条件。内存反例不写入业务记录 | pass |
| V3 / T-03、T-04 | `npm.cmd run verify`，修复后完整重跑 | 流程校验、格式、静态检查、前后端测试与构建均成功 | 7 项流程、Ruff、Prettier、mypy、tsc、Oxlint、44 项 pytest、11 项 Vitest、Vite 及产物检查通过。单 Python 入口、20 个辅助模块 | pass |
| V4 / T-04 | 核对 pytest 测试源、命令与执行结果 | 能区分本地集成及模拟 | TestClient 进程内 API、隔离包导入、httpx.MockTransport 的 Repository 和 Data API 协议测试随 V3 通过 | pass |
| V4 / T-04 | 真实数据库、模型及第三方调用，Makers 构建和部署 | 保持本地边界 | 本次无业务运行时变更，均不适用，未执行。历史 F-0002 结果未计入 | not-run |
| V5 / T-05 | 按下表走查，Node 读取 Markdown 相对链接与代码围栏、比对基线 | 五种路由可判定，引用可达，改动受限 | 五种场景均走查，55 份 Markdown、318 个本地链接及代码围栏检查通过，变更见下方清单 | pass |

## 五种场景

均为合成输入，主 Agent 与独立审查者分别阅读指令推演。仅 V2、V3 等命令是实际执行，未创建测试业务需求，未验证新客户端自动选中 Skill 的概率。

| 场景 / 输入 | 走查结论 |
| --- | --- |
| 新功能“系统页增加最近一次检查时间” | 进入 feature-development。由 feature-spec 列显示时机、失败时行为、排除历史记录和可观察 AC。假设明确确认后，直接设计、实施、检查、审查、复验、同步，不再批准普通 plan |
| 小修复“只改按钮错字” | 轻量定位和修改，检查文案、相关展示和差异，无需 Feature 四件套。仅讨论时连文案也不改 |
| 歧义“做个健康分数” | 评分指标和解释边界影响行为。先讨论目标和选项，不猜公式，不把提议当批准 |
| 测试失败 | 复现、修复、复测、复审。V2 真实发生失败并修复。内存 fail、not-run、blocked 不能完成，保留原失败记录 |
| 中断后“恢复 F-0003” | 从索引、spec、plan、tasks、verification 找到在做的 T-04 和 T-05 依赖，核对快照、失败与已复验项后继续。模拟快照不一致被拦截。外部结果未知先查回执 |

## 审查与复验

- R1 实现专项原本也设置最终状态，可能提前收尾。现只交付代码与复测证据，主流程唯一负责协调审查、验收与交付。code-review 单独使用时只报告，agent-evaluation 针对产品 Agent。
- R2 原检查允许最终 AC 与未运行测试并存。现检查必需验证、阻断问题、实际通过的操作、恢复点与 AC，拒绝未填写的 BLOCKED。保留修复前失败明细。
- R3 原检查可漏掉重复或非法任务 ID、缺失矩阵表头。现按表定位、检查编号和矩阵，V2 复测回归。
- R4 轻量任务与正式 Feature 文档义务混用。根协议已限定 plan 和收尾矩阵仅适用于正式 Feature。CLAUDE 继续导入 AGENTS。
- 复用 npm 既有链路和 Node 内置测试，未增加运行服务或测试框架。表格检查依赖模板列序，不能判断自然语言确认是否真实、命令是否覆盖业务或外部环境是否隔离。仍需审查原始证据。

- 非阻断警告包括 npm 用户配置 always-auth、FastAPI 依赖的 OpenTelemetry 与 Starlette TestClient 弃用提示，以及沙箱内 pytest 缓存写入受限。未改用户配置、依赖或权限，44 项实际执行通过。
- 最终摘要为 `scripts/workflow.test.mjs` 4e87a065926f50f31aaeb1f50433daf6f078b85d6e024e79e044329d42727e3b、`package.json` 8a6efd5a1b0fb05610a7fe73f3e9e9ac0b2da496a3581fa02dfdaa8907fdbca3、主 Skill f767b067ba0e9e27ffb68ef3ae4457b8ca1e2b4ab3d219c57ec46f5cd5254752。

## 改动清单

共 23 个项目文件。另在忽略目录保存 plan 所述本地基线，不提交。

- 入口与命令（4）为 `AGENTS.md`、`README.md`、`package.json`、`scripts/workflow.test.mjs`。
- `.agents/skills/`（5）内的 `feature-development`、`feature-spec`、`feature-implementation`、`code-review`、`agent-evaluation` 各自的 `SKILL.md`。
- 文档（6）为 `docs/README.md`、`docs/governance.md`、`docs/testing.md`、`docs/features/README.md`、`docs/archive/README.md`、`docs/examples/feature-workflow/README.md`。
- `docs/templates/feature/` 和 `docs/features/F-0003-feature-development/`（共 8）各包含 `spec.md`、`plan.md`、`tasks.md`、`verification.md`。

## 同步矩阵

| 必查项 | 结论 | 文件/证据及理由 |
| --- | --- | --- |
| spec | 已更新 | [spec](spec.md) 对齐四项 AC 和授权范围 |
| plan | 已更新 | [plan](plan.md) 记录方案、基线、命令与结构化校验边界 |
| tasks | 已更新 | [tasks](tasks.md) 记录恢复点、依赖和实际证据 |
| verification | 已更新 | 本文件保留失败与复测、版本、实测及模拟边界 |
| 架构及 ADR | 无需更新 | 无运行时、数据或部署决策变化，ADR-0002 保持 proposed |
| 相关测试及评估集 | 已更新 | [流程测试](../../../scripts/workflow.test.mjs) 增加恢复和负例，产品 Agent 无变更 |
| 产品领域 / 接口契约 / 运行说明 | 已更新 | [README](../../../README.md) 与 [测试指南](../../testing.md) 更新本地入口，产品规则与 API 无变化 |
| docs 索引 / 归档入链 | 已更新 | [索引](../../README.md) 更新 Skill 与状态，原 Feature 未移动 |

## 交付与使用

本地工程范围通过，未部署、未操作数据库、未调用真实模型。未初始化 Git 或提交。建议后续有仓库时仅按明确要求提交当前任务。

日常直接说“给系统页增加最近一次检查时间”。讨论后回复“范围和验收确认”，常规研发持续到交付。若只想讨论，可说“先讨论健康分数，不开发”。会话中断后可说“恢复 F-编号”。
