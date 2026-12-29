# F-0001：执行任务

关联：[spec](spec.md)、[plan](plan.md)、[verification](verification.md)。

| ID | 状态 | 任务 / 交付 | AC / 依赖 | 证据 |
| --- | --- | --- | --- | --- |
| T-01 | done | 官方模板/架构/现状核对，范围与方案登记 | 全部 / 无 | plan 官方来源、当前明确授权 |
| T-02 | done | TS SPA、基础路由、API Client、公共环境示例与前端工具 | 01、03–05 / T-01 | frontend/src；11 项测试、类型/静态/构建及浏览器通过 |
| T-03 | done | 模块化 FastAPI、health、配置/日志、Repository HTTP 边界与 Python 工具 | 02、05、06 / T-01 | backend/fitnessbot；24 项测试、Ruff/mypy、真实 health 通过 |
| T-04 | done | 本地命令、完整包生成/安全检查、.gitignore、.env.example | 04、06 / T-02、03 | 根 scripts；隔离导入/唯一入口、忽略与产物检查通过 |
| T-05 | done | 基础测试、静态/格式、构建、本地启动与浏览器联通 | 01–06 / T-02–04 | verification 最终证据 |
| T-06 | done | code-review 与针对性修复/复验 | 全部 / T-05 | verification：URL 边界与默认启动已修复复验 |
| T-07 | done | README、开发/架构文档、六项同步矩阵及索引状态 | 07 / T-06 | verification 同步矩阵闭合 |

未使用 Agent，本 Feature 的 agent-evaluation 不适用。现有 `.env`/项目关联保留，不读取或复制真实凭据，不初始化 Git。
