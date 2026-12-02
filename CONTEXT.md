# CONTEXT —— P4GitTool 项目上下文

> 给接手这个项目的 agent 看：它是什么、代码在哪、怎么跑、哪些坑不能踩、接下来要往哪走。
> 开工先看 [START_HERE.md](./START_HERE.md)，施工清单见 [TASKS.md](./TASKS.md)。
> 人类使用说明见 [README.md](./README.md) 和 [P4GitTool使用文档.md](./P4GitTool使用文档.md)。

## 1. 一句话定位

把 **Perforce（P4）留在中心**，用**本地 Git** 做检查点/对比/回退的 Electron 桌面工具。
面向大型 Unreal Engine 项目：磁盘上照旧走 P4，Git 只在本地记录，不改 P4 的提交方式。

## 2. 当前阶段（重要）

| 项 | 状态 |
| --- | --- |
| 已发布稳定版 | `D:\work\p4git\app-stable\`（8/13 冻结构建），日常在使用 |
| 源码仓 | `D:\Workspaces_Git\P4GitTool`，分支 `main`，远端 `git@github.com:PpGoood/P4GitTool.git` |
| 本文件所在副本 | `C:\private\p4git-tool`，作为**重构基线** |
| 下一步方向 | **改成"纯 git 快照"版本，服务 agent 开发**（去掉 P4 依赖，见 §9） |

## 3. 技术栈

Electron 34 · React 19 · Vite 6 · TypeScript 5.8 · Express 4 · Zustand 5 · Tailwind 4 · Vitest 2

进程模型：Electron 主进程里起一个本地 Express 服务（`electron/server.ts`），渲染层通过 HTTP + SSE 通信，不用 IPC 传业务数据。

## 4. 目录结构

```
P4GitTool/
├── P4GitTool.Electron/
│   ├── electron/                 主进程（Node 侧）
│   │   ├── main.ts               窗口、日志、启动内嵌服务
│   │   ├── server.ts             Express 装配、端口探测、CORS
│   │   ├── preload.ts            只暴露 API 端口
│   │   ├── routes/               config / workspace / operations / discard / rollback / events / templates
│   │   └── services/             业务实现（见下表）
│   ├── src/                      渲染层（React）
│   │   ├── api/client.ts         后端 API 封装（类型都在这里）
│   │   ├── store/appStore.ts     Zustand 全局状态
│   │   └── components/           界面组件
│   └── docs/superpowers/         历史设计文档与实施计划
├── CONTEXT.md                    本文件
├── README.md
└── P4GitTool使用文档.md
```

### services 职责

| 文件 | 负责 |
| --- | --- |
| `config.ts` | 读 `p4git.yaml`；`repoPath()` → `<workspaces_dir>\ProjectX_<stream>_git`；`p4Root()` → `<root>\ProjectX` |
| `workspace.ts` | init（git init + junction + 初始快照）、stream 状态查询 |
| `internal.ts` | scope 映射、`snapshotToMirror()`、`ensureJunction()`、写 `.gitignore`/`.gitattributes` |
| `snapshot.ts` | 提交本地快照（支持只提交勾选文件） |
| `changes.ts` | 以 `mirror/p4` 为基准列出真实改动 |
| `diff.ts` | 文件 diff、hunk/行级解析 |
| `discard.ts` | 撤销整个文件 / hunk / 行 |
| `history.ts` | 时间线、历史节点 |
| `sync.ts` | `p4 sync -f`（all/lua/cpp 范围） |
| `align.ts` | 「对齐 Git」：P4V 里手动操作后以磁盘为准刷新记录 |
| `submit.ts` | 提交前检查 + reconcile + 打开 P4V |
| `pull.ts` | 跨工作区应用 patch |
| `p4.ts` / `git.ts` / `runner.ts` | CLI 封装 |
| `watcher.ts` | chokidar 监听 `.git/logs/HEAD` 等，推 files-changed |
| `queue.ts` / `eventBus.ts` | 串行化操作 / SSE 事件总线 |
| `features.ts` | 特性开关，目前只有 `isCodexEnabled()`（读 `P4GIT_ENABLE_CODEX=1`） |
| `templates.ts` | **模板/技能分发子系统，待删除**（见 §9） |

## 5. 核心机制

### 5.1 工作区结构

每个 P4 stream 一个独立 git 仓库，通过 Windows junction 复用磁盘文件：

```
D:\work\p4git\workspaces\ProjectX_dev_git\     ← git 仓库
├── Source\          → junction → <p4_root>\Source
├── Content\Script\  → junction → <p4_root>\Content\Script
├── Saved\Logs\      → junction → <p4_root>\Saved\Logs
└── .git             ← mirror/p4 + dev 两条线
```

### 5.2 两条分支线

| 分支 | 作用 |
| --- | --- |
| `mirror/p4` | P4 磁盘状态镜像，判断"真实改动"的基准 |
| `<stream>`（dev/release/main） | 工作线，承载快照、同步合并、提交节点 |

**从不切分支、不改写磁盘文件**。写快照一律用 plumbing：

```
git read-tree mirror/p4 → git add → git write-tree → git commit-tree <tree> -p <mirror> → git update-ref
```

这样做是为了减少文件时间戳扰动，降低 P4 reconcile 误报。

### 5.3 主要用户动作

快照 → 看 diff → 撤销（整文件/hunk/行）→ P4 sync → 对齐 Git → 提交前检查 → reconcile → 在 P4V 提交。

## 6. 配置

`p4git.yaml`（真源：`<workspaces_dir>\p4git.yaml`）：

```yaml
p4_port: 10.0.201.12:1666
p4_user: lipeiyu
workspaces_dir: D:\work\p4git\workspaces
streams:
  - name: dev
    client: <p4 client 名>
    root: D:\work\code\dev_code
