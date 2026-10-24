# kauka — 設計書

本書は [機能仕様書](./SPECIFICATION.md)（以下「仕様書」）を実装に落とし込むための設計書である。
パッケージ構成・依存ルールは [ARCHITECTURE.md](./ARCHITECTURE.md) に従う。

- 仕様書の節番号は `仕様§4.3` のように参照する
- 【確定：仕様§12-n】と付いた項目は、仕様書の未確定事項について本設計で決定した内容（2026-10-23 確定）
- 【提案】と付いた項目は、仕様書に記載のない実装上の判断。実装済みの内容は「実装メモ」に反映している

---

## 1. 設計方針

| 方針                        | 内容                                                                                                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 既存構成を踏襲              | TanStack Start + Cloudflare Workers + D1 + Auth.js、DDD/CQRS のモノレポ構成をそのまま使う                                             |
| ルームが認可の単位          | すべての業務データは `room_id` を持ち、サーバー側で「ログインユーザーの所属ルーム」に絞り込む。クライアントから roomId を受け取らない |
| 整合性は DB 制約で担保      | 重複チェック・重複登録の防止は、アプリ側チェックに加え D1 の UNIQUE 制約・条件付き UPDATE で保証する（仕様§9 同時操作）               |
| 予測は都度計算              | 購入予測は保存せず、購入履歴・商品設定から読み取り時に計算する。データ量（2人・数百商品程度）なら十分高速                             |
| 同期は「変更通知 + 再取得」 | リアルタイム同期は Durable Objects の WebSocket で「ルームのデータが変わった」ことだけを通知し、クライアントは再取得する              |
| 体感速度                    | チェック操作などは TanStack Query の楽観的更新で即時に反映し、失敗時にロールバックする                                                |

---

## 2. システム構成

```text
┌──────────── スマートフォン（ブラウザ） ────────────┐
│ TanStack Router / React 19 / TanStack Query / Panda │
│        │ server functions (HTTP)     │ WebSocket     │
└────────┼─────────────────────────────┼───────────────┘
         v                             v
┌──────────────── Cloudflare Workers (apps/web) ───────────────┐
│ Auth.js (Google) ─ session                                   │
│ server functions ─ command bus / query bus (modules/*)       │
│        │ 変更後に通知                    │ /api/rooms/ws        │
│        v                                 v                    │
│   ┌──────────┐                   ┌──────────────────────┐    │
│   │    D1    │                   │ Durable Object       │    │
│   │ (SQLite) │                   │ RoomHub (ルームごと) │    │
│   └──────────┘                   └──────────────────────┘    │
└──────────────────────────────────────────────────────────────┘
```

- **D1**：すべての永続データ
- **Durable Object `RoomHub`**：ルームごとに1インスタンス（`idFromName(roomId)`）。接続中の WebSocket を保持し、変更通知をブロードキャストするだけでデータは持たない。WebSocket Hibernation API を使い、待機中の課金を抑える
- wrangler.toml に `durable_objects` バインディング（`ROOM_HUB`）と migration（`new_sqlite_classes`。Workers Free プランでも使える SQLite バックエンド。ストレージ自体は使わない）を追加する

---

## 3. 認証・ユーザー・ルーム

### 3.1 認証

既存の Auth.js（Google プロバイダー + D1 Adapter）を使う。

- **事前登録制**（仕様§2 ユーザー登録）：`signIn` コールバックで、Google アカウントのメールアドレスが事前登録済み（`room_members` に所属がある `users_app`）か確認し、未登録なら `false` を返してログインを拒否する
  - `EnsureUser` は「事前登録済みユーザーに `sub` を紐づける」処理に変更した（ユーザーの自動作成はしない）
  - セッションからユーザー・ルームを解決するキーは**メールアドレス**（Auth.js の `users.id` と `users_app.id` は別物のため）。メールアドレスは小文字で保存・比較する
- **ログイン維持**：DB セッションの `maxAge` を 180 日、`updateAge` を 1 日にする（アクセスがあれば延長され続ける）【提案】
- **ログアウト**：設定画面から Auth.js の signout を呼び、`/login` へ遷移する

### 3.2 管理者による事前登録

一般向け登録画面は作らない（仕様§11）。管理者は D1 に対して SQL を実行して登録する。

```sh
scripts/bin/register-member --remote "うちの買い物" me@example.com 太郎
```

- `scripts/bin/register-member [--local|--remote] <room-name> <email> [display-name]` で、ルームが無ければ作成 → `users_app`（`sub` は未設定）作成 → `room_members` 追加 を一括で行う（冪等）。使い方は [ops ドキュメント](./ops/cloudflare-production-web.md) を参照
- `users_app.sub` を nullable にし、初回ログイン時に `sub` を埋める。表示名用に `users_app.name` を追加した

### 3.3 ルーム解決と認可

- MVP ではユーザーは**ちょうど1つ**のルームに所属する（`room_members.user_id` に UNIQUE）
- リクエストごとに `userId → roomId` を解決し、`ProtectedContext` に `roomId` を追加する

```ts
export type ProtectedContext = {
  readonly kind: "protected";
  readonly userId: string;
  readonly roomId: string;
};
```

- すべての repository / read model store のメソッドは `roomId` を必須引数に取り、SQL の WHERE 句に必ず含める（他ルームのデータへのアクセス防止、仕様§9）
- ID 指定の操作（例: `CheckItem(itemId)`）も `WHERE id = ? AND room_id = ?` で取得し、見つからなければ `NotFound` を返す（存在の有無を他ルームに漏らさない）

