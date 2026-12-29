# F-0003 实现方案

关联 [spec](spec.md)、[tasks](tasks.md)、[verification](verification.md)。2026-12-29 依据本次明确授权自主设计。无 Git，修改前 135 个文件的 SHA-256 清单在本机忽略目录 `.tools/workflow-20261229-baseline.json`，清单摘要 8df7edc8ead77661f1203b2f05069b3ca726f34495872b0840d44c8c1bc92539。

| AC | 改动与取舍 | 验证计划（根目录，Windows） |
| --- | --- | --- |
| AC-01 | AGENTS 分流，新增 feature-development 协调原四项，CLAUDE 沿用导入 | quick_validate.py 逐个检查，审查触发和授权边界 |
| AC-02 | governance 定义状态，spec 主记录，tasks 镜像与断点，verification 逐 AC 记录。原两项 completed 保持历史 | npm.cmd run verify:workflow 检查模板、活动记录一致性和异常样例 |
| AC-03 | package.json 复用 verify，追加 Node 内置检查与回归，无新依赖 | npm.cmd run verify，要求所有本地步骤退出 0。注入模拟失败确认拒绝错误状态 |
| AC-04 | 复用演练目录和本记录，核对链接、快照与五个场景 | 桌面推演和独立只读审查，记录修复与复验 |

审查后补充结构化必需验证、阻断结论和任务编号检查，区分问题表 Q-ID 与验收表 ID。文档表格按模板解析，机器只能检查一致性，真实授权和证据由审查核对。失败时修正源文件并重跑。无 API、数据、鉴权、部署及运行时架构变化，无新 ADR。
