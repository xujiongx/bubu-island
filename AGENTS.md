# 项目开发约定

## 开始迭代

1. 先用 `git status -sb` 区分已有改动和本次工作。保留用户的未提交内容。
2. 每次功能迭代先读[世界观与主线](docs/world-and-main-quest.md)和[系统全览与演进](docs/game-systems.md)。前者确定故事方向、人物动机和任务条件，后者确定玩法规则、关联、资源与存档设计。按需求标出涉及的 M、S、N 编号。新增或改变设计时先补齐两份文档的相关条目，再据此实现。
3. 对照[需求开发进度](docs/development-progress.md)和当前代码区分已验收、在研与规划。按[架构说明](docs/architecture.md)定位改动入口，按[游戏扩展开发约定](docs/development-guidelines.md)实现并验收。当次明确需求改变原设计时，以新需求为准，记录替换的规则和旧档处理。

## 实现与验证

- 统一用 pnpm 管理依赖和运行脚本。依赖变更时一并提交 `package.json` 和 `pnpm-lock.yaml`。日常开发用 `pnpm dev`。
- 新玩法沿用现有主循环、输入分发和存档入口。保护已有收集记录、通关奖励和主线进度，变更存档格式时提供兼容处理及回归测试。
- 根据改动运行相关测试。跨模块玩法或公共逻辑变更运行 `pnpm test`。仅改文档时检查相对链接、示例与当前实现是否一致。

## 记录与提交

- 每次功能迭代必须同步维护[世界观与主线](docs/world-and-main-quest.md)和[系统全览与演进](docs/game-systems.md)，与实现一并交付。按[设计文档维护流程](docs/development-guidelines.md#设计文档维护流程)逐份核对，在[需求开发进度](docs/development-progress.md)写明设计编号、实际验收结果及未验证范围。某份无变化时记录原因。模块职责或数据流变化时更新[架构说明](docs/architecture.md)，操作、玩法或命令变化时更新 [README](README.md)。
- 每个功能完成且相关测试通过后，检查暂存差异与 `git diff --cached --check`，只将该功能的代码、测试和相关文档提交到当前本地分支。报告提交号、验证结果和遗留问题。
- 仅在需要验证构建或提供离线版时运行 `pnpm build`。不提交 `dist/` 或 `node_modules/`。除非用户明确要求，不推送远端，不生成或更新 ZIP 等分发压缩包。
