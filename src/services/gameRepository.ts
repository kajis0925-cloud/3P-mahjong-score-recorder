import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { AppMode, GameState, SyncStatus } from '../types/game';
import { getFirestoreDb } from './firebaseClient';

const LOCAL_GAMES_KEY = 'sanma_games_v1';
const CHANNEL_NAME = 'sanma_score_sync_v1';

function readLocalGamesMap(): Record<string, GameState> {
  try {
    const raw = localStorage.getItem(LOCAL_GAMES_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, GameState>;
  } catch {
    return {};
  }
}

function writeLocalGamesMap(map: Record<string, GameState>): void {
  try {
    localStorage.setItem(LOCAL_GAMES_KEY, JSON.stringify(map));
  } catch (err) {
    console.warn('Failed to write localStorage:', err);
  }
}

function upsertLocalGame(game: GameState): void {
  const map = readLocalGamesMap();
  map[game.id] = game;
  writeLocalGamesMap(map);
}

function removeLocalGame(gameId: string): void {
  const map = readLocalGamesMap();
  delete map[gameId];
  writeLocalGamesMap(map);
}

function getSortedLocalGames(): GameState[] {
  return Object.values(readLocalGamesMap()).sort((a, b) => b.updatedAt - a.updatedAt);
}

function notifyBroadcast(type: 'upsert' | 'delete', gameId: string): void {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.postMessage({ type, gameId, ts: Date.now() });
    ch.close();
  } catch {
    // Ignore unsupported BroadcastChannel contexts
  }
}

function sanitizeForFirestore(game: GameState): GameState {
  // Ensure plain JSON-compatible object (no undefined fields)
  return JSON.parse(JSON.stringify(game)) as GameState;
}

export async function saveGameState(game: GameState): Promise<void> {
  upsertLocalGame(game);
  notifyBroadcast('upsert', game.id);

  const db = getFirestoreDb();
  if (!db) return;

  try {
    await setDoc(doc(db, 'games', game.id), sanitizeForFirestore(game));
  } catch (err) {
    console.warn('Firestore write deferred or failed:', err);
  }
}

export async function removeGameState(gameId: string): Promise<void> {
  removeLocalGame(gameId);
  notifyBroadcast('delete', gameId);

  const db = getFirestoreDb();
  if (!db) return;

  try {
    await deleteDoc(doc(db, 'games', gameId));
  } catch (err) {
    console.warn('Firestore delete failed:', err);
  }
}

export function subscribeGameById(
  gameId: string,
  callbacks: {
    onData: (game: GameState | null) => void;
    onStatus: (status: SyncStatus) => void;
    onError?: (message: string) => void;
  }
): () => void {
  const db = getFirestoreDb();

  if (!db) {
    const emitLocal = () => {
      const map = readLocalGamesMap();
      callbacks.onData(map[gameId] ?? null);
      callbacks.onStatus('local-synced');
    };
    emitLocal();

    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_GAMES_KEY) emitLocal();
    };
    window.addEventListener('storage', onStorage);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(CHANNEL_NAME);
      bc.onmessage = (ev) => {
        if (ev.data?.gameId === gameId) emitLocal();
      };
    }

    return () => {
      window.removeEventListener('storage', onStorage);
      bc?.close();
    };
  }

  callbacks.onStatus('firestore-connecting');

  // Seed with local cache if present so UI renders instantly
  const cachedLocal = readLocalGamesMap()[gameId];
  if (cachedLocal) {
    callbacks.onData(cachedLocal);
  }

  const unsub = onSnapshot(
    doc(db, 'games', gameId),
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.exists()) {
        const remoteGame = snap.data() as GameState;
        upsertLocalGame(remoteGame);
        callbacks.onData(remoteGame);
      } else if (!snap.metadata.fromCache) {
        callbacks.onData(null);
      }

      const offline = !navigator.onLine || snap.metadata.fromCache;
      callbacks.onStatus(offline ? 'firestore-offline' : 'firestore-synced');
    },
    (err) => {
      console.error('Firestore game subscription error:', err);
      callbacks.onStatus('error');
      callbacks.onError?.(err.message);
    }
  );

  const handleNetworkChange = () => {
    if (!navigator.onLine) {
      callbacks.onStatus('firestore-offline');
    }
  };
  window.addEventListener('offline', handleNetworkChange);

  return () => {
    unsub();
    window.removeEventListener('offline', handleNetworkChange);
  };
}

export function subscribeGameList(
  onData: (games: GameState[]) => void,
  onError?: (message: string) => void
): () => void {
  const db = getFirestoreDb();

  if (!db) {
    const emit = () => onData(getSortedLocalGames());
    emit();

    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_GAMES_KEY) emit();
    };
    window.addEventListener('storage', onStorage);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(CHANNEL_NAME);
      bc.onmessage = () => emit();
    }

    return () => {
      window.removeEventListener('storage', onStorage);
      bc?.close();
    };
  }

  // Emit local snapshot first for instant offline rendering
  onData(getSortedLocalGames());

  const q = query(collection(db, 'games'), orderBy('updatedAt', 'desc'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const remoteGames = snap.docs.map((d) => d.data() as GameState);
      const localMap = readLocalGamesMap();
      for (const g of remoteGames) {
        localMap[g.id] = g;
      }
      writeLocalGamesMap(localMap);
      onData(remoteGames);
    },
    (err) => {
      console.warn('Firestore list subscription fallback to local:', err);
      onData(getSortedLocalGames());
      onError?.(err.message);
    }
  );
}

export function buildRoomShareUrl(gameId: string, mode: AppMode): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', gameId);
  if (mode === 'viewer') {
    url.searchParams.set('mode', 'view');
  }
  return url.toString();
}

export function readInitialUrlParams(): {
  roomId: string | null;
  mode: AppMode;
} {
  const params = new URLSearchParams(window.location.search);
  const roomId = params.get('room')?.trim().toUpperCase() || null;
  const modeParam = params.get('mode');
  return {
    roomId,
    mode: modeParam === 'view' ? 'viewer' : 'recorder',
  };
}

export function updateUrlParams(roomId: string | null, mode: AppMode): void {
  const url = new URL(window.location.href);
  if (roomId) {
    url.searchParams.set('room', roomId);
    if (mode === 'viewer') {
      url.searchParams.set('mode', 'view');
    } else {
      url.searchParams.delete('mode');
    }
  } else {
    url.searchParams.delete('room');
    url.searchParams.delete('mode');
  }
  window.history.replaceState({}, '', url.toString());
}
