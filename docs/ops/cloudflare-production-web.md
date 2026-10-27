# apps/web Cloudflare 本番環境構築手順

## 目的

`apps/web` を Cloudflare Workers 上の本番環境として手動で構築し、D1 と Google OAuth を含めて運用可能にする。

## 対象

- アプリ: `apps/web`
- 実行基盤: Cloudflare Workers
- データベース: Cloudflare D1
- 認証: Google OAuth

## 現状の前提

`apps/web` は Cloudflare Workers 前提で実装されている。主な依存は以下。

- Worker エントリポイント: `apps/web/src/server-entry.ts`
- Cloudflare 設定: `apps/web/wrangler.toml`
- 環境変数参照: `apps/web/src/config.ts`
- 認証設定: `apps/web/src/server/auth/config.server.ts`
- D1 マイグレーション: `packages/platform/db/d1/src/migrations/`

本番化にあたって最低限必要なのは以下。

- Cloudflare Worker
- 本番用 D1 データベース
- 本番用 secret
- Google OAuth の本番設定
- 本番ドメインまたは `workers.dev` ドメイン

## 手動構築手順

### 1. Cloudflare で本番用 D1 を作成する

Cloudflare Dashboard で D1 を新規作成する。

推奨:

- DB 名: `kauka`

作成後、以下を控える。

- `database_name`
- `database_id`

その後、`apps/web/wrangler.toml` の `[[env.production.d1_databases]]` に反映する。

補足:

- Worker のコードは `binding = "DB"` を参照する
- Cloudflare 側で実際の DB を特定するのは `database_id`
- `database_name` は設定上必要なので、Cloudflare 上の DB 名と一致させておく

### 2. production 用 secret を登録する

`apps/web` で必要な secret は以下。

- `AUTH_SECRET`
- `AUTH_GOOGLE_ID`
- `AUTH_GOOGLE_SECRET`

`AUTH_SECRET` は 32 文字以上を推奨。

生成例:

```bash
openssl rand -base64 33
```

登録コマンド:

```bash
cd /workspace/apps/web
bunx wrangler secret put AUTH_SECRET --env production
bunx wrangler secret put AUTH_GOOGLE_ID --env production
bunx wrangler secret put AUTH_GOOGLE_SECRET --env production
```

プッシュ通知を使う場合は、VAPID 鍵も登録する（3つそろわない場合、通知機能は無効になる）。

```bash
cd /workspace
scripts/bin/generate-vapid-keys   # VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY を出力

cd /workspace/apps/web
bunx wrangler secret put VAPID_PUBLIC_KEY --env production
bunx wrangler secret put VAPID_PRIVATE_KEY --env production
bunx wrangler secret put VAPID_SUBJECT --env production   # mailto:<連絡先> または https://<公開URL>
```

- 鍵を作り直すと、各端末の購読は次にアプリを開いたときに新しい鍵で作り直される（それまでは通知が届かない）
- `VAPID_SUBJECT` は Push サービス（Apple など）が必須とする連絡先。`mailto:` か `https:` で始める

### 3. Google OAuth を本番用に設定する

Google Cloud Console で OAuth Client を開き、Authorized redirect URI に本番 URL を追加する。

独自ドメインを使う場合:

```txt
https://<your-domain>/api/auth/callback/google
```

`workers.dev` を使う場合:

```txt
https://<worker-name>.<subdomain>.workers.dev/api/auth/callback/google
```

注意:

- OAuth の callback URL は実際の公開 URL と完全一致させる
- ドメイン変更時は Google 側も更新する

### 4. 本番用 D1 にマイグレーションを適用する

本番 DB には migration を明示的に適用する。

```bash
cd /workspace/apps/web
bunx wrangler d1 migrations apply kauka --env production --remote
```

`packages/platform/db/d1/src/migrations/` 配下の migration が順に適用される。作成されるテーブルは以下。

- Auth.js: `accounts`, `sessions`, `users`, `verification_tokens`
- ユーザー・ルーム: `users_app`, `rooms`, `room_members`
- 買い物: `products`, `list_items`, `purchase_records`
- 通知: `push_subscriptions`

### 5. Worker を本番デプロイする

依存関係のセットアップ後、リポジトリルートからデプロイする。

```bash
cd /workspace
mise run setup
mise run deploy
```

