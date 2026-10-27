import {
  NotificationCommandType,
  RemovePushSubscriptionInputSchema,
  SavePushSubscriptionInputSchema,
} from "@contracts/notification-public";
import { createServerFn } from "@tanstack/react-start";

import { Tokens } from "../../di/index.server";
import { commandHandler } from "../../lib/handler.server";
import { getCloudflareEnv } from "../../platform/cloudflare.server";
import { getVapidKeys } from "../../push/vapid.server";

/** プッシュ通知の設定。VAPID が未設定の環境では publicKey が null（通知機能を出さない） */
export const getPushConfig = createServerFn({ method: "GET" }).handler(({ context }) => {
  const keys = getVapidKeys(getCloudflareEnv(context));
  return { publicKey: keys?.publicKey ?? null };
});

export const savePushSubscription = createServerFn({ method: "POST" })
  .inputValidator(SavePushSubscriptionInputSchema)
  .handler(
    commandHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.notificationCommandBus)
        .execute({ commandType: NotificationCommandType.SavePushSubscription, ...data }, ctx),
    ),
  );

export const removePushSubscription = createServerFn({ method: "POST" })
  .inputValidator(RemovePushSubscriptionInputSchema)
  .handler(
    commandHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.notificationCommandBus)
        .execute({ commandType: NotificationCommandType.RemovePushSubscription, ...data }, ctx),
    ),
  );
