import React from 'react';
import { ArrowLeftRight } from 'lucide-react';
import {
  PlayerState,
  STICK_VALUES,
  StickValue,
  ZoneId,
} from '../types/game';
import { formatPoints, sumSticks } from '../lib/tenbou';
import { makeStickKey, SelectedStickMap } from '../hooks/useTenbouDrag';
import { TenbouStick } from './TenbouStick';

interface PlayerCardProps {
  index: 0 | 1 | 2;
  player: PlayerState;
  initialPoints: number;
  disabled: boolean;
  isDropTarget: boolean;
  dropPreviewAmount: number | null;
  selection: SelectedStickMap;
  onStickPointerDown: (
    e: React.PointerEvent,
    zone: ZoneId,
    value: StickValue,
    stickIndex: number
  ) => void;
  onOpenExchange: (playerIdx: 0 | 1 | 2) => void;
}

const SEAT_BADGE_STYLE = [
  'bg-amber-500/20 text-amber-300 border-amber-400/50',
  'bg-sky-500/20 text-sky-300 border-sky-400/50',
  'bg-violet-500/20 text-violet-300 border-violet-400/50',
] as const;

const DENOM_LABEL: Record<StickValue, string> = {
  10000: '1万',
  5000: '5千',
  1000: '1千',
};

export const PlayerCard: React.FC<PlayerCardProps> = ({
  index,
  player,
  initialPoints,
  disabled,
  isDropTarget,
  dropPreviewAmount,
  selection,
  onStickPointerDown,
  onOpenExchange,
}) => {
  const zoneId: ZoneId = `player:${index}`;
  const score = sumSticks(player.sticks);
  const diff = score - initialPoints;
  const isTobi = score < 0;

  return (
    <section
      data-drop-zone={zoneId}
      className={[
        'relative rounded-2xl border px-3 py-2.5 transition-all duration-150 select-none',
        isDropTarget
          ? 'border-amber-400 bg-emerald-900/80 ring-2 ring-amber-400/80 shadow-[0_0_24px_rgba(251,191,36,0.25)]'
          : 'border-emerald-700/50 bg-[#0d3328]/90 shadow-md',
      ].join(' ')}
    >
      {/* Drop preview pill */}
      {isDropTarget && dropPreviewAmount !== null && dropPreviewAmount > 0 && (
        <div className="pointer-events-none absolute -top-2.5 right-3 z-10 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold text-slate-950 shadow">
          +{formatPoints(dropPreviewAmount)}
        </div>
      )}

      {/* Top row: Seat + Name + Score + Exchange */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-sm font-bold ${SEAT_BADGE_STYLE[index]}`}
          >
            {player.seat}
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-slate-100 leading-tight">
              {player.name}
            </div>
            <div className="text-[11px] text-emerald-300/75 tabular-nums leading-tight">
              {diff === 0
                ? '±0'
                : `${diff > 0 ? '+' : ''}${formatPoints(diff)}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className={[
              'text-right tabular-nums font-extrabold tracking-tight text-2xl leading-none',
              isTobi ? 'text-rose-400' : 'text-white',
            ].join(' ')}
          >
            {formatPoints(score)}
            <span className="ml-0.5 text-xs font-medium text-emerald-200/70">点</span>
          </div>

          {!disabled && (
            <button
              type="button"
              onClick={() => onOpenExchange(index)}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-2 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-800/60 active:scale-95 transition"
              title="点棒の両替"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>両替</span>
            </button>
          )}
        </div>
      </div>

      {/* Stick breakdown rows */}
      <div className="space-y-1.5">
        {STICK_VALUES.map((val) => {
          const count = player.sticks[val];
          const maxRender = 20;
          const renderCount = Math.min(count, maxRender);
          const overflow = count - renderCount;

          return (
            <div key={val} className="flex items-center gap-2 min-h-[26px]">
              <div className="w-14 shrink-0 flex items-center justify-between text-[11px] text-emerald-200/80 tabular-nums">
                <span className="font-semibold">{DENOM_LABEL[val]}</span>
                <span className="rounded bg-black/25 px-1.5 py-0.5 font-bold text-slate-200">
                  ×{count}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 flex-1">
                {count === 0 ? (
                  <span className="text-[11px] text-emerald-400/35">—</span>
                ) : (
                  <>
                    {Array.from({ length: renderCount }).map((_, stickIdx) => {
                      const key = makeStickKey(val, stickIdx);
                      const isSelected =
                        selection.zone === zoneId && Boolean(selection.keys[key]);
                      return (
                        <TenbouStick
                          key={stickIdx}
                          value={val}
                          selected={isSelected}
                          disabled={disabled}
                          compact
                          onPointerDown={(e) =>
                            onStickPointerDown(e, zoneId, val, stickIdx)
                          }
                        />
                      );
                    })}
                    {overflow > 0 && (
                      <span className="rounded-md bg-emerald-950/80 border border-emerald-600/40 px-1.5 py-0.5 text-[11px] font-bold text-amber-300 tabular-nums">
                        +{overflow}
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
