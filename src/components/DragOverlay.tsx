import React from 'react';
import { DragState } from '../hooks/useTenbouDrag';
import { STICK_VALUES } from '../types/game';
import { formatBundleSummary, formatPoints, sumSticks } from '../lib/tenbou';
import { TenbouStick } from './TenbouStick';

interface DragOverlayProps {
  dragState: DragState | null;
}

export const DragOverlay: React.FC<DragOverlayProps> = ({ dragState }) => {
  if (!dragState) return null;

  const total = sumSticks(dragState.bundle);
  const summary = formatBundleSummary(dragState.bundle);

  return (
    <div
      className="pointer-events-none fixed left-0 top-0 z-50"
      style={{
        transform: `translate3d(${dragState.x}px, ${dragState.y - 46}px, 0) translate(-50%, -50%)`,
      }}
    >
      <div className="flex flex-col items-center gap-1 rounded-xl border border-amber-300/80 bg-slate-950/90 px-3 py-2 shadow-2xl backdrop-blur-sm">
        <div className="flex items-center gap-1">
          {STICK_VALUES.map((val) =>
            dragState.bundle[val] > 0 ? (
              <div key={val} className="flex items-center gap-0.5">
                <TenbouStick value={val} compact disabled />
                {dragState.bundle[val] > 1 && (
                  <span className="text-[11px] font-bold text-amber-300 tabular-nums">
                    ×{dragState.bundle[val]}
                  </span>
                )}
              </div>
            ) : null
          )}
        </div>
        <div className="text-[11px] font-bold text-amber-200 whitespace-nowrap tabular-nums">
          {summary}（{formatPoints(total)}点）
        </div>
      </div>
    </div>
  );
};