---

## 4. ドメインモデル

### 4.1 Bounded Context

| BC         | 責務                                                 | 備考                                     |
| ---------- | ---------------------------------------------------- | ---------------------------------------- |
| `user`     | ユーザー（既存）                                     | 事前登録制への変更のみ                   |
| `room`     | ルーム、ルームメンバー、ユーザー → ルームの解決      | 新規。MVP では read 側（解決・表示）のみ |
| `shopping` | 買い物リスト、いつもの商品、購入履歴、購入予測、延期 | 新規。アプリの中心                       |
| `todo`     | テンプレートのサンプル                               | shopping 実装後に削除する                |

`shopping` 内の集約は密に連動する（チェック = リスト項目更新 + 購入履歴作成 + 延期解除）ため、1つの BC にまとめる。

### 4.2 用語

| 用語           | 英語名（コード） | 説明                                                              |
| -------------- | ---------------- | ----------------------------------------------------------------- |
| リスト項目     | `ListItem`       | 買い物リスト上の1行。一度きり/いつもの商品のどちらも              |
| いつもの商品   | `Product`        | 商品管理に保存された、繰り返し購入する商品                        |
| 一度きりの商品 | —                | `productId` を持たない `ListItem`。独立したエンティティは持たない |
| 購入履歴       | `PurchaseRecord` | チェック時に作成される記録                                        |
| 購入周期       | `cycleDays`      | 日数。自動推定（平均間隔）または手動設定                          |
| 延期           | `snoozedUntil`   | 「まだ必要ない」で設定される、予測非表示の期限                    |

### 4.3 カテゴリー

固定の列挙型（仕様§6）。表示順もこの順。

| 値              | 表示名 |
| --------------- | ------ |
| `food`          | 食品   |
| `daily`         | 日用品 |
| `other`         | その他 |
| `uncategorized` | 未分類 |

`@contracts/shopping-public` に `CategorySchema = z.enum([...])` として定義し、client/server で共有する。

### 4.4 集約

#### ListItem（リスト項目）

| 属性        | 型                       | 説明                                             |
| ----------- | ------------------------ | ------------------------------------------------ |
| `id`        | string (UUID)            |                                                  |
| `roomId`    | string                   |                                                  |
| `productId` | string \| null           | いつもの商品なら商品ID、一度きりなら null        |
| `name`      | string                   | 表示名。いつもの商品の場合も追加時点の名前を保持 |
| `nameKey`   | string                   | 重複判定用の正規化名（§4.5）                     |
| `quantity`  | int (1..99)              | 初期値 1                                         |
| `category`  | Category                 | 初期値 `uncategorized`                           |
| `status`    | `unchecked` \| `checked` |                                                  |
| `checkedAt` | string \| null           | ISO8601 (UTC)                                    |
| `checkedBy` | string \| null           | userId                                           |
| `createdAt` | string                   |                                                  |
| `createdBy` | string                   | userId                                           |
| `version`   | int                      | 楽観ロック                                       |

不変条件・振る舞い：

- `check()`：`unchecked` のときのみ遷移。`checked` なら**何もしない（冪等）**
- `uncheck()`：`checked` のときのみ遷移。`unchecked` なら何もしない
- `remove()`：`unchecked` のときのみ可能（仕様§4.6）。`checked` の削除は「チェック済みクリア」で行う
- `changeQuantity()` / `changeCategory()`：状態に関わらず可能
- いつもの商品に紐づく項目のカテゴリーを変更した場合、商品側のカテゴリーも更新する【提案】（「次回追加時はカテゴリーを引き継ぐ」ため、最後に使ったカテゴリーを保存する）

#### Product（いつもの商品）

| 属性                                  | 型                   | 説明                     |
| ------------------------------------- | -------------------- | ------------------------ |
| `id`                                  | string (UUID)        |                          |
| `roomId`                              | string               |                          |
| `name`                                | string               |                          |
| `nameKey`                             | string               | 正規化名。ルーム内で一意 |
| `category`                            | Category             |                          |
| `cycleMode`                           | `auto` \| `manual`   | 初期値 `auto`            |
| `manualCycleDays`                     | int \| null (1..365) | `manual` のとき必須      |
| `hidden`                              | boolean              | 非表示（仕様§5.4）       |
| `snoozedUntil`                        | string \| null       | 延期期限（ISO8601 UTC）  |
| `createdAt` / `updatedAt` / `version` |                      |                          |

- 非表示は論理削除。購入履歴との関連を保つため物理削除はしない
- 非表示の商品と同名の商品を「いつもの商品として保存」した場合は、新規作成せず**再表示**する【提案】（`nameKey` 一意制約との整合）
- 延期状態は商品単位で1つしかないため、別テーブルにせず Product の属性とする

#### PurchaseRecord（購入履歴）

| 属性          | 型             | 説明                                         |
| ------------- | -------------- | -------------------------------------------- |
| `id`          | string (UUID)  |                                              |
| `roomId`      | string         |                                              |
| `listItemId`  | string         | 対応するリスト項目。クリア後は参照先が消える |
| `productId`   | string \| null | いつもの商品なら商品ID（予測で使用）         |
| `productName` | string         | 購入時点の商品名（スナップショット）         |
| `quantity`    | int            |                                              |
| `purchasedAt` | string         | チェック日時（ISO8601 UTC）                  |
| `purchasedBy` | string         | userId                                       |
| `cancelledAt` | string \| null | チェック解除で取り消された日時               |

