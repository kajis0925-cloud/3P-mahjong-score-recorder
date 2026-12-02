import { STICK_VALUES, StickCounts, StickValue, ZoneId } from '../types/game';

export function emptySticks(): StickCounts {
  return { 10000: 0, 5000: 0, 1000: 0 };
}

export function cloneSticks(sticks: StickCounts): StickCounts {
  return {
    10000: sticks[10000],
    5000: sticks[5000],
    1000: sticks[1000],
  };
}

export function sumSticks(sticks: StickCounts): number {
  return sticks[10000] * 10000 + sticks[5000] * 5000 + sticks[1000] * 1000;
}

export function totalStickCount(sticks: StickCounts): number {
  return sticks[10000] + sticks[5000] + sticks[1000];
}

export function isBundleEmpty(bundle: StickCounts): boolean {
  return bundle[10000] <= 0 && bundle[5000] <= 0 && bundle[1000] <= 0;
}

export function hasEnoughSticks(source: StickCounts, bundle: StickCounts): boolean {
  return (
    bundle[10000] >= 0 &&
    bundle[5000] >= 0 &&
    bundle[1000] >= 0 &&
    source[10000] >= bundle[10000] &&
    source[5000] >= bundle[5000] &&
    source[1000] >= bundle[1000]
  );
}

export function addSticks(target: StickCounts, bundle: StickCounts): StickCounts {
  return {
    10000: target[10000] + bundle[10000],
    5000: target[5000] + bundle[5000],
    1000: target[1000] + bundle[1000],
  };
}

export function subtractSticks(source: StickCounts, bundle: StickCounts): StickCounts {
  return {
    10000: source[10000] - bundle[10000],
    5000: source[5000] - bundle[5000],
    1000: source[1000] - bundle[1000],
  };
}

/**
 * Generates uniform starting tenbou counts per player.
 * For the standard 35,000 start: 10,000×2, 5,000×2, 1,000×5 (= 35,000).
 */
export function createInitialSticks(initialPoints: number): StickCounts {
  const safePoints = Math.max(0, Math.round(initialPoints / 1000) * 1000);
  if (safePoints === 35000) {
    return { 10000: 2, 5000: 2, 1000: 5 };
  }

  let remaining = safePoints;
  const result = emptySticks();

  // Reserve up to 5 × 1,000 sticks so players always have riichi sticks
  const reserved1000 = Math.min(5, Math.floor(remaining / 1000));
  result[1000] += reserved1000;
  remaining -= reserved1000 * 1000;

  // Reserve 2 × 5,000 sticks when enough points remain
  const reserved5000 = Math.min(2, Math.floor(remaining / 5000));
  result[5000] += reserved5000;
  remaining -= reserved5000 * 5000;

  // Fill the rest with largest denominations first
  const extra10000 = Math.floor(remaining / 10000);
  result[10000] += extra10000;
  remaining -= extra10000 * 10000;

  const extra5000 = Math.floor(remaining / 5000);
  result[5000] += extra5000;
  remaining -= extra5000 * 5000;

  const extra1000 = Math.floor(remaining / 1000);
  result[1000] += extra1000;

  return result;
}

export interface ExchangePreset {
  id: string;
  label: string;
  give: StickCounts;
  receive: StickCounts;
}

export const EXCHANGE_PRESETS: readonly ExchangePreset[] = [
  {
    id: '10k-to-2x5k',
    label: '1万×1 → 5千×2',
    give: { 10000: 1, 5000: 0, 1000: 0 },
    receive: { 10000: 0, 5000: 2, 1000: 0 },
  },
  {
    id: '10k-to-5k-5x1k',
    label: '1万×1 → 5千×1 + 1千×5',
    give: { 10000: 1, 5000: 0, 1000: 0 },
    receive: { 10000: 0, 5000: 1, 1000: 5 },
  },
  {
    id: '10k-to-10x1k',
    label: '1万×1 → 1千×10',
    give: { 10000: 1, 5000: 0, 1000: 0 },
    receive: { 10000: 0, 5000: 0, 1000: 10 },
  },
  {
    id: '5k-to-5x1k',
    label: '5千×1 → 1千×5',
    give: { 10000: 0, 5000: 1, 1000: 0 },
    receive: { 10000: 0, 5000: 0, 1000: 5 },
  },
  {
    id: '2x5k-to-10k',
    label: '5千×2 → 1万×1',
    give: { 10000: 0, 5000: 2, 1000: 0 },
    receive: { 10000: 1, 5000: 0, 1000: 0 },
  },
  {
    id: '5x1k-to-5k',
    label: '1千×5 → 5千×1',
    give: { 10000: 0, 5000: 0, 1000: 5 },
    receive: { 10000: 0, 5000: 1, 1000: 0 },
  },
  {
    id: '10x1k-to-10k',
    label: '1千×10 → 1万×1',
    give: { 10000: 0, 5000: 0, 1000: 10 },
    receive: { 10000: 1, 5000: 0, 1000: 0 },
  },
] as const;

export function canExchange(sticks: StickCounts, preset: ExchangePreset): boolean {
  return hasEnoughSticks(sticks, preset.give);
}

export function applyExchange(sticks: StickCounts, preset: ExchangePreset): StickCounts {
  if (!canExchange(sticks, preset)) {
    throw new Error('Cannot apply exchange: insufficient sticks');
  }
  return addSticks(subtractSticks(sticks, preset.give), preset.receive);
}

export function formatBundleSummary(bundle: StickCounts): string {
  const parts: string[] = [];
  const labelMap: Record<StickValue, string> = {
    10000: '1万',
    5000: '5千',
    1000: '1千',
  };
  for (const val of STICK_VALUES) {
    if (bundle[val] > 0) {
      parts.push(`${labelMap[val]}×${bundle[val]}`);
    }
  }
  return parts.join('・');
}

export function formatPoints(points: number): string {
  return points.toLocaleString('ja-JP');
}

export function formatSignedPt(pt: number): string {
  const rounded = Math.round(pt * 10) / 10;
  const formatted = Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
  return rounded > 0 ? `+${formatted}` : formatted;
}

export function getZoneLabel(
  zone: ZoneId,
  playerNames: [string, string, string]
): string {
  switch (zone) {
    case 'player:0':
      return `東・${playerNames[0]}`;
    case 'player:1':
      return `南・${playerNames[1]}`;
    case 'player:2':
      return `西・${playerNames[2]}`;
    case 'riichi':
      return 'リーチ供託';
    case 'shugi':
      return '役満祝儀';
  }
}
