import { querySchema } from "@contracts/shared-kernel/public";
import { z } from "zod";

import type { MemberDto, RoomDto } from "./dto";

export enum RoomQueryType {
  FindMemberByEmail = "FindMemberByEmail",
  GetRoom = "GetRoom",
}

export const FindMemberByEmailQuerySchema = querySchema(RoomQueryType.FindMemberByEmail).extend({
  email: z.string().min(1),
});

export type FindMemberByEmailQuery = z.infer<typeof FindMemberByEmailQuerySchema>;

export const GetRoomQuerySchema = querySchema(RoomQueryType.GetRoom);

export type GetRoomQuery = z.infer<typeof GetRoomQuerySchema>;

export const RoomQuerySchema = z.discriminatedUnion("queryType", [
  FindMemberByEmailQuerySchema,
  GetRoomQuerySchema,
]);

export type RoomQuery = z.infer<typeof RoomQuerySchema>;

export interface RoomQueryResultMap {
  [RoomQueryType.FindMemberByEmail]: MemberDto | null;
  [RoomQueryType.GetRoom]: RoomDto;
}

export type RoomQueryResult<TQuery extends RoomQuery> = RoomQueryResultMap[TQuery["queryType"]];
