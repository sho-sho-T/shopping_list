import type { NotificationCommandBus, NotificationQueryBus } from "@contracts/notification-server";
import type { RoomQueryBus } from "@contracts/room-server";
import type { ShoppingCommandBus, ShoppingQueryBus } from "@contracts/shopping-server";
import type { UserCommandBus } from "@contracts/user-server";
import { token } from "@lib/server-di";
import type { AppDatabase } from "@platform/db-d1";
import type { ResultAsync } from "neverthrow";

import type { AppEnv } from "../platform/cloudflare.server";

export interface SessionIdentity {
  readonly userId: string;
  readonly roomId: string;
}

export const Tokens = {
  env: token<AppEnv>("AppEnv"),
  database: token<AppDatabase>("AppDatabase"),
  contextProvider: token<() => ResultAsync<SessionIdentity, Error>>("ContextProvider"),
  notificationCommandBus: token<NotificationCommandBus>("NotificationCommandBus"),
  notificationQueryBus: token<NotificationQueryBus>("NotificationQueryBus"),
  roomQueryBus: token<RoomQueryBus>("RoomQueryBus"),
  shoppingCommandBus: token<ShoppingCommandBus>("ShoppingCommandBus"),
  shoppingQueryBus: token<ShoppingQueryBus>("ShoppingQueryBus"),
  userCommandBus: token<UserCommandBus>("UserCommandBus"),
} as const;
