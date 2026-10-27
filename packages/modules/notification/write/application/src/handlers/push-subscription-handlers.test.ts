import { NotificationCommandType } from "@contracts/notification-public";
import { createProtectedContext, createPublicContext } from "@contracts/shared-kernel/server";
import type {
  PushSubscription,
  PushSubscriptionRepository,
} from "@modules/notification-write-model";
import { describe, expect, it } from "vitest";

import {
  RemovePushSubscriptionHandler,
  SavePushSubscriptionHandler,
} from "./push-subscription-handlers";

class InMemoryRepository implements PushSubscriptionRepository {
  readonly rows = new Map<string, PushSubscription>();

  async save(subscription: PushSubscription): Promise<void> {
    const existing = this.rows.get(subscription.endpoint);
    this.rows.set(subscription.endpoint, { ...subscription, id: existing?.id ?? subscription.id });
  }

  async delete(userId: string, endpoint: string): Promise<boolean> {
    if (this.rows.get(endpoint)?.userId !== userId) return false;
    return this.rows.delete(endpoint);
  }
}

const endpoint = "https://fcm.googleapis.com/fcm/send/abc";
const save = {
  commandType: NotificationCommandType.SavePushSubscription,
  endpoint,
  keys: { p256dh: "p256dh", auth: "auth" },
} as const;

describe("SavePushSubscriptionHandler", () => {
  it("saves the subscription for the signed-in user and room", async () => {
    const repo = new InMemoryRepository();
    const result = await new SavePushSubscriptionHandler(repo).execute(
      save,
      createProtectedContext("u1", "r1"),
    );

    expect(result.isOk()).toBe(true);
    expect(repo.rows.get(endpoint)).toMatchObject({ roomId: "r1", userId: "u1", auth: "auth" });
  });

  it("rejects endpoints outside the push services", async () => {
    const repo = new InMemoryRepository();
    const result = await new SavePushSubscriptionHandler(repo).execute(
      { ...save, endpoint: "https://example.com/push" },
      createProtectedContext("u1", "r1"),
    );

    expect(result._unsafeUnwrapErr().tag).toBe("InvalidPushEndpoint");
    expect(repo.rows.size).toBe(0);
  });

  it("requires a signed-in context", async () => {
    const result = await new SavePushSubscriptionHandler(new InMemoryRepository()).execute(
      save,
      createPublicContext(),
    );

    expect(result._unsafeUnwrapErr().tag).toBe("NotificationUnauthorized");
  });
});

describe("RemovePushSubscriptionHandler", () => {
  it("removes only the user's own subscription and is idempotent", async () => {
    const repo = new InMemoryRepository();
    await new SavePushSubscriptionHandler(repo).execute(save, createProtectedContext("u1", "r1"));
    const remove = new RemovePushSubscriptionHandler(repo);
    const command = {
      commandType: NotificationCommandType.RemovePushSubscription,
      endpoint,
    } as const;

    expect((await remove.execute(command, createProtectedContext("u2", "r1"))).isOk()).toBe(true);
    expect(repo.rows.has(endpoint)).toBe(true);

    expect((await remove.execute(command, createProtectedContext("u1", "r1"))).isOk()).toBe(true);
    expect((await remove.execute(command, createProtectedContext("u1", "r1"))).isOk()).toBe(true);
    expect(repo.rows.has(endpoint)).toBe(false);
  });
});
