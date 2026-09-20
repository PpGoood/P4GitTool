import React, { useState } from 'react';
import { useAppStore } from '../store/appStore';

interface Props {
  open: boolean;
  onClose: () => void;
}

export const SnapshotDialog: React.FC<Props> = ({ open, onClose }) => {
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const runSnapshot = useAppStore((s) => s.runSnapshot);

  if (!open) return null;

  const submit = async () => {
    if (!message.trim()) return;
    setSubmitting(true);
    const msg = message.trim();
    setMessage('');
    onClose();
    await runSnapshot(msg);
    setSubmitting(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center">
      <div className="bg-surface border border-line rounded-lg w-[440px] p-5">
        <h3 className="text-[14px] font-bold text-white mb-3">提交快照</h3>
        <p className="text-[11px] text-muted mb-3">给这次改动一个描述，作为时间线上的里程碑</p>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
          }}
          placeholder="例如：武器伤害调整完成"
          rows={3}
          className="w-full bg-background border border-line rounded p-2 text-[12px] text-fg resize-none focus:outline-none focus:border-primary"
          autoFocus
        />
        <div className="flex justify-end gap-2 mt-4">
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-[11px] text-fg hover:bg-chrome-2 rounded"
          >
            取消
          </button>
          <button
            onClick={submit}
            disabled={!message.trim() || submitting}
            className="px-3 py-1.5 bg-primary hover:bg-primary-hover disabled:opacity-50 text-primary-fg text-[11px] font-bold rounded"
          >
            {submitting ? '提交中...' : '提交快照'}
          </button>
        </div>
      </div>
    </div>
  );
};
