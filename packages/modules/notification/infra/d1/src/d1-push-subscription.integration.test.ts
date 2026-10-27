import { createD1Database } from "@platform/db-d1";
import { describe, expect, it } from "vitest";

import { D1NotificationReadModelStore, D1PushSubscriptionRepository } from "./index";
import { setupTestContext } from "./test-helpers";

const { getContext } = setupTestContext();

function setup() {
  const db = createD1Database(getContext().env.DB);
  return {
    repo: new D1PushSubscriptionRepository(db),
    store: new D1NotificationReadModelStore(db),
  };
}

const subscription = (overrides: Partial<{ id: string; roomId: string; userId: string }>) => ({
  id: "s1",
  roomId: "room-1",
  userId: "u1",
  endpoint: "https://fcm.googleapis.com/fcm/send/device-1",
  p256dh: "p256dh-1",
  auth: "auth-1",
  ...overrides,
});

describe("D1PushSubscriptionRepository", () => {
  it("lists only the subscriptions of the room", async () => {
    const { repo, store } = setup();
    await repo.save(subscription({}));
    await repo.save({
      ...subscription({ id: "s2", roomId: "room-2", userId: "u3" }),
      endpoint: "https://fcm.googleapis.com/fcm/send/device-2",
    });

    expect(await store.listRoomPushSubscriptions("room-1")).toEqual([
      {
        userId: "u1",
        endpoint: "https://fcm.googleapis.com/fcm/send/device-1",
        p256dh: "p256dh-1",
        auth: "auth-1",
      },
    ]);
  });

  it("moves an endpoint to the user who subscribed last on the same device", async () => {
    const { repo, store } = setup();
    await repo.save(subscription({}));
    await repo.save({ ...subscription({ id: "s2", userId: "u2" }), auth: "auth-2" });

    const rows = await store.listRoomPushSubscriptions("room-1");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: "u2", auth: "auth-2" });
  });

  it("deletes only the user's own subscription", async () => {
    const { repo, store } = setup();
    await repo.save(subscription({}));

    expect(await repo.delete("u2", subscription({}).endpoint)).toBe(false);
    expect(await store.listRoomPushSubscriptions("room-1")).toHaveLength(1);
    expect(await repo.delete("u1", subscription({}).endpoint)).toBe(true);
    expect(await store.listRoomPushSubscriptions("room-1")).toHaveLength(0);
  });
});
