import { describe, expect, it } from "vitest";

import {
  BATCH_WINDOW_MS,
  SHOPPING_WINDOW_MS,
  composeNotification,
  emptyActivityState,
  nextAlarmAt,
  recordActivity,
  takeDueDeliveries,
} from "./room-activity";
import type { ActivityState } from "./room-activity";

const members = ["alice", "bob"];
const t0 = 1_000_000_000;
const known: ActivityState = { ...emptyActivityState, memberIds: members };

describe("nextAlarmAt", () => {
  it("has nothing to do without events", () => {
    expect(nextAlarmAt(known, t0)).toBeNull();
  });

  it("checks right away while the members are not known yet", () => {
    const state = recordActivity(emptyActivityState, "alice", { kind: "added", name: "牛乳" }, t0);
    expect(nextAlarmAt(state, t0)).toBe(t0);
  });

  it("waits for the batch window from the first addition", () => {
    let state = recordActivity(known, "alice", { kind: "added", name: "牛乳" }, t0);
    state = recordActivity(state, "alice", { kind: "added", name: "卵" }, t0 + 60_000);
    expect(nextAlarmAt(state, t0 + 60_000)).toBe(t0 + BATCH_WINDOW_MS);
  });

  it("delivers immediately when the recipient is shopping", () => {
    let state = recordActivity(known, "bob", { kind: "checked" }, t0);
    state = recordActivity(state, "alice", { kind: "added", name: "洗剤" }, t0 + 60_000);
    expect(nextAlarmAt(state, t0 + 60_000)).toBe(t0 + 60_000);
  });

  it("flushes a waiting batch as soon as the recipient starts shopping", () => {
    let state = recordActivity(known, "alice", { kind: "added", name: "牛乳" }, t0);
    state = recordActivity(state, "bob", { kind: "checked" }, t0 + 30_000);
    expect(nextAlarmAt(state, t0 + 30_000)).toBe(t0 + 30_000);
  });

  it("ignores the actor's own additions", () => {
    let state = recordActivity(known, "alice", { kind: "checked" }, t0);
    state = recordActivity(state, "alice", { kind: "added", name: "牛乳" }, t0);
    expect(nextAlarmAt(state, t0)).toBe(t0 + BATCH_WINDOW_MS);
  });
});

describe("takeDueDeliveries", () => {
  it("keeps the batch until the window has passed, then sends it once", () => {
    let state = recordActivity(known, "alice", { kind: "added", name: "牛乳" }, t0);
    state = recordActivity(state, "alice", { kind: "added", itemId: "item-1" }, t0 + 1_000);

    const early = takeDueDeliveries(state, members, t0 + 60_000);
    expect(early.deliveries).toEqual([]);
    expect(early.state.events).toHaveLength(2);

    const due = takeDueDeliveries(early.state, members, t0 + BATCH_WINDOW_MS);
    expect(due.deliveries).toEqual([
      {
        recipient: "bob",
        shopping: false,
        events: [
          { seq: 1, by: "alice", at: t0, name: "牛乳" },
          { seq: 2, by: "alice", at: t0 + 1_000, itemId: "item-1" },
        ],
      },
    ]);
    expect(due.state.events).toEqual([]);
    expect(nextAlarmAt(due.state, t0 + BATCH_WINDOW_MS)).toBeNull();
    expect(takeDueDeliveries(due.state, members, t0 + BATCH_WINDOW_MS).deliveries).toEqual([]);
  });

  it("sends right away to a shopping recipient", () => {
    let state = recordActivity(known, "bob", { kind: "checked" }, t0);
    state = recordActivity(state, "alice", { kind: "added", name: "洗剤" }, t0 + 1_000);

    const { deliveries } = takeDueDeliveries(state, members, t0 + 1_000);
    expect(deliveries).toMatchObject([{ recipient: "bob", shopping: true }]);
  });

  it("stops treating the recipient as shopping after the window", () => {
    let state = recordActivity(known, "bob", { kind: "checked" }, t0);
    state = recordActivity(
      state,
      "alice",
      { kind: "added", name: "洗剤" },
      t0 + SHOPPING_WINDOW_MS,
    );

    const { deliveries, state: next } = takeDueDeliveries(state, members, t0 + SHOPPING_WINDOW_MS);
    expect(deliveries).toEqual([]);
    expect(next.lastCheckedAt).toEqual({});
  });

  it("delivers each member only what the others added", () => {
    let state = recordActivity(known, "alice", { kind: "added", name: "牛乳" }, t0);
    state = recordActivity(state, "bob", { kind: "added", name: "卵" }, t0);

    const { deliveries } = takeDueDeliveries(state, members, t0 + BATCH_WINDOW_MS);
    expect(deliveries.map((d) => [d.recipient, d.events.map((e) => e.name)])).toEqual([
      ["alice", ["卵"]],
      ["bob", ["牛乳"]],
    ]);
  });

  it("drops events that nobody needs any more", () => {
    const state = recordActivity(known, "alice", { kind: "added", name: "牛乳" }, t0);
    const { state: next } = takeDueDeliveries(state, ["alice"], t0);
    expect(next.events).toEqual([]);
  });
});

describe("composeNotification", () => {
  it("summarises a batch from one member", () => {
    expect(
      composeNotification({
        shopping: false,
        actorNames: ["花子"],
        names: ["牛乳", "卵", "パン", "バナナ", "洗剤"],
        badge: 7,
      }),
    ).toEqual({
      title: "買うものが追加されました",
      body: "花子さんが「牛乳」「卵」「パン」ほか2件を追加しました",
      url: "/",
      badge: 7,
      tag: "kauka-added",
    });
  });

  it("marks additions made while the recipient is shopping", () => {
    const payload = composeNotification({
      shopping: true,
      actorNames: ["花子"],
      names: ["食器用洗剤"],
      badge: 3,
    });
    expect(payload.title).toBe("買い物中に追加されました");
    expect(payload.body).toBe("花子さんが「食器用洗剤」を追加しました");
    expect(payload.tag).toBeUndefined();
  });

  it("falls back to a generic actor when several members added items", () => {
    expect(
      composeNotification({
        shopping: false,
        actorNames: ["花子", "太郎"],
        names: ["卵"],
        badge: 1,
      }).body,
    ).toBe("メンバーが「卵」を追加しました");
  });
});
