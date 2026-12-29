# ADR-0004：Python主后端的Blob接入方式

状态：**已确认，采用同项目薄Node适配；尚未实现。** 用户已明确“按你推荐来”。这是Python主后端的已确认适配例外。

## 背景

用户指定Python/FastAPI、Makers PostgreSQL和Blob。官方[Blob文档](https://pages.edgeone.ai/document/blob-storage)目前仅提供Node.js `@edgeone/pages-blob` SDK，其他运行时SDK仍在开发；没有本轮已确认的Python等价SDK或通用REST认证协议。

第一版无照片/视频上传需求。Blob用于确有需要的分析正文或操作归档对象，不承担训练账本，也不因技术选型扩展产品功能。

## 提议

在同一个Makers项目内增加唯一薄Node Cloud Function `/storage/v1/objects`，仅做对象get/set和必要的固定操作。Python的BlobRepository通过短时签名请求调用它；全部业务、用户鉴权和对象元数据仍在Python/PostgreSQL。

签名涵盖固定owner/用途/对象前缀/操作/content_hash/期限/请求标识；适配函数不接受任意namespace、URL或平台管理命令。使用官方SDK与强一致读取，稳定不可变键保证重试安全。不能给浏览器平台Token。

这仍是同项目全栈部署，没有独立服务项目、服务注册、MQ或微服务运维，但引入第二个运行时与一次HTTP跳转；用户已确认接受这一取舍。

## 备选与取舍

| 方案 | 优点 | 代价与结论 |
| --- | --- | --- |
| 推荐：同项目薄Node适配 | 使用官方SDK，Python业务保持集中 | 多一个运行时/签名协议；同项目打包与凭据需验证 |
| Python直接HTTPS访问Blob | 单运行时 | 公开协议/认证未确认，不能反向猜接口作为第一版承诺 |
| 暂缓Blob运行期使用 | 实现最少，短正文可放PG | 不完成实际Blob接入；仅在用户同意调整第一版约束时选 |
| 用Blob替代数据库 | 表面上少一种存储 | 无关系事务、并发读改写易丢数据，不符合训练数据需求 |
| 换对象存储服务 | Python生态成熟 | 偏离指定Makers Blob，不自行采用 |

## 待验证与确认结果

待验证：Python/Node混合发现、Node依赖清单、云端SDK凭据、签名互通、强一致读写、同域请求/出网、容量与流式响应。数据库+Blob不具备跨存储原子事务，使用pending/ready状态与人工/请求触发恢复。

确认结果：采用同项目薄Node适配函数，通过官方SDK访问Blob。Python继续承担全部业务和用户鉴权，不再等待一个假设存在的Python Blob SDK。

详细设计：[database](../database.md)、[deployment](../deployment.md)。本轮不创建适配代码或存储资源。
