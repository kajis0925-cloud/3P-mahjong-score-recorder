import React from 'react';
import { StickValue } from '../types/game';

interface TenbouStickProps {
  value: StickValue;
  selected?: boolean;
  disabled?: boolean;
  compact?: boolean;
  onPointerDown?: (e: React.PointerEvent<HTMLButtonElement>) => void;
}

function Pip({ size = 'sm' }: { size?: 'xs' | 'sm' | 'md' }) {
  const dim =
    size === 'md' ? 'w-2 h-2' : size === 'sm' ? 'w-1.5 h-1.5' : 'w-1 h-1';
  return <span className={`${dim} rounded-full bg-rose-600 shadow-[inset_0_1px_1px_rgba(0,0,0,0.25)]`} />;
}

export const TenbouStick: React.FC<TenbouStickProps> = ({
  value,
  selected = false,
  disabled = false,
  compact = false,
  onPointerDown,
}) => {
  const sizeClass = compact ? 'w-12 h-5 px-1' : 'w-[54px] h-[23px] px-1.5';

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={onPointerDown}
      style={{ touchAction: disabled ? 'auto' : 'none' }}
      aria-label={`${value}点棒${selected ? '（選択中）' : ''}`}
      className={[
        'tenbou-body relative inline-flex items-center justify-center rounded-[5px] border select-none transition-transform duration-100',
        sizeClass,
        disabled ? 'opacity-85 cursor-default' : 'cursor-grab active:cursor-grabbing',
        selected
          ? 'border-amber-400 ring-2 ring-amber-400/90 -translate-y-1 brightness-105'
          : 'border-[#d6ccb0] hover:border-amber-200/80',
      ].join(' ')}
    >
      {/* Physical red pip layout */}
      {value === 1000 && <Pip size="md" />}

      {value === 5000 && (
        <div className="grid grid-cols-3 grid-rows-3 w-5 h-3.5 place-items-center">
          <Pip size="xs" />
          <span />
          <Pip size="xs" />
          <span />
          <Pip size="xs" />
          <span />
          <Pip size="xs" />
          <span />
          <Pip size="xs" />
        </div>
      )}

      {value === 10000 && (
        <div className="flex items-center justify-between w-full px-0.5">
          <div className="grid grid-cols-2 grid-rows-2 gap-0.5 place-items-center">
            <Pip size="xs" />
            <Pip size="xs" />
            <Pip size="xs" />
            <Pip size="xs" />
          </div>
          <div className="flex flex-col gap-0.5 items-center">
            <Pip size="xs" />
            <Pip size="xs" />
          </div>
          <div className="grid grid-cols-2 grid-rows-2 gap-0.5 place-items-center">
            <Pip size="xs" />
            <Pip size="xs" />
            <Pip size="xs" />
            <Pip size="xs" />
          </div>
        </div>
      )}

      {selected && (
        <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-amber-400 text-[9px] font-bold text-slate-950 flex items-center justify-center shadow">
          ✓
        </span>
      )}
    </button>
  );
};
