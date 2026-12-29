# F-0002：Makers 云端部署验证

| 元信息 | 内容 |
| --- | --- |
| 状态 | completed |
| 负责人 / 更新时间 | Codex / 2026-12-29 |
| 需求来源 | 用户本轮云端验证九步骤及确认/数据/凭据边界；后续明确授权将 Makers Key 存入 Windows 持久环境变量 |
| 范围确认 | 本地准备/日志模块改名及 A-01～A-05 approved；2026-12-29 用户明确“修复并且发布”，批准入口路径、精确页面 rewrite、产物检查修复并重发原项目 Preview |
| 关联 | [plan](plan.md)、[tasks](tasks.md)、[verification](verification.md)、[运维报告](../../operations/deployment.md) |

## 范围

核验现有工程在 Makers 的 React SPA、唯一 Python/FastAPI 入口、配置注入和 PostgreSQL HTTP Data API 行为。准备默认关闭的测试诊断入口、专用测试表 SQL 和部署操作单；通过已有项目的 Preview 部署验证，不上线业务产品。

排除：训练/饮食/Agent/业务登录、SQL RPC 业务事务、直连驱动、新数据库/新应用项目、付费升级、非测试数据读写/删除、自动轮转密钥或自动拉取凭据到项目目录。

确认依据：[ADR-0001](../../architecture/adr/0001-project-and-entry.md)、[ADR-0006](../../architecture/adr/0006-region-and-resource-baseline.md)及本轮用户指令。[ADR-0002](../../architecture/adr/0002-data-api-repositories.md)整体仍 proposed；本次临时测试不替用户决定业务身份模式和事务方案。

## 验收

| ID | 可观察结果 |
| --- | --- |
| AC-01 | CLI 能读取 Windows 持久 MAKERS_API_TOKEN，认证/工作空间与本地关联项目一致；无密钥进入源码/文档/浏览器 |
| AC-02 | 现有项目、数据库地域/状态/绑定/表/免费配额与部署历史经只读核验 |
| AC-03 | 本地检查和 Makers 构建通过；预览 SPA 首页/路由/刷新、health 正常；只发现一个 Python 入口，内部模块不暴露 |
| AC-04 | 用户自行配置的 Preview 测试变量在 Python Functions 生效，诊断入口仅 test + enabled + 有效私密 Token 时可用 |
| AC-05 | 只在批准的已有库新建 public.fitnessbot_deployment_probe；不修改其他表/数据；保留审批和 SQL 执行证据 |
| AC-06 | 受限 Python HTTP Data API 插入并按本次 UUID 查询合成记录；重复调用不盲目重复写，未知写入结果不报失败/成功定论 |
| AC-07 | 部署/运行日志、Python 版本、限制与未验证项有真实证据；平台与架构不符时停止依赖操作并提出建议 |
| AC-08 | operations/deployment、相关 ADR、四份 Feature 文档、测试与索引同步；无必需项缺失才 completed |

## 交付状态与限制

本地 44 Python/11 前端测试、静态/格式检查、Makers 完整构建与产物检查通过。新 Preview dpzvcnwytb1v 首页、/system、health 均 200；Python 3.10.11 与配置注入正常，真实浏览器 API 调用成功。专用测试 UUID 的 Python HTTP Data API 插入/查询及重复不重写均通过，记录保留，Production 仍为原版本。

用户随后授权 AI 配置其指定口令；已在内存派生 64 字符 SHA-256 值供本机 User 环境和 Preview 使用，不写项目，不改变现有长度校验。数据库私钥仍由平台绑定管理，未提取。Makers Key 的 Machine 写入被 Windows 拒绝，User 级成功，不声称所有 Windows 账户共享。

范围变更：无。测试诊断为临时工程能力，不改变业务鉴权或 MVP 范围。

历史：2026-12-29 先排查确认入口导入路径与 SPA fallback 缺陷，修正“API 未注册”的推断；用户随后明确“修复并且发布”，已按源码入口路径、精确 rewrite 和真实加载检查方案完成，并由新 Preview 验证。原验收范围未缩减；应用日志自动检索、压力/最大时限、开发依赖告警等实际限制见 verification/运维报告，不把它们写成已验证能力。
