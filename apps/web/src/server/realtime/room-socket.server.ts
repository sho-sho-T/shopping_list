import { RoomQueryType } from "@contracts/room-public";
import { createPublicContext } from "@contracts/shared-kernel/server";

import { resolveSessionEmail } from "../auth/session.server";
import { createRequestScope, Tokens } from "../di/index.server";
import type { AppEnv } from "../platform/cloudflare.server";

/**
 * `/api/rooms/ws`: ログインユーザーの所属ルームの RoomHub に WebSocket を接続する。
 * ルームはサーバー側で解決し、クライアントからは受け取らない。
 */
export async function handleRoomSocket(request: Request, env: AppEnv): Promise<Response> {
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
    return new Response("Expected a WebSocket upgrade", { status: 426 });
  }

  const email = await resolveSessionEmail(request);
  if (!email) return new Response("Unauthorized", { status: 401 });

  const member = await createRequestScope(env)
    .resolve(Tokens.roomQueryBus)
    .execute({ queryType: RoomQueryType.FindMemberByEmail, email }, createPublicContext())
    .unwrapOr(null);
  if (!member) return new Response("Forbidden", { status: 403 });

  return env.ROOM_HUB.get(env.ROOM_HUB.idFromName(member.roomId)).fetch(request as never) as never;
}