- 取り消しは論理削除（`cancelledAt` を設定）。予測・履歴表示では `cancelledAt IS NULL` のみを対象にする
- 「有効な購入履歴」はリスト項目1つにつき高々1件（§6.1 の部分 UNIQUE 制約で保証）

### 4.5 商品名の正規化（nameKey）

重複判定・候補検索に使う。

1. Unicode NFKC 正規化（全角英数 → 半角、半角カナ → 全角）
2. 前後の空白を除去し、連続する空白を1つにする
3. 英字を小文字化

ひらがな/カタカナの同一視はしない（「たまご」と「タマゴ」は別商品）【提案】。商品名は 1〜50 文字。

---

## 5. ユースケース（コマンド / クエリ）

### 5.1 コマンド（`ShoppingCommandType`）

| コマンド            | 入力                                               | 処理概要                                                                               | 仕様       |
| ------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------- |
| `AddItem`           | `name`, `quantity?`, `category?`, `saveAsProduct?` | §5.3 参照                                                                              | §4.1       |
| `AddProductToList`  | `productId`                                        | 候補選択・予測画面からの追加。数量 1、商品のカテゴリーを引き継ぐ。既にあれば何もしない | §5.3, §8.6 |
| `CheckItem`         | `itemId`                                           | §5.4 参照                                                                              | §4.3       |
| `UncheckItem`       | `itemId`                                           | §5.4 参照                                                                              | §4.4       |
| `RemoveItem`        | `itemId`                                           | 未チェック項目を削除。履歴は作らない                                                   | §4.6       |
| `ClearCheckedItems` | —                                                  | ルームのチェック済み項目を一括削除。購入履歴・商品は変更しない                         | §4.5       |
| `UpdateItem`        | `itemId`, `quantity?`, `category?`                 | 数量・カテゴリー変更                                                                   | §4.7, §6   |
| `UpdateProduct`     | `productId`, `name?`, `category?`                  | 商品名・カテゴリー変更。名前変更時は `nameKey` 重複を検査                              | §5.4       |
| `SetProductCycle`   | `productId`, `mode`, `manualCycleDays?`            | 自動推定 / 手動設定の切り替え                                                          | §8.8       |
| `HideProduct`       | `productId`                                        | 非表示にする                                                                           | §5.4       |
| `UnhideProduct`     | `productId`                                        | 再表示する【提案】（商品管理画面の「非表示の商品」から）                               | —          |
| `SnoozePrediction`  | `productId`                                        | `snoozedUntil = now + 7日`                                                             | §8.7       |

すべてのコマンドは成功時に `RoomChanged` 通知を発行する（§7）。

### 5.2 クエリ（`ShoppingQueryType`）

| クエリ             | 返却                                                                             | 使用画面                       |
| ------------------ | -------------------------------------------------------------------------------- | ------------------------------ |
| `GetShoppingList`  | 未チェック項目・チェック済み項目                                                 | ホーム                         |
| `ListProducts`     | 表示中のいつもの商品（名前・カテゴリー・リスト掲載中か）。`includeHidden` 指定可 | ホーム（候補）、商品管理       |
| `GetProductDetail` | 商品情報、推定周期、有効周期、購入履歴（新しい順）                               | 商品詳細                       |
| `ListPredictions`  | 予測表示条件を満たす商品（§6.3）                                                 | 購入予測、ホーム（件数バッジ） |
| `GetRoom`          | ルーム名、メンバー一覧                                                           | 設定                           |

> **実装メモ**：クエリバスは結果の型がクエリごとに異なるため、`withQueryMiddleware`（結果型が単一）は使わず、ジェネリックな `execute<TQuery>` として実装した。

候補表示（仕様§5.3）は、`ListProducts` の結果をクライアントに保持し、入力中は**クライアント側で部分一致フィルタ**する（1ルームの商品数は数百件程度の想定で、通信なしに即時表示できる）。

### 5.3 AddItem の詳細

```text
nameKey = normalize(name)
product = Product.findByNameKey(roomId, nameKey)   -- 非表示も含む

if product が存在:
    -- 名前が一致したら、候補を選ばなくても「いつもの商品」として扱う【提案】
    if product.hidden and saveAsProduct: product を再表示
    category = 入力があればそれ、なければ product.category
    （入力カテゴリーが product と異なれば product.category も更新）
    productId = product.id
else if saveAsProduct:
    product = Product.create(name, category ?? uncategorized)
    productId = product.id
else:
    productId = null   -- 一度きりの商品。過去カテゴリーは引き継がない

if 同じ nameKey の ListItem がリスト上に存在（未チェック・チェック済み問わず）:
    何もせず既存項目を返す（重複登録しない。UI で「すでにリストにあります」とトースト表示）
else:
    ListItem.create(...)
```

- 非表示の商品と名前が一致し `saveAsProduct` が OFF の場合は、一度きりの商品として扱う（非表示にした意図を尊重）
- 重複判定はリスト項目テーブルの UNIQUE `(room_id, name_key)` で最終保証する。挿入が制約違反になった場合は「既に存在」として既存項目を返す

### 5.4 CheckItem / UncheckItem の詳細

