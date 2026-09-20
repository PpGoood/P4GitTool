import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Copy, Check, Filter } from 'lucide-react';
import { useAppStore, useCurrentWorkspace } from '../store/appStore';
import { SnapshotEntry, api } from '../api/client';

const COLORS: Record<SnapshotEntry['kind'], { border: string; bg: string; glow?: string; label: string; tagBg: string; tagText: string }> = {
  sync:           { border: '#007acc', bg: '#007acc33',                                label: 'P4 Sync',   tagBg: '#007acc22', tagText: '#007acc' },
  'sync-protect': { border: '#569cd6', bg: '#569cd622', glow: 'rgba(86,156,214,0.3)',  label: '自动保护',  tagBg: '#569cd622', tagText: '#569cd6' },
  manual:         { border: '#cca700', bg: '#cca70022', glow: 'rgba(204,167,0,0.35)',  label: '手动',      tagBg: '#cca70022', tagText: '#cca700' },
  submit:         { border: '#4ec9b0', bg: '#4ec9b022',                                label: 'P4 提交',   tagBg: '#4ec9b022', tagText: '#4ec9b0' },
  other:          { border: '#484848', bg: '#282828',                                  label: '其他',      tagBg: '#33333355', tagText: '#888'    },
};

function formatTime(iso: string): string {
  const d = new Date(iso);
  const hh = d.getHours().toString().padStart(2, '0');
  const mm = d.getMinutes().toString().padStart(2, '0');
  return `${hh}:${mm}`;
}

function shortMsg(msg: string): string {
  const stripped = msg
    .replace(/^sync: /, '')
    .replace(/^sync-protect: /, '')
    .replace(/^submit: /, '')
    .replace(/^init: /, '');
  return stripped.length > 18 ? stripped.slice(0, 17) + '…' : stripped;
}

// 节点圆心距容器顶部的距离（px），用于对齐横线
const NODE_TOP = 32;

