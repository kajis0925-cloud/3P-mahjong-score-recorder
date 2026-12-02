import {
  ActionLogEntry,
  GameState,
  SEAT_WINDS,
  SettlementConfig,
  StickCounts,
  UndoSnapshot,
  ZoneId,
} from '../types/game';
import {
  addSticks,
  applyExchange,
  canExchange,
  cloneSticks,
  createInitialSticks,
  emptySticks,
  ExchangePreset,
  formatBundleSummary,
  formatPoints,
  getZoneLabel,
  hasEnoughSticks,
  isBundleEmpty,
  subtractSticks,
  sumSticks,
} from './tenbou';
import { calculateSettlement } from './settlement';

export const ROUND_LABELS = [
  '東1局',
  '東2局',
  '東3局',
  '南1局',
  '南2局',
  '南3局',
  '西1局',
  '西2局',
  '西3局',
] as const;

const MAX_UNDO = 40;
const MAX_LOGS = 80;

export interface CreateGameOptions {
  id?: string;
  name?: string;
  initialPoints?: number;
  returnPoints?: number;
  uma?: [number, number, number];
  playerNames?: [string, string, string];
}

export function generateRoomId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function defaultGameName(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${y}/${m}/${d} ${hh}:${mm}`;
}

export function createNewGame(options: CreateGameOptions = {}): GameState {
  const initialPoints = options.initialPoints ?? 35000;
  const returnPoints = options.returnPoints ?? 40000;
  const uma = options.uma ?? [10, 0, -10];
  const names = options.playerNames ?? ['プレイヤー1', 'プレイヤー2', 'プレイヤー3'];
  const now = Date.now();

  const starterSticks = createInitialSticks(initialPoints);

  return {
    id: options.id ?? generateRoomId(),
    name: options.name?.trim() || defaultGameName(new Date(now)),
    status: 'active',
    initialPoints,
    returnPoints,
    uma: [...uma] as [number, number, number],
    players: [
      { seat: SEAT_WINDS[0], name: names[0].trim() || '東家', sticks: cloneSticks(starterSticks) },
      { seat: SEAT_WINDS[1], name: names[1].trim() || '南家', sticks: cloneSticks(starterSticks) },
      { seat: SEAT_WINDS[2], name: names[2].trim() || '西家', sticks: cloneSticks(starterSticks) },
    ],
    riichiSticks: emptySticks(),
    shugiSticks: emptySticks(),
    roundIndex: 0,
    honba: 0,
    logs: [
      {
        id: `log-${now}`,
        timestamp: now,
        message: `対局開始（初期 ${formatPoints(initialPoints)}点）`,
      },
    ],
    undoStack: [],
    settlement: null,
    createdAt: now,
    updatedAt: now,
  };
}

function getZoneSticks(state: GameState, zone: ZoneId): StickCounts {
  switch (zone) {
    case 'player:0':
      return state.players[0].sticks;
    case 'player:1':
      return state.players[1].sticks;
    case 'player:2':
      return state.players[2].sticks;
    case 'riichi':
      return state.riichiSticks;
    case 'shugi':
      return state.shugiSticks;
  }
}

function setZoneSticks(
  state: GameState,
  zone: ZoneId,
  nextSticks: StickCounts
): Pick<GameState, 'players' | 'riichiSticks' | 'shugiSticks'> {
  const players = [
    { ...state.players[0], sticks: cloneSticks(state.players[0].sticks) },
    { ...state.players[1], sticks: cloneSticks(state.players[1].sticks) },
    { ...state.players[2], sticks: cloneSticks(state.players[2].sticks) },
  ] as GameState['players'];

  let riichiSticks = cloneSticks(state.riichiSticks);
  let shugiSticks = cloneSticks(state.shugiSticks);

  if (zone === 'player:0') players[0].sticks = nextSticks;
  else if (zone === 'player:1') players[1].sticks = nextSticks;
  else if (zone === 'player:2') players[2].sticks = nextSticks;
  else if (zone === 'riichi') riichiSticks = nextSticks;
  else if (zone === 'shugi') shugiSticks = nextSticks;

  return { players, riichiSticks, shugiSticks };
}

function createSnapshot(state: GameState, description: string): UndoSnapshot {
  return {
    playerSticks: [
      cloneSticks(state.players[0].sticks),
      cloneSticks(state.players[1].sticks),
      cloneSticks(state.players[2].sticks),
    ],
    riichiSticks: cloneSticks(state.riichiSticks),
    shugiSticks: cloneSticks(state.shugiSticks),
    roundIndex: state.roundIndex,
    honba: state.honba,
    description,
  };
}

function appendLog(logs: ActionLogEntry[], message: string, now: number): ActionLogEntry[] {
  const entry: ActionLogEntry = {
    id: `log-${now}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now,
    message,
  };
  return [entry, ...logs].slice(0, MAX_LOGS);
}

function pushUndo(stack: UndoSnapshot[], snapshot: UndoSnapshot): UndoSnapshot[] {
  return [...stack, snapshot].slice(-MAX_UNDO);
}

