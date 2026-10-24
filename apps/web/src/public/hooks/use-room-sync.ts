import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { SHOPPING_KEY } from "~/public/lib/queries";

const PING_INTERVAL_MS = 30_000;
const MAX_BACKOFF_MS = 30_000;

/**
 * ルームの変更通知を WebSocket で受け取り、買い物関連のクエリを再取得する。
 * 切断されたら指数バックオフで再接続し、再接続時は取りこぼし分を取り直す。
 */
export function useRoomSync(): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    let socket: WebSocket | null = null;
    let closedByUs = false;
    let attempt = 0;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;

    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: SHOPPING_KEY });
    };

    const connect = () => {
      const protocol = window.location.protocol === "https:" ? "wss" : "ws";
      socket = new WebSocket(`${protocol}://${window.location.host}/api/rooms/ws`);
      socket.addEventListener("open", () => {
        if (attempt > 0) refresh();
        attempt = 0;
      });
      socket.addEventListener("message", (event) => {
        if (event.data !== "pong") refresh();
      });
      socket.addEventListener("close", () => {
        if (closedByUs) return;
        attempt += 1;
        reconnectTimer = setTimeout(connect, Math.min(MAX_BACKOFF_MS, 1000 * 2 ** attempt));
      });
    };

    connect();
    const pingTimer = setInterval(() => {
      if (socket?.readyState === WebSocket.OPEN) socket.send("ping");
    }, PING_INTERVAL_MS);

    return () => {
      closedByUs = true;
      clearTimeout(reconnectTimer);
      clearInterval(pingTimer);
      socket?.close();
    };
  }, [queryClient]);
}