D1 の `batch()`（単一トランザクションとして実行される）で、以下をまとめて実行する。

**CheckItem**

```sql
-- 1. 未チェックのときだけチェック済みにする（同時チェック対策）
UPDATE list_items
   SET status = 'checked', checked_at = :now, checked_by = :userId, version = version + 1
 WHERE id = :itemId AND room_id = :roomId AND status = 'unchecked';

-- 2. 購入履歴を作成（有効な履歴が既にあれば作らない）
INSERT INTO purchase_records (id, room_id, list_item_id, product_id, product_name, quantity, purchased_at, purchased_by)
SELECT :recordId, room_id, id, product_id, name, quantity, :now, :userId
  FROM list_items
 WHERE id = :itemId AND room_id = :roomId AND checked_at = :now AND checked_by = :userId
ON CONFLICT DO NOTHING;

-- 3. 延期を解除（仕様§8.7）
UPDATE products SET snoozed_until = NULL, version = version + 1
 WHERE id = (SELECT product_id FROM list_items WHERE id = :itemId AND checked_at = :now AND checked_by = :userId)
   AND room_id = :roomId;
```

- 2人が同時にチェックしても、1 の条件付き UPDATE が成功するのは片方だけ。2・3 は「自分が今チェックした」行にしか作用しないため、購入履歴は1件になる（仕様§9）
- さらに `purchase_records` の部分 UNIQUE 制約（`list_item_id WHERE cancelled_at IS NULL`）で二重作成を防ぐ
- 既にチェック済みだった場合も**成功として扱う**（冪等）。クライアントは最新のリストを再取得する

**UncheckItem**

```sql
UPDATE list_items
   SET status = 'unchecked', checked_at = NULL, checked_by = NULL, version = version + 1
 WHERE id = :itemId AND room_id = :roomId AND status = 'checked';

UPDATE purchase_records SET cancelled_at = :now
 WHERE list_item_id = :itemId AND room_id = :roomId AND cancelled_at IS NULL;
```

- 対応する（リスト項目に紐づく有効な）購入履歴だけを取り消す（仕様§4.4, §9）
- チェック時に解除した延期状態は**復元しない**【提案】（チェック解除後は通常の予測条件で再判定される）
- クリア済みの項目はリストに存在しないためチェック解除できない

> 実装メモ：repository の `save()` は集約ごとの単純な保存だが、このユースケースは複数テーブルの原子的更新が必要なため、`ListItemRepository.check(itemId, roomId, userId, now)` / `uncheck(...)` のように**ユースケース単位の永続化メソッド**を infra に実装する。model 層の `ListItem.check()` は状態遷移の検証と返却値の生成を担う。

---

## 6. データベース設計（D1）

> **実装メモ**：外部キー制約は宣言していない（既存テーブルの方針に合わせ、`users_app` のテーブル再作成を伴うマイグレーションを安全に適用するため）。参照の整合性は、`room_id` を必須とするリポジトリとアプリケーション層で担保する。

`packages/platform/db/d1/src/schema.ts` に追加し、`mise run db:generate` でマイグレーションを生成する。日時はすべて ISO8601 UTC 文字列（既存テーブルと同じ）。

### 6.1 テーブル

#### rooms

| カラム       | 型   | 制約     |
| ------------ | ---- | -------- |
| `id`         | text | PK       |
| `name`       | text | NOT NULL |
| `created_at` | text | NOT NULL |

#### room_members

| カラム      | 型   | 制約                                          |
| ----------- | ---- | --------------------------------------------- |
| `room_id`   | text | NOT NULL                                      |
| `user_id`   | text | NOT NULL, **UNIQUE**（MVP: 1ユーザー1ルーム） |
| `joined_at` | text | NOT NULL                                      |
|             |      | PK (`room_id`, `user_id`)                     |

#### products

| カラム              | 型      | 制約                                                        |
| ------------------- | ------- | ----------------------------------------------------------- |
| `id`                | text    | PK                                                          |
| `room_id`           | text    | NOT NULL                                                    |
| `name`              | text    | NOT NULL                                                    |
| `name_key`          | text    | NOT NULL                                                    |
| `category`          | text    | NOT NULL, CHECK IN ('food','daily','other','uncategorized') |
| `cycle_mode`        | text    | NOT NULL DEFAULT 'auto', CHECK IN ('auto','manual')         |
| `manual_cycle_days` | integer | NULL, CHECK 1..365                                          |
| `hidden`            | integer | NOT NULL DEFAULT 0 (boolean)                                |
| `snoozed_until`     | text    | NULL                                                        |
| `version`           | integer | NOT NULL                                                    |
| `created_at`        | text    | NOT NULL                                                    |
| `updated_at`        | text    | NOT NULL                                                    |

- UNIQUE (`room_id`, `name_key`)

#### list_items

| カラム       | 型      | 制約                                       |
| ------------ | ------- | ------------------------------------------ |
| `id`         | text    | PK                                         |
| `room_id`    | text    | NOT NULL                                   |
| `product_id` | text    | NULL                                       |
| `name`       | text    | NOT NULL                                   |
| `name_key`   | text    | NOT NULL                                   |
| `quantity`   | integer | NOT NULL DEFAULT 1, CHECK 1..99            |
| `category`   | text    | NOT NULL                                   |
| `status`     | text    | NOT NULL, CHECK IN ('unchecked','checked') |
| `checked_at` | text    | NULL                                       |
| `checked_by` | text    | NULL                                       |
| `created_by` | text    | NOT NULL                                   |
| `version`    | integer | NOT NULL                                   |
| `created_at` | text    | NOT NULL                                   |
| `updated_at` | text    | NOT NULL                                   |

