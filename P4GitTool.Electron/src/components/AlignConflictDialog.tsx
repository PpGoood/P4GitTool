import React, { useState } from 'react';
import { useAppStore } from '../store/appStore';

export const AlignConflictDialog: React.FC = () => {
  const viewMode = useAppStore((s) => s.viewMode);
  const runAlignGitContinue = useAppStore((s) => s.runAlignGitContinue);
  const isLoading = useAppStore((s) => s.isLoading);
  const headHash = useAppStore((s) => {
    const stream = s.currentStream;
    if (!stream) return '';
    return s.workspaces[stream]?.status?.headHash ?? '';
  });

  const [resolvedFiles, setResolvedFiles] = useState<string[] | null>(null);

  if (viewMode.kind !== 'conflict') return null;
  const conflicts = viewMode.files;

  const handleTheirs = async () => {
    const result = await runAlignGitContinue('theirs');
    if (result?.resolvedFiles && result.resolvedFiles.length > 0) {
      setResolvedFiles(result.resolvedFiles);
    }
  };

  const copyResult = () => {
    if (!resolvedFiles) return;
    const text = `合并覆盖了以下文件（commit: ${headHash.slice(0, 7)}）：\n${resolvedFiles.map(f => `- ${f}`).join('\n')}`;
    navigator.clipboard.writeText(text);
  };

  // 覆盖完成后显示结果
  if (resolvedFiles) {
    return (
      <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center">
        <div className="bg-surface border border-line rounded-lg w-[500px] p-5">
          <h3 className="text-[14px] font-bold text-success mb-1">✓ 已用 P4 版本覆盖</h3>
          <p className="text-[11px] text-muted mb-3">
            以下文件已被 P4 版本覆盖（commit: <span className="text-focus font-mono">{headHash.slice(0, 7)}</span>）：
          </p>

          <div className="bg-background rounded p-3 mb-3 max-h-[160px] overflow-y-auto">
            {resolvedFiles.map((f, i) => (
              <div key={i} className="text-[11px] text-warning font-mono py-0.5">
                • {f}
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              onClick={copyResult}
              className="px-3 py-1.5 bg-chrome hover:bg-chrome-2 text-focus text-[11px] rounded border border-line"
            >
              📋 复制结果
            </button>
            <button
              onClick={() => setResolvedFiles(null)}
              className="px-3 py-1.5 bg-primary hover:bg-primary-hover text-white text-[11px] font-bold rounded"
            >
              确认
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center">
      <div className="bg-surface border border-line rounded-lg w-[500px] p-5">
        <h3 className="text-[14px] font-bold text-danger mb-1">⚠ 发现代码冲突</h3>
        <p className="text-[11px] text-muted mb-3">以下文件存在冲突，请选择解决方式：</p>

        <div className="bg-background rounded p-3 mb-4 max-h-[160px] overflow-y-auto">
          {conflicts.map((f, i) => (
            <div key={i} className="text-[11px] text-danger font-mono py-0.5">
              • {f}
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <button
            onClick={handleTheirs}
            disabled={isLoading}
            className="px-3 py-2 bg-primary/15 hover:bg-primary/20 disabled:opacity-40 text-left rounded border border-primary/25"
          >
            <div className="text-[12px] font-bold text-primary">以 P4 版本覆盖本地</div>
            <div className="text-[10px] text-muted">丢弃本地改动，使用 P4 服务器的版本（覆盖后会显示被覆盖的文件列表）</div>
          </button>

          <button
            onClick={() => runAlignGitContinue('manual')}
            disabled={isLoading}
            className="px-3 py-2 bg-success/15 hover:bg-success/20 disabled:opacity-40 text-left rounded border border-success/25"
          >
            <div className="text-[12px] font-bold text-success">在 Git 中手动解决</div>
            <div className="text-[10px] text-muted">在 Fork 或 VSCode 中解决冲突后，回来点击此按钮继续</div>
          </button>
        </div>
      </div>
    </div>
  );
};
