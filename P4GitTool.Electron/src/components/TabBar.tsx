import React from 'react';
import { RefreshCcw, Settings, Code2, Terminal } from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { api } from '../api/client';

// GPT-style hexagonal knot icon for the Codex button
const GptIcon: React.FC<{ size?: number }> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M14.60 12.00Q17.35 8.49 22.60 12.00Q17.35 15.51 14.60 12.00Z M13.30 14.25Q17.71 14.88 17.30 21.18Q11.64 18.39 13.30 14.25Z M10.70 14.25Q12.36 18.39 6.70 21.18Q6.29 14.88 10.70 14.25Z M9.40 12.00Q6.65 15.51 1.40 12.00Q6.65 8.49 9.40 12.00Z M10.70 9.75Q6.29 9.12 6.70 2.82Q12.36 5.61 10.70 9.75Z M13.30 9.75Q11.64 5.61 17.30 2.82Q17.71 9.12 13.30 9.75Z" />
  </svg>
);
interface Props {
  onOpenConfig: () => void;
}

export const TabBar: React.FC<Props> = ({ onOpenConfig }) => {
  const config = useAppStore((s) => s.config);
  const currentStream = useAppStore((s) => s.currentStream);
  const codexEnabled = useAppStore((s) => s.codexEnabled);
  const workspaces = useAppStore((s) => s.workspaces);
  const setCurrentStream = useAppStore((s) => s.setCurrentStream);
  const refreshWorkspace = useAppStore((s) => s.refreshWorkspace);

  const streams = config?.streams ?? [];

  return (
    <div
      className="h-[38px] bg-chrome flex items-center px-3 gap-2 border-b border-line-soft select-none"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      <span className="text-primary text-[13px] font-bold" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>⬡ P4Git</span>
      <div className="w-px h-4 bg-chrome-2 mx-1" />

      <div className="flex items-stretch h-full" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        {streams.map((s) => {
          const active = s.name === currentStream;
          const count = workspaces[s.name]?.changes.length ?? 0;
          return (
            <button
              key={s.name}
              onClick={() => setCurrentStream(s.name)}
              className={`
                relative px-4 text-[11px] cursor-pointer transition-colors
                ${active
                  ? 'bg-background text-fg border-t-2 border-primary'
                  : 'text-muted hover:text-fg hover:bg-chrome-2'}
              `}
            >
              {s.name}
              {count > 0 && (
                <span className="absolute top-1 right-1 bg-warning text-warning-fg text-[8px] font-bold rounded-full px-1">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="ml-auto flex gap-1 mr-[138px]" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <button
          onClick={() => currentStream && api.openProjectInVscode(currentStream)}
          title="在 VSCode 中打开当前工作区"
          className="w-7 h-7 flex items-center justify-center text-muted hover:text-fg hover:bg-chrome-2 rounded"
        >
          <Code2 size={15} />
        </button>
        <button
          onClick={() => currentStream && api.openClaude(currentStream)}
          title="在当前工作区打开 Claude（恢复历史对话）"
          className="w-7 h-7 flex items-center justify-center text-muted hover:text-fg hover:bg-chrome-2 rounded"
        >
          <Terminal size={15} />
        </button>
        {codexEnabled && (
          <button
            onClick={() => currentStream && api.openCodex(currentStream)}
            title="在当前工作区用 Codex 客户端打开项目"
            className="w-7 h-7 flex items-center justify-center text-muted hover:text-fg hover:bg-chrome-2 rounded"
          >
            <GptIcon size={15} />
          </button>
        )}
        <button
          onClick={() => currentStream && refreshWorkspace(currentStream)}
          title="刷新"
          className="w-7 h-7 flex items-center justify-center text-muted hover:text-fg hover:bg-chrome-2 rounded"
        >
          <RefreshCcw size={14} />
        </button>
        <button
          onClick={onOpenConfig}
          title="设置"
          className="w-7 h-7 flex items-center justify-center text-muted hover:text-fg hover:bg-chrome-2 rounded"
        >
          <Settings size={14} />
        </button>
      </div>
    </div>
  );
};