```

### ⚠️ 双配置陷阱

程序启动时先读 **exe 同级的 `workspaces\p4git.yaml`**，只从中取 `workspaces_dir`，再切换到真配置。
所以 exe 旁那份是**引导指针**，删了会导致 rootDir 错判到 exe 目录。最小内容：

```yaml
workspaces_dir: D:\work\p4git\workspaces
streams: []
```

## 7. 构建与运行

```powershell
cd P4GitTool.Electron
npm install
npm run dev          # 开发模式（Vite + Electron）
npm run lint         # tsc --noEmit
npm test             # vitest（含多个 integration 测试）
npm run build        # 类型检查 + 构建渲染层与主进程
npm run package:dir  # 产出 release\win-unpacked（免安装）
```

### 本机启动脚本（`D:\work\p4git\`）

| 脚本 | 指向 |
| --- | --- |
| `启动P4GitTool-稳定版.bat` | `D:\work\p4git\app-stable`（日常用） |
| `启动P4GitTool-测试版.bat` | `P4GitTool.Electron\release\win-unpacked`（需先 `package:dir`） |
| `启动P4GitTool-Demo版.bat` | 同上，但清空 workspaces 做演示 |

## 8. 踩过的坑（改代码前必读）

1. **`.bat` 必须是 CRLF**。用 LF 写入会让 cmd 把 `rem` 行当命令执行、`if (...)` 块被打散，现象是"双击闪一下什么都没发生"。中文用 UTF-8 + `chcp 65001`。
2. **PowerShell 执行策略禁止 `npm.ps1`**，本机命令用 `npm.cmd`。
3. **junction 会让 Glob/Grep 踩空**。在工具目录里找不到文件时，用 junction 指向的真实路径再查。
4. **本项目统一 LF 换行**（`.gitattributes` 强制）。
5. **`content` 里 `/Content/*` + `!/Content/Script/`** 的 negation 顺序不能动，否则 Script 不会被追踪。
6. **不要切换分支、不要 `p4 submit`、不要手动 `p4 sync`** —— 这些会破坏 mirror 基准。
7. 日志：exe 同级的 `p4git.log`（5 MB 轮转，保留 2 个）。排查启动问题先看它有没有新的启动横幅。

## 9. 待办：改成「纯 git 快照」版

目标：去掉对 P4 的依赖，只保留"本地快照 + diff + 回退"，直接用于 agent 开发。

### 9.1 要做的

- 工作区不再建 `mirror/p4`，改为以**引入时的 HEAD** 作为基线分支（如 `base`）。
- 去掉 `sync.ts` / `align.ts` / `submit.ts` / `pull.ts` 里所有 `p4` 调用，以及 P4V 相关界面。
- 配置从 `p4git.yaml` 简化为"工作区列表 + 源码目录"，不再需要 `p4_port` / `p4_user` / `client`。
- 工作区可以直接 junction 到任意项目目录（不再限定 UE 的 Source / Content/Script / Saved/Logs 三件套，允许自定义路径列表）。

### 9.2 要删的（已确认无用且过重）

- `electron/services/templates.ts`（545 行）、`electron/routes/templates.ts`（84 行）、
  `src/components/ConfigTemplates.tsx`（270 行）、`templates.sync.test.ts`。
  原因：它是"模板 / Agent 规则 / 技能 / MCP"的分发子系统，产出的文件要么是空壳（`.mcp.json` 为 `{"mcpServers":{}}`），
  要么被全局配置压过（Claude Code 的技能**个人级 > 项目级**），日常完全用不到，还把"按版本升级"的复杂度全背了。
- 保留 `.gitignore` / `.gitattributes` 的写入能力：`internal.ts` 里已有 `writeGitIgnore()` / `writeGitAttributes()` 可复用。

### 9.3 Agent 配置的归位（不要放进工作区）

| 层 | 位置 | 说明 |
| --- | --- | --- |
| 个人规则 | `~/.claude/CLAUDE.md`、`~/.claude/rules/*.md`（可用 `paths:` 按文件类型加载） | 所有项目生效 |
| 全局技能 | `~/.claude/skills`、`~/.agents/skills` | 两个 agent 共用同一份 |
| 项目规则 | 项目仓库自带的 `CLAUDE.md` / `.claude/`（如 UE 项目本身就有） | 随项目版本走，工具只做**链接**，不做复制 |

## 10. 验证方式

```powershell
cd P4GitTool.Electron
& npm.cmd run lint    # 必须 0 错误
& npm.cmd test        # vitest 全绿
& npm.cmd run package:dir
# 启动 release\win-unpacked\P4Git Tool.exe，看 p4git.log 是否有启动横幅
```

## 11. 新电脑上手（照做即可）

**前提**：Windows 10/11 x64；Node **20+**（已在 `package.json` 的 `engines` 声明，实测 v24.13.1 / npm 11.8）；Git。
用旧版 P4 流程时另需 `p4` CLI 和 P4V；改成纯 git 版后不需要 P4。

```powershell
# 1. 取代码（两种方式二选一）
git clone git@github.com:PpGoood/P4GitTool.git
#   或直接拷 C:\private\p4git-tool

# 2. 装依赖：必须用 ci，按 package-lock.json 精确还原
cd P4GitTool.Electron
& npm.cmd ci

# 3. 验证（应全绿）
& npm.cmd run lint
& npm.cmd test

# 4. 跑起来
& npm.cmd run dev            # 开发模式
& npm.cmd run package:dir    # 产出 release\win-unpacked
```

**5. 配置（只有继续用 P4 流程才需要）**
把 `p4git.yaml` 放到 `workspaces_dir`，填 `p4_port` / `p4_user` / `streams`；
exe 同级的 `workspaces\p4git.yaml` 只保留 `workspaces_dir`（引导指针，详见 §6）。

### 仓库里**没有**的东西（别去找）

| 缺席 | 怎么来 |
| --- | --- |
| `node_modules/` | `npm ci` 生成 |
| `dist/` `dist-electron/` `release/` | `npm run build` / `package:dir` 生成 |
| 工作区 `ProjectX_*_git`、`p4git.yaml` | 本机初始化产物，不在仓库 |
| 个人配置 `.claude/` | 忽略，个人级配置走 `~/.claude` |

### 已知情况

- `npm ci` 会报 46 个 audit 漏洞，全在开发依赖链（electron-builder 等），不影响本地构建与运行。
- 仓库根 `.gitattributes` 已固定换行：源码 LF、`*.bat` CRLF。**不要把 bat 改成 LF**，否则 cmd 解析错乱（见 §8.1）。
- PowerShell 下 `npm` 可能被执行策略拦（`npm.ps1` 禁止运行），统一用 `npm.cmd`。
