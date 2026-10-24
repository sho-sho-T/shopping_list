import { createFileRoute } from "@tanstack/react-router";

import { Screen, primaryButton } from "~/public/components/ui/primitives";
import { css } from "~/styled-system/css";

export const Route = createFileRoute("/not-registered")({
  head: () => ({ meta: [{ title: "kauka" }] }),
  component: NotRegistered,
});

function NotRegistered() {
  return (
    <Screen>
      <div
        className={css({
          textAlign: "center",
          pt: "16",
          display: "flex",
          flexDirection: "column",
          gap: "4",
          alignItems: "center",
        })}
      >
        <h1 className={css({ fontSize: "xl", fontWeight: "bold" })}>kauka</h1>
        <p className={css({ color: "text.secondary", lineHeight: "1.8" })}>
          このアカウントはまだ登録されていません。
          <br />
          管理者にメールアドレスの登録を依頼してください。
        </p>
        <form method="post" action="/api/auth/signout">
          <button type="submit" className={primaryButton}>
            ログアウト
          </button>
        </form>
      </div>
    </Screen>
  );
}