export function transferSticks(
  state: GameState,
  from: ZoneId,
  to: ZoneId,
  bundle: StickCounts
): GameState {
  if (state.status === 'finished' || from === to || isBundleEmpty(bundle)) {
    return state;
  }
  const sourceSticks = getZoneSticks(state, from);
  if (!hasEnoughSticks(sourceSticks, bundle)) {
    return state;
  }

  const now = Date.now();
  const names: [string, string, string] = [
    state.players[0].name,
    state.players[1].name,
    state.players[2].name,
  ];
  const amount = sumSticks(bundle);
  const msg = `${getZoneLabel(from, names)} → ${getZoneLabel(to, names)}: ${formatBundleSummary(bundle)} (${formatPoints(amount)}点)`;

  const snapshot = createSnapshot(state, msg);

  const afterRemove = setZoneSticks(state, from, subtractSticks(sourceSticks, bundle));
  const intermediate: GameState = { ...state, ...afterRemove };
  const targetSticks = getZoneSticks(intermediate, to);
  const afterAdd = setZoneSticks(intermediate, to, addSticks(targetSticks, bundle));

  return {
    ...state,
    ...afterAdd,
    logs: appendLog(state.logs, msg, now),
    undoStack: pushUndo(state.undoStack, snapshot),
    updatedAt: now,
  };
}

export function collectPoolToPlayer(
  state: GameState,
  pool: 'riichi' | 'shugi',
  playerIdx: 0 | 1 | 2
): GameState {
  const poolSticks = getZoneSticks(state, pool);
  if (isBundleEmpty(poolSticks)) return state;
  return transferSticks(state, pool, `player:${playerIdx}`, cloneSticks(poolSticks));
}

export function exchangePlayerSticks(
  state: GameState,
  playerIdx: 0 | 1 | 2,
  preset: ExchangePreset
): GameState {
  if (state.status === 'finished') return state;
  const player = state.players[playerIdx];
  if (!canExchange(player.sticks, preset)) return state;

  const now = Date.now();
  const msg = `${player.seat}・${player.name} 両替: ${preset.label}`;
  const snapshot = createSnapshot(state, msg);
  const nextSticks = applyExchange(player.sticks, preset);
  const updated = setZoneSticks(state, `player:${playerIdx}`, nextSticks);

  return {
    ...state,
    ...updated,
    logs: appendLog(state.logs, msg, now),
    undoStack: pushUndo(state.undoStack, snapshot),
    updatedAt: now,
  };
}

export function stepRound(state: GameState, delta: -1 | 1): GameState {
  if (state.status === 'finished') return state;
  const nextIndex = Math.max(0, Math.min(ROUND_LABELS.length - 1, state.roundIndex + delta));
  if (nextIndex === state.roundIndex) return state;

  const now = Date.now();
  const msg = `局変更: ${ROUND_LABELS[state.roundIndex]} → ${ROUND_LABELS[nextIndex]}`;
  const snapshot = createSnapshot(state, msg);

  return {
    ...state,
    roundIndex: nextIndex,
    logs: appendLog(state.logs, msg, now),
    undoStack: pushUndo(state.undoStack, snapshot),
    updatedAt: now,
  };
}

export function stepHonba(state: GameState, delta: -1 | 1): GameState {
  if (state.status === 'finished') return state;
  const nextHonba = Math.max(0, state.honba + delta);
  if (nextHonba === state.honba) return state;

  const now = Date.now();
  const msg = `本場変更: ${state.honba}本場 → ${nextHonba}本場`;
  const snapshot = createSnapshot(state, msg);

  return {
    ...state,
    honba: nextHonba,
    logs: appendLog(state.logs, msg, now),
    undoStack: pushUndo(state.undoStack, snapshot),
    updatedAt: now,
  };
}

export function undoLastAction(state: GameState): GameState {
  if (state.status === 'finished' || state.undoStack.length === 0) return state;

  const now = Date.now();
  const last = state.undoStack[state.undoStack.length - 1];
  const players: GameState['players'] = [
    { ...state.players[0], sticks: cloneSticks(last.playerSticks[0]) },
    { ...state.players[1], sticks: cloneSticks(last.playerSticks[1]) },
    { ...state.players[2], sticks: cloneSticks(last.playerSticks[2]) },
  ];

  return {
    ...state,
    players,
    riichiSticks: cloneSticks(last.riichiSticks),
    shugiSticks: cloneSticks(last.shugiSticks),
    roundIndex: last.roundIndex,
    honba: last.honba,
    undoStack: state.undoStack.slice(0, -1),
    logs: appendLog(state.logs, `Undo: 「${last.description}」を取り消し`, now),
    updatedAt: now,
  };
}

export function finalizeGame(state: GameState, config: SettlementConfig): GameState {
  const settlement = calculateSettlement(state, config);
  const now = Date.now();

  return {
    ...state,
    status: 'finished',
    returnPoints: config.returnPoints,
    uma: [...config.uma] as [number, number, number],
    settlement,
    logs: appendLog(state.logs, '終局精算を確定しました', now),
    updatedAt: now,
  };
}

export function reopenGame(state: GameState): GameState {
  if (state.status === 'active') return state;
  const now = Date.now();
  return {
    ...state,
    status: 'active',
    settlement: null,
    logs: appendLog(state.logs, '対局を再開しました', now),
    updatedAt: now,
  };
}
