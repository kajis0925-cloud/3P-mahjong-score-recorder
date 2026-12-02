import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  History,
  Lock,
  Minus,
  Pencil,
  Plus,
  Share2,
  Trophy,
  Undo2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AppMode,
  GameState,
  SettlementConfig,
  StickCounts,
  SyncStatus,
  ZoneId,
} from './types/game';
import {
  collectPoolToPlayer,
  createNewGame,
  CreateGameOptions,
  exchangePlayerSticks,
  finalizeGame,
  reopenGame,
  ROUND_LABELS,
  stepHonba,
  stepRound,
  transferSticks,
  undoLastAction,
} from './lib/gameReducer';
import {
  ExchangePreset,
  formatBundleSummary,
  formatPoints,
  sumSticks,
} from './lib/tenbou';
import {
  readInitialUrlParams,
  removeGameState,
  saveGameState,
  subscribeGameById,
  subscribeGameList,
  updateUrlParams,
} from './services/gameRepository';
import { selectionToBundle, useTenbouDrag } from './hooks/useTenbouDrag';
import { PlayerCard } from './components/PlayerCard';
import { CenterPools } from './components/CenterPools';
import { DragOverlay } from './components/DragOverlay';
import { ExchangeModal } from './components/ExchangeModal';
import { SettlementModal } from './components/SettlementModal';
import { LogsModal } from './components/LogsModal';
import { ShareAndSettingsModal } from './components/ShareAndSettingsModal';
import { GameLobby } from './components/GameLobby';

