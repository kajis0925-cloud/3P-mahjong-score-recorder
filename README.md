# 三人麻雀 リアルタイム点棒記録サービス

自動卓がない環境での3人麻雀において、物理点棒のやり取りをスマートフォン上でリアルタイムに記録・同期するためのWebアプリケーションです。

## 主な機能

- **対局管理:** 対局名・初期持ち点（デフォルト 35,000点）・ウマ・プレイヤー3名（東家・南家・西家固定）を設定して開始。進行中対局の再開や過去履歴の閲覧に対応。
- **物理点棒UI & ドラッグ＆ドロップ操作:**
  - 白棒に赤ピップの点棒デザイン（10,000点・5,000点・1,000点）。
  - 初期配分は全員統一の `1万×2・5千×2・1千×5`（35,000点）。
  - 単体ドラッグ移動に加え、複数枚の点棒をタップ選択してまとめてドラッグ移動が可能。
- **リーチ供託・役満祝儀・両替・Undo:**
  - 中央の「リーチ供託」「役満祝儀」エリアへのドロップ、および「ドラッグで全回収」に対応。
  - 各プレイヤーの「両替」モーダル（総点数を変えずに点棒の内訳を変更）。
  - 「1手戻す（Undo）」および「履歴ログ」表示。
- **記録者 / 観戦（読み取り専用）モード:**
  - 観戦用URL（`?room=XXXXXX&mode=view`）を共有することで、参加者端末からの誤操作を防止。
- **終局精算:**
  - 40,000点返し・オカ（+15pt）・ウマ設定・飛び賞や祝儀の手動調整（±5 / ±10pt）に対応。
- **オフラインキャッシュ & リアルタイム同期:**
  - Firebase Firestore のオフライン永続キャッシュを利用し、複数端末間で即時同期。
  - Firebase 未設定時は同一ブラウザ内同期（`localStorage` + `BroadcastChannel`）のローカルモードでそのまま動作します。

## ローカル開発

```bash
npm install
npm run dev
```

テスト・ビルド:

```bash
npm test
npm run build
```

## Firebase Firestore 設定手順

複数台のスマートフォン間でリアルタイム同期する場合は、Firebase プロジェクト（無料 Spark プラン）を作成してください。

1. Firebase Console で Web アプリを追加し、`firebaseConfig` を取得。
2. Firestore Database を作成し、以下のセキュリティルール（または用途に合わせたルール）を設定：

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /games/{gameId} {
      allow read, write: if true;
    }
  }
}
```

3. 以下のいずれかの方法で設定を反映：
   - **アプリ内設定:** 画面右上の「同期設定」または対局中の「共有・設定」から `firebaseConfig` JSON を貼り付けて保存。
   - **ビルド時環境変数:** `.env.example` を参考に `.env` または GitHub Actions Variables (`VITE_FIREBASE_*`) を設定。

## GitHub Pages デプロイ

`.github/workflows/deploy.yml` が含まれています。GitHub リポジトリの **Settings → Pages → Source** を **GitHub Actions** に設定すると、`main` ブランチへのプッシュで自動デプロイされます。
