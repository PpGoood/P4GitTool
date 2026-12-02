# TASKS —— 纯 git 快照版（开展工作清单）

> 配套阅读：[CONTEXT.md](./CONTEXT.md)（架构、坑、机制）。
> 本文件是**可勾选的施工顺序**，按阶段推进，每个阶段结束都应能通过 `lint` + `test`。

## 0. 开工

- [ ] `cd P4GitTool.Electron && npm.cmd ci`
- [ ] 跑一遍基线，记住数字：`npm.cmd test` → 当前 **15 个文件 / 69 个测试全绿**
- [ ] 切分支：`git switch -c feat/pure-git`（不要直接改 `main`）

**目标**：P4 不再是运行时依赖。Git 自己既是快照层，也承担"基线"角色。

## 1. 数据模型：`mirror/p4` → `base`

现在的双线结构（`mirror/p4` 记 P4 磁盘状态 + `dev` 工作线）是为 P4 设计的。改成：

| 旧 | 新 |
| --- | --- |
| `mirror/p4`（跟 P4 sync 走） | `base`（首次引入时的 HEAD，只在用户显式"更新基线"时前移） |
| `dev` / `release` / `main` | 保留，语义变为"某条工作线" |

- [ ] `electron/services/config.ts`：`P4GitConfig` 去掉 `p4_port` / `p4_user`，`StreamConfig` 去掉 `client`；`p4Root()` 删除
- [ ] `electron/services/workspace.ts`：`git init -b base`；初始快照提交到 `base`，再建工作分支
- [ ] `electron/services/internal.ts`：`snapshotToMirror()` → `snapshotBase()`，`refs/heads/mirror/p4` → `refs/heads/base`
- [ ] 迁移：打开老工作区时若发现 `mirror/p4` 存在，提示"创建 `base` 指向当前 `mirror/p4`"（一次性）

## 2. 砍掉 P4 服务层

引用次数（实测，改之前先看这个）：

| 文件 | `p4` 引用 |
| --- | --- |
| `services/submit.ts` | 26 |
| `services/align.ts` | 19 |
| `services/pull.ts` | 14 |
| `services/p4.ts` | 12 |
| `services/internal.ts` | 9 |
| `services/workspace.ts` | 6 |
| `services/history.ts` | 4 |

- [ ] 删除 `services/p4.ts`、`services/sync.ts`、`services/align.ts`、`services/submit.ts`、`services/pull.ts`
- [ ] 同步删除对应测试：`p4.test.ts`、`align.integration.test.ts`、`submit*.integration.test.ts`、`pull.integration.test.ts`
- [ ] `services/changes.ts` / `discard.ts` / `snapshot.ts` / `history.ts`：基准全部换成 `base`
- [ ] `services/history.ts`：去掉 `p4-sync` / `p4-submit` 两种节点类型
- [ ] `routes/operations.ts`：删 `p4-sync` / `submit` / `align` / `open-p4v` 相关端点
- [ ] `routes/discard.ts` / `routes/rollback.ts`：确认不依赖 P4 语义

## 3. 删模板/技能分发子系统（约 900 行）

理由见 CONTEXT §9.2：产出为空壳或被全局配置压过，且把"版本升级"复杂度全背了。

- [ ] 删 `services/templates.ts`（545 行）、`routes/templates.ts`（84 行）、`src/components/ConfigTemplates.tsx`（270 行）、`templates.sync.test.ts`
- [ ] `services/workspace.ts`：`writeInitIgnoreFiles()` 改用 `internal.writeGitIgnore()` + `writeGitAttributes()`
- [ ] `server.ts`：删 `ensureTemplates` / `writeSyncBat` / templates router 挂载
- [ ] `src/components/ConfigDialog.tsx`：五类导航收成一个「连接配置」页
- [ ] `src/api/client.ts`：删 `TemplateKind` / `TemplatesData` / `SkillEntry` 类型与 6 个方法

## 4. 前端去 P4 化

| 组件 | `p4` 引用 |
| --- | --- |
| `FileList.tsx` | 14 |
| `ConfigDialog.tsx` | 11 |
| `AlignConflictDialog.tsx` | 4 |
| `P4SyncDialog.tsx` | 4 |
| `Timeline.tsx` / `TabBar.tsx` | 2 / 1 |

- [ ] 删除 `P4SyncDialog.tsx`、`AlignConflictDialog.tsx`
- [ ] `FileList.tsx`：去掉 P4 状态列与"还原到 P4 版本"入口
- [ ] `Timeline.tsx` / `StatusBar.tsx` / `TabBar.tsx`：去掉 sync/submit 节点与按钮
- [ ] **保留**：快照、diff、整文件/hunk/行回退、时间线、打开 Claude / VSCode / 资源管理器

## 5. junction 泛化（脱离 UE 专用目录）

现在写死 `Source` / `Content/Script` / `Saved/Logs` 三条。

- [ ] 配置里改成 `links: [{ path: "Source", target: "<项目>/Source" }, ...]`
- [ ] `internal.ensureJunction()` 按列表建链接，缺目标时跳过并记日志
- [ ] 前端配置页支持增删链接项

## 6. 验收

- [ ] `npm.cmd run lint` 0 错误
- [ ] `npm.cmd test` 全绿（测试数会因删除而下降，记录新基线）
- [ ] `npm.cmd run package:dir` 产出 exe
- [ ] 手动走一遍：新建一个普通非 UE 目录 → init 工作区 → 改两个文件 → 拍快照 → 看 diff → 撤销一个 hunk → 回退整文件
- [ ] `grep -r "'p4'" electron/ src/` 应该只剩注释或零命中

## 7. 收尾

- [ ] 更新 `CONTEXT.md`：删掉 §5.2 双分支说明、§6 P4 配置、§9 待办（改成"已完成"）
- [ ] 更新 `README.md`：定位从"P4 + Git"改为"本地快照工具"
- [ ] 合回 `main` 并 push
