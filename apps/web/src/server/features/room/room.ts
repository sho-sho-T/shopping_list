import { RoomQueryType } from "@contracts/room-public";
import { createProtectedContext, createPublicContext } from "@contracts/shared-kernel/server";
import { createServerFn } from "@tanstack/react-start";
import { setCookie } from "@tanstack/react-start/server";
import { z } from "zod";

import { config } from "~/config";

import { DEV_USER_COOKIE, getSessionEmail } from "../../auth/session.server";
import { getContainer, Tokens } from "../../di/index.server";

/**
 * ログインユーザーと所属ルーム。ログイン済みでもルームに所属していなければ null
 * （＝ 管理者による事前登録の対象外）。
 */
export const getMe = createServerFn({ method: "GET" }).handler(async ({ context }) => {
  const container = await getContainer(context);
  const roomQueryBus = container.resolve(Tokens.roomQueryBus);
  const email = await getSessionEmail();

  const member = await roomQueryBus
    .execute({ queryType: RoomQueryType.FindMemberByEmail, email }, createPublicContext())
    .unwrapOr(null);
  if (!member) return null;

  const room = await roomQueryBus
    .execute(
      { queryType: RoomQueryType.GetRoom },
      createProtectedContext(member.userId, member.roomId),
    )
    .unwrapOr(null);
  if (!room) return null;

  return { member, room, devMode: config.isLocalDev };
});

/** ローカル開発専用: 操作するユーザーを切り替える（本番では常に拒否） */
export const switchDevUser = createServerFn({ method: "POST" })
  .inputValidator(z.object({ email: z.string().email() }))
  .handler(async ({ data }) => {
    if (!config.isLocalDev) {
      throw new Error("Not available");
    }
    setCookie(DEV_USER_COOKIE, data.email.toLowerCase(), {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
    });
  });
