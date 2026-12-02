# P4Git Tool

把 Perforce（P4）保留为中心版本控制，把 Git 用作本地检查点、diff 审查和回退层。工具面向大型 Unreal Engine 项目：磁盘上继续使用 P4 工作流，Git 在本地记录改动，不改变 P4 的提交方式。

## 工具解决什么问题

P4 适合管理海量资源和中心化协作，但本地开发过程中缺少轻量的版本记录：

- 功能开发跨越多天时，中间状态难以形成可靠的 checkpoint。
- Agent 或开发者批量修改文件后，需要按快照审查整体差异，而不是只看单次 P4 diff。
- 部分回退、hunk 级撤销和历史节点对比，在 P4 工作流中缺少合适的入口。

P4Git Tool 采用的工作模型是：

> 本地改动用 Git 记录；最终提交仍交给 P4。

工具刻意不暴露 Git 分支管理。P4 stream 继续作为协作主线，Git 负责本地时间线，避免引入额外的切分支、合分支心智负担。

## 工作模型

每个 P4 stream 对应一个独立的 Git 仓库。P4 工作区中的 `Source`、`Content/Script` 等受控目录通过 Windows junction 映射到 Git 工作区，两边指向同一份磁盘文件。

| 分支 | 作用 |
| --- | --- |
| `mirror/p4` | 记录 P4 磁盘状态的镜像，作为判断真实改动的基准。 |
| `dev` / `release` / `main` | 对应 P4 stream 的工作线，承载手动快照、P4 同步合并和提交节点。 |

P4Git Tool 的关键约束是：更新 Git 记录时优先使用 `read-tree`、`write-tree`、`commit-tree`、`update-ref` 等底层命令，不切换分支，不改写磁盘文件。这样可以减少文件时间戳扰动，降低 P4 reconcile 出现误报的概率。

## 主要功能

### 本地快照

- 将当前改动提交为本地 Git 快照，不推送 P4。
- 支持按文件勾选，只把纳入的文件写入本次快照。
- 时间线区分手动快照、P4 Sync、P4 提交和其他节点。

### 改动审查

- 以 `mirror/p4` 为基准展示真实改动文件和状态。
- 查看文件 diff，并支持撤销整个文件、单个 hunk 或单行改动。
- 历史节点支持纯读查看改动；切换节点验证问题时会检查未提交改动。

### P4 协作

- P4 Sync 使用 `p4 sync -f` 强制拉取，支持全部、Lua、C++ 范围。
- 在 P4V 手动 sync、revert 或 resolve 后，可执行「对齐 Git」，以磁盘状态为准刷新 Git 记录。
- 同步合并遇到冲突时，可选择以 P4 版本覆盖，或在外部 Git 工具中手动解决后继续。
- 提交 P4 前会检查本地 Git 工作区、候选文件版本和过期状态，然后 reconcile 并打开 P4V。

### 多工作区与 Agent 支持

- 多个 P4 stream 以工作区 Tab 管理，状态和改动数独立展示。
- 可将源工作区某个快照的 diff 以三方合并方式应用到目标工作区。
- 支持打开 VSCode、资源管理器、Claude；测试版启用 Codex 后也可直接打开 Codex。
- 提供 Agent 规则、MCP 配置和技能模板，并支持同步到全部工作区。

## 技术栈

| 层 | 技术 |
| --- | --- |
| 桌面壳 | Electron |
| 后端服务 | Node.js、Express、SSE |
| 前端 | React 19、Zustand、Tailwind CSS、Vite |
| 外部工具 | Git、P4 CLI |
| 测试 | Vitest |

后端通过子进程调用 `git` 和 `p4` 命令，并通过 SSE 将操作日志、文件变化和操作结果推送到前端。

## 开发

```powershell
cd P4GitTool.Electron
npm install

# 开发模式，启动 Vite 和 Electron
npm run dev

# 类型检查
npm run lint

# 运行测试
npm test

# 构建渲染层和 Electron 主进程
npm run build

# 生成免安装包，输出到 release/win-unpacked
npm run package:dir

# 生成 Windows NSIS 安装包
npm run package
```

运行应用前，本机需要已经安装并可执行 `git` 和 `p4`，同时完成 P4 连接配置。

## 仓库结构

```text
P4GitTool/
├── P4GitTool.Electron/
│   ├── electron/
│   │   ├── routes/          # Express API 路由
│   │   ├── services/        # Git/P4 操作、快照、同步、冲突和历史逻辑
│   │   ├── main.ts          # Electron 主进程入口
│   │   └── server.ts        # 内嵌 API 服务入口
│   ├── src/
│   │   ├── api/             # 前端 API 客户端
│   │   ├── components/      # React 界面组件
│   │   ├── store/           # Zustand 应用状态
│   │   └── hooks/           # 前端 hooks
│   └── public/              # 应用图标等静态资源
├── docs/superpowers/        # 设计规格和实施计划
└── P4GitTool使用文档.md      # 使用流程与问题处理说明
```

## 文档

- [START_HERE.md](./START_HERE.md)：新机器 / 新会话的开工开场白（全选复制即用）。
- [CONTEXT.md](./CONTEXT.md)：项目上下文——架构、核心机制、踩过的坑。
- [TASKS.md](./TASKS.md)：纯 git 快照版的分阶段施工清单。
- [P4GitTool使用文档.md](./P4GitTool使用文档.md)：安装初始化、日常工作流和常见问题。
- [docs/superpowers/specs/2026-05-06-p4git-tool-redesign.md](./docs/superpowers/specs/2026-05-06-p4git-tool-redesign.md)：界面、状态和数据流设计。
- [ELECTRON_MIGRATION.md](./ELECTRON_MIGRATION.md)：Electron 迁移记录。

## License

MIT
