# TanStack Start + Cloudflare Workers Template

TanStack Start / Cloudflare Workers / D1 を使ったフルスタックWebアプリケーションのテンプレートリポジトリ。

DDD（ドメイン駆動設計）に基づくモノレポ構成で、bounded context の分離・レイヤードアーキテクチャを採用している。

## 技術スタック

| カテゴリ | 技術 |
| --- | --- |
| フレームワーク | TanStack Start, React 19 |
| ランタイム | Cloudflare Workers |
| データベース | Cloudflare D1 (SQLite), Drizzle ORM |
| 認証 | Auth.js (D1 Adapter) |
| パッケージマネージャ | Bun |
| ビルド | Vite, Turborepo |
| タスクランナー | mise |
| 言語 | TypeScript |
| テスト | Vitest, Playwright |
| リント | OxLint |
| フォーマット | OxFmt |
| スタイリング | Panda CSS, Ark UI |

## テンプレートからリポジトリを作成する

### 1. GitHub上でリポジトリを作成

1. このリポジトリのページで **"Use this template"** → **"Create a new repository"** をクリック
2. リポジトリ名・公開設定を入力して作成

または、CLIで作成:

```bash
gh repo create my-app --template hisamekms/tanstack-start-cloudflare-workers-template --private --clone
cd my-app
```

### 2. プロジェクト名をリネーム

以下のファイルに含まれるテンプレート名を、自分のプロジェクト名に置換する。

| ファイル | 変更箇所 |
| --- | --- |
| `package.json` | `name` フィールド |
| `.devcontainer/devcontainer.json` | `name` フィールド |
| `apps/web/wrangler.toml` | `name`、`d1_databases.database_name`、`env.production.name`、`env.production.d1_databases.database_name` |

### 3. Cloudflare D1 データベースを作成

```bash
# D1データベースを作成
npx wrangler d1 create my-app-db

# 出力された database_id を wrangler.toml に設定
```

`apps/web/wrangler.toml` の `database_id` と `preview_database_id` を、作成したデータベースのIDに置き換える。

### 4. 認証の設定

`.env.example` をコピーして `.env` を作成し、認証に必要なシークレットを設定する。

```bash
cp .env.example .env
```

Auth.js で使う `AUTH_SECRET` を生成:

```bash
npx auth secret
```

認証プロバイダの設定は `apps/web/src/server/auth/` を参照。

#### プッシュ通知（任意）

通知を使う場合は VAPID 鍵を生成し、`apps/web/.dev.vars` に `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT`（例: `mailto:you@example.com`）を設定する。未設定なら設定画面に通知の項目が出ず、通知も送らない。秘密鍵はコミットしないこと。本番の設定は [docs/ops/cloudflare-production-web.md](docs/ops/cloudflare-production-web.md) を参照。

```bash
scripts/bin/generate-vapid-keys
```

Service Worker は本番ビルドでのみ登録するため、通知の動作確認は `mise run preview` で行う。

### 5. 開発環境のセットアップ

#### DevContainer（推奨）

VS Code の DevContainer を使う場合、リポジトリを開くと自動的に環境が構築される。

#### ローカル

前提: [mise](https://mise.jdx.dev/) がインストールされていること。

```bash
mise run setup
```

### 6. 開発サーバーの起動

```bash
mise run dev
```

### 7. 不要なサンプルコードの削除

テンプレートに含まれる `todo` / `user` bounded context はサンプル実装。必要に応じて削除・置き換える。

削除対象:

- `packages/contracts/todo/`
- `packages/contracts/user/`
- `packages/modules/todo/`
- `packages/modules/user/`
- `apps/web/src/server/features/todo/`
- `apps/web/src/public/features/todo/`
- `apps/web/src/routes/` 配下の todo 関連ルート
- `packages/platform/db/d1/src/schema.ts` の todo / user 関連テーブル
- `docs/knowledge/` 配下のレビュードキュメント

## コマンド一覧

| コマンド | 説明 |
| --- | --- |
| `mise run setup` | 依存関係をインストール |
| `mise run dev` | 開発サーバーを起動 |
| `mise run test:unit` | ユニットテストを実行 |
| `mise run test:e2e` | E2Eテストを実行 |
| `mise run lint` | リントを実行 |
| `mise run typecheck` | 型チェックを実行 |
| `mise run format` | コードフォーマットを実行 |
| `mise run format:check` | フォーマットチェックを実行 |
| `mise run db:generate` | Drizzle マイグレーションを生成 |
| `mise run db:migrate` | ローカルD1にマイグレーションを適用 |
| `mise run db:seed` | ローカルD1にシードデータを投入 |
| `mise run deploy` | Cloudflare にデプロイ |

特定のパッケージに絞って実行する場合は `--filter` を使う:

```bash
mise run test:unit -- --filter @modules/todo-write-model
```

## アーキテクチャ

詳細は [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) を参照。

```
apps/
└── web/                          # TanStack Start / Cloudflare Workers

packages/
├── contracts/                    # bounded context の契約API
│   ├── shared-kernel/            # 共通の型
│   └── <bc>/                     # 各BCの契約 (public / server)
├── modules/                      # bounded context の内部実装
│   ├── shared-kernel/            # 共通実装
│   └── <bc>/                     # 各BC (write/read × application/model/infra)
├── platform/                     # インフラ固有の実装
│   └── db/d1/                    # Cloudflare D1
├── lib/                          # ドメイン知識のない共通処理
│   ├── public-logger/            # ロガー
│   └── server/di/                # DIコンテナ
└── config/                       # 共有設定
    ├── oxlint/                   # OxLint設定
    └── ts/                       # TypeScript設定
```

## ライセンス

MIT
