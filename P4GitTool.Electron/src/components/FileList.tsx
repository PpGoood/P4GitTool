import React, { useState } from 'react';
import { useAppStore, useCurrentWorkspace } from '../store/appStore';
import { api } from '../api/client';
import { SnapshotDialog } from './SnapshotDialog';
import { ConfirmDialog } from './ConfirmDialog';
import { P4SyncDialog } from './P4SyncDialog';
import { FileChange } from '../api/client';

interface ContextMenu {
  x: number; y: number; filepath: string;
}

// 稳定的空数组引用：避免 selector 每次返回新 [] 触发 Zustand 无限重渲染
const EMPTY_EXCLUDED: string[] = [];

function statusClass(s: string) {
  if (s.startsWith('M')) return 'text-warning';
  if (s.startsWith('A') || s === '?') return 'text-success';
  if (s.startsWith('D')) return 'text-danger';
  if (s.startsWith('R')) return 'text-focus';
  return 'text-muted';
}

function statusLetter(s: string): string {
  const c = s[0];
  return c && c !== '?' ? c : 'A';
}

function FileItem({ f, active, excluded, onClick, onToggle, onContextMenu }: {
  f: FileChange;
  active: boolean;
  excluded: boolean;
  onClick: () => void;
  onToggle: () => void;
  onContextMenu?: (e: React.MouseEvent) => void;
}) {
  const parts = f.path.split('/');
  const name = parts[parts.length - 1];
  const dir = parts.slice(0, -1).join('/');
  return (
    <div
      onClick={onClick}
      onContextMenu={onContextMenu}
      className={`group w-full text-left pr-3 py-1.5 flex items-center gap-2 border-b border-line-soft cursor-pointer
        border-l-[3px] ${excluded ? 'border-l-transparent bg-background' : 'border-l-success'}
        ${active ? 'bg-chrome' : 'hover:bg-chrome'}`}
    >
      {/* checkbox：仅 hover 行时显示；点击切换纳入/排除，stopPropagation 防触发看 diff */}
      <span
        onClick={(e) => { e.stopPropagation(); onToggle(); }}
        title={excluded ? '点击纳入本次快照' : '点击排除出本次快照'}
        className={`ml-2 w-[13px] h-[13px] flex-shrink-0 rounded-[3px] border flex items-center justify-center text-[9px] leading-none invisible group-hover:visible
          ${excluded ? 'border-faint text-transparent' : 'bg-primary border-primary text-primary-fg'}`}
      >
        {excluded ? '' : '✓'}
      </span>
      <span className={`text-[9px] font-bold w-3 ${statusClass(f.status)} ${excluded ? 'opacity-40' : ''}`}>
        {statusLetter(f.status)}
      </span>
      <div className="flex-1 min-w-0">
        <div className={`text-[11px] truncate ${excluded ? 'text-faint line-through' : 'text-fg'}`}>{name}</div>
        {dir && <div className="text-[10px] text-faint truncate">{dir}/</div>}
      </div>
    </div>
  );
}

