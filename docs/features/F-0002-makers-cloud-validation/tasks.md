# F-0002：任务

关联：[spec](spec.md)、[plan](plan.md)、[verification](verification.md)。

| ID | 状态 | 任务 / 依赖 | 证据 |
| --- | --- | --- | --- |
| T-01 | done | 官方资料、CLI/项目/数据库只读核验 | plan 当前对象与官方来源 |
| T-02 | done | 将用户提供 Key 存入 Windows 持久变量，项目读取脚本 | User 级成功，CLI 认证成功；Machine 权限拒绝 |
| T-03 | done | 专用诊断/HTTP 测试适配、SQL、操作清单 | 默认关闭、受限表/UUID；专用 SQL 已获批执行，最终真实 Data API 校验见 T-06 |
| T-04 | done | 本地测试/静态/构建/安全与 Makers 打包检查 / T-03 | 日志模块改名获批后 44 Python/11 TS 测试及检查通过，Makers 完整构建通过；安全告警已记录 |
| T-05 | done | 用户批准绑定/建表/Preview 发布与临时验证值配置 / T-04 | 用户明确批准 A-01～A-05，随后指定口令由 AI 配置；真实密钥不进项目 |
| T-06 | done | 执行获批云端步骤与真实验证 / T-05 | 新 Preview dpzvcnwytb1v 页面/health/runtime/访问控制/真实 Data API/浏览器验证通过，Production 未更新 |
| T-07 | done | 审查、ADR/运维报告/索引及同步矩阵 / T-04、T-06 | 最终 evidence、限制、状态与六项同步矩阵已完成 |
| T-08 | done | 用户要求的失败原因排查，2026-12-29 | 新签名只读复验、云端 MetaData、实际加载器隔离对照、入口 bootstrap 副本验证、显式 catalog SQL；见 verification |
| T-09 | done | 已批准的入口/页面/产物检查修复、完整验证及重发原 Preview | 旧产物检查失败/最终通过；npm verify 44 Python/11 前端通过，Makers build 通过，已重发并完成 T-06 |
