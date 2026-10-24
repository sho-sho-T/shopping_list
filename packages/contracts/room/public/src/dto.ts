import { z } from "zod";

export const MemberDtoSchema = z.object({
  userId: z.string().min(1),
  roomId: z.string().min(1),
  email: z.string().min(1),
  name: z.string().min(1),
});

export type MemberDto = z.infer<typeof MemberDtoSchema>;

export const RoomDtoSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  members: z.array(MemberDtoSchema),
});

export type RoomDto = z.infer<typeof RoomDtoSchema>;