export const FileList: React.FC = () => {
  const ws = useCurrentWorkspace();
  const currentStream = useAppStore((s) => s.currentStream);
  const selectFile = useAppStore((s) => s.selectFile);
  const runDiscardFile = useAppStore((s) => s.runDiscardFile);
  const runPull = useAppStore((s) => s.runPull);
  const runAlignGit = useAppStore((s) => s.runAlignGit);
  const runSubmitPrepare = useAppStore((s) => s.runSubmitPrepare);
  const runInit = useAppStore((s) => s.runInit);
  const isLoading = useAppStore((s) => s.isLoading);
  const loadingOp = useAppStore((s) => s.loadingOp);
  const toggleLog = useAppStore((s) => s.toggleLog);
  const viewMode = useAppStore((s) => s.viewMode);

  const toggleExclude = useAppStore((s) => s.toggleExclude);
  const excludedList = useAppStore((s) => s.excludedByStream[s.currentStream] ?? EMPTY_EXCLUDED);

  const viewingFiles = useAppStore((s) => s.viewingFiles);
  const viewingSelectedFile = useAppStore((s) => s.viewingSelectedFile);
  const viewNodeSelectFile = useAppStore((s) => s.viewNodeSelectFile);
  const exitNodeView = useAppStore((s) => s.exitNodeView);
  const runCheckoutNode = useAppStore((s) => s.runCheckoutNode);

  const notInited = ws.status && !ws.status.gitInited;
  const isIniting = isLoading && loadingOp === 'init';
  const isViewing = viewMode.kind === 'viewing';
  const isDetached = viewMode.kind === 'detached' || viewMode.kind === 'viewing';
  const viewingNode = viewMode.kind === 'viewing' ? viewMode.node : null;

  const [menu, setMenu] = useState<ContextMenu | null>(null);
  const [snapshotOpen, setSnapshotOpen] = useState(false);
  const [p4SyncOpen, setP4SyncOpen] = useState(false);
  const [checkoutConfirm, setCheckoutConfirm] = useState(false);
  const [discardFileConfirm, setDiscardFileConfirm] = useState<string | null>(null);

  const [submitMsg, setSubmitMsg] = useState<string | null>(null);

  const handleSubmitPrepare = async () => {
    toggleLog();
    const result = await runSubmitPrepare();
    if (!result.ok) {
      const msg =
        result.reason === 'dirty-workspace' ? '工作区有未提交的改动，请先提交快照再提交到 P4' :
        result.reason === 'no-changes' ? '当前没有改动，无需提交' :
        result.reason === 'outdated' ? '存在过期文件，请先执行 P4 Sync' :
        result.reason === 'no-opened-files' ? 'reconcile 后无文件改动，可能已是最新' :
        result.reason === 'reconcile-failed' ? 'p4 reconcile 失败，请查看日志' :
        result.reason === 'create-cl-failed' ? '创建 Changelist 失败，请查看日志' :
        result.reason === 'p4v-launch-failed' ? '打开 P4V 失败，请检查 P4V 是否已安装（命令 p4v 需要在 PATH 中）' :
        result.reason === 'stream-not-found' ? '工作区未配置，请先在设置中添加 Stream' :
        '提交准备失败，请查看日志';
      setSubmitMsg(msg);
    }
  };

  const handleInit = async () => {
    toggleLog();
    await runInit();
  };

  // 当前显示的文件列表和选中文件
  const displayFiles = isViewing ? viewingFiles : ws.changes;
  const selectedFile = isViewing ? viewingSelectedFile : ws.selectedFile;
  const includedCount = ws.changes.filter((f) => !excludedList.includes(f.path)).length;

  return (
    <div className="w-[220px] bg-surface border-r border-line-soft flex flex-col flex-shrink-0">

      {/* Header：历史查看模式显示蓝色提示 */}
      {isViewing ? (
        <div className="px-3 py-2 border-b border-primary/25 bg-primary/10 flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-primary tracking-wider uppercase flex-1">
              浏览历史节点
            </span>
          </div>
          {/* 返回按钮：非 detached 模式下显示，只是退出浏览。
              detached 模式下的"返回"走状态栏的橙色按钮 */}
          {!isDetached && (
            <button
              onClick={exitNodeView}
              className="w-full bg-chrome hover:bg-chrome-2 text-fg text-[11px] py-1.5 rounded border border-line"
            >
              ← 返回当前工作区
            </button>
          )}
          {/* Checkout 按钮：浏览的节点不是当前 HEAD 时显示（包括 detached 下切到其他节点） */}
          {viewingNode && viewingNode.hash !== ws.status?.headHash && (
            <button
              onClick={() => setCheckoutConfirm(true)}
              disabled={isLoading || ws.changes.length > 0}
              title={ws.changes.length > 0 ? '请先提交或丢弃当前改动' : '切换工作区到此节点验证问题'}
              className="w-full bg-primary/15 hover:bg-primary/20 disabled:opacity-40 disabled:cursor-not-allowed text-primary text-[11px] py-1.5 rounded border border-primary/25"
            >
              Checkout 到此节点
            </button>
          )}
        </div>
      ) : (
        <div className="px-3 py-2 border-b border-line-soft flex items-center gap-2">
          <span className="text-[10px] font-bold text-faint tracking-wider uppercase">
            改动文件
          </span>
          {ws.changes.length > 0 && (
            <span className="bg-primary text-primary-fg text-[9px] rounded-full px-1.5">
              {ws.changes.length}
            </span>
          )}
        </div>
      )}

      {/* 历史节点信息 */}
      {isViewing && viewingNode && (
        <div className="px-3 py-1.5 border-b border-line-soft bg-code">
          <div className="text-[9px] text-faint">
            {new Date(viewingNode.date).toLocaleString('zh-CN')}
          </div>
          <div className="text-[10px] text-muted truncate">{viewingNode.message}</div>
          <div className="text-[9px] text-faint">{viewingFiles.length} 个文件改动</div>
        </div>
      )}

      {/* Files */}
      <div className="flex-1 overflow-y-auto">
        {!currentStream && (
          <div className="text-center text-faint text-[11px] py-8 px-3">
            请点击右上角 ⚙ 配置工作区
          </div>
        )}
        {currentStream && !isViewing && notInited && (
          <div className="text-center text-faint text-[11px] py-8 px-3">
            <div className="mb-3">工作区尚未初始化</div>
            <button
              onClick={handleInit}
              disabled={isIniting}
              className="bg-primary hover:bg-primary-hover disabled:opacity-50 text-primary-fg text-[11px] font-bold px-4 py-2 rounded"
            >
              {isIniting ? '初始化中...' : '初始化工作区'}
            </button>
            {isIniting && (
              <div className="mt-2 text-primary text-[10px]">请查看底部日志面板</div>
            )}
          </div>
        )}
        {displayFiles.length === 0 && !notInited && currentStream && (
          <div className="text-center text-faint text-[11px] py-8">
            {isViewing ? '此节点无文件改动' : '无改动文件'}
          </div>
        )}
        {displayFiles.map((f) => (
          <FileItem
            key={f.path}
            f={f}
            active={selectedFile === f.path}
            excluded={!isViewing && excludedList.includes(f.path)}
            onClick={() => isViewing ? viewNodeSelectFile(f.path) : selectFile(currentStream, f.path)}
            onToggle={() => currentStream && toggleExclude(currentStream, f.path)}
            onContextMenu={(e) => {
              e.preventDefault();
              setMenu({ x: e.clientX, y: e.clientY, filepath: f.path });
            }}
          />
        ))}
      </div>

      {/* Actions：历史查看模式下隐藏 */}
      {!isViewing && (
        <div className="p-2.5 border-t border-line-soft flex flex-col gap-1.5">
          <button
            onClick={() => setSnapshotOpen(true)}
            disabled={isLoading || includedCount === 0}
            className="bg-primary hover:bg-primary-hover disabled:opacity-50 text-primary-fg text-[11px] font-bold py-1.5 rounded"
          >
            ⊙ 提交快照{ws.changes.length > 0 ? ` (${includedCount})` : ''}
          </button>
          <button
            onClick={handleSubmitPrepare}
            disabled={isLoading}
            className="bg-chrome-2 hover:bg-chrome-2 disabled:opacity-50 text-fg text-[11px] py-1.5 rounded border border-line"
          >
            ↑ 提交到 P4
          </button>
          <button
            onClick={() => setP4SyncOpen(true)}
            disabled={isLoading}
            className="bg-chrome-2 hover:bg-chrome-2 disabled:opacity-50 text-fg text-[11px] py-1.5 rounded border border-line"
          >
            ↓ P4 Sync
          </button>
        </div>
      )}

      {/* Context Menu */}
      {menu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenu(null)} />
          <div
            className="fixed z-50 bg-chrome border border-line rounded py-1 shadow-xl min-w-[160px]"
            style={{ left: menu.x, top: menu.y }}
          >
            {!isViewing && (
              <button
                onClick={() => {
                  setDiscardFileConfirm(menu.filepath);
                  setMenu(null);
                }}
                className="block w-full text-left px-3 py-1.5 text-[11px] text-fg hover:bg-chrome-2"
              >
                还原此文件到上个快照
              </button>
            )}
            <button
              onClick={() => {
                if (currentStream) api.openInVscode(currentStream, menu.filepath);
                setMenu(null);
              }}
              className="block w-full text-left px-3 py-1.5 text-[11px] text-fg hover:bg-chrome-2"
            >
              在 VSCode 中打开
            </button>
            <button
              onClick={() => {
                if (currentStream) api.openInExplorer(currentStream, menu.filepath);
                setMenu(null);
              }}
              className="block w-full text-left px-3 py-1.5 text-[11px] text-fg hover:bg-chrome-2"
            >
              在资源管理器中打开
            </button>
          </div>
        </>
      )}

      <SnapshotDialog open={snapshotOpen} onClose={() => setSnapshotOpen(false)} />

      <P4SyncDialog
        open={p4SyncOpen}
        onClose={() => setP4SyncOpen(false)}
        onConfirm={(scope, alignOnly) => {
          toggleLog();
          if (alignOnly) {
            runAlignGit();
          } else {
            runPull(scope);
          }
        }}
      />

      {/* 提交到 P4 结果提示 */}
      <ConfirmDialog
        open={!!submitMsg}
        title="提交到 P4"
        message={submitMsg ?? ''}
        confirmText="确认"
        cancelText=""
        onConfirm={() => setSubmitMsg(null)}
        onClose={() => setSubmitMsg(null)}
      />

      {/* Checkout 确认弹窗 */}
      <ConfirmDialog
        open={checkoutConfirm}
        title="Checkout 到此节点"
        message={`切换工作区到节点 ${viewingNode?.hash.slice(0, 7) ?? ''}`}
        detail="工作区文件将变为该节点状态，验证完成后点击底部状态栏的「回到最新」。"
        confirmText="Checkout"
        confirmVariant="warning"
        disabled={ws.changes.length > 0}
        disabledReason={`当前有 ${ws.changes.length} 个未提交改动，请先提交快照或丢弃改动`}
        onConfirm={async () => {
          setCheckoutConfirm(false);
          if (viewingNode) await runCheckoutNode(viewingNode.hash);
        }}
        onClose={() => setCheckoutConfirm(false)}
      />

      {/* 还原文件确认弹窗 */}
      <ConfirmDialog
        open={!!discardFileConfirm}
        title="还原文件"
        message={`还原 ${discardFileConfirm} 到上个快照的状态？`}
        detail="此操作不可撤销，文件内容将恢复到上一个快照时的状态。"
        confirmText="还原"
        confirmVariant="danger"
        onConfirm={() => {
          const target = discardFileConfirm;
          setDiscardFileConfirm(null);
          if (target) void runDiscardFile(target);
        }}
        onClose={() => setDiscardFileConfirm(null)}
      />
    </div>
  );
};
