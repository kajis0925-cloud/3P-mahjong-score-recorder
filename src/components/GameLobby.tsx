import React, { useState } from 'react';
import {
  Database,
  Eye,
  History,
  LogIn,
  Play,
  PlusCircle,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { AppMode, GameState, SEAT_WINDS } from '../types/game';
import { CreateGameOptions, ROUND_LABELS } from '../lib/gameReducer';
import { UMA_PRESETS } from '../lib/settlement';
import { formatPoints, formatSignedPt, sumSticks } from '../lib/tenbou';
import { isFirebaseConfigured } from '../services/firebaseClient';

interface GameLobbyProps {
  games: GameState[];
  onCreateGame: (options: CreateGameOptions) => void;
  onOpenGame: (gameId: string, mode: AppMode) => void;
  onDeleteGame: (gameId: string) => void;
  onOpenSettings: () => void;
}

export const GameLobby: React.FC<GameLobbyProps> = ({
  games,
  onCreateGame,
  onOpenGame,
  onDeleteGame,
  onOpenSettings,
}) => {
  const [gameName, setGameName] = useState('');
  const [initialPoints, setInitialPoints] = useState(35000);
  const [umaId, setUmaId] = useState<string>('gotto');
  const [playerNames, setPlayerNames] = useState<[string, string, string]>([
    'プレイヤー1',
    'プレイヤー2',
    'プレイヤー3',
  ]);
  const [joinCode, setJoinCode] = useState('');

  const firebaseReady = isFirebaseConfigured();
  const activeGames = games.filter((g) => g.status === 'active');
  const finishedGames = games.filter((g) => g.status === 'finished');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const umaPreset = UMA_PRESETS.find((p) => p.id === umaId) ?? UMA_PRESETS[0];
    onCreateGame({
      name: gameName.trim() || undefined,
      initialPoints,
      returnPoints: 40000,
      uma: [...umaPreset.uma],
      playerNames,
    });
  };

  const handleJoin = (mode: AppMode) => {
    const clean = joinCode.trim().toUpperCase();
    if (!clean) return;
    onOpenGame(clean, mode);
  };

  return (
    <div className="min-h-screen mahjong-felt px-3 py-4 pb-10">
      <div className="mx-auto max-w-lg space-y-4">
        {/* App Header */}
        <header className="flex items-center justify-between gap-2 pt-1">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-white">
              三人麻雀 点棒レコーダー
            </h1>
            <p className="text-xs text-emerald-200/70">
              物理点棒の受け渡しをリアルタイム記録・共有
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className={[
              'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition',
              firebaseReady
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                : 'border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25',
            ].join(' ')}
          >
            <Database className="w-3.5 h-3.5" />
            <span>{firebaseReady ? 'Firestore有効' : '同期設定'}</span>
          </button>
        </header>

        {/* New Game Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-emerald-700/60 bg-[#0d3328]/90 p-4 shadow-xl space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <PlusCircle className="w-4 h-4 text-amber-400" />
            <span>新規対局を作成</span>
          </div>

          <div>
            <label className="block text-[11px] text-emerald-200/75 mb-1">
              対局名（未入力の場合は現在日時）
            </label>
            <input
              type="text"
              value={gameName}
              onChange={(e) => setGameName(e.target.value)}
              placeholder="例: 金曜夜のサンマ第1戦"
              className="w-full rounded-xl border border-emerald-700/70 bg-[#071d16] px-3 py-2 text-sm text-white placeholder:text-emerald-200/30 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] text-emerald-200/75 mb-1">
                初期持ち点
              </label>
              <div className="flex gap-1 mb-1.5">
                {[30000, 35000, 40000].map((pts) => (
                  <button
                    key={pts}
                    type="button"
                    onClick={() => setInitialPoints(pts)}
                    className={`flex-1 rounded-lg py-1 text-[11px] font-bold border transition tabular-nums ${
                      initialPoints === pts
                        ? 'border-amber-400 bg-amber-400 text-slate-950'
                        : 'border-emerald-700 bg-[#071d16] text-emerald-100'
                    }`}
                  >
                    {pts / 1000}k
                  </button>
                ))}
              </div>
              <input
                type="number"
                step={1000}
                min={1000}
                value={initialPoints}
                onChange={(e) => setInitialPoints(Number(e.target.value) || 35000)}
                className="w-full rounded-xl border border-emerald-700/70 bg-[#071d16] px-3 py-1.5 text-xs text-white tabular-nums focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] text-emerald-200/75 mb-1">
                ウマ（精算時変更可）
              </label>
              <select
                value={umaId}
                onChange={(e) => setUmaId(e.target.value)}
                className="w-full rounded-xl border border-emerald-700/70 bg-[#071d16] px-2.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
              >
                {UMA_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[10px] text-emerald-200/60">
                35,000点時：1万×2 / 5千×2 / 1千×5
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-200/75">
              <Users className="w-3.5 h-3.5" />
              <span>プレイヤー（東家・南家・西家）</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="relative">
                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-amber-300">
                    {SEAT_WINDS[idx]}
                  </span>
                  <input
                    type="text"
                    value={playerNames[idx]}
                    onChange={(e) => {
                      const next: [string, string, string] = [...playerNames] as [
                        string,
                        string,
                        string,
                      ];
                      next[idx] = e.target.value;
                      setPlayerNames(next);
                    }}
                    className="w-full rounded-xl border border-emerald-700/70 bg-[#071d16] pl-7 pr-2 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 text-sm font-extrabold text-slate-950 shadow-lg hover:bg-amber-300 active:scale-[0.99] transition"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>対局を開始する</span>
          </button>
        </form>

        {/* Join Existing Room */}
        <section className="rounded-2xl border border-emerald-700/60 bg-[#0d3328]/80 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <LogIn className="w-4 h-4 text-sky-300" />
            <span>ルームIDで参加（リアルタイム同期）</span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="ルームID (例: ABC123)"
              className="flex-1 rounded-xl border border-emerald-700/70 bg-[#071d16] px-3 py-2 font-mono text-sm uppercase tracking-wider text-white placeholder:text-emerald-200/30 focus:border-sky-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => handleJoin('viewer')}
              className="inline-flex items-center gap-1 rounded-xl border border-sky-400/50 bg-sky-500/20 px-3 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/30"
            >
              <Eye className="w-3.5 h-3.5" />
              観戦
            </button>
            <button
              type="button"
              onClick={() => handleJoin('recorder')}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
            >
              記録
            </button>
          </div>
        </section>

        {/* Active Games */}
        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-200/80">
              <Play className="w-3.5 h-3.5 text-emerald-400" />
              <span>進行中の対局 ({activeGames.length})</span>
            </h2>
          </div>

          {activeGames.length === 0 ? (
            <div className="rounded-xl border border-emerald-800/50 bg-black/20 px-4 py-5 text-center text-xs text-emerald-200/50">
              進行中の対局はありません
            </div>
          ) : (
            activeGames.map((g) => (
              <div
                key={g.id}
                className="rounded-xl border border-emerald-700/50 bg-[#0d3328]/85 p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-bold text-sm text-white">
                        {g.name}
                      </span>
                      <span className="rounded bg-black/35 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                        {g.id}
                      </span>
                    </div>
                    <div className="text-[11px] text-emerald-200/70">
                      {ROUND_LABELS[g.roundIndex]} {g.honba}本場 ・ 供託{' '}
                      {formatPoints(sumSticks(g.riichiSticks))}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenGame(g.id, 'recorder')}
                      className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
                    >
                      再開
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteGame(g.id)}
                      className="rounded-lg p-1.5 text-emerald-200/50 hover:bg-rose-950/60 hover:text-rose-300"
                      title="削除"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                  {g.players.map((p) => (
                    <div
                      key={p.seat}
                      className="rounded-lg bg-black/25 px-2 py-1 flex items-center justify-between gap-1"
                    >
                      <span className="truncate text-emerald-200/80">
                        {p.seat} {p.name}
                      </span>
                      <span className="font-bold text-white tabular-nums">
                        {formatPoints(sumSticks(p.sticks))}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </section>

        {/* Finished Games History */}
        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-200/80">
              <History className="w-3.5 h-3.5 text-amber-400" />
              <span>対局履歴 ({finishedGames.length})</span>
            </h2>
          </div>

          {finishedGames.length === 0 ? (
            <div className="rounded-xl border border-emerald-800/50 bg-black/20 px-4 py-5 text-center text-xs text-emerald-200/50">
              精算済みの対局履歴はまだありません
            </div>
          ) : (
            finishedGames.map((g) => {
              const sorted = g.settlement
                ? [...g.settlement.players].sort((a, b) => a.rank - b.rank)
                : [];
              return (
                <div
                  key={g.id}
                  className="rounded-xl border border-emerald-800/60 bg-[#0b2920]/90 p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="truncate font-bold text-sm text-white">
                          {g.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-emerald-200/60">
                        {new Date(g.updatedAt).toLocaleString('ja-JP')}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenGame(g.id, 'recorder')}
                        className="rounded-lg border border-emerald-600/50 px-2.5 py-1 text-xs font-semibold text-emerald-100 hover:bg-emerald-800/50"
                      >
                        詳細
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteGame(g.id)}
                        className="rounded-lg p-1.5 text-emerald-200/50 hover:bg-rose-950/60 hover:text-rose-300"
                        title="削除"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {sorted.length > 0 && (
                    <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                      {sorted.map((p) => (
                        <div
                          key={p.seat}
                          className="rounded-lg bg-black/25 px-2 py-1 space-y-0.5"
                        >
                          <div className="truncate text-emerald-200/80">
                            {p.rank}位 {p.name}
                          </div>
                          <div
                            className={`font-extrabold tabular-nums ${
                              p.totalPt > 0
                                ? 'text-emerald-300'
                                : p.totalPt < 0
                                  ? 'text-rose-400'
                                  : 'text-slate-200'
                            }`}
                          >
                            {formatSignedPt(p.totalPt)}pt
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
};
