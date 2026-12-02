import React from 'react';
import { Flame, Sparkles, GripHorizontal } from 'lucide-react';
import {
  STICK_VALUES,
  StickCounts,
  StickValue,
  ZoneId,
} from '../types/game';
import { formatPoints, isBundleEmpty, sumSticks } from '../lib/tenbou';
import { makeStickKey, SelectedStickMap } from '../hooks/useTenbouDrag';
import { TenbouStick } from './TenbouStick';

interface PoolBoxProps {
  zoneId: 'riichi' | 'shugi';
  title: string;
  subtitle: string;
  sticks: StickCounts;
  disabled: boolean;
  isDropTarget: boolean;
  dropPreviewAmount: number | null;
  selection: SelectedStickMap;
  accent: 'riichi' | 'shugi';
  onStickPointerDown: (
    e: React.PointerEvent,
    zone: ZoneId,
    value: StickValue,
    stickIndex: number
  ) => void;
  onPoolAllPointerDown: (
    e: React.PointerEvent,
    zone: 'riichi' | 'shugi',
    sticks: StickCounts
  ) => void;
}

const PoolBox: React.FC<PoolBoxProps> = ({
  zoneId,
  title,
  subtitle,
  sticks,
  disabled,
  isDropTarget,
  dropPreviewAmount,
  selection,
  accent,
  onStickPointerDown,
  onPoolAllPointerDown,
}) => {
  const total = sumSticks(sticks);
  const empty = isBundleEmpty(sticks);
  const Icon = accent === 'riichi' ? Flame : Sparkles;

  return (
    <div
      data-drop-zone={zoneId}
      className={[
        'relative flex flex-col justify-between rounded-xl border p-2.5 min-h-[96px] transition-all duration-150 select-none',
        isDropTarget
          ? 'border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/80 shadow-[0_0_20px_rgba(251,191,36,0.2)]'
          : accent === 'riichi'
            ? 'border-rose-400/35 bg-rose-950/25'
            : 'border-amber-400/35 bg-amber-950/20',
      ].join(' ')}
    >
      {isDropTarget && dropPreviewAmount !== null && dropPreviewAmount > 0 && (
        <div className="pointer-events-none absolute -top-2.5 right-2 z-10 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-slate-950 shadow">
          +{formatPoints(dropPreviewAmount)}
        </div>
      )}

      <div className="flex items-start justify-between gap-1 mb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon
            className={`w-4 h-4 shrink-0 ${
              accent === 'riichi' ? 'text-rose-400' : 'text-amber-300'
            }`}
          />
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-100 leading-tight truncate">
              {title}
            </div>
            <div className="text-[10px] text-emerald-200/60 leading-tight truncate">
              {subtitle}
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="text-sm font-extrabold tabular-nums text-white leading-none">
            {formatPoints(total)}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 min-h-[26px]">
        {empty ? (
          <span className="text-[11px] text-emerald-200/40">
            点棒をここへドロップ
          </span>
        ) : (
          STICK_VALUES.flatMap((val) => {
            const count = Math.min(sticks[val], 10);
            const items = Array.from({ length: count }).map((_, idx) => {
              const key = makeStickKey(val, idx);
              const isSelected =
                selection.zone === zoneId && Boolean(selection.keys[key]);
              return (
                <TenbouStick
                  key={`${val}-${idx}`}
                  value={val}
                  selected={isSelected}
                  disabled={disabled}
                  compact
                  onPointerDown={(e) => onStickPointerDown(e, zoneId, val, idx)}
                />
              );
            });
            if (sticks[val] > 10) {
              items.push(
                <span
                  key={`${val}-more`}
                  className="text-[10px] font-bold text-amber-300 px-1"
                >
                  +{sticks[val] - 10}
                </span>
              );
            }
            return items;
          })
        )}
      </div>

      {!empty && !disabled && (
        <div
          onPointerDown={(e) => onPoolAllPointerDown(e, zoneId, sticks)}
          style={{ touchAction: 'none' }}
          className="mt-2 flex items-center justify-center gap-1 rounded-lg border border-amber-300/40 bg-black/30 px-2 py-1 text-[11px] font-semibold text-amber-200 cursor-grab active:cursor-grabbing hover:bg-black/45"
        >
          <GripHorizontal className="w-3.5 h-3.5" />
          <span>ドラッグで全回収</span>
        </div>
      )}
    </div>
  );
};

interface CenterPoolsProps {
  riichiSticks: StickCounts;
  shugiSticks: StickCounts;
  disabled: boolean;
  hoverZone: ZoneId | null;
  dropPreviewAmount: number | null;
  selection: SelectedStickMap;
  onStickPointerDown: (
    e: React.PointerEvent,
    zone: ZoneId,
    value: StickValue,
    stickIndex: number
  ) => void;
  onPoolAllPointerDown: (
    e: React.PointerEvent,
    zone: 'riichi' | 'shugi',
    sticks: StickCounts
  ) => void;
}

export const CenterPools: React.FC<CenterPoolsProps> = ({
  riichiSticks,
  shugiSticks,
  disabled,
  hoverZone,
  dropPreviewAmount,
  selection,
  onStickPointerDown,
  onPoolAllPointerDown,
}) => {
  return (
    <div className="grid grid-cols-2 gap-2">
      <PoolBox
        zoneId="riichi"
        title="リーチ供託"
        subtitle="1,000点棒置き場"
        sticks={riichiSticks}
        disabled={disabled}
        isDropTarget={hoverZone === 'riichi'}
        dropPreviewAmount={hoverZone === 'riichi' ? dropPreviewAmount : null}
        selection={selection}
        accent="riichi"
        onStickPointerDown={onStickPointerDown}
        onPoolAllPointerDown={onPoolAllPointerDown}
      />
      <PoolBox
        zoneId="shugi"
        title="役満祝儀"
        subtitle="チップ・祝儀置き場"
        sticks={shugiSticks}
        disabled={disabled}
        isDropTarget={hoverZone === 'shugi'}
        dropPreviewAmount={hoverZone === 'shugi' ? dropPreviewAmount : null}
        selection={selection}
        accent="shugi"
        onStickPointerDown={onStickPointerDown}
        onPoolAllPointerDown={onPoolAllPointerDown}
      />
    </div>
  );
};
