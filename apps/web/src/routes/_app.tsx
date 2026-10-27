import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

import { ToastProvider } from "~/public/components/ui/toast";
import { useAppBadge, usePushSync } from "~/public/hooks/use-push-notification";
import { useRoomSync } from "~/public/hooks/use-room-sync";
import { meQueryOptions } from "~/public/lib/queries";

export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQueryOptions);
    // ログインできていても、管理者による事前登録（ルーム所属）が無ければ使えない
    if (!me) throw redirect({ to: "/not-registered" });
    return { me };
  },
  component: AppLayout,
});

function AppLayout() {
  useRoomSync();
  useAppBadge();
  usePushSync();
  return (
    <ToastProvider>
      <Outlet />
    </ToastProvider>
  );
}
