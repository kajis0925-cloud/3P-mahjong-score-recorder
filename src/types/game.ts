export type SeatWind = '東' | '南' | '西';

export const SEAT_WINDS: readonly SeatWind[] = ['東', '南', '西'] as const;

export type StickValue = 10000 | 5000 | 1000;

export const STICK_VALUES: readonly StickValue[] = [10000, 5000, 1000] as const;

export interface StickCounts {
  10000: number;
  5000: number;
  1000: number;
}

export type ZoneId = 'player:0' | 'player:1' | 'player:2' | 'riichi' | 'shugi';

export interface PlayerState {
  seat: SeatWind;
  name: string;
  sticks: StickCounts;
}

export interface ActionLogEntry {
  id: string;
  timestamp: number;
  message: string;
}

export interface UndoSnapshot {
  playerSticks: [StickCounts, StickCounts, StickCounts];
  riichiSticks: StickCounts;
  shugiSticks: StickCounts;
  roundIndex: number;
  honba: number;
  description: string;
}

export interface PlayerSettlement {
  seat: SeatWind;
  name: string;
  finalPoints: number;
  rank: 1 | 2 | 3;
  rawPt: number;
  okaPt: number;
  umaPt: number;
  manualAdjustmentPt: number;
  totalPt: number;
}

export interface SettlementConfig {
  returnPoints: number;
  uma: [number, number, number];
  splitTieOka: boolean;
  manualAdjustments: [number, number, number];
}

export interface SettlementResult {
  config: SettlementConfig;
  players: [PlayerSettlement, PlayerSettlement, PlayerSettlement];
  settledAt: number;
}

export interface GameState {
  id: string;
  name: string;
  status: 'active' | 'finished';
  initialPoints: number;
  returnPoints: number;
  uma: [number, number, number];
  players: [PlayerState, PlayerState, PlayerState];
  riichiSticks: StickCounts;
  shugiSticks: StickCounts;
  roundIndex: number;
  honba: number;
  logs: ActionLogEntry[];
  undoStack: UndoSnapshot[];
  settlement: SettlementResult | null;
  createdAt: number;
  updatedAt: number;
}

export type SyncStatus =
  | 'firestore-synced'
  | 'firestore-connecting'
  | 'firestore-offline'
  | 'local-synced'
  | 'error';

export type AppMode = 'recorder' | 'viewer';

export interface FirebaseConfigData {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}
