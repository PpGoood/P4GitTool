import React, { useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import { useAppStore } from '../store/appStore';

function logLineClass(line: string): string {
  if (/\[ERROR\]/i.test(line)) return 'text-danger';
  if (/\[WARN\]/i.test(line)) return 'text-warning';
  if (/\[OK\]/i.test(line)) return 'text-success';
  if (/\[INFO\]/i.test(line)) return 'text-focus';
  return 'text-muted';
}

export const LogPanel: React.FC = () => {
  const collapsed = useAppStore((s) => s.logCollapsed);
  const toggle = useAppStore((s) => s.toggleLog);
  const logs = useAppStore((s) => s.logs);
  const clearLogs = useAppStore((s) => s.clearLogs);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!collapsed) endRef.current?.scrollIntoView({ block: 'end' });
  }, [logs.length, collapsed]);

  return (
    <>
      <div
        onClick={toggle}
        className="h-7 bg-surface border-b border-line-soft flex items-center px-3 gap-2 cursor-pointer select-none hover:bg-chrome"
      >
        <span className="text-[10px] font-bold text-faint tracking-wider uppercase">
          📋 操作日志
        </span>
        <span className="text-[10px] text-faint">· {logs.length} 条</span>
        <div className="ml-auto flex items-center gap-2">
          {!collapsed && (
            <button
              onClick={(e) => { e.stopPropagation(); clearLogs(); }}
              className="text-faint hover:text-fg"
              title="清空"
            >
              <Trash2 size={11} />
            </button>
          )}
          <span className="text-faint">
            {collapsed ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </span>
        </div>
      </div>

      {!collapsed && (
        <div className="h-[120px] bg-code px-3 py-1.5 font-mono text-[10px] leading-[1.6] overflow-y-auto">
          {logs.map((l, i) => (
            <div key={i} className={logLineClass(l)}>{l}</div>
          ))}
          <div ref={endRef} />
        </div>
      )}
    </>
  );
};
