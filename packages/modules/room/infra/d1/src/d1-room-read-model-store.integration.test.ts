import { createD1Database, roomMembersTable, roomsTable, usersTable } from "@platform/db-d1";
import { describe, expect, it } from "vitest";

import { D1RoomReadModelStore } from "./index";
import { setupTestContext } from "./test-helpers";

const { getContext } = setupTestContext();

const now = "2026-10-01T00:00:00.000Z";

async function seed() {
  const db = createD1Database(getContext().env.DB);
  await db.insert(roomsTable).values([
    { id: "room-1", name: "うちの買い物", createdAt: now },
    { id: "room-2", name: "よその家", createdAt: now },
  ]);
  await db.insert(usersTable).values([
    {
      id: "u1",
      sub: null,
      email: "me@example.com",
      name: "太郎",
      version: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "u2",
      sub: null,
      email: "partner@example.com",
      name: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "u3",
      sub: null,
      email: "other@example.com",
      name: "他人",
      version: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "u4",
      sub: null,
      email: "unassigned@example.com",
      name: "無所属",
      version: 1,
      createdAt: now,
      updatedAt: now,
    },
  ]);
  await db.insert(roomMembersTable).values([
    { roomId: "room-1", userId: "u1", joinedAt: "2026-10-01T00:00:00.000Z" },
    { roomId: "room-1", userId: "u2", joinedAt: "2026-10-01T00:00:01.000Z" },
    { roomId: "room-2", userId: "u3", joinedAt: now },
  ]);
  return new D1RoomReadModelStore(db);
}

describe("D1RoomReadModelStore", () => {
  it("finds a member with the room, falling back to the email local part as name", async () => {
    const store = await seed();

    expect(await store.findMemberByEmail("me@example.com")).toEqual({
      userId: "u1",
      roomId: "room-1",
      email: "me@example.com",
      name: "太郎",
    });
    expect((await store.findMemberByEmail("partner@example.com"))?.name).toBe("partner");
  });

  it("does not find unregistered users or users without a room", async () => {
    const store = await seed();

    expect(await store.findMemberByEmail("stranger@example.com")).toBeUndefined();
    expect(await store.findMemberByEmail("unassigned@example.com")).toBeUndefined();
  });

  it("returns the room with only its own members, in join order", async () => {
    const store = await seed();

    const room = await store.getRoom("room-1");
    expect(room?.name).toBe("うちの買い物");
    expect(room?.members.map((m) => m.userId)).toEqual(["u1", "u2"]);
    expect(await store.getRoom("missing")).toBeUndefined();
  });
});
