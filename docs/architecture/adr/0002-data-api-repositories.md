# ADR-0002：Data API、Repository与数据库原子命令

状态：**accepted，2026-12-30 用户在 F-0004 Q-01 明确接受服务端私钥、可信 owner、撤销公开权限和跨表 SQL RPC。** 实施与验证见 [F-0004](../../features/F-0004-training/verification.md)。 用户已指出数据访问分层和事务是常规后端概念。本ADR只讨论Data API下的事务实现与数据库身份模式，不把常规分层作为重大选型。

F-0002 核对（2026-12-29）：已完成原库绑定/专用表 SQL，显式 pg_catalog 查询 RLS=true、匿名/登录角色无测试表权限。源码修复后，新 Preview 的 Python HTTP Data API 实际插入/查询成功，相同 UUID 不重写，管理 SQL 独立确认保存记录。官方 SDK 的私钥 apikey/Bearer key 与 /rest/v1 在临时测试范围得到验证；不将该证据扩大为接受业务身份/SQL RPC，当时仍 proposed。详见[操作报告](../../operations/deployment.md)。

## 真正的决策点

Service → Repository/DAO是常规分层，原子提交是事务语义。Python本身不会改变这些概念；这里的差异来自Makers：应用只有HTTPS Data API，没有JDBC/数据库驱动所需的直连连接，也无法通过一个连接把多次HTTP调用纳入同一事务。

因此，不能把Spring `@Transactional`或Python数据库session事务直接套在多个Data API调用外层。推荐将确认训练等跨表写入封装为少量PostgreSQL函数，经一次HTTPS RPC调用执行，由数据库提供事务边界；普通查询和单语句写入保持常规Repository封装。

另一个平台取舍是使用服务端私钥并由后端校验owner，还是使用publishable key + 用户Token + RLS。第一版推荐前者，应用登录仍按[ADR-0005](0005-personal-authentication.md)执行。具体协议、权限和事务回滚待平台验证。

## 背景

Makers PostgreSQL没有本方案可以使用的TCP连接串，Python必须经HTTPS访问。页面和Agent会同时修改训练；确认方案、批量完成和幂等收据需要跨表原子性。服务端私钥绕过RLS，不能假设数据库会自动按用户过滤。

## 提议

- 浏览器只访问FastAPI，Python使用httpx实现PostgREST适配。
- 业务依赖Repository Protocol与领域对象，不依赖URL、表名或查询构造器。
- 第一版用服务端私钥，全部Repository读写验证可信owner；撤销anon/authenticated的业务表和函数权限。
- 少量跨表操作通过public SQL RPC实现一个事务；同时保存稳定幂等键、payload_hash和命令结果。
- 数据库函数只负责原子持久化与并发约束，模型决策和业务编排留在Python。

## 备选与取舍

| 方案 | 优点 | 代价与结论 |
| --- | --- | --- |
| 推荐：服务端私钥+显式owner检查 | 不暴露数据库给前端，不需要额外用户Token体系 | RLS不提供兜底，必须完整测试所有权；适合个人第一版 |
| publishable key+用户Token+RLS | 数据库强制行隔离 | 需要Token签发/轮转与RLS权限全链路，未来多用户再评估 |
| 多个REST写+补偿 | 少写SQL函数 | 中间失败可能留下半个正式训练，补偿也会失败，不用于核心命令 |
| 全部业务放SQL RPC | 原子性集中 | 难维护、过度绑定数据库；只采用必要原子操作 |
| 默认ORM/直连事务 | 框架熟悉 | 没有适用连接串，不能作为可行备选 |

## 待验证与确认

2026-12-30 更新：F-0004 原库 f4_ 隔离对象已实测，见[脚本和依赖](../../../db/README.md)及[验证](../../features/F-0004-training/verification.md)。写入由 f4_commit 一次 RPC 持锁完成。管理接口拒绝部分复合语句，改为多个受限函数内部调用，未拆成多次 HTTP 写。

原验证清单包括实际URL和私钥请求头、RPC返回形状、函数执行权限、search_path、错误映射、幂等并发与回滚。标准JS SDK响应包装与Python原始HTTP形状不能混用。

本次已接受的平台选型：服务端私钥+应用层owner校验、跨表事务通过少量SQL RPC实现。常规Service/DAO分层及事务语义不再作为需反复说明或确认的概念。

详细设计：[database](../database.md)、[backend](../backend.md)。官方：[SDK](https://makers.edgeone.link/document/postgresql-sdk-reference)、[权限与安全](https://makers.edgeone.link/document/postgresql-permissions-and-security)。
