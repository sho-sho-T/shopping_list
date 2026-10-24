import type { MemberDto, RoomDto } from "@contracts/room-public";
import type { RoomReadModelStore } from "@modules/room-read-model";
import { roomMembersTable, roomsTable, usersTable, type AppDatabase } from "@platform/db-d1";
import { asc, eq } from "drizzle-orm";

function displayName(row: { name: string | null; email: string }): string {
  return row.name?.trim() || row.email.split("@")[0] || row.email;
}

export class D1RoomReadModelStore implements RoomReadModelStore {
  constructor(private readonly db: AppDatabase) {}

  async findMemberByEmail(email: string): Promise<MemberDto | undefined> {
    const [row] = await this.db
      .select({
        userId: usersTable.id,
        roomId: roomMembersTable.roomId,
        email: usersTable.email,
        name: usersTable.name,
      })
      .from(usersTable)
      .innerJoin(roomMembersTable, eq(roomMembersTable.userId, usersTable.id))
      .where(eq(usersTable.email, email))
      .limit(1);
    return row ? { ...row, name: displayName(row) } : undefined;
  }

  async getRoom(roomId: string): Promise<RoomDto | undefined> {
    const [room] = await this.db
      .select()
      .from(roomsTable)
      .where(eq(roomsTable.id, roomId))
      .limit(1);
    if (!room) return undefined;
    const members = await this.db
      .select({
        userId: usersTable.id,
        roomId: roomMembersTable.roomId,
        email: usersTable.email,
        name: usersTable.name,
      })
      .from(roomMembersTable)
      .innerJoin(usersTable, eq(roomMembersTable.userId, usersTable.id))
      .where(eq(roomMembersTable.roomId, roomId))
      .orderBy(asc(roomMembersTable.joinedAt));
    return {
      id: room.id,
      name: room.name,
      members: members.map((m) => ({ ...m, name: displayName(m) })),
    };
  }
}
