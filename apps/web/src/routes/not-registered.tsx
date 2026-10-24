import { createFileRoute } from "@tanstack/react-router";
import { LogOut, UserRoundX } from "lucide-react";

import { Screen, cardStyle, secondaryButton } from "~/public/components/ui/primitives";
import { css, cx } from "~/styled-system/css";

export const Route = createFileRoute("/not-registered")({
  head: () => ({ meta: [{ title: "kauka" }] }),
  component: NotRegistered,
});

function NotRegistered() {
  return (
    <Screen>
      <div
        className={css({
          minH: "calc(100dvh - 80px)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "8",
          textAlign: "center",
          animation: "riseIn token(durations.slow) token(easings.standard)",
        })}
      >
        <h1>
          <img
            src="/brand/kauka-logo.png"
            alt="kauka"
            width={200}
            height={183}
            className={css({ w: "200px", h: "auto" })}
          />
        </h1>
        <div className={cx(cardStyle, css({ w: "100%", maxW: "380px", p: "6" }))}>
          <div
            className={css({
              w: "56px",
              h: "56px",
              mx: "auto",
              mb: "4",
              borderRadius: "full",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              bg: "bg.accent.subtle",
              color: "text.accent",
            })}
          >
            <UserRoundX size={26} aria-hidden="true" />
          </div>
          <p className={css({ fontWeight: "bold", fontSize: "lg", mb: "2" })}>
            まだ登録されていません
          </p>
          <p className={css({ color: "text.secondary", fontSize: "sm", lineHeight: "1.8" })}>
            このアカウントはまだルームに登録されていません。
            <br />
            管理者にメールアドレスの登録を依頼してください。
          </p>
          <form method="post" action="/api/auth/signout" className={css({ mt: "6" })}>
            <button type="submit" className={cx(secondaryButton, css({ w: "100%" }))}>
              <LogOut size={18} aria-hidden="true" />
              別のアカウントでログイン
            </button>
          </form>
        </div>
      </div>
    </Screen>
  );
}
