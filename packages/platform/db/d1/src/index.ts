import type { D1Database } from "@cloudflare/workers-types";
import { drizzle } from "drizzle-orm/d1";

import {
  listItemsTable,
  productsTable,
  purchaseRecordsTable,
  roomMembersTable,
  roomsTable,
  usersTable,
} from "./schema";

export {
  listItemsTable,
  productsTable,
  purchaseRecordsTable,
  roomMembersTable,
  roomsTable,
  usersTable,
} from "./schema";
export type {
  ListItemRow,
  NewListItemRow,
  NewProductRow,
  NewPurchaseRecordRow,
  NewUserRow,
  ProductRow,
  PurchaseRecordRow,
  RoomMemberRow,
  RoomRow,
  UserRow,
} from "./schema";

export function createD1Database(binding: D1Database) {
  return drizzle(binding, {
    schema: {
      users: usersTable,
      rooms: roomsTable,
      roomMembers: roomMembersTable,
      products: productsTable,
      listItems: listItemsTable,
      purchaseRecords: purchaseRecordsTable,
    },
  });
}

export type AppDatabase = ReturnType<typeof createD1Database>;
