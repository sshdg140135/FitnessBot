# F-0004 数据库脚本

仅用于经批准的非生产隔离库。当前新加坡 FITNESS_PG 已安装，表和测试记录按授权保留，不重放。无运行期建表。生产部署前另核对目标、权限、迁移和初始账号，不将测试库绑定自动视为生产授权。

## 首次安装

只在目标确认、pg_catalog 检查无同名前缀对象后，从仓库根执行 `scripts/makers.ps1 db sql <已核准库ID> -f db/<文件名>.sql --json`。以下按依赖排列，不能按文件名排序。000-capability、000-language 仅为最小能力探针，不是应用依赖。

1. 001-training
2. 002-actor、002-session、002-failure、002-access、002-issue
3. 003-window、003-history、003-status、003-collect、003-recent、003-view
4. 004-bump、004-store、004-log、004-write
5. 005-previous、005-weights

创建语句只运行一次，重名立即失败。CLI 按语句提交，失败时停止，核对 executed、pg_class、pg_proc 和函数签名，仅续跑缺失语句。未知结果先查证。表建成后先启用 RLS、撤销公开角色权限，函数 SECURITY INVOKER 固定 pg_catalog 搜索路径，撤销 PUBLIC、anon、authenticated 执行权，显式授予 service_role。验权完成前禁止初始化数据。禁止清库重建或用多个 HTTP 写代替事务。

## 写入边界

账号、会话、聚合、收据分别在 f4_users、f4_sessions、f4_records、f4_receipts。账号表含失败计数与解锁时间。f4_read 从会话摘要确定 owner，按月返回训练并带活动项、回顾项、指定详情、模板和个人动作库。指定 exercise 才取历史，按日期、开始时间、ID 排序，五项加一项判断翻页。f4_previous 和 f4_weights 只接收后端从已鉴权读取结果中取得的 owner，批量读取最近动作和不晚于训练日的体重。weight 仅定义读取契约，合成测试使用，不提供档案管理。

f4_commit 再核对登录态与 owner，同一账号加行锁。重放先查收据，版本变更、聚合写入与收据同一数据库事务。写入超时先按原 request_id 核对，切勿换键重放。一个训练或模板一行，day 日期索引，body JSONB 存稳定动作快照和有序分组。删除只标记，历史不联动。个人版本粗粒度冲突须刷新核对。长时间运行需关注免费库容量与模板、单月记录及收据规模，未配置自动清除。

## 隔离验证

[测试指南](../docs/testing.md)列出显式命令。仅在原授权有效、确认合成数据可保留时执行。重新执行产生新合成账号，凭据仅驻留测试进程。测试账号不可用于个人记录。