`mise run deploy` は `apps/web` の deploy script を実行する。ローカル用コピー `apps/web/wrangler.local.toml` が残っていると、ビルドがそちらの設定（古い D1 の ID など）を使ってしまうため、その場合は `WRANGLER_CONFIG=./wrangler.toml` を付けて `apps/web` で `bun run deploy` を実行する。内部では `CLOUDFLARE_ENV=production bun run build && bunx wrangler deploy --env production` を使う。

リアルタイム同期用の Durable Object（`RoomHub`）は、`wrangler.toml` の `[[env.production.migrations]]` に従って初回デプロイ時に自動で作成される。

### 6. 公開 URL を割り当てる

以下のどちらかを使う。

- `workers.dev`
- 独自ドメイン

本番運用では独自ドメインを推奨する。Google OAuth の callback URL もこの公開 URL に合わせる。

## 事前確認

デプロイ前に最低限以下を実行する。

```bash
cd /workspace
mise run typecheck -- --filter web
mise run lint -- --filter web
```

必要ならローカル確認も行う。

```bash
cd /workspace
mise run dev -- --filter web
```

## 本番化チェックリスト

- `apps/web/wrangler.toml` の production に `APP_ENV = "production"` が入っている
- production の `database_id` が local と別になっている
- 本番用 D1 が作成済み
- D1 migration を本番 DB に適用済み
- `AUTH_SECRET` を登録済み
- `AUTH_GOOGLE_ID` を登録済み
- `AUTH_GOOGLE_SECRET` を登録済み
- Google OAuth の callback URL が本番 URL と一致している
- Worker が `workers.dev` または独自ドメインで公開されている

## トラブルシュート

### ログイン時に OAuth callback error になる

確認点:

- Google OAuth の redirect URI が公開 URL と一致しているか
- `AUTH_GOOGLE_ID` と `AUTH_GOOGLE_SECRET` が production に登録されているか

### 本番で DB 接続エラーになる

確認点:

- `wrangler.toml` の production `database_id` が正しいか
- `binding = "DB"` がコードと一致しているか
- migration を本番 DB に適用済みか

### 認証後に Unauthorized になる

確認点:

- `AUTH_SECRET` が production に設定されているか
- D1 に Auth.js 用テーブルが作成されているか
- callback 後に session が保存されているか

## 関連ファイル

- `apps/web/wrangler.toml`
- `apps/web/package.json`
- `apps/web/src/config.ts`
- `apps/web/src/server/auth/config.server.ts`
- `apps/web/src/server-entry.ts`
- `packages/platform/db/d1/src/migrations/0000_cynical_famine.sql`

## ユーザー（ルームのメンバー）の事前登録

kauka に新規登録画面は無い。ログインできるのは、管理者が事前登録したメールアドレス（Google アカウント）だけで、未登録のアカウントは Google ログイン後に拒否される。

夫婦のように同じルームで使う人は、同じルーム名を指定して1人ずつ登録する。ルームが無ければ作成される。コマンドは何度実行しても安全（再実行すると表示名が更新される）。

```bash
cd /workspace
scripts/bin/register-member --remote "うちの買い物" me@example.com 太郎
scripts/bin/register-member --remote "うちの買い物" partner@example.com 花子
```

- `--remote` は本番 D1（`--env production`）、`--local` はローカル D1 に登録する（省略時は `--local`）
- メールアドレスは Google アカウントのものを使う（大文字小文字は区別しない）
- 1人は1つのルームにだけ所属できる
- 初回ログイン時に Google アカウントの識別子（`sub`）が自動で紐づく

登録内容の確認:

```bash
cd /workspace/apps/web
bunx wrangler d1 execute DB --env production --remote --command \
  "SELECT r.name AS room, u.email, u.name FROM room_members m JOIN rooms r ON r.id = m.room_id JOIN users_app u ON u.id = m.user_id"
```

## スマホで使う

- **本番**: 公開 URL をスマホのブラウザで開き、事前登録した Google アカウントでログインする。ログイン状態は 180 日維持される。ホーム画面に追加すると、アプリのように起動できる
- **ローカル開発（同じネットワーク上のスマホから）**: `mise run dev` で起動すると `Network: http://<PCのIP>:3000/` が表示されるので、スマホで開く。認証バイパスで動作し、設定画面の「操作するユーザーを切り替える」で2人分の操作を試せる（Google の設定が無い場合のみ有効。本番では無効）
