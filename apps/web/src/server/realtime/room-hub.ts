import type { DurableObjectState } from "@cloudflare/workers-types";

// workers-types の WebSocket と DOM の WebSocket は型が異なるため、このファイル内では最小限の形で扱う
interface HubSocket {
  send(message: string): void;
  close(code?: number, reason?: string): void;
}

declare const WebSocketPair: new () => { 0: unknown; 1: unknown };

/**
 * ルームごとに1つ作られる、変更通知の配信所。データは持たず、接続中の WebSocket に
 * 「ルームのデータが変わった」ことだけを伝える。Hibernation API を使い、待機中は課金されない。
 */
export class RoomHub {
  constructor(private readonly state: DurableObjectState) {}

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      const pair = new WebSocketPair();
      this.state.acceptWebSocket(pair[1] as Parameters<DurableObjectState["acceptWebSocket"]>[0]);
      return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
    }

    if (request.method === "POST" && new URL(request.url).pathname === "/notify") {
      const message = await request.text();
      for (const socket of this.state.getWebSockets() as unknown as HubSocket[]) {
        try {
          socket.send(message);
        } catch {
          // 切断済みのソケットは webSocketClose で片付く
        }
      }
      return new Response(null, { status: 204 });
    }

    return new Response("Not found", { status: 404 });
  }

  webSocketMessage(socket: HubSocket, message: string | ArrayBuffer): void {
    // クライアントの keep-alive
    if (message === "ping") socket.send("pong");
  }

  webSocketClose(socket: HubSocket, code: number): void {
    try {
      socket.close(code === 1005 ? 1000 : code);
    } catch {
      // すでに閉じている
    }
  }
}