- UNIQUE (`room_id`, `name_key`) — 同じ商品の重複登録防止（仕様§5.3, §9）
- UNIQUE (`room_id`, `product_id`) は name_key の一意性で包含されるため不要
- INDEX (`room_id`, `status`)
- リストから外す操作（削除・クリア）は物理削除

#### purchase_records

| カラム         | 型      | 制約                                              |
| -------------- | ------- | ------------------------------------------------- |
| `id`           | text    | PK                                                |
| `room_id`      | text    | NOT NULL                                          |
| `list_item_id` | text    | NOT NULL（**FK なし**。クリア後も履歴を残すため） |
| `product_id`   | text    | NULL                                              |
| `product_name` | text    | NOT NULL                                          |
| `quantity`     | integer | NOT NULL                                          |
| `purchased_at` | text    | NOT NULL                                          |
| `purchased_by` | text    | NOT NULL                                          |
| `cancelled_at` | text    | NULL                                              |

- 部分 UNIQUE INDEX (`list_item_id`) WHERE `cancelled_at IS NULL` — 同時チェックでの重複防止（drizzle の `uniqueIndex().on(...).where(sql\`...\`)` で定義）
- INDEX (`room_id`, `product_id`, `purchased_at`) — 予測計算・商品詳細の履歴表示用

### 6.2 ER 図

```mermaid
erDiagram
  rooms ||--o{ room_members : has
  users_app ||--o| room_members : belongs
  rooms ||--o{ products : owns
  rooms ||--o{ list_items : owns
  rooms ||--o{ purchase_records : owns
  products |o--o{ list_items : "いつもの商品"
  products |o--o{ purchase_records : "予測に使用"
  list_items ||..o{ purchase_records : "list_item_id (FKなし)"
```

### 6.3 購入予測の計算

`ListPredictions` で、ルームの対象商品と有効な購入履歴を取得し、read 側の純粋関数で計算する（`@modules/shopping-read-model` に `computePrediction()` として置き、ユニットテストで網羅する）。

**日付の扱い**：日数計算は **JST（Asia/Tokyo）の暦日**で行う。購入日時 `purchasedAt` を JST の日付に変換して使う。

**手順**

1. 対象商品を抽出：`hidden = false` かつ リストに掲載されていない（`list_items` に同じ `product_id` がない）
2. 有効な購入履歴（`cancelled_at IS NULL`）を JST の購入日に変換し、**同じ日の購入は1件にまとめる**【確定：仕様§12-2】
   - 同日に複数回チェックしても間隔 0 日が平均を押し下げないようにするため
3. 購入日数 `n`（重複除外後）と周期を決める
   - 推定周期 `estimatedCycle` = 隣接する購入日の間隔の平均（`n >= 2` のとき）。例：10/1, 10/8, 10/16 → (7 + 8) / 2 = 7.5日
   - 有効周期 `cycle` = `cycleMode = manual` なら `manualCycleDays`、そうでなければ `estimatedCycle`
4. 予測対象の判定
   - `cycleMode = auto`：`n >= 2` が必要（仕様§8.2）
   - `cycleMode = manual`：`n >= 1` で対象にする【確定：仕様§12-1】（手動設定は「周期がわかっている」という明示的な意思表示のため。前回購入日がないと経過日数が出せないので 0 件は対象外）
5. 経過日数 `elapsed` = 今日（JST）− 最終購入日（JST）
6. 表示条件：`elapsed >= cycle × 0.8`（仕様§8.4）かつ（`snoozedUntil` が null または 現在時刻 >= `snoozedUntil`）
7. 並び順：経過率 `elapsed / cycle` の降順。同率なら商品名の昇順

**返却 DTO**

```ts
type PredictionDto = {
  productId: string;
  name: string;
  category: Category;
  daysSinceLastPurchase: number; // elapsed
  cycleDays: number; // 有効周期（小数1桁に丸めて表示）
  cycleMode: "auto" | "manual";
  ratio: number; // elapsed / cycle
};
```

**延期**（仕様§8.7）：`SnoozePrediction` は `snoozedUntil = now + 7 × 24時間` を設定するだけ。購入履歴・周期・リストは変更しない。7日後は手順 6 で自然に再判定される。

---

## 7. リアルタイム同期

### 7.1 方式

```text
端末A                Workers                   RoomHub(DO)            端末B
 │ CheckItem ───────> │ D1 batch                 │                      │
 │                    │ commit 成功              │                      │
 │                    │ ── notify(roomId) ─────> │                      │
 │ <── 結果 ───────── │                          │ ── {type:"changed"} ─> │
 │                    │                          │                      │ invalidate & refetch
```

- 通知内容は `{ type: "changed", scopes: ["list" | "products" | "predictions"], by: userId, at }` のみ。データ本体は送らない（認可・整合性をサーバー関数側に集約するため）
- 受信側は TanStack Query の `invalidateQueries` で該当クエリを再取得する
- 自分自身の操作による通知（`by === 自分のuserId`）も受け取るが、楽観的更新済みのため再取得のみで画面は変わらない

### 7.2 接続

