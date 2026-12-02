import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Firestore,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { FirebaseConfigData } from '../types/game';

const CUSTOM_CONFIG_KEY = 'sanma_firebase_config_v1';

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;
let cachedSignature: string | null = null;

function readEnvFirebaseConfig(): FirebaseConfigData | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim();
  const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim();

  if (!apiKey || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
    appId,
  };
}

export function readCustomFirebaseConfig(): FirebaseConfigData | null {
  try {
    const raw = localStorage.getItem(CUSTOM_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirebaseConfigData>;
    if (!parsed.apiKey || !parsed.projectId || !parsed.appId) return null;
    return {
      apiKey: parsed.apiKey.trim(),
      authDomain: (parsed.authDomain || `${parsed.projectId}.firebaseapp.com`).trim(),
      projectId: parsed.projectId.trim(),
      storageBucket: parsed.storageBucket?.trim() || '',
      messagingSenderId: parsed.messagingSenderId?.trim() || '',
      appId: parsed.appId.trim(),
    };
  } catch {
    return null;
  }
}

export function saveCustomFirebaseConfig(config: FirebaseConfigData): void {
  localStorage.setItem(CUSTOM_CONFIG_KEY, JSON.stringify(config));
  cachedApp = null;
  cachedDb = null;
  cachedSignature = null;
}

export function clearCustomFirebaseConfig(): void {
  localStorage.removeItem(CUSTOM_CONFIG_KEY);
  cachedApp = null;
  cachedDb = null;
  cachedSignature = null;
}

export function getActiveFirebaseConfig(): {
  config: FirebaseConfigData | null;
  source: 'env' | 'custom' | 'none';
} {
  const custom = readCustomFirebaseConfig();
  if (custom) return { config: custom, source: 'custom' };
  const env = readEnvFirebaseConfig();
  if (env) return { config: env, source: 'env' };
  return { config: null, source: 'none' };
}

export function isFirebaseConfigured(): boolean {
  return getActiveFirebaseConfig().config !== null;
}

export function getFirestoreDb(): Firestore | null {
  const { config } = getActiveFirebaseConfig();
  if (!config) return null;

  const signature = JSON.stringify(config);
  if (cachedDb && cachedSignature === signature) {
    return cachedDb;
  }

  try {
    const appName = `sanma-${config.projectId}`;
    const existing = getApps().find((a) => a.name === appName);
    cachedApp = existing ?? initializeApp(config, appName);

    try {
      cachedDb = initializeFirestore(cachedApp, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      cachedDb = getFirestore(cachedApp);
    }

    cachedSignature = signature;
    return cachedDb;
  } catch (err) {
    console.error('Failed to initialize Firebase:', err);
    return null;
  }
}
