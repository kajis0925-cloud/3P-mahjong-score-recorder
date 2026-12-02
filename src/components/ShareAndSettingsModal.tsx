import React, { useState } from 'react';
import { Check, Copy, Database, Eye, Pencil, Share2, Trash2, X } from 'lucide-react';
import { AppMode, FirebaseConfigData } from '../types/game';
import {
  clearCustomFirebaseConfig,
  getActiveFirebaseConfig,
  saveCustomFirebaseConfig,
} from '../services/firebaseClient';
import { buildRoomShareUrl } from '../services/gameRepository';

interface ShareAndSettingsModalProps {
  roomId: string | null;
  mode: AppMode;
  onChangeMode: (mode: AppMode) => void;
  onFirebaseConfigChanged: () => void;
  onClose: () => void;
}

export const ShareAndSettingsModal: React.FC<ShareAndSettingsModalProps> = ({
  roomId,
  mode,
  onChangeMode,
  onFirebaseConfigChanged,
  onClose,
}) => {
  const { config, source } = getActiveFirebaseConfig();

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [rawJson, setRawJson] = useState<string>(
    config ? JSON.stringify(config, null, 2) : ''
  );
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const handleSaveFirebase = () => {
    setError(null);
    setSavedNotice(null);

    const trimmed = rawJson.trim();
    if (!trimmed) {
      setError('Firebase設定JSONを入力してください');
      return;
    }

    try {
      // Allow pasting JS object literal from Firebase console (apiKey: "...") or strict JSON
      let normalized = trimmed
        .replace(/^(const|let|var)\s+\w+\s*=\s*/i, '')
        .replace(/;\s*$/, '');
      if (!normalized.includes('"apiKey"') && normalized.includes('apiKey:')) {
        normalized = normalized.replace(/(\w+)\s*:/g, '"$1":').replace(/'/g, '"');
      }
      const parsed = JSON.parse(normalized) as Partial<FirebaseConfigData>;

      if (!parsed.apiKey || !parsed.projectId || !parsed.appId) {
        setError('apiKey / projectId / appId は必須です');
        return;
      }

      saveCustomFirebaseConfig({
        apiKey: parsed.apiKey,
        authDomain: parsed.authDomain || `${parsed.projectId}.firebaseapp.com`,
        projectId: parsed.projectId,
        storageBucket: parsed.storageBucket || '',
        messagingSenderId: parsed.messagingSenderId || '',
        appId: parsed.appId,
      });

      setSavedNotice('Firebase設定を保存しました。同期を再接続しました。');
      onFirebaseConfigChanged();
    } catch {
      setError('JSONの形式が正しくありません。Firebaseコンソールの firebaseConfig を貼り付けてください。');
    }
  };

  const handleClearFirebase = () => {
    clearCustomFirebaseConfig();
    setRawJson('');
    setSavedNotice('カスタム設定を削除しました（ローカルモード／環境変数に戻ります）。');
    onFirebaseConfigChanged();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-emerald-700/60 bg-[#0b2a21] p-4 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-emerald-300" />
            <h2 className="text-base font-bold text-white">共有・同期設定</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-emerald-200/70 hover:bg-emerald-800/50 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode & Room sharing */}
        {roomId && (
          <div className="space-y-3 rounded-xl border border-emerald-700/50 bg-black/25 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-emerald-200/80">この端末の操作権限</span>
              <div className="inline-flex rounded-lg border border-emerald-700 bg-[#082019] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => onChangeMode('recorder')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
                    mode === 'recorder'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-emerald-200/75 hover:text-white'
                  }`}
                >
                  <Pencil className="w-3 h-3" />
                  記録者
                </button>
                <button
                  type="button"
                  onClick={() => onChangeMode('viewer')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
                    mode === 'viewer'
                      ? 'bg-sky-400 text-slate-950'
                      : 'text-emerald-200/75 hover:text-white'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  観戦専用
                </button>
              </div>
            </div>

            <div className="text-xs space-y-2">
              <div className="flex items-center justify-between rounded-lg bg-[#082019] px-3 py-2">
                <div>
                  <div className="text-[11px] text-emerald-200/60">ルームID</div>
                  <div className="font-mono text-base font-bold tracking-widest text-amber-300">
                    {roomId}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyText('id', roomId)}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-600/50 px-2.5 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-800/50"
                >
                  {copiedKey === 'id' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'id' ? 'コピー済' : 'IDコピー'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => copyText('viewer-url', buildRoomShareUrl(roomId, 'viewer'))}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-950/40 px-2.5 py-2 font-semibold text-sky-200 hover:bg-sky-900/50"
                >
                  {copiedKey === 'viewer-url' ? <Check className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'viewer-url' ? 'コピー済' : '観戦用URLコピー'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => copyText('rec-url', buildRoomShareUrl(roomId, 'recorder'))}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-2.5 py-2 font-semibold text-emerald-200 hover:bg-emerald-900/50"
                >
                  {copiedKey === 'rec-url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'rec-url' ? 'コピー済' : '記録者URLコピー'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Firebase Configuration */}
        <div className="space-y-2.5 rounded-xl border border-emerald-700/50 bg-black/25 p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
              <Database className="w-4 h-4 text-amber-300" />
              <span>Firebase Firestore リアルタイム同期</span>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                source === 'none'
                  ? 'bg-slate-700 text-slate-200'
                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              }`}
            >
              {source === 'custom'
                ? '端末設定で有効'
                : source === 'env'
                  ? '環境変数で有効'
                  : 'ローカルモード'}
            </span>
          </div>

          <p className="text-[11px] leading-relaxed text-emerald-200/75">
            別端末（スマホ複数台）でリアルタイム同期するには、Firebase コンソールの{' '}
            <code className="text-amber-200">firebaseConfig</code> JSONを貼り付けてください。未設定時は同一ブラウザ内のローカル同期モードで動作します。
          </p>

          <textarea
            rows={5}
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            placeholder={`{\n  "apiKey": "...",\n  "authDomain": "your-app.firebaseapp.com",\n  "projectId": "your-app",\n  "appId": "1:...:web:..."\n}`}
            className="w-full rounded-xl border border-emerald-700/70 bg-[#071a14] p-2.5 font-mono text-[11px] text-slate-100 placeholder:text-emerald-200/30 focus:border-amber-400 focus:outline-none"
          />

          {error && <p className="text-xs text-rose-400">{error}</p>}
          {savedNotice && <p className="text-xs text-emerald-300">{savedNotice}</p>}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveFirebase}
              className="flex-1 rounded-xl bg-emerald-500 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 transition"
            >
              Firebase設定を保存
            </button>
            {source === 'custom' && (
              <button
                type="button"
                onClick={handleClearFirebase}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900/50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                削除
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
