# AGENTS.md

这里只指路，规则写在各自的文件里。

- 项目是什么、怎么跑、怎么部署、提交信息格式：[README.md](README.md)
- 怎么写碎念、文章和交互演示：[CONTENT.md](CONTENT.md)；文字怎么写：[WRITING.md](WRITING.md)
- 改一个文件之前，先在 [docs/adr/](docs/adr/) 里搜它的路径，读提到它的 ADR。改动推翻了某个决定，就在同一个提交里更新那份 ADR。
- 注释的规则：[0001](docs/adr/0001-comments-only-point-to-adrs.md)。注释检查失败时用 `/delete-comment`。
- `src/style.test.ts` 和 `src/platform.test.ts` 失败时，先读失败信息里给出的 ADR，再决定改代码还是改决定。
