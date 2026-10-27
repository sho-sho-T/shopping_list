import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

// ---------------------------------------------------------------------------
// Auth.js tables (must match @auth/d1-adapter expectations)
// ---------------------------------------------------------------------------

export const authUsersTable = sqliteTable("users", {
  id: text("id").notNull().primaryKey().default(""),
  name: text("name"),
  email: text("email"),
  emailVerified: text("emailVerified"),
  image: text("image"),
});

export const authAccountsTable = sqliteTable("accounts", {
  id: text("id").notNull().primaryKey(),
  userId: text("userId").notNull(),
  type: text("type").notNull(),
  provider: text("provider").notNull(),
  providerAccountId: text("providerAccountId").notNull(),
  refresh_token: text("refresh_token"),
  access_token: text("access_token"),
  expires_at: integer("expires_at"),
  token_type: text("token_type"),
  scope: text("scope"),
  id_token: text("id_token"),
  session_state: text("session_state"),
  oauth_token_secret: text("oauth_token_secret"),
  oauth_token: text("oauth_token"),
});

export const authSessionsTable = sqliteTable("sessions", {
  id: text("id").notNull(),
  sessionToken: text("sessionToken").notNull().primaryKey(),
  userId: text("userId").notNull(),
  expires: text("expires").notNull(),
});

export const authVerificationTokensTable = sqliteTable("verification_tokens", {
  identifier: text("identifier").notNull(),
  token: text("token").notNull().primaryKey(),
  expires: text("expires").notNull(),
});

// ---------------------------------------------------------------------------
// App tables
// ---------------------------------------------------------------------------

export const usersTable = sqliteTable(
  "users_app",
  {
    id: text("id").primaryKey(),
    /** Google の providerAccountId。管理者による事前登録時は null で、初回ログイン時に紐づける */
    sub: text("sub").unique(),
    email: text("email").notNull(),
    name: text("name"),
    version: integer("version").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [uniqueIndex("users_app_email_unique").on(t.email)],
);

export type UserRow = typeof usersTable.$inferSelect;
export type NewUserRow = typeof usersTable.$inferInsert;

// ---------------------------------------------------------------------------
// room
// ---------------------------------------------------------------------------

export const roomsTable = sqliteTable("rooms", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: text("created_at").notNull(),
});

export type RoomRow = typeof roomsTable.$inferSelect;

/** MVP では 1 ユーザー 1 ルーム（user_id に UNIQUE） */
export const roomMembersTable = sqliteTable(
  "room_members",
  {
    roomId: text("room_id").notNull(),
    userId: text("user_id").notNull(),
    joinedAt: text("joined_at").notNull(),
  },
  (t) => [
    uniqueIndex("room_members_user_id_unique").on(t.userId),
    index("room_members_room_id_idx").on(t.roomId),
  ],
);

export type RoomMemberRow = typeof roomMembersTable.$inferSelect;

// ---------------------------------------------------------------------------
// shopping
// ---------------------------------------------------------------------------

export const productsTable = sqliteTable(
  "products",
  {
    id: text("id").primaryKey(),
    roomId: text("room_id").notNull(),
    name: text("name").notNull(),
    nameKey: text("name_key").notNull(),
    category: text("category").notNull(),
    cycleMode: text("cycle_mode").notNull().default("auto"),
    manualCycleDays: integer("manual_cycle_days"),
    hidden: integer("hidden", { mode: "boolean" }).notNull().default(false),
    snoozedUntil: text("snoozed_until"),
    version: integer("version").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [uniqueIndex("products_room_name_key_unique").on(t.roomId, t.nameKey)],
);

export type ProductRow = typeof productsTable.$inferSelect;
export type NewProductRow = typeof productsTable.$inferInsert;

export const listItemsTable = sqliteTable(
  "list_items",
  {
    id: text("id").primaryKey(),
    roomId: text("room_id").notNull(),
    productId: text("product_id"),
    name: text("name").notNull(),
    nameKey: text("name_key").notNull(),
    quantity: integer("quantity").notNull().default(1),
    category: text("category").notNull(),
    status: text("status").notNull(),
    checkedAt: text("checked_at"),
    checkedBy: text("checked_by"),
    createdBy: text("created_by").notNull(),
    version: integer("version").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("list_items_room_name_key_unique").on(t.roomId, t.nameKey),
    index("list_items_room_status_idx").on(t.roomId, t.status),
  ],
);

export type ListItemRow = typeof listItemsTable.$inferSelect;
export type NewListItemRow = typeof listItemsTable.$inferInsert;

/** list_item_id には FK を張らない（チェック済みクリア後も履歴を残すため） */
export const purchaseRecordsTable = sqliteTable(
  "purchase_records",
  {
    id: text("id").primaryKey(),
    roomId: text("room_id").notNull(),
    listItemId: text("list_item_id").notNull(),
    productId: text("product_id"),
    productName: text("product_name").notNull(),
    quantity: integer("quantity").notNull(),
    purchasedAt: text("purchased_at").notNull(),
    purchasedBy: text("purchased_by").notNull(),
    cancelledAt: text("cancelled_at"),
  },
  (t) => [
    uniqueIndex("purchase_records_active_item_unique")
      .on(t.listItemId)
      .where(sql`${t.cancelledAt} IS NULL`),
    index("purchase_records_room_product_idx").on(t.roomId, t.productId, t.purchasedAt),
  ],
);

export type PurchaseRecordRow = typeof purchaseRecordsTable.$inferSelect;
export type NewPurchaseRecordRow = typeof purchaseRecordsTable.$inferInsert;

// ---------------------------------------------------------------------------
// notification
// ---------------------------------------------------------------------------

/** Web Push の購読情報。端末（ブラウザ）ごとに1行。endpoint は端末ごとに一意 */
export const pushSubscriptionsTable = sqliteTable(
  "push_subscriptions",
  {
    id: text("id").primaryKey(),
    roomId: text("room_id").notNull(),
    userId: text("user_id").notNull(),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("push_subscriptions_endpoint_unique").on(t.endpoint),
    index("push_subscriptions_room_id_idx").on(t.roomId),
  ],
);

export type PushSubscriptionRow = typeof pushSubscriptionsTable.$inferSelect;
export type NewPushSubscriptionRow = typeof pushSubscriptionsTable.$inferInsert;
