import type { ExecutionContext, ExportedHandler } from "@cloudflare/workers-types";
import { logger } from "@lib/public-logger";
import { createStartHandler, defaultStreamHandler } from "@tanstack/react-start/server";

import { config } from "~/config";

import type { AppServerContext } from "./server/platform/cloudflare.server";
import type { AppEnv } from "./server/platform/cloudflare.server";
import { handleRoomSocket } from "./server/realtime/room-socket.server";

export { RoomHub } from "./server/realtime/room-hub";

const requestHandler = createStartHandler<AppServerContext>(defaultStreamHandler);
const requestHandlerWithCloudflareContext = requestHandler as unknown as (
  request: Request,
  options: { context: AppServerContext },
) => Promise<Response>;

let startupLogged = false;

export default {
  async fetch(request: Request, env: AppEnv, ctx: ExecutionContext): Promise<Response> {
    if (!startupLogged) {
      startupLogged = true;
      logger.info(`Auth bypass mode: ${config.isLocalDev ? "enabled" : "disabled"}`);
    }
    if (new URL(request.url).pathname === "/api/rooms/ws") {
      return handleRoomSocket(request, env);
    }
    return requestHandlerWithCloudflareContext(request, {
      context: {
        cloudflare: {
          env,
          ctx,
        },
      },
    });
  },
} as unknown as ExportedHandler<AppEnv>;
