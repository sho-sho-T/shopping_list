# kauka

家族やパートナーと共有できる、シンプルな買い物リストの Web アプリ。

買うものと買ったものを **チェックの ON/OFF だけで行き来させる** のが特徴。一度追加した商品はリストに残り続け、買ったらチェック、また必要になったらチェックを外すだけで「買うもの」に戻る。

スマートフォンでの利用を前提にしており、PWA としてホーム画面に追加できる。

## 主な機能

- **買い物リスト** — 商品名を入力して追加。数量・カテゴリー（食品 / 日用品 / その他 / 未分類）は必要なときだけ指定する
- **チェックで行き来** — チェックすると「買ったもの」へ、外すと「買うもの」へ戻る。購入履歴はチェック時に記録する
- **入力候補** — 入力中にリスト内の同じ名前の商品を候補表示し、重複登録を防ぐ
- **削除と元に戻す** — ⋯ メニューから削除し、数秒間は「元に戻す」で復元できる
- **ルームで共有** — 同じルームのメンバーとリストを共有し、相手の操作がリアルタイムに反映される
- **プッシュ通知** — ルームのメンバーが商品を追加したら Web Push で通知する（任意）
- **Google ログイン** — 管理者が事前登録したメールアドレスのみログインできる

詳しい仕様は [docs/SPECIFICATION.md](docs/SPECIFICATION.md)、設計は [docs/DESIGN.md](docs/DESIGN.md) を参照。

## 技術スタック

| カテゴリ              | 技術                                                      |
| --------------------- | --------------------------------------------------------- |
| フレームワーク        | TanStack Start, TanStack Router, TanStack Query, React 19 |
| ランタイム            | Cloudflare Workers                                        |
| データベース          | Cloudflare D1 (SQLite), Drizzle ORM                       |
| リアルタイム同期      | Durable Objects（WebSocket Hibernation API）              |
| 認証                  | Auth.js（Google プロバイダー + D1 Adapter）               |
| 通知                  | Web Push（VAPID）                                         |
| パッケージマネージャ  | Bun                                                       |
| ビルド                | Vite, Turborepo                                           |
| タスクランナー        | mise                                                      |
| 言語                  | TypeScript                                                |
| テスト                | Vitest, Playwright                                        |
| リント / フォーマット | OxLint / OxFmt                                            |
| スタイリング          | Panda CSS, Ark UI                                         |

## アーキテクチャ

DDD（ドメイン駆動設計）に基づくモノレポ構成で、bounded context ごとに CQRS（write / read）とレイヤーを分けている。詳細は [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) を参照。

```
apps/
└── web/                    # TanStack Start / Cloudflare Workers

packages/
├── contracts/              # bounded context の契約 API
│   ├── shared-kernel/
│   ├── shopping/           # 買い物リスト・購入履歴
│   ├── room/               # ルーム・メンバー
│   ├── user/               # ユーザー
│   └── notification/       # プッシュ通知の購読
├── modules/                # bounded context の内部実装 (write/read × application/model/infra)
├── platform/db/d1/         # D1 スキーマ・マイグレーション・シード
├── lib/                    # ドメイン知識のない共通処理（ロガー、DI コンテナ）
└── config/                 # 共有設定（OxLint, TypeScript）
```

## ローカルで動かす

前提: [mise](https://mise.jdx.dev/) がインストールされていること。DevContainer（`.devcontainer/`）も使える。

```bash
mise install          # bun / wrangler などのツールを入れる
bun install           # 依存関係をインストール
mise run db:migrate   # ローカル D1 にマイグレーションを適用
mise run db:seed      # サンプルのルームとユーザーを投入
mise run dev          # 開発サーバーを起動
```

ローカル開発では Google ログインを使わず、シードで登録した `local@example.com` としてログインした状態になる。シードには同じルームのメンバーとして `partner@example.com` も登録されている。

### 環境変数

`.env.example` を `.env` に、`apps/web/.dev.vars.example` を `apps/web/.dev.vars` にコピーして値を設定する。

```bash
cp .env.example .env
cp apps/web/.dev.vars.example apps/web/.dev.vars
```

| 変数                                                       | 用途                                                       |
| ---------------------------------------------------------- | ---------------------------------------------------------- |
| `AUTH_SECRET`                                              | Auth.js のシークレット（`openssl rand -base64 33` で生成） |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`                    | Google OAuth クライアント                                  |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | プッシュ通知（任意）                                       |

### プッシュ通知（任意）

VAPID 鍵を生成し、`apps/web/.dev.vars` に設定する（`VAPID_SUBJECT` は `mailto:you@example.com` の形式）。未設定なら設定画面に通知の項目が出ず、通知も送らない。秘密鍵はコミットしないこと。

```bash
scripts/bin/generate-vapid-keys
```

Service Worker は本番ビルドでのみ登録するため、通知の動作確認は `mise run preview` で行う。

## 本番環境へのデプロイ

Cloudflare Workers / D1 / Google OAuth の構築手順は [docs/ops/cloudflare-production-web.md](docs/ops/cloudflare-production-web.md) を参照。

一般向けの登録画面はないため、利用者は管理者がスクリプトで事前登録する。ルームがなければ作成し、ユーザーをそのルームに追加する。

```bash
scripts/bin/register-member --remote "うちの買い物" me@example.com 太郎
scripts/bin/register-member --remote "うちの買い物" partner@example.com 花子
```

## コマンド一覧

| コマンド                    | 説明                                 |
| --------------------------- | ------------------------------------ |
| `mise run dev`              | 開発サーバーを起動                   |
| `mise run preview`          | 本番ビルドをプレビュー               |
| `mise run deploy`           | Cloudflare の本番環境にデプロイ      |
| `mise run test:unit`        | ユニットテストを実行                 |
| `mise run test:integration` | 結合テストを実行                     |
| `mise run test:e2e`         | Playwright で E2E テストを実行       |
| `mise run lint`             | リントを実行                         |
| `mise run typecheck`        | tsgo で型チェックを実行              |
| `mise run format`           | コードをフォーマット                 |
| `mise run format:check`     | フォーマットをチェック               |
| `mise run db:generate`      | Drizzle マイグレーションを生成       |
| `mise run db:migrate`       | ローカル D1 にマイグレーションを適用 |
| `mise run db:seed`          | ローカル D1 にシードデータを投入     |

特定のパッケージに絞って実行する場合は `--filter` を使う。

```bash
mise run test:unit -- --filter @modules/shopping-write-model
```

## ライセンス

MIT
