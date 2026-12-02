import { describe, expect, it } from 'vitest';
import {
  collectPoolToPlayer,
  createNewGame,
  exchangePlayerSticks,
  finalizeGame,
  reopenGame,
  stepHonba,
  stepRound,
  transferSticks,
  undoLastAction,
} from './gameReducer';
import { calculateOkaPt, calculateSettlement } from './settlement';
import {
  createInitialSticks,
  EXCHANGE_PRESETS,
  sumSticks,
} from './tenbou';
import { makeStickKey, selectionToBundle } from '../hooks/useTenbouDrag';

describe('createInitialSticks', () => {
  it('distributes 35,000 points uniformly as 10k×2, 5k×2, 1k×5', () => {
    const sticks = createInitialSticks(35000);
    expect(sticks).toEqual({ 10000: 2, 5000: 2, 1000: 5 });
    expect(sumSticks(sticks)).toBe(35000);
  });

  it('distributes custom initial points accurately', () => {
    for (const pts of [25000, 30000, 40000, 50000]) {
      const sticks = createInitialSticks(pts);
      expect(sumSticks(sticks)).toBe(pts);
    }
  });
});

describe('gameReducer transfers, exchange, and undo', () => {
  it('conserves total points across player-to-player and riichi transfers', () => {
    let game = createNewGame({ initialPoints: 35000 });

    // East riichi (1,000 to riichi pool)
    game = transferSticks(game, 'player:0', 'riichi', { 10000: 0, 5000: 0, 1000: 1 });
    expect(sumSticks(game.players[0].sticks)).toBe(34000);
    expect(sumSticks(game.riichiSticks)).toBe(1000);

    // South pays 8,000 (5k×1 + 1k×3) to West
    game = transferSticks(game, 'player:1', 'player:2', { 10000: 0, 5000: 1, 1000: 3 });
    expect(sumSticks(game.players[1].sticks)).toBe(27000);
    expect(sumSticks(game.players[2].sticks)).toBe(43000);

    // West collects all riichi sticks
    game = collectPoolToPlayer(game, 'riichi', 2);
    expect(sumSticks(game.riichiSticks)).toBe(0);
    expect(sumSticks(game.players[2].sticks)).toBe(44000);

    const grandTotal =
      sumSticks(game.players[0].sticks) +
      sumSticks(game.players[1].sticks) +
      sumSticks(game.players[2].sticks) +
      sumSticks(game.riichiSticks) +
      sumSticks(game.shugiSticks);
    expect(grandTotal).toBe(105000);
  });

  it('prevents transferring sticks the source does not own', () => {
    const game = createNewGame({ initialPoints: 35000 });
    const next = transferSticks(game, 'player:0', 'player:1', { 10000: 3, 5000: 0, 1000: 0 });
    expect(next).toBe(game);
  });

  it('exchanges sticks while keeping player total unchanged', () => {
    const game = createNewGame({ initialPoints: 35000 });
    const preset = EXCHANGE_PRESETS.find((p) => p.id === '10k-to-5k-5x1k')!;
    const next = exchangePlayerSticks(game, 0, preset);

    expect(next.players[0].sticks).toEqual({ 10000: 1, 5000: 3, 1000: 10 });
    expect(sumSticks(next.players[0].sticks)).toBe(35000);
  });

  it('undoes transfers, exchanges, and round/honba changes', () => {
    let game = createNewGame({ initialPoints: 35000 });
    game = transferSticks(game, 'player:0', 'shugi', { 10000: 0, 5000: 1, 1000: 0 });
    game = stepRound(game, 1);
    game = stepHonba(game, 1);

    expect(game.roundIndex).toBe(1);
    expect(game.honba).toBe(1);
    expect(sumSticks(game.shugiSticks)).toBe(5000);

    game = undoLastAction(game);
    expect(game.honba).toBe(0);

    game = undoLastAction(game);
    expect(game.roundIndex).toBe(0);

    game = undoLastAction(game);
    expect(sumSticks(game.shugiSticks)).toBe(0);
    expect(sumSticks(game.players[0].sticks)).toBe(35000);
  });
});

describe('settlement calculation', () => {
  it('computes 40,000 return + 15pt oka + uma + manual adjustments', () => {
    let game = createNewGame({
      initialPoints: 35000,
      playerNames: ['A', 'B', 'C'],
    });
    // A: 55,000 (+15 raw + 15 oka + 10 uma = +40)
    // B: 35,000 (-5 raw + 0 oka + 0 uma = -5)
    // C: 15,000 (-25 raw + 0 oka - 10 uma = -35)
    game = transferSticks(game, 'player:2', 'player:0', { 10000: 2, 5000: 0, 1000: 0 });

    expect(calculateOkaPt(35000, 40000)).toBe(15);

    const settled = finalizeGame(game, {
      returnPoints: 40000,
      uma: [10, 0, -10],
      splitTieOka: false,
      manualAdjustments: [10, 0, -10], // tobi bonus
    });

    const p0 = settled.settlement!.players[0];
    const p1 = settled.settlement!.players[1];
    const p2 = settled.settlement!.players[2];

    expect(p0.rank).toBe(1);
    expect(p0.rawPt).toBe(15);
    expect(p0.okaPt).toBe(15);
    expect(p0.umaPt).toBe(10);
    expect(p0.manualAdjustmentPt).toBe(10);
    expect(p0.totalPt).toBe(50);

    expect(p1.rank).toBe(2);
    expect(p1.totalPt).toBe(-5);

    expect(p2.rank).toBe(3);
    expect(p2.totalPt).toBe(-45);

    const result = calculateSettlement(game, {
      returnPoints: 40000,
      uma: [0, 0, 0],
      splitTieOka: false,
      manualAdjustments: [0, 0, 0],
    });
    expect(result.players[0].totalPt + result.players[1].totalPt + result.players[2].totalPt).toBe(0);
  });

  it('supports tie oka splitting and reopening finished games', () => {
    let game = createNewGame({ initialPoints: 35000, playerNames: ['東', '南', '西'] });
    const tiedResult = calculateSettlement(game, {
      returnPoints: 40000,
      uma: [10, 0, -10],
      splitTieOka: true,
      manualAdjustments: [0, 0, 0],
    });
    expect(tiedResult.players[0].rank).toBe(1);
    expect(tiedResult.players[1].rank).toBe(1);
    expect(tiedResult.players[2].rank).toBe(1);
    expect(tiedResult.players[0].okaPt).toBe(5);
    expect(tiedResult.players[1].okaPt).toBe(5);
    expect(tiedResult.players[2].okaPt).toBe(5);

    game = finalizeGame(game, {
      returnPoints: 40000,
      uma: [10, 0, -10],
      splitTieOka: false,
      manualAdjustments: [0, 0, 0],
    });
    expect(game.status).toBe('finished');
    // Transfers blocked while finished
    expect(transferSticks(game, 'player:0', 'player:1', { 10000: 0, 5000: 0, 1000: 1 })).toBe(game);

    game = reopenGame(game);
    expect(game.status).toBe('active');
    expect(game.settlement).toBeNull();
  });
});

describe('multi-select bundle conversion', () => {
  it('converts selected stick keys into a stick count bundle', () => {
    const bundle = selectionToBundle({
      zone: 'player:0',
      keys: {
        [makeStickKey(10000, 0)]: true,
        [makeStickKey(1000, 1)]: true,
        [makeStickKey(1000, 3)]: true,
      },
    });
    expect(bundle).toEqual({ 10000: 1, 5000: 0, 1000: 2 });
    expect(sumSticks(bundle)).toBe(12000);
  });
});
