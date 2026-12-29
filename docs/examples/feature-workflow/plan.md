# EXAMPLE-weight-history：模拟实现方案

关联：[spec](spec.md)、[tasks](tasks.md)、[verification](verification.md)。方案确认 pending；2026-12-25。基线为现有 HelloWorld，仅以下 Markdown 草案，不写入业务源码。

## 影响与设计

| AC | 拟新增路径（均未实现） | 职责 |
| --- | --- | --- |
| 01–03、05 | backend/fitnessbot/services/profile.py、repositories/profile.py | 日期校验、可信 actor、有限查询，返回带 ID/日期的原始测量事实 |
| 01、04、05 | backend/fitnessbot/api/profile.py | GET /v1/body-measurements，Depends 注入登录身份，参数错误为 422 |
| 01、02、05 | backend/fitnessbot/agent/tools/profile.py | query_body_measurements 只接受 start/end；actor 来自运行上下文，缺日期先澄清 |
| 02、03 | frontend/src/features/body-profile/MeasurementHistory.tsx | 显式日期输入、列表、空列表及 null 展示；不计算进步 |
| 01、04 | backend/fitnessbot/infrastructure/makers_pg/profile.py | 按 owner 和日期查询，受 Q-02 阻断；不能实现任意 query builder |

参考：[后端](../../architecture/backend.md)、[数据](../../architecture/database.md)、[前端](../../architecture/frontend.md)、[Agent](../../architecture/agent.md)。现有后端只有 main.py，现有打包脚本只复制单文件；真实实施需先落实 ADR-0001 的完整包组织与验证。不能仅新增上述包后宣称已可部署。

设计契约：外部 GET `/api/v1/body-measurements?start=YYYY-MM-DD&end=YYYY-MM-DD`，内部剥离一次 `/api`。返回有限的 `items`（id、measurement_date、weight、body_fat_pct）与 next_cursor；Decimal 用无精度丢失的字符串传输，body_fat_pct 可 null。鉴权来自 ADR-0005，浏览器不传 owner。

按 date DESC、id DESC 稳定分页，建议默认 20、上限 100；游标编码在适配层。分页/数字编码是待确认 plan 中的局部技术取舍，不创造同日合并或记录规则。只读操作无新迁移，无 Blob/长期记忆写入、无新 ADR。

## 代码实现草案（仅文档）

下面展示 Service 与 Repository 的关键接缝；分页和 DTO 的完整实现属于未来 T-03。Protocol 不等于 Data API 已接通。

```python
from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from typing import Protocol

@dataclass(frozen=True)
class Measurement:
    id: str
    measurement_date: date
    weight: Decimal
    body_fat_pct: Decimal | None

class ProfileRepository(Protocol):
    async def list_measurements(
        self, *, owner_id: str, start: date, end: date,
        limit: int, cursor: str | None,
    ) -> tuple[list[Measurement], str | None]: ...

class ProfileService:
    def __init__(self, repository: ProfileRepository):
        self.repository = repository

    async def history(
        self, *, actor_id: str, start: date, end: date,
        limit: int = 20, cursor: str | None = None,
    ) -> tuple[list[Measurement], str | None]:
        if start > end or not 1 <= limit <= 100:
            raise ValueError("invalid query range or limit")
        return await self.repository.list_measurements(
            owner_id=actor_id, start=start, end=end,
            limit=limit, cursor=cursor,
        )
```

Router 将 ValueError 映射为 422；登录依赖先拦截未登录。Tool 同进程调用 history，缺日期返回 needs_clarification；不接受模型可改的 actor_id。React 渲染 body_fat_pct 使用 `value === null ? '未记录' : value`，不能把合法零值当缺失。

## 风险与验证计划

| AC / 风险 | 方法与拟执行环境 | 通过标准 |
| --- | --- | --- |
| AC-01–03、05 | Python 3.10 + pytest；Repository 替身；backend 目录执行 `.\.venv\Scripts\python.exe -m pytest tests`（T-02 建立后） | 参数/actor 传递、null/空列表、日期校验与分页边界正确 |
| AC-04、05 | API/Tool 契约；受控登录替身 | 未登录 401；工具无 owner 参数；错误/澄清准确 |
| AC-02、03 | T-02 建立的前端类型/行为命令，再跑现有 build | null/空列表展示；TS 与打包通过 |
| Q-02 / 分页 | 实际测试库协议、owner 隔离、字段/游标校验 | 真实 Data API 证据通过，不能用替身替代 |
| Agent 效果 | verification 的合成样本；选定模型且授权后小样本实测 | 不补造数据，查对区间与事实；未选厂商/费用则 not-run |
| 打包依赖 | ADR-0001 对应唯一入口/完整导入与平台烟测 | 真实产物/平台证据；本演练不执行 |

代码演练只静态走读，不运行上述命令。下一步不是自动开发，而是获得真实范围/方案授权并关闭依赖。
