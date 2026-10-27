import { RoomQueryType } from "@contracts/room-public";
import { createPublicContext } from "@contracts/shared-kernel/server";
import type { Middleware } from "@contracts/shared-kernel/server";
import type { ShoppingCommand, ShoppingError } from "@contracts/shopping-public";
import { Container } from "@lib/server-di";
import {
  D1NotificationReadModelStore,
  D1PushSubscriptionRepository,
} from "@modules/notification-infra-d1";
import { NotificationQueryBusImpl } from "@modules/notification-read-application";
import {
  NotificationCommandBusImpl,
  RemovePushSubscriptionHandler,
  SavePushSubscriptionHandler,
} from "@modules/notification-write-application";
import { D1RoomReadModelStore } from "@modules/room-infra-d1";
import { RoomQueryBusImpl } from "@modules/room-read-application";
import {
  withCommandMiddleware,
  loggingCommandMiddleware,
} from "@modules/shared-kernel-write-application";
import {
  D1ListItemRepository,
  D1ProductRepository,
  D1ShoppingReadModelStore,
} from "@modules/shopping-infra-d1";
import { ShoppingQueryBusImpl } from "@modules/shopping-read-application";
import {
  AddItemHandler,
  AddProductToListHandler,
  CheckItemHandler,
  ClearCheckedItemsHandler,
  HideProductHandler,
  RemoveItemHandler,
  SetProductCycleHandler,
  ShoppingCommandBusImpl,
  SnoozePredictionHandler,
  UncheckItemHandler,
  UnhideProductHandler,
  UpdateItemHandler,
  UpdateProductHandler,
} from "@modules/shopping-write-application";
import { D1UserRepository } from "@modules/user-infra-d1";
import { EnsureUserHandler, UserCommandBusImpl } from "@modules/user-write-application";
import { createD1Database } from "@platform/db-d1";
import { ResultAsync } from "neverthrow";

import { getSessionEmail } from "../auth/session.server";
import { type AppEnv, getCloudflareEnv } from "../platform/cloudflare.server";
import { notifyRoomChanged, toRoomActivity } from "../realtime/room-notifier.server";
import { Tokens } from "./tokens.server";

const root = new Container();

root.registerFactory(
  Tokens.roomQueryBus,
  (r) => new RoomQueryBusImpl(new D1RoomReadModelStore(r.resolve(Tokens.database))),
  "scoped",
);

root.registerFactory(
  Tokens.shoppingCommandBus,
  (r) => {
    const db = r.resolve(Tokens.database);
    const products = new D1ProductRepository(db);
    const items = new D1ListItemRepository(db);
    const rawBus = new ShoppingCommandBusImpl({
      addItem: new AddItemHandler(products, items),
      addProductToList: new AddProductToListHandler(products, items),
      checkItem: new CheckItemHandler(items),
      uncheckItem: new UncheckItemHandler(items),
      removeItem: new RemoveItemHandler(items),
      clearCheckedItems: new ClearCheckedItemsHandler(items),
      updateItem: new UpdateItemHandler(products, items),
      updateProduct: new UpdateProductHandler(products, items),
      setProductCycle: new SetProductCycleHandler(products),
      hideProduct: new HideProductHandler(products),
      unhideProduct: new UnhideProductHandler(products),
      snoozePrediction: new SnoozePredictionHandler(products),
    });
    const env = r.resolve(Tokens.env);
    // コマンドが成功したら、同じルームに接続中の端末へ変更を通知する
    const notifyRoom: Middleware<ShoppingCommand, void, ShoppingError> = (command, ctx, next) =>
      next(command, ctx).andThen(() =>
        ResultAsync.fromSafePromise(
          ctx.kind === "protected"
            ? notifyRoomChanged(env, ctx.roomId, ctx.userId, toRoomActivity(command))
            : Promise.resolve(),
        ),
      );
    return withCommandMiddleware(rawBus, [loggingCommandMiddleware(), notifyRoom]);
  },
  "scoped",
);

root.registerFactory(
  Tokens.shoppingQueryBus,
  (r) => new ShoppingQueryBusImpl(new D1ShoppingReadModelStore(r.resolve(Tokens.database))),
  "scoped",
);

root.registerFactory(
  Tokens.notificationCommandBus,
  (r) => {
    const repo = new D1PushSubscriptionRepository(r.resolve(Tokens.database));
    const rawBus = new NotificationCommandBusImpl({
      savePushSubscription: new SavePushSubscriptionHandler(repo),
      removePushSubscription: new RemovePushSubscriptionHandler(repo),
    });
    return withCommandMiddleware(rawBus, [loggingCommandMiddleware()]);
  },
  "scoped",
);

root.registerFactory(
  Tokens.notificationQueryBus,
  (r) => new NotificationQueryBusImpl(new D1NotificationReadModelStore(r.resolve(Tokens.database))),
  "scoped",
);

root.registerFactory(
  Tokens.userCommandBus,
  (r) => {
    const db = r.resolve(Tokens.database);
    const repo = new D1UserRepository(db);
    const rawBus = new UserCommandBusImpl(new EnsureUserHandler(repo));
    return withCommandMiddleware(rawBus, [loggingCommandMiddleware()]);
  },
  "scoped",
);

/** ログインユーザーのメールアドレスから、ユーザーと所属ルームを解決する */
root.registerFactory(
  Tokens.contextProvider,
  (r) => () =>
    ResultAsync.fromPromise(
      (async () => {
        const email = await getSessionEmail();
        const member = await r
          .resolve(Tokens.roomQueryBus)
          .execute({ queryType: RoomQueryType.FindMemberByEmail, email }, createPublicContext())
          .match(
            (m) => m,
            (e) => {
              throw e;
            },
          );
        if (!member) throw new Error("Unauthorized: not a member of any room");
        return { userId: member.userId, roomId: member.roomId };
      })(),
      (e) => (e instanceof Error ? e : new Error(String(e))),
    ),
  "transient",
);

export function createRequestScope(env: AppEnv): Container {
  const scope = root.createScope();
  scope.registerValue(Tokens.env, env);
  scope.registerValue(Tokens.database, createD1Database(env.DB));
  return scope;
}

export async function getContainer(serverContext: unknown): Promise<Container> {
  const env = getCloudflareEnv(serverContext);
  return createRequestScope(env);
}
