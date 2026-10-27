import { commandSchema } from "@contracts/shared-kernel/public";
import { z } from "zod";

export enum NotificationCommandType {
  SavePushSubscription = "SavePushSubscription",
  RemovePushSubscription = "RemovePushSubscription",
}

/** PushSubscription.toJSON() の鍵（base64url） */
const KeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+={0,2}$/);

export const PushEndpointSchema = z.string().url().max(1024).startsWith("https://");

// --- inputs（server function の入力。commandType を含まない）

export const SavePushSubscriptionInputSchema = z.object({
  endpoint: PushEndpointSchema,
  keys: z.object({ p256dh: KeySchema, auth: KeySchema }),
});
export type SavePushSubscriptionInput = z.infer<typeof SavePushSubscriptionInputSchema>;

export const RemovePushSubscriptionInputSchema = z.object({ endpoint: PushEndpointSchema });
export type RemovePushSubscriptionInput = z.infer<typeof RemovePushSubscriptionInputSchema>;

// --- commands

export const SavePushSubscriptionCommandSchema = commandSchema(
  NotificationCommandType.SavePushSubscription,
).extend(SavePushSubscriptionInputSchema.shape);
export type SavePushSubscriptionCommand = z.infer<typeof SavePushSubscriptionCommandSchema>;

export const RemovePushSubscriptionCommandSchema = commandSchema(
  NotificationCommandType.RemovePushSubscription,
).extend(RemovePushSubscriptionInputSchema.shape);
export type RemovePushSubscriptionCommand = z.infer<typeof RemovePushSubscriptionCommandSchema>;

export const NotificationCommandSchema = z.discriminatedUnion("commandType", [
  SavePushSubscriptionCommandSchema,
  RemovePushSubscriptionCommandSchema,
]);

export type NotificationCommand = z.infer<typeof NotificationCommandSchema>;