- エンドポイント：`GET /api/rooms/ws`（WebSocket Upgrade）
  - セッションを検証し、ログインユーザーの roomId を解決してから `env.ROOM_HUB.get(idFromName(roomId))` に転送する。クライアントは roomId を指定しない
- クライアントはホーム表示中を含むログイン後の全画面で1本だけ接続する（ルートレイアウトで管理）
- 切断時は指数バックオフ（1s → 最大 30s）で再接続し、再接続時に全クエリを invalidate する
- 補助として、TanStack Query の `refetchOnWindowFocus` / `refetchOnReconnect` を有効にする（スリープ復帰時の取りこぼし対策）

### 7.3 通知の発行

- ドメインイベントは使わず、`apps/web` の DI で shopping のコマンドバスに「成功したらルームへ通知する」ミドルウェア（`notifyRoomChanged`）を差し込み、`RoomHub` の `/notify` を呼ぶ。通知内容は `{ type: "changed", by, at }`（どの範囲が変わったかは送らず、クライアントは買い物関連のクエリをまとめて再取得する）
- 通知失敗はコマンドの失敗にしない（ログのみ）。次回のフォーカス・再接続時の再取得で回復する

---

## 8. 画面設計

### 8.1 ルーティング

| パス                   | 画面         | ファイル                              | 備考                         |
| ---------------------- | ------------ | ------------------------------------- | ---------------------------- |
| `/api/auth/signin`     | ログイン     | Auth.js 標準（Google）                | 未ログイン時に自動遷移       |
| `/not-registered`      | 未登録の案内 | `routes/not-registered.tsx`           | ログインできたが未登録の場合 |
| `/`                    | 買い物リスト | `routes/_app/index.tsx`               | ログイン後の初期画面         |
| `/predictions`         | 購入予測     | `routes/_app/predictions.tsx`         |                              |
| `/products`            | 商品管理     | `routes/_app/products/index.tsx`      | `?q=` で検索語を保持         |
| `/products/$productId` | 商品詳細     | `routes/_app/products/$productId.tsx` |                              |
| `/settings`            | 設定         | `routes/_app/settings.tsx`            |                              |

- ルート（`__root`）の `beforeLoad` で未ログインを Auth.js のログインへ、`_app` レイアウトの `beforeLoad` でルーム未所属を `/not-registered` へリダイレクトする。WebSocket 接続は `_app` レイアウトで行う
- 下部タブバーは設けない（仕様§3）。サブ画面はヘッダー左に「← 買い物リスト」の戻るボタンを置く

### 8.2 ホーム（買い物リスト）

```text
┌─────────────────────────────┐
│ kauka                    ⚙  │ ← 設定
│ [購入予測 ③] [商品管理]     │ ← 予測件数をバッジ表示
│ [カテゴリー別 | すべて]     │
├─────────────────────────────┤
│ 買うもの（4）               │
│ 食品                        │
│ ☐ 牛乳            × 2   ⋯ │ ← ⋯ で数量/カテゴリー変更・削除
│ ☐ 卵                    ⋯ │
│ 日用品                      │
│ ☐ 食器用洗剤            ⋯ │
├─────────────────────────────┤
│ カートに入れたもの（2）     │
│ ☑ シャンプー               │ ← 薄く・取り消し線
│ ☑ トイレットペーパー       │
│ [チェック済みをクリア]      │
├─────────────────────────────┤
│ [商品名を入力      ] [＋]   │ ← 画面下部に固定（片手操作）
│ ▸ 詳細設定                  │
└─────────────────────────────┘
```

- **行全体がチェックのタップ領域**（高さ 56px 以上）。チェックボックス自体も 28px 以上
- チェック/解除は楽観的更新で即座に領域を移動する
- `⋯` メニュー（Ark UI `Menu`）：数量変更、カテゴリー変更、削除（未チェックのみ）
- 削除・クリアに確認ダイアログは出さない（仕様§10）。代わりに数秒間「元に戻す」付きトーストを表示する【提案】
  - 削除の「元に戻す」は同内容で `AddItem` を再実行、クリアの「元に戻す」は提供しない（クリアは履歴に影響しないため）
- **入力欄**：画面下部に固定。入力中は、いつもの商品の候補を入力欄の上に最大5件表示（部分一致、名前順）。リスト掲載中の商品は「リストにあります」と表示し選択不可
  - Enter / ＋ で `AddItem`、候補タップで `AddProductToList`
  - 追加後は入力欄をクリアしてフォーカスを維持（連続入力）
- **詳細設定**（折りたたみ）：数量（ステッパー）、カテゴリー（4択のセグメント）、「いつもの商品として保存」トグル。追加後は初期値に戻す
- 表示切替（カテゴリー別/すべて）は端末ごとの設定として `localStorage` に保存する【提案】（ルーム共有はしない）

**並び順**【確定：仕様§12-3】

| 領域                     | 並び順                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------ |
| 未チェック・カテゴリー別 | カテゴリーは 食品 → 日用品 → その他 → 未分類。カテゴリー内は追加日時の昇順（古いものが上） |
| 未チェック・すべて       | 追加日時の昇順                                                                             |
| チェック済み             | チェック日時の昇順（カートに入れた順）                                                     |

追加順にすることで、自分や相手が追加した項目の位置が変わらず、買い物中に行がずれて誤タップすることを防ぐ。空のカテゴリーは見出しごと表示しない。

