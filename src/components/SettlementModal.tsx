import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, RotateCcw, Trophy, X } from 'lucide-react';
import { GameState, SettlementConfig } from '../types/game';
import {
  calculateOkaPt,
  calculateSettlement,
  UMA_PRESETS,
} from '../lib/settlement';
import { formatPoints, formatSignedPt, sumSticks } from '../lib/tenbou';

interface SettlementModalProps {
  game: GameState;
  readOnly: boolean;
  onAssignRiichiToTop: () => void;
  onFinalize: (config: SettlementConfig) => void;
  onReopen: () => void;
  onClose: () => void;
}

export const SettlementModal: React.FC<SettlementModalProps> = ({
  game,
  readOnly,
  onAssignRiichiToTop,
  onFinalize,
  onReopen,
  onClose,
}) => {
  const existing = game.settlement;

  const [returnPoints, setReturnPoints] = useState<number>(
    existing?.config.returnPoints ?? game.returnPoints ?? 40000
  );
  const [uma, setUma] = useState<[number, number, number]>(
    existing?.config.uma ?? game.uma ?? [10, 0, -10]
  );
  const [splitTieOka, setSplitTieOka] = useState<boolean>(
    existing?.config.splitTieOka ?? false
  );
  const [manualAdjustments, setManualAdjustments] = useState<[number, number, number]>(
    existing?.config.manualAdjustments ?? [0, 0, 0]
  );

  const riichiRemaining = sumSticks(game.riichiSticks);
  const shugiRemaining = sumSticks(game.shugiSticks);

  const config: SettlementConfig = {
    returnPoints,
    uma,
    splitTieOka,
    manualAdjustments,
  };

  const preview = useMemo(() => {
    if (existing && game.status === 'finished') return existing;
    return calculateSettlement(game, config);
  }, [existing, game, returnPoints, uma, splitTieOka, manualAdjustments]);

  const okaPt = calculateOkaPt(game.initialPoints, returnPoints);
  const ptSum = Math.round(
    preview.players.reduce((acc, p) => acc + p.totalPt, 0) * 10
  ) / 10;

  const sortedPlayers = [...preview.players].sort((a, b) => a.rank - b.rank);

  const adjustManual = (idx: number, delta: number) => {
    setManualAdjustments((prev) => {
      const next: [number, number, number] = [...prev] as [number, number, number];
      next[idx] = Math.round((next[idx] + delta) * 10) / 10;
      return next;
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border border-emerald-700/60 bg-[#0b2a21] p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h2 className="text-base font-bold text-white">
              {game.status === 'finished' ? '精算結果' : '終局精算'}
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

        {/* Warning for leftover sticks */}
        {game.status === 'active' && (riichiRemaining > 0 || shugiRemaining > 0) && (
          <div className="mb-3 rounded-xl border border-amber-400/50 bg-amber-500/15 p-3 text-xs text-amber-100">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1.5 flex-1">
                <div>
                  場に未回収の点棒があります：
                  {riichiRemaining > 0 && ` リーチ供託 ${formatPoints(riichiRemaining)}点`}
                  {shugiRemaining > 0 && ` 役満祝儀 ${formatPoints(shugiRemaining)}点`}
                </div>
                {!readOnly && riichiRemaining > 0 && (
                  <button
                    type="button"
                    onClick={onAssignRiichiToTop}
                    className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300"
                  >
                    リーチ供託を現在トップへ付与
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Settings when active & recorder */}
        {game.status === 'active' && !readOnly && (
          <div className="mb-4 space-y-3 rounded-xl border border-emerald-700/50 bg-black/25 p-3">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="block text-emerald-200/75 mb-1">返し点</label>
                <select
                  value={returnPoints}
                  onChange={(e) => setReturnPoints(Number(e.target.value))}
                  className="w-full rounded-lg border border-emerald-700 bg-[#082019] px-2.5 py-1.5 text-white"
                >
                  <option value={35000}>35,000点返し (オカ±0)</option>
                  <option value={40000}>40,000点返し (オカ+{calculateOkaPt(game.initialPoints, 40000)}pt)</option>
                  <option value={45000}>45,000点返し (オカ+{calculateOkaPt(game.initialPoints, 45000)}pt)</option>
                </select>
              </div>

              <div>
                <label className="block text-emerald-200/75 mb-1">ウマ設定</label>
                <select
                  value={
                    UMA_PRESETS.find(
                      (p) =>
                        p.uma[0] === uma[0] &&
                        p.uma[1] === uma[1] &&
                        p.uma[2] === uma[2]
                    )?.id ?? 'custom'
                  }
                  onChange={(e) => {
                    const preset = UMA_PRESETS.find((p) => p.id === e.target.value);
                    if (preset) setUma([...preset.uma]);
                  }}
                  className="w-full rounded-lg border border-emerald-700 bg-[#082019] px-2.5 py-1.5 text-white"
                >
                  {UMA_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                  <option value="custom">カスタム</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              {[0, 1, 2].map((rankIdx) => (
                <div key={rankIdx}>
                  <label className="block text-[11px] text-emerald-200/70 mb-0.5">
                    {rankIdx + 1}位ウマ
                  </label>
                  <input
                    type="number"
                    value={uma[rankIdx]}
                    onChange={(e) => {
                      const next: [number, number, number] = [...uma] as [number, number, number];
                      next[rankIdx] = Number(e.target.value) || 0;
                      setUma(next);
                    }}
                    className="w-full rounded-lg border border-emerald-700 bg-[#082019] px-2 py-1 text-white tabular-nums"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-emerald-200/80">
                オカ: <strong className="text-amber-300">+{okaPt}pt</strong>
              </span>
              <label className="inline-flex items-center gap-1.5 text-emerald-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={splitTieOka}
                  onChange={(e) => setSplitTieOka(e.target.checked)}
                  className="rounded border-emerald-600 accent-amber-400"
                />
                <span>同点時はオカ・ウマ折半</span>
              </label>
            </div>
          </div>
        )}

        {/* Result Ranking Cards */}
        <div className="space-y-2 mb-3">
          {sortedPlayers.map((p) => {
            const playerIdx = game.players.findIndex((gp) => gp.seat === p.seat);
            return (
              <div
                key={p.seat}
                className="rounded-xl border border-emerald-700/50 bg-[#0f362b] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={[
                        'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold',
                        p.rank === 1
                          ? 'bg-amber-400 text-slate-950'
                          : p.rank === 2
                            ? 'bg-slate-300 text-slate-950'
                            : 'bg-amber-800 text-amber-100',
                      ].join(' ')}
                    >
                      {p.rank}位
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-white truncate">
                        {p.seat}・{p.name}
                      </div>
                      <div className="text-[11px] text-emerald-200/75 tabular-nums">
                        最終 {formatPoints(p.finalPoints)}点（素点 {formatSignedPt(p.rawPt)}
                        {p.okaPt !== 0 && ` / オカ ${formatSignedPt(p.okaPt)}`}
                        {p.umaPt !== 0 && ` / ウマ ${formatSignedPt(p.umaPt)}`}
                        {p.manualAdjustmentPt !== 0 &&
                          ` / 調整 ${formatSignedPt(p.manualAdjustmentPt)}`}
                        ）
                      </div>
                    </div>
                  </div>

                  <div
                    className={[
                      'text-xl font-extrabold tabular-nums shrink-0',
                      p.totalPt > 0
                        ? 'text-emerald-300'
                        : p.totalPt < 0
                          ? 'text-rose-400'
                          : 'text-slate-200',
                    ].join(' ')}
                  >
                    {formatSignedPt(p.totalPt)}
                    <span className="text-xs ml-0.5 font-normal">pt</span>
                  </div>
                </div>

                {/* Manual Tobi / Shugi adjustment buttons */}
                {game.status === 'active' && !readOnly && playerIdx >= 0 && (
                  <div className="mt-2 pt-2 border-t border-emerald-700/40 flex items-center justify-between gap-1.5">
                    <span className="text-[11px] text-emerald-200/70">
                      飛び賞・祝儀調整:
                    </span>
                    <div className="flex items-center gap-1">
                      {[-10, -5, 5, 10].map((delta) => (
                        <button
                          key={delta}
                          type="button"
                          onClick={() => adjustManual(playerIdx, delta)}
                          className="rounded-md border border-emerald-600/50 bg-black/30 px-2 py-0.5 text-[11px] font-bold text-emerald-100 hover:bg-emerald-800/60 tabular-nums"
                        >
                          {delta > 0 ? `+${delta}` : delta}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mb-4 flex items-center justify-between rounded-lg bg-black/25 px-3 py-1.5 text-xs">
          <span className="text-emerald-200/75">3名合計チェック</span>
          <span
            className={`font-bold tabular-nums ${
              ptSum === 0 ? 'text-emerald-300' : 'text-amber-300'
            }`}
          >
            {formatSignedPt(ptSum)} pt
          </span>
        </div>

        {/* Actions */}
        {!readOnly && game.status === 'active' && (
          <button
            type="button"
            onClick={() => onFinalize(config)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 text-sm font-extrabold text-slate-950 shadow-lg hover:bg-amber-300 active:scale-[0.99] transition"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>この内容で精算を確定・保存</span>
          </button>
        )}

        {!readOnly && game.status === 'finished' && (
          <button
            type="button"
            onClick={onReopen}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-900/50 py-2.5 text-sm font-bold text-emerald-100 hover:bg-emerald-800/60 transition"
          >
            <RotateCcw className="w-4 h-4" />
            <span>対局を再開して点棒を修正する</span>
          </button>
        )}
      </div>
    </div>
  );
};
