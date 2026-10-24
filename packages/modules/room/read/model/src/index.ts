import type { MemberDto, RoomDto } from "@contracts/room-public";

export interface RoomReadModelStore {
  findMemberByEmail(email: string): Promise<MemberDto | undefined>;
  getRoom(roomId: string): Promise<RoomDto | undefined>;
}