function SyncBadge({ status }: { status: SyncStatus }) {
  const meta: Record<SyncStatus, { label: string; cls: string; offline?: boolean }> = {
    'firestore-synced': {
      label: '同期中',
      cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    },
    'firestore-connecting': {
      label: '接続中',
      cls: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
    },
    'firestore-offline': {
      label: 'オフライン',
      cls: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
      offline: true,
    },
    'local-synced': {
      label: 'ローカル',
      cls: 'border-slate-500/40 bg-slate-700/40 text-slate-200',
    },
    error: {
      label: '同期エラー',
      cls: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
      offline: true,
    },
  };

  const info = meta[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${info.cls}`}
    >
      {info.offline ? <WifiOff className="w-3 h-3" /> : <Wifi className="w-3 h-3" />}
      <span>{info.label}</span>
    </span>
  );
}

export function App() {
  const initialParams = useMemo(() => readInitialUrlParams(), []);

  const [activeRoomId, setActiveRoomId] = useState<string | null>(initialParams.roomId);
  const [mode, setMode] = useState<AppMode>(initialParams.mode);
  const [configVersion, setConfigVersion] = useState(0);

  const [gamesList, setGamesList] = useState<GameState[]>([]);
  const [currentGame, setCurrentGame] = useState<GameState | null>(null);
  const [roomLoaded, setRoomLoaded] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local-synced');

  // Modals
  const [exchangePlayerIdx, setExchangePlayerIdx] = useState<0 | 1 | 2 | null>(null);
  const [showSettlement, setShowSettlement] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [showShareSettings, setShowShareSettings] = useState(false);

  // Sync URL query params whenever activeRoomId or mode changes
  useEffect(() => {
    updateUrlParams(activeRoomId, mode);
  }, [activeRoomId, mode]);

  // Subscribe to game list for Lobby
  useEffect(() => {
    return subscribeGameList((list) => {
      setGamesList(list);
    });
  }, [configVersion]);

  // Subscribe to active room
  useEffect(() => {
    if (!activeRoomId) {
      setCurrentGame(null);
      setRoomLoaded(false);
      return;
    }

    setRoomLoaded(false);
    return subscribeGameById(activeRoomId, {
      onData: (game) => {
        setCurrentGame(game);
        setRoomLoaded(true);
      },
      onStatus: setSyncStatus,
    });
  }, [activeRoomId, configVersion]);

  const commitGame = useCallback((next: GameState) => {
    setCurrentGame(next);
    void saveGameState(next);
  }, []);

  const handleCreateGame = useCallback(
    (options: CreateGameOptions) => {
      const game = createNewGame(options);
      setMode('recorder');
      setActiveRoomId(game.id);
      setCurrentGame(game);
      setRoomLoaded(true);
      void saveGameState(game);
    },
    []
  );

  const handleOpenGame = useCallback((gameId: string, targetMode: AppMode) => {
    setMode(targetMode);
    setActiveRoomId(gameId);
  }, []);

  const handleDeleteGame = useCallback(
    (gameId: string) => {
      if (!window.confirm('この対局データを削除しますか？')) return;
      void removeGameState(gameId);
      if (activeRoomId === gameId) {
        setActiveRoomId(null);
      }
    },
    [activeRoomId]
  );

  const isReadOnly =
    mode === 'viewer' || currentGame === null || currentGame.status === 'finished';

  const handleDrop = useCallback(
    (from: ZoneId, to: ZoneId, bundle: StickCounts) => {
      if (!currentGame || isReadOnly) return;
      const next = transferSticks(currentGame, from, to, bundle);
      if (next !== currentGame) {
        commitGame(next);
      }
    },
    [currentGame, isReadOnly, commitGame]
  );

  const {
    selection,
    dragState,
    clearSelection,
    startStickPointerDown,
    startPoolAllPointerDown,
  } = useTenbouDrag({
    disabled: isReadOnly,
    onDrop: handleDrop,
  });

  const selectedBundle = useMemo(() => selectionToBundle(selection), [selection]);
  const selectedTotal = sumSticks(selectedBundle);
  const dragAmount = dragState ? sumSticks(dragState.bundle) : null;

  const handleExchange = (preset: ExchangePreset) => {
    if (!currentGame || exchangePlayerIdx === null || isReadOnly) return;
    const next = exchangePlayerSticks(currentGame, exchangePlayerIdx, preset);
    if (next !== currentGame) commitGame(next);
  };

  const handleAssignRiichiToTop = () => {
    if (!currentGame || isReadOnly) return;
    let topIdx: 0 | 1 | 2 = 0;
    let maxScore = -Infinity;
    ([0, 1, 2] as const).forEach((idx) => {
      const sc = sumSticks(currentGame.players[idx].sticks);
      if (sc > maxScore) {
        maxScore = sc;
        topIdx = idx;
      }
    });
    const next = collectPoolToPlayer(currentGame, 'riichi', topIdx);
    if (next !== currentGame) commitGame(next);
  };

  const handleFinalize = (config: SettlementConfig) => {
    if (!currentGame || mode === 'viewer') return;
    const next = finalizeGame(currentGame, config);
    commitGame(next);
  };

  const handleReopen = () => {
    if (!currentGame || mode === 'viewer') return;
    const next = reopenGame(currentGame);
    commitGame(next);
  };

  // Lobby View
  if (!activeRoomId) {
    return (
      <>
        <GameLobby
          games={gamesList}
          onCreateGame={handleCreateGame}
          onOpenGame={handleOpenGame}
          onDeleteGame={handleDeleteGame}
          onOpenSettings={() => setShowShareSettings(true)}
        />
        {showShareSettings && (
          <ShareAndSettingsModal
            roomId={null}
            mode={mode}
            onChangeMode={setMode}
            onFirebaseConfigChanged={() => setConfigVersion((v) => v + 1)}
            onClose={() => setShowShareSettings(false)}
          />
        )}
      </>
    );
  }

  // Room loading / not found
  if (!currentGame) {
    return (
      <div className="min-h-screen mahjong-felt flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-2xl border border-emerald-700/60 bg-[#0d3328]/90 p-5 text-center space-y-3 shadow-xl">
          <div className="font-mono text-sm font-bold text-amber-300">
            ROOM: {activeRoomId}
          </div>
          <p className="text-sm text-slate-100">
            {roomLoaded
              ? 'このルームの対局データが見つかりませんでした。別端末で作成した場合は、同じFirebase設定が登録されているか確認してください。'
              : '対局データを読み込み中...'}
          </p>
          <div className="flex gap-2 justify-center pt-1">
            <button
              type="button"
              onClick={() => setActiveRoomId(null)}
              className="rounded-xl border border-emerald-600/50 px-4 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-800/50"
            >
              ロビーに戻る
            </button>
            <button
              type="button"
              onClick={() => setShowShareSettings(true)}
              className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
            >
              同期設定
            </button>
          </div>
        </div>
        {showShareSettings && (
          <ShareAndSettingsModal
            roomId={activeRoomId}
            mode={mode}
            onChangeMode={setMode}
            onFirebaseConfigChanged={() => setConfigVersion((v) => v + 1)}
            onClose={() => setShowShareSettings(false)}
          />
        )}
      </div>
    );
  }

  const riichiTotal = sumSticks(currentGame.riichiSticks);

  return (
    <div className="min-h-screen mahjong-felt flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-emerald-800/70 bg-[#082119]/95 backdrop-blur-md px-2.5 py-2">
        <div className="mx-auto max-w-lg space-y-1.5">
          {/* Row 1: Back, Title, Sync, Mode */}
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => setActiveRoomId(null)}
                className="rounded-lg p-1.5 text-emerald-200 hover:bg-emerald-800/60"
                title="対局一覧へ戻る"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-bold text-white">
                    {currentGame.name}
                  </span>
                  <span className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300 shrink-0">
                    {currentGame.id}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <SyncBadge status={syncStatus} />
              <button
                type="button"
                onClick={() =>
                  setMode((m) => (m === 'recorder' ? 'viewer' : 'recorder'))
                }
                className={[
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold transition',
                  mode === 'recorder'
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                    : 'border-sky-400/50 bg-sky-500/20 text-sky-200',
                ].join(' ')}
                title="記録者/観戦モード切替"
              >
                {mode === 'recorder' ? (
                  <>
                    <Pencil className="w-2.5 h-2.5" />
                    <span>記録</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-2.5 h-2.5" />
                    <span>観戦</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Row 2: Round, Honba, Total Riichi */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              {/* Round control */}
              <div className="inline-flex items-center rounded-lg border border-emerald-700/60 bg-black/30">
                {!isReadOnly && (
                  <button
                    type="button"
                    disabled={currentGame.roundIndex === 0}
                    onClick={() => commitGame(stepRound(currentGame, -1))}
                    className="p-1 text-emerald-200 disabled:opacity-30 hover:bg-emerald-800/50 rounded-l-lg"
                    aria-label="前の局"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                )}
                <span className="px-2 py-0.5 font-extrabold text-amber-300">
                  {ROUND_LABELS[currentGame.roundIndex]}
                </span>
                {!isReadOnly && (
                  <button
                    type="button"
                    disabled={currentGame.roundIndex >= ROUND_LABELS.length - 1}
                    onClick={() => commitGame(stepRound(currentGame, 1))}
                    className="p-1 text-emerald-200 disabled:opacity-30 hover:bg-emerald-800/50 rounded-r-lg"
                    aria-label="次の局"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Honba control */}
              <div className="inline-flex items-center rounded-lg border border-emerald-700/60 bg-black/30">
                {!isReadOnly && (
                  <button
                    type="button"
                    disabled={currentGame.honba === 0}
                    onClick={() => commitGame(stepHonba(currentGame, -1))}
                    className="p-1 text-emerald-200 disabled:opacity-30 hover:bg-emerald-800/50 rounded-l-lg"
                    aria-label="本場を減らす"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                )}
                <span className="px-2 py-0.5 font-bold text-slate-100 tabular-nums">
                  {currentGame.honba}本場
                </span>
                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={() => commitGame(stepHonba(currentGame, 1))}
                    className="p-1 text-emerald-200 hover:bg-emerald-800/50 rounded-r-lg"
                    aria-label="本場を増やす"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-rose-500/30 bg-rose-950/35 px-2 py-0.5 text-[11px] font-bold text-rose-200 tabular-nums">
              供託 {formatPoints(riichiTotal)}
            </div>
          </div>
        </div>
      </header>

      {/* Main Board */}
      <main className="flex-1 px-2.5 py-2.5 pb-20">
        <div className="mx-auto max-w-lg space-y-2">
          {/* Viewer or Finished Notice */}
          {mode === 'viewer' && (
            <div className="flex items-center justify-between rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs text-sky-100">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Lock className="w-3.5 h-3.5 text-sky-300" />
                観戦モード（点棒操作ロック中）
              </span>
              <button
                type="button"
                onClick={() => setMode('recorder')}
                className="text-[11px] font-bold text-sky-300 underline"
              >
                記録者に切替
              </button>
            </div>
          )}

          {currentGame.status === 'finished' && (
            <div className="flex items-center justify-between rounded-xl border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-xs text-amber-100">
              <span className="inline-flex items-center gap-1.5 font-bold">
                <Trophy className="w-4 h-4 text-amber-400" />
                この対局は精算確定済みです
              </span>
              <button
                type="button"
                onClick={() => setShowSettlement(true)}
                className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-extrabold text-slate-950"
              >
                精算結果
              </button>
            </div>
          )}

          {/* Selection Helper Banner */}
          {selectedTotal > 0 && !isReadOnly && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/70 bg-amber-400/15 px-3 py-1.5 text-xs text-amber-100">
              <div className="truncate font-semibold tabular-nums">
                選択中: {formatBundleSummary(selectedBundle)}（
                {formatPoints(selectedTotal)}点）— 移動先へドラッグ
              </div>
              <button
                type="button"
                onClick={clearSelection}
                className="shrink-0 inline-flex items-center gap-0.5 rounded-md bg-black/35 px-2 py-0.5 text-[11px] font-bold text-amber-200 hover:bg-black/55"
              >
                <X className="w-3 h-3" />
                解除
              </button>
            </div>
          )}

          {/* Player 0: 東家 */}
          <PlayerCard
            index={0}
            player={currentGame.players[0]}
            initialPoints={currentGame.initialPoints}
            disabled={isReadOnly}
            isDropTarget={dragState?.hoverZone === 'player:0'}
            dropPreviewAmount={
              dragState?.hoverZone === 'player:0' ? dragAmount : null
            }
            selection={selection}
            onStickPointerDown={startStickPointerDown}
            onOpenExchange={setExchangePlayerIdx}
          />

          {/* Player 1: 南家 */}
          <PlayerCard
            index={1}
            player={currentGame.players[1]}
            initialPoints={currentGame.initialPoints}
            disabled={isReadOnly}
            isDropTarget={dragState?.hoverZone === 'player:1'}
            dropPreviewAmount={
              dragState?.hoverZone === 'player:1' ? dragAmount : null
            }
            selection={selection}
            onStickPointerDown={startStickPointerDown}
            onOpenExchange={setExchangePlayerIdx}
          />

          {/* Center Pools: リーチ供託 & 役満祝儀 */}
          <CenterPools
            riichiSticks={currentGame.riichiSticks}
            shugiSticks={currentGame.shugiSticks}
            disabled={isReadOnly}
            hoverZone={dragState?.hoverZone ?? null}
            dropPreviewAmount={dragAmount}
            selection={selection}
            onStickPointerDown={startStickPointerDown}
            onPoolAllPointerDown={startPoolAllPointerDown}
          />

          {/* Player 2: 西家 */}
          <PlayerCard
            index={2}
            player={currentGame.players[2]}
            initialPoints={currentGame.initialPoints}
            disabled={isReadOnly}
            isDropTarget={dragState?.hoverZone === 'player:2'}
            dropPreviewAmount={
              dragState?.hoverZone === 'player:2' ? dragAmount : null
            }
            selection={selection}
            onStickPointerDown={startStickPointerDown}
            onOpenExchange={setExchangePlayerIdx}
          />
        </div>
      </main>

      {/* Bottom Toolbar */}
      <footer className="fixed bottom-0 inset-x-0 z-30 border-t border-emerald-800/70 bg-[#082119]/95 backdrop-blur-md px-2.5 py-2">
        <div className="mx-auto max-w-lg grid grid-cols-4 gap-2">
          <button
            type="button"
            disabled={isReadOnly || currentGame.undoStack.length === 0}
            onClick={() => commitGame(undoLastAction(currentGame))}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-emerald-700/50 bg-[#0d3328] py-1.5 text-[11px] font-bold text-emerald-100 disabled:opacity-35 hover:bg-emerald-800/60 active:scale-95 transition"
          >
            <Undo2 className="w-4 h-4" />
            <span>1手戻す</span>
          </button>

          <button
            type="button"
            onClick={() => setShowLogs(true)}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-emerald-700/50 bg-[#0d3328] py-1.5 text-[11px] font-bold text-emerald-100 hover:bg-emerald-800/60 active:scale-95 transition"
          >
            <History className="w-4 h-4" />
            <span>履歴ログ</span>
          </button>

          <button
            type="button"
            onClick={() => setShowShareSettings(true)}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-emerald-700/50 bg-[#0d3328] py-1.5 text-[11px] font-bold text-emerald-100 hover:bg-emerald-800/60 active:scale-95 transition"
          >
            <Share2 className="w-4 h-4" />
            <span>共有・設定</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettlement(true)}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl bg-amber-400 py-1.5 text-[11px] font-extrabold text-slate-950 hover:bg-amber-300 active:scale-95 transition shadow"
          >
            <Trophy className="w-4 h-4" />
            <span>{currentGame.status === 'finished' ? '精算結果' : '終局精算'}</span>
          </button>
        </div>
      </footer>

      {/* Floating Drag Ghost */}
      <DragOverlay dragState={dragState} />

      {/* Modals */}
      {exchangePlayerIdx !== null && (
        <ExchangeModal
          player={currentGame.players[exchangePlayerIdx]}
          onExchange={handleExchange}
          onClose={() => setExchangePlayerIdx(null)}
        />
      )}

      {showSettlement && (
        <SettlementModal
          game={currentGame}
          readOnly={mode === 'viewer'}
          onAssignRiichiToTop={handleAssignRiichiToTop}
          onFinalize={handleFinalize}
          onReopen={handleReopen}
          onClose={() => setShowSettlement(false)}
        />
      )}

      {showLogs && (
        <LogsModal logs={currentGame.logs} onClose={() => setShowLogs(false)} />
      )}

      {showShareSettings && (
        <ShareAndSettingsModal
          roomId={currentGame.id}
          mode={mode}
          onChangeMode={setMode}
          onFirebaseConfigChanged={() => setConfigVersion((v) => v + 1)}
          onClose={() => setShowShareSettings(false)}
        />
      )}
    </div>
  );
}

export default App;
