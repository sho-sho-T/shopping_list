import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";

import {
  disablePush,
  enablePush,
  getPushState,
  setAppBadge,
  syncPushSubscription,
} from "~/public/lib/push";
import type { PushState } from "~/public/lib/push";
import { pushConfigQueryOptions, shoppingListQueryOptions } from "~/public/lib/queries";

/** アプリアイコンのバッジを「買うもの」の件数に合わせる */
export function useAppBadge(): void {
  const { data } = useQuery(shoppingListQueryOptions);
  const count = data?.items.filter((item) => item.status === "unchecked").length;

  useEffect(() => {
    if (count !== undefined) setAppBadge(count);
  }, [count]);
}

/** 通知が許可済みの端末なら、アプリを開いたときに購読をサーバーへ登録し直す */
export function usePushSync(): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    void queryClient
      .ensureQueryData(pushConfigQueryOptions)
      .then(({ publicKey }) => (publicKey ? syncPushSubscription(publicKey) : undefined))
      .catch(() => {
        // 次にアプリを開いたときにやり直す
      });
  }, [queryClient]);
}

/** 設定画面の「通知」のオン・オフ。publicKey が null の環境では available が false */
export function usePushSetting() {
  const { data: config } = useQuery(pushConfigQueryOptions);
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void getPushState().then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = useCallback(async () => {
    const publicKey = config?.publicKey;
    if (!publicKey || busy) return;
    setBusy(true);
    try {
      setState(state === "on" ? await disablePush() : await enablePush(publicKey));
    } finally {
      setBusy(false);
    }
  }, [busy, config?.publicKey, state]);

  return { available: !!config?.publicKey, state, busy, toggle };
}
