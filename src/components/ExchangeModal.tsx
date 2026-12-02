import React from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import { PlayerState } from '../types/game';
import {
  canExchange,
  EXCHANGE_PRESETS,
  ExchangePreset,
  formatPoints,
  sumSticks,
} from '../lib/tenbou';

interface ExchangeModalProps {
  player: PlayerState;
  onExchange: (preset: ExchangePreset) => void;
  onClose: () => void;
}

export const ExchangeModal: React.FC<ExchangeModalProps> = ({
  player,
  onExchange,
  onClose,
}) => {
  const total = sumSticks(player.sticks);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-emerald-700/60 bg-[#0c2d23] p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-emerald-300" />
            <h2 className="text-base font-bold text-white">
              {player.seat}・{player.name} の点棒両替
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-emerald-200/70 hover:bg-emerald-800/50 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mb-3 rounded-xl bg-black/25 px-3 py-2 text-xs text-emerald-100 flex items-center justify-between tabular-nums">
          <span>
            1万×{player.sticks[10000]} / 5千×{player.sticks[5000]} / 1千×{player.sticks[1000]}
          </span>
          <span className="font-bold text-amber-300">計 {formatPoints(total)}点</span>
        </div>

        <div className="space-y-2 max-h-[55vh] overflow-y-auto">
          {EXCHANGE_PRESETS.map((preset) => {
            const enabled = canExchange(player.sticks, preset);
            return (
              <button
                key={preset.id}
                type="button"
                disabled={!enabled}
                onClick={() => {
                  onExchange(preset);
                  onClose();
                }}
                className={[
                  'w-full flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition',
                  enabled
                    ? 'border-emerald-500/40 bg-emerald-900/50 text-white hover:bg-emerald-800/70 active:scale-[0.99]'
                    : 'border-emerald-900/40 bg-black/20 text-slate-500 cursor-not-allowed',
                ].join(' ')}
              >
                <span>{preset.label}</span>
                <span className="text-xs font-normal text-emerald-300/80">
                  {enabled ? '両替する' : '点棒不足'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