**空状態**（仕様§10）

| 状態                            | 表示                                                                                |
| ------------------------------- | ----------------------------------------------------------------------------------- |
| リストが空                      | 「買い物リストは空です」＋入力欄への誘導。予測候補があれば「購入予測を見る（3件）」 |
| 未チェックが0・チェック済みあり | 「すべてカートに入れました」                                                        |
| チェック済みが0                 | 「カートに入れたもの」セクション自体を表示しない                                    |

### 8.3 購入予測

```text
┌─────────────────────────────┐
│ ← 買い物リスト   購入予測    │
├─────────────────────────────┤
│ 牛乳                        │
│ 前回から 8日 / 周期 約7.5日 │
│ [まだ必要ない] [リストに追加]│
├─────────────────────────────┤
│ 洗剤                        │
│ ...                         │
└─────────────────────────────┘
```

- 「リストに追加」→ `AddProductToList`、「まだ必要ない」→ `SnoozePrediction`。どちらもワンタップで、カードは即座に消える（楽観的更新）
- 手動設定の周期は「周期 10日（手動）」と表示
- 空状態：「今のところ、そろそろ必要な商品はありません」

### 8.4 商品管理

- 表示中のいつもの商品を名前順で一覧表示。上部に検索ボックス（部分一致、クライアント側フィルタ）
- 各行：商品名、カテゴリー、「リストにあります」バッジ、タップで商品詳細へ
- 行末の「＋」で `AddProductToList`【提案】
- 末尾に「非表示の商品（n）」の折りたたみを置き、再表示できる【提案】
- 空状態：「いつもの商品はまだありません。商品を追加するときに『いつもの商品として保存』をオンにすると、ここに表示されます」

### 8.5 商品詳細

- 商品名（インライン編集）、カテゴリー（4択）
- 購入周期
  - 「自動推定」/「手動設定」の切り替え
  - 自動：推定周期を表示（履歴が足りない場合は「購入履歴が2回以上になると推定されます」）
  - 手動：日数入力（1〜365）
- 購入履歴：購入日、数量、購入したユーザー名（新しい順、取り消し済みは表示しない）
- 「この商品を非表示にする」ボタン（確認なし、非表示後は商品管理へ戻り「元に戻す」トースト）

### 8.6 設定

- ルーム名、メンバー（名前/メールアドレス）
- ログアウト
- ローカル開発（Google 未設定）のときだけ「操作するユーザーを切り替える」を表示する。Cookie `kauka-dev-email` で認証をバイパスしたユーザーを切り替え、1台のPCで夫婦2人分の動作を確認できる（本番では無効）

### 8.7 共通 UI

- スタイリングは Panda CSS、コンポーネントは Ark UI を使う（既存構成）
- モバイルファースト。最大幅 600px で中央寄せ
- 文字サイズ：商品名 17px 以上（太字）
- ライト/ダークは OS 設定に追従（Panda の semantic tokens を `_osDark` で切り替える）
- **ブランドカラー**：アプリアイコンのかごの緑（`primary.600` = `#148552`）。購入予測など注意を引きたい箇所はアイコンのきらめきの黄（`accent`）を使う
- **アイコン**：`lucide-react` を使う。カテゴリーごとのアイコンは `features/shopping/category.tsx` の `CATEGORY_ICONS` に集約する（食品 `Apple`・日用品 `SprayCan`・その他 `Shapes`・未分類 `CircleDashed`）
- ホームには「あと N 点」と進捗バーを表示し、店内で残りをひと目で把握できるようにする
- 押下時は `scale(0.97)` 程度に沈ませ、チェック時は対応端末で短く振動させる。`prefers-reduced-motion` ではアニメーションを止める

### 8.8 PWA

- 元画像は `apps/web/assets/brand/`（文字付きロゴ `kauka-logo-original.png`、アイコンのみ `kauka-mark-original.png`）。配信用に縮小したものを `apps/web/public/` に置く

| ファイル                                  | 用途                                                      |
| ----------------------------------------- | --------------------------------------------------------- |
| `icons/icon-{192,512}.png`                | manifest（`purpose: any`、透過）                          |
| `icons/maskable-{192,512}.png`            | manifest（`purpose: maskable`、安全領域内に収めて背景色） |
| `icons/apple-touch-icon.png`              | iOS のホーム画面（透過不可のため白背景）                  |
| `favicon.ico` / `icons/favicon-32.png`    | ブラウザのタブ                                            |
| `brand/kauka-mark.png` / `kauka-logo.png` | ホームのヘッダー、未登録画面、Auth.js のログイン画面      |

- `manifest.webmanifest`：`display: standalone`、ショートカット（購入予測・商品管理）
- `sw.js`（本番ビルドのみ登録）
  - 画面（HTML）は常にネットワークから取得し、失敗したときだけ `/offline` の案内ページを返す（ログイン状態やリストを古いまま表示しない）
  - `/assets/*`（ハッシュ付きビルド成果物）はキャッシュ優先、アイコン類は stale-while-revalidate
  - API・サーバー関数・WebSocket には関与しない
- `_headers` で `sw.js` を `no-cache` にし、更新がすぐ反映されるようにする
- Android Chrome など `beforeinstallprompt` に対応するブラウザでは、設定画面に「ホーム画面に追加」を表示する

---

## 9. パッケージ構成

ARCHITECTURE.md の規約に従って追加する。

