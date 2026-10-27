import { z } from "zod";

export const PushSubscriptionDtoSchema = z.object({
  userId: z.string().min(1),
  endpoint: z.string().min(1),
  p256dh: z.string().min(1),
  auth: z.string().min(1),
});

export type PushSubscriptionDto = z.infer<typeof PushSubscriptionDtoSchema>;
