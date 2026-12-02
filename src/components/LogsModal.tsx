import React from 'react';
import { History, X } from 'lucide-react';
import { ActionLogEntry } from '../types/game';

interface LogsModalProps {
  logs: ActionLogEntry[];
  onClose: () => void;
}

export const LogsModal: React.FC<LogsModalProps> = ({ logs, onClose }) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[80vh] flex flex-col rounded-2xl border border-emerald-700/60 bg-[#0b2a21] p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3 shrink-0">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-emerald-300" />
            <h2 className="text-base font-bold text-white">点棒移動ログ</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-emerald-200/70 hover:bg-emerald-800/50 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto space-y-1.5 pr-1">
          {logs.length === 0 ? (
            <div className="py-8 text-center text-xs text-emerald-200/50">
              履歴はまだありません
            </div>
          ) : (
            logs.map((entry) => {
              const t = new Date(entry.timestamp);
              const hh = String(t.getHours()).padStart(2, '0');
              const mm = String(t.getMinutes()).padStart(2, '0');
              const ss = String(t.getSeconds()).padStart(2, '0');
              return (
                <div
                  key={entry.id}
                  className="flex items-start gap-2 rounded-xl bg-black/25 px-3 py-2 text-xs"
                >
                  <span className="shrink-0 font-mono text-[11px] text-emerald-300/60 tabular-nums">
                    {hh}:{mm}:{ss}
                  </span>
                  <span className="text-slate-100 leading-relaxed">{entry.message}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
