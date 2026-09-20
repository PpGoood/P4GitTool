import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useAppStore, useCurrentWorkspace } from '../store/appStore';
import { DiffFile, DiffHunk } from '../api/client';
import { ConfirmDialog } from './ConfirmDialog';

export const DiffPanel: React.FC = () => {
  const ws = useCurrentWorkspace();
  const isLoading = useAppStore((s) => s.isLoading);
  const runDiscardHunk = useAppStore((s) => s.runDiscardHunk);
  const viewMode = useAppStore((s) => s.viewMode);

  const [discardHunkTarget, setDiscardHunkTarget] = useState<{ filepath: string; hunkIndex: number } | null>(null);

  const isViewing = viewMode.kind === 'viewing';
  const viewingNode = viewMode.kind === 'viewing' ? viewMode.node : null;
  const viewingSelectedFile = useAppStore((s) => s.viewingSelectedFile);
  const viewingDiff = useAppStore((s) => s.viewingDiff);

  const selectedFile = isViewing ? viewingSelectedFile : ws.selectedFile;
  const diff: DiffFile | null = isViewing ? viewingDiff : ws.diff;

  if (!selectedFile) {
    return (
      <div className="flex-1 flex items-center justify-center text-faint text-[12px]">
        选择左侧文件查看改动内容
      </div>
    );
  }

  if (!diff) {
    if (isLoading) {
      return (
        <div className="flex-1 flex items-center justify-center text-faint text-[12px]">
          加载中...
        </div>
      );
    }
    return (
      <div className="flex-1 flex items-center justify-center text-faint text-[12px]">
        {isViewing ? '此文件在该节点无内容差异' : '无法加载 diff（可能是新增文件或工作区未初始化）'}
      </div>
    );
  }

  const renderHunk = (hunk: DiffHunk, hunkIndex: number) => {
    let oldLn = hunk.oldStart;
    let newLn = hunk.newStart;

    return (
      <div key={hunkIndex} className="mb-4">
        <div className="group px-4 py-1 bg-primary/10 flex items-center justify-between sticky top-0">
          <span className="text-primary text-[10px] font-mono">{hunk.header}</span>
          {/* 历史查看模式下不显示 Discard 按钮 */}
          {!isViewing && (
            <button
              onClick={() => setDiscardHunkTarget({ filepath: ws.selectedFile!, hunkIndex })}
              className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 text-[10px] text-muted hover:text-danger px-2 py-0.5 rounded hover:bg-chrome-2"
            >
              <RotateCcw size={10} /> Discard hunk
            </button>
          )}
        </div>

        <div className="font-mono text-[11px] leading-[1.7]">
          {hunk.lines.map((l, lineIndex) => {
            const isAdd = l.type === 'add';
            const isDel = l.type === 'del';
            const isCtx = l.type === 'ctx';
            const bg = isAdd ? 'bg-success/10' : isDel ? 'bg-danger/10' : '';
            const color = isAdd ? 'text-success' : isDel ? 'text-danger' : 'text-muted';
            const sign = isAdd ? '+' : isDel ? '-' : ' ';

            let lnOld: number | string = ' ';
            let lnNew: number | string = ' ';
            if (isCtx) { lnOld = oldLn++; lnNew = newLn++; }
            else if (isAdd) { lnNew = newLn++; }
            else if (isDel) { lnOld = oldLn++; }

            return (
              <div key={lineIndex} className={`px-4 flex gap-3 ${bg} ${color}`}>
                <span className="text-faint w-6 text-right select-none">
                  {typeof lnOld === 'number' ? lnOld : ''}
                </span>
                <span className="text-faint w-6 text-right select-none">
                  {typeof lnNew === 'number' ? lnNew : ''}
                </span>
                <span className="w-3 select-none">{sign}</span>
                <span className="flex-1 whitespace-pre">{l.content}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <div className="px-3 py-1.5 bg-surface border-b border-line-soft flex items-center gap-2 text-[11px]">
        <span className="text-fg font-bold">{selectedFile}</span>
        {isViewing && (
          <span className="text-primary text-[10px] ml-1">· 历史查看</span>
        )}
        <span className="ml-auto text-[10px] text-faint">
          {diff.hunks.length} hunk{diff.hunks.length > 1 ? 's' : ''}
        </span>
      </div>

      <div className="flex-1 overflow-auto pt-2 pb-4">
        {diff.hunks.length === 0 ? (
          <div className="text-center text-faint text-[12px] py-8">无内容差异</div>
        ) : (
          diff.hunks.map((h, i) => renderHunk(h, i))
        )}
      </div>

      <ConfirmDialog
        open={!!discardHunkTarget}
        title="撤销这段改动"
        message="确认撤销这个 hunk 的改动？"
        detail="此操作不可撤销，该段代码将恢复到上一个快照的状态。"
        confirmText="撤销"
        confirmVariant="danger"
        onConfirm={async () => {
          if (discardHunkTarget) {
            await runDiscardHunk(discardHunkTarget.filepath, discardHunkTarget.hunkIndex);
          }
          setDiscardHunkTarget(null);
        }}
        onClose={() => setDiscardHunkTarget(null)}
      />
    </div>
  );
};
