import {
  GameState,
  PlayerSettlement,
  SettlementConfig,
  SettlementResult,
} from '../types/game';
import { sumSticks } from './tenbou';

export interface UmaPreset {
  id: string;
  label: string;
  uma: [number, number, number];
}

export const UMA_PRESETS: readonly UmaPreset[] = [
  { id: 'none', label: 'ウマなし (0 / 0 / 0)', uma: [0, 0, 0] },
  { id: 'gotto', label: 'ゴットー (+10 / 0 / -10)', uma: [10, 0, -10] },
  { id: 'onetwo', label: 'ワンツー (+20 / 0 / -20)', uma: [20, 0, -20] },
  { id: 'shizumi', label: 'トップ取り (+20 / -10 / -10)', uma: [20, -10, -10] },
] as const;

export function calculateOkaPt(initialPoints: number, returnPoints: number): number {
  return ((returnPoints - initialPoints) * 3) / 1000;
}

function roundPt(val: number): number {
  return Math.round(val * 10) / 10;
}

export function calculateSettlement(
  game: GameState,
  config: SettlementConfig
): SettlementResult {
  const okaTotal = calculateOkaPt(game.initialPoints, config.returnPoints);

  const entries = game.players.map((player, idx) => ({
    idx,
    seat: player.seat,
    name: player.name,
    finalPoints: sumSticks(player.sticks),
    manualAdjustmentPt: config.manualAdjustments[idx] ?? 0,
  }));

  // Sort by finalPoints desc, tie-break by seat order (東=0 < 南=1 < 西=2)
  const sorted = [...entries].sort((a, b) => {
    if (b.finalPoints !== a.finalPoints) {
      return b.finalPoints - a.finalPoints;
    }
    return a.idx - b.idx;
  });

  // Handle tie groups for rank, uma, and optional split oka
  const rankByIdx: Record<number, 1 | 2 | 3> = {};
  const umaByIdx: Record<number, number> = {};
  const okaByIdx: Record<number, number> = {};

  if (config.splitTieOka) {
    let pos = 0;
    while (pos < sorted.length) {
      let end = pos + 1;
      while (end < sorted.length && sorted[end].finalPoints === sorted[pos].finalPoints) {
        end++;
      }
      const tieCount = end - pos;
      let umaSum = 0;
      let okaSum = 0;
      for (let k = pos; k < end; k++) {
        umaSum += config.uma[k];
        if (k === 0) okaSum += okaTotal;
      }
      const avgUma = roundPt(umaSum / tieCount);
      const avgOka = roundPt(okaSum / tieCount);
      const groupRank = (pos + 1) as 1 | 2 | 3;

      for (let k = pos; k < end; k++) {
        const playerIdx = sorted[k].idx;
        rankByIdx[playerIdx] = groupRank;
        umaByIdx[playerIdx] = avgUma;
        okaByIdx[playerIdx] = avgOka;
      }
      pos = end;
    }
  } else {
    sorted.forEach((entry, order) => {
      rankByIdx[entry.idx] = (order + 1) as 1 | 2 | 3;
      umaByIdx[entry.idx] = config.uma[order];
      okaByIdx[entry.idx] = order === 0 ? roundPt(okaTotal) : 0;
    });
  }

  const players = entries.map((entry): PlayerSettlement => {
    const rawPt = roundPt((entry.finalPoints - config.returnPoints) / 1000);
    const okaPt = okaByIdx[entry.idx];
    const umaPt = umaByIdx[entry.idx];
    const manualAdjustmentPt = roundPt(entry.manualAdjustmentPt);
    const totalPt = roundPt(rawPt + okaPt + umaPt + manualAdjustmentPt);

    return {
      seat: entry.seat,
      name: entry.name,
      finalPoints: entry.finalPoints,
      rank: rankByIdx[entry.idx],
      rawPt,
      okaPt,
      umaPt,
      manualAdjustmentPt,
      totalPt,
    };
  }) as [PlayerSettlement, PlayerSettlement, PlayerSettlement];

  return {
    config: {
      returnPoints: config.returnPoints,
      uma: [...config.uma] as [number, number, number],
      splitTieOka: config.splitTieOka,
      manualAdjustments: [...config.manualAdjustments] as [number, number, number],
    },
    players,
    settledAt: Date.now(),
  };
}