export const Timeline: React.FC = () => {
  const ws = useCurrentWorkspace();
  const collapsed = useAppStore((s) => s.timelineCollapsed);
  const toggle = useAppStore((s) => s.toggleTimeline);
  const viewNode = useAppStore((s) => s.viewNode);
  const viewMode = useAppStore((s) => s.viewMode);
  const exitNodeView = useAppStore((s) => s.exitNodeView);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [filterManual, setFilterManual] = useState(true);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; node: SnapshotEntry } | null>(null);
  const [syncTarget, setSyncTarget] = useState<SnapshotEntry | null>(null);
  const [syncing, setSyncing] = useState(false);

  const config = useAppStore((s) => s.config);
  const currentStream = useAppStore((s) => s.currentStream);
  const appendLog = useAppStore((s) => s.appendLog);

  const headHash = ws.status?.headHash ?? '';
  const isViewing = viewMode.kind === 'viewing';
  const viewingNode = viewMode.kind === 'viewing' ? viewMode.node : null;

  const snapshots = filterManual ? ws.snapshots.filter(s => s.kind === 'manual') : ws.snapshots;

  const handleCopy = (e: React.MouseEvent, hash: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(hash);
    setCopiedHash(hash);
    setTimeout(() => setCopiedHash(null), 1500);
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [snapshots.length]);

  return (
    <>
      <div
        onClick={toggle}
        className="h-8 bg-surface border-b border-line-soft flex items-center px-3 gap-2 cursor-pointer select-none hover:bg-chrome"
      >
        <span className="text-[10px] font-bold text-faint tracking-wider uppercase">
          ⏱ 快照时间线
        </span>
        {!collapsed && (
          <span className="text-[10px] text-faint">
            {isViewing ? '· 历史查看中' : '· 点击节点查看历史'}
          </span>
        )}
        {!collapsed && (
          <button
            onClick={(e) => { e.stopPropagation(); setFilterManual(!filterManual); }}
            title={filterManual ? '显示全部节点' : '只显示手动快照'}
            className={`ml-2 p-0.5 rounded transition-colors ${filterManual ? 'text-warning bg-warning/15' : 'text-faint hover:text-muted'}`}
          >
            <Filter size={11} />
          </button>
        )}
        <span className="ml-auto text-faint">
          {collapsed ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </span>
      </div>

      {!collapsed && (
        <div
          ref={scrollRef}
          className="h-[130px] bg-background overflow-x-auto overflow-y-hidden border-b border-line-soft"
          style={{ scrollbarWidth: 'thin', scrollbarColor: '#444 #1e1e1e' }}
        >
          <div
            className="relative h-full"
            style={{ minWidth: `${(snapshots.length + 1) * 96 + 48}px` }}
          >
            {/* 横线：从第一个节点圆心到工作区节点圆心 */}
            {ws.snapshots.length > 0 && (
              <div
                className="absolute bg-chrome-2"
                style={{
                  height: '2px',
                  top: `${NODE_TOP}px`,
                  left: `${24 + 44}px`,
                  width: `${snapshots.length * 96}px`,
                }}
              />
            )}

            {/* 节点列表 */}
            <div className="absolute inset-0 flex items-start px-6">
              {snapshots.map((s) => {
                const c = COLORS[s.kind];
                const isSelected = viewingNode?.hash === s.hash;
                const isCurrent = s.hash === headHash;

                return (
                  <button
                    key={s.hash}
                    onClick={() => viewNode(s)}
                    onContextMenu={(e) => { e.preventDefault(); setCtxMenu({ x: e.clientX, y: e.clientY, node: s }); }}
                    title="点击查看此节点的改动"
                    className="flex flex-col items-center flex-shrink-0 w-[96px] relative z-10 group cursor-pointer"
                    style={{ paddingTop: `${NODE_TOP - 6}px` }}
                  >
                    {/* 所有快照节点都是圆形，选中时高亮 */}
                    <div
                      className={`border-2 transition-transform group-hover:scale-[1.2] ${
                        isSelected ? 'w-4 h-4 rounded-[3px]' : 'w-3 h-3 rounded-full'
                      }`}
                      style={{
                        borderColor: isSelected ? '#569cd6' : c.border,
                        background: isSelected ? '#569cd622' : c.bg,
                        boxShadow: isSelected
                          ? '0 0 8px rgba(86,156,214,0.5)'
                          : c.glow ? `0 0 6px ${c.glow}` : undefined,
                      }}
                    />

                    {/* 标签 */}
                    <div className="mt-2 text-center w-[92px]">
                      <div className="text-[9px] text-faint mb-0.5">{formatTime(s.date)}</div>
                      <div className={`text-[10px] truncate ${isSelected ? 'text-primary' : 'text-muted'}`}>
                        {shortMsg(s.message)}
                      </div>
                      <div
                        className="inline-block text-[8px] mt-1 rounded px-1.5 py-0.5"
                        style={isSelected
                          ? { background: '#569cd622', color: '#569cd6', border: '1px solid #569cd644' }
                          : { background: c.tagBg, color: c.tagText }}
                      >
                        {isSelected ? '浏览中' : c.label}
                      </div>
                      <button
                        onClick={(e) => handleCopy(e, s.hash)}
                        title={copiedHash === s.hash ? '已复制' : `复制 ${s.hash.slice(0, 7)}`}
                        className={`mt-1 p-0.5 rounded transition-all ${
                          copiedHash === s.hash
                            ? 'opacity-100 text-success'
                            : 'opacity-0 group-hover:opacity-100 text-faint hover:text-fg hover:bg-chrome-2'
                        }`}
                      >
                        {copiedHash === s.hash
                          ? <Check size={9} />
                          : <Copy size={9} />
                        }
                      </button>
                    </div>
                  </button>
                );
              })}

              {/* 工作区节点：始终显示在最右边，正方形 */}
              {(() => {
                const isSelected = viewingNode === null; // 没有浏览历史节点时，工作区节点高亮
                const hasChanges = ws.changes.length > 0;
                return (
                  <button
                    onClick={exitNodeView}
                    title={hasChanges ? `当前工作区：${ws.changes.length} 个未提交改动` : '当前工作区：无改动'}
                    className="flex flex-col items-center flex-shrink-0 w-[96px] relative z-10 group cursor-pointer"
                    style={{ paddingTop: `${NODE_TOP - 8}px` }}
                  >
                    <div
                      className="w-4 h-4 rounded-[3px] border-2 transition-transform group-hover:scale-[1.1]"
                      style={{
                        borderColor: hasChanges ? '#c586c0' : '#666',
                        background: hasChanges ? '#c586c033' : '#1e1e1e',
                        boxShadow: hasChanges
                          ? '0 0 8px rgba(197,134,192,0.5)'
                          : isSelected ? '0 0 0 2px #66666644' : undefined,
                      }}
                    />
                    <div className="mt-2 text-center w-[92px]">
                      <div className="text-[9px] text-faint mb-0.5">现在</div>
                      <div className={`text-[10px] truncate ${hasChanges ? 'text-accent' : 'text-muted'}`}>
                        {hasChanges ? `${ws.changes.length} 个改动` : '无改动'}
                      </div>
                      <div
                        className="inline-block text-[8px] mt-1 rounded px-1.5 py-0.5"
                        style={hasChanges
                          ? { background: '#c586c022', color: '#c586c0', border: '1px solid #c586c044' }
                          : { background: '#33333355', color: '#666' }}
                      >
                        工作区
                      </div>
                    </div>
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* 节点右键菜单 */}
      {ctxMenu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setCtxMenu(null)} />
          <div
            className="fixed z-50 bg-chrome border border-line rounded py-1 shadow-xl min-w-[170px]"
            style={{ left: ctxMenu.x, top: ctxMenu.y }}
          >
            <button
              onClick={() => { viewNode(ctxMenu.node); setCtxMenu(null); }}
              className="block w-full text-left px-3 py-1.5 text-[11px] text-fg hover:bg-chrome-2"
            >
              查看此节点改动
            </button>
            {(config?.streams.length ?? 0) > 1 && (
              <>
                <div className="h-px bg-chrome-2 my-1" />
                <button
                  onClick={() => { setSyncTarget(ctxMenu.node); setCtxMenu(null); }}
                  className="block w-full text-left px-3 py-1.5 text-[11px] text-success font-bold hover:bg-chrome-2"
                >
                  ⇄ 同步到其他工作区
                </button>
              </>
            )}
            <div className="h-px bg-chrome-2 my-1" />
            <button
              onClick={(e) => { handleCopy(e, ctxMenu.node.hash); setCtxMenu(null); }}
              className="block w-full text-left px-3 py-1.5 text-[11px] text-fg hover:bg-chrome-2"
            >
              复制 Hash
            </button>
          </div>
        </>
      )}

      {/* 同步确认弹窗 */}
      {syncTarget && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center">
          <div className="bg-surface border border-line rounded-lg w-[380px] p-5">
            <h3 className="text-[14px] font-bold text-white mb-2">⇄ 同步快照到其他工作区</h3>
            <p className="text-[11px] text-muted mb-3">将此快照的改动以 patch 形式应用到目标工作区（不影响源工作区）</p>
            <div className="bg-background border border-line-soft rounded p-2.5 mb-3 text-[11px]">
              <div className="flex justify-between mb-1"><span className="text-muted">源快照</span><span className="text-fg">{syncTarget.message.slice(0, 30)}</span></div>
              <div className="flex justify-between mb-1"><span className="text-muted">源 stream</span><span className="text-fg">{currentStream}</span></div>
              <div className="flex justify-between"><span className="text-muted">改动文件数</span><span className="text-fg">{syncTarget.fileCount} 个文件</span></div>
            </div>
            <label className="text-[11px] text-muted block mb-1">目标工作区</label>
            <select
              id="sync-target-select"
              className="w-full bg-background border border-line text-fg p-2 rounded text-[12px] mb-4"
              defaultValue={config?.streams.find(s => s.name !== currentStream)?.name ?? ''}
            >
              {config?.streams.filter(s => s.name !== currentStream).map(s => (
                <option key={s.name} value={s.name}>{s.name}</option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setSyncTarget(null)}
                className="px-3 py-1.5 text-[11px] text-fg hover:bg-chrome-2 rounded"
              >
                取消
              </button>
              <button
                disabled={syncing}
                onClick={async () => {
                  const select = document.getElementById('sync-target-select') as HTMLSelectElement;
                  const target = select?.value;
                  if (!target || !currentStream) return;
                  setSyncing(true);
                  try {
                    const result = await api.syncToStream(
                      currentStream, syncTarget.hash, syncTarget.parentHash, target
                    );
                    if (result.ok) {
                      appendLog(`[OK] 已同步 ${result.applied} 个文件到 ${target}`);
                    } else if (result.conflicts.length > 0) {
                      appendLog(`[WARN] ${result.applied} 个文件已应用，${result.conflicts.length} 个冲突`);
                    }
                  } catch (e: any) {
                    appendLog(`[ERROR] 同步失败: ${e.message}`);
                  } finally {
                    setSyncing(false);
                    setSyncTarget(null);
                  }
                }}
                className="px-3 py-1.5 bg-primary hover:bg-primary-hover disabled:opacity-50 text-primary-fg text-[11px] font-bold rounded"
              >
                {syncing ? '同步中...' : '确认同步'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
