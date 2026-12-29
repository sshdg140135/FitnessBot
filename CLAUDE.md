@AGENTS.md

Claude Code 通过上面的导入遵循根 AGENTS.md；不在此维护第二套规则。若客户端不支持导入语法，先直接读取 AGENTS.md。

项目 Skills 唯一源码在 `.agents/skills/`；按 AGENTS.md 的链接读取对应 SKILL.md 并执行。不维护 `.claude/skills/` 副本；未自动发现时显式读取即可。