```text
packages/
├── contracts/
│   ├── room/
│   │   ├── public/   @contracts/room-public    # RoomDto, RoomQueryType
│   │   └── server/   @contracts/room-server    # RoomQueryBus, Context の roomId 解決 I/F
│   └── shopping/
│       ├── public/   @contracts/shopping-public  # Category, commands/queries/events/dto/errors (zod)
│       └── server/   @contracts/shopping-server  # Shopping{Command,Query,Event}Bus
└── modules/
    ├── room/
    │   ├── read/{application,model}
    │   └── infra/d1   @modules/room-infra-d1
    └── shopping/
        ├── write/
        │   ├── model/        # ListItem, Product, PurchaseRecord, normalizeName, repository I/F
        │   └── application/  # handlers/*, shopping-command-bus-impl.ts
        ├── read/
        │   ├── model/        # computePrediction, read model store I/F
        │   └── application/  # handlers/*, shopping-query-bus-impl.ts
        └── infra/d1   @modules/shopping-infra-d1
```

apps/web 側：

```text
apps/web/src/
├── routes/                           # §8.1
├── server/
│   ├── features/shopping/shopping.ts  # createServerFn（コマンド/クエリの公開）
│   ├── features/room/room.ts          # getMe（ユーザー・ルーム）、開発用のユーザー切替
│   ├── realtime/room-hub.ts           # Durable Object クラス
│   ├── realtime/room-notifier.server.ts
│   ├── realtime/room-socket.server.ts # /api/rooms/ws（接続先ルームの解決）
│   └── di/                            # shopping/room の bus を登録
└── public/                            # クライアント側
    ├── components/{ui,features/shopping}
    ├── hooks/                         # use-room-sync, use-shopping-mutations（楽観的更新）
    └── lib/                           # queries（クエリ定義）, format
```

---

## 10. エラー設計

`@contracts/shopping-public` の `errors.ts` に定義する。

| エラー            | 発生条件                                    | UI の扱い                                  |
| ----------------- | ------------------------------------------- | ------------------------------------------ |
| `ValidationError` | 入力不正（名前が空/長すぎ、数量範囲外など） | 入力欄の下に表示                           |
| `NotFound`        | 項目/商品が存在しない、または他ルーム       | 「すでに削除されています」トースト＋再取得 |
| `InvalidState`    | 例: チェック済み項目の `RemoveItem`         | トースト＋再取得                           |
| `DuplicateName`   | `UpdateProduct` で既存商品と名前が重複      | 入力欄の下に表示                           |
| `Unauthorized`    | 未ログイン/未所属                           | `/login` へ遷移                            |

- 同時操作で発生しうる「既にチェック済み」「既にリストにある」はエラーにせず成功扱い（冪等）とし、再取得で最新状態に揃える

---

## 11. テスト方針

| 種別               | 対象                                                                                                                                  | ツール                                 |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| ユニット           | 集約の状態遷移、`normalizeName`、`computePrediction`（境界値: 80% ちょうど、同日購入、手動周期、延期期限、JST 日付境界）              | Vitest                                 |
| インテグレーション | infra/d1：同時チェックで履歴が1件、チェック解除で対応履歴のみ取消、クリアで履歴が残る、重複追加の防止、他ルームのデータが取得できない | Vitest + D1（既存の integration 設定） |
| E2E                | 追加→チェック→クリアの一連操作、予測からの追加/延期、2コンテキストでの同期反映                                                        | Playwright                             |

---

## 12. 実装ステップ

1. **DB・ルーム**：スキーマ追加とマイグレーション、`room` BC、`ProtectedContext` への roomId 追加、事前登録スクリプト、signIn の登録制化
2. **買い物リスト**：`AddItem` / `CheckItem` / `UncheckItem` / `RemoveItem` / `ClearCheckedItems` / `UpdateItem`、ホーム画面
3. **いつもの商品**：候補表示、`AddProductToList`、商品管理・商品詳細、周期設定、非表示
4. **購入予測**：`computePrediction`、予測画面、延期
5. **リアルタイム同期**：RoomHub（Durable Object）、通知、クライアントの invalidate
6. **仕上げ**：空状態、トースト、todo サンプルの削除、E2E

---

## 13. 未確定事項の決定内容と提案まとめ

仕様§12 の未確定事項は、以下の内容で確定した（2026-10-23）。

| #   | 仕様§12 の未確定事項                                          | 決定内容                                                                |
| --- | ------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 1   | 購入履歴が1件で手動周期が設定されている場合に予測を表示するか | **表示する**。手動設定時は有効な購入日が1日以上あれば対象（§6.3 手順4） |
| 2   | 同日に複数回チェックした場合の周期計算                        | **JST の同じ日の購入は1回として数える**（§6.3 手順2）                   |
| 3   | カテゴリー内の表示順                                          | **追加日時の昇順**。チェック済みはチェック日時の昇順（§8.2）            |

その他、本設計で追加した【提案】：

- 入力した名前がいつもの商品と一致したら、候補を選ばなくても紐づける（§5.3）
- リスト項目のカテゴリー変更をいつもの商品にも反映する（§4.4）
- 非表示商品の再表示機能（§5.1, §8.4）
- 削除時の「元に戻す」トースト（§8.2）
- セッション有効期間 180 日（§3.1）
- 表示切替（カテゴリー別/すべて）は端末ごとに保存（§8.2）
