import { createFileRoute, useRouteContext } from "@tanstack/react-router";

import {
  FieldLabel,
  Screen,
  ScreenHeader,
  cardStyle,
  primaryButton,
  secondaryButton,
} from "~/public/components/ui/primitives";
import { switchDevUser } from "~/server/features/room/room";
import { css, cx } from "~/styled-system/css";

export const Route = createFileRoute("/_app/settings")({
  head: () => ({ meta: [{ title: "設定 | kauka" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { me } = useRouteContext({ from: "/_app/settings" });
  const { member, room, devMode } = me;

  const switchUser = async (email: string) => {
    await switchDevUser({ data: { email } });
    // ユーザーが変わるので、キャッシュごと読み込み直す
    window.location.assign("/");
  };

  return (
    <Screen>
      <ScreenHeader title="設定" />

      <div className={css({ display: "flex", flexDirection: "column", gap: "6" })}>
        <section>
          <FieldLabel>ルーム</FieldLabel>
          <div className={cx(cardStyle, css({ p: "4" }))}>
            <p className={css({ fontSize: "lg", fontWeight: "bold" })}>{room.name}</p>
            <ul
              className={css({
                listStyle: "none",
                m: "0",
                mt: "3",
                p: "0",
                display: "flex",
                flexDirection: "column",
                gap: "2",
              })}
            >
              {room.members.map((m) => (
                <li key={m.userId} className={css({ display: "flex", flexDirection: "column" })}>
                  <span>
                    {m.name}
                    {m.userId === member.userId && (
                      <span className={css({ ml: "2", fontSize: "xs", color: "text.tertiary" })}>
                        （あなた）
                      </span>
                    )}
                  </span>
                  <span className={css({ fontSize: "xs", color: "text.tertiary" })}>{m.email}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {devMode ? (
          <section>
            <FieldLabel>開発用: 操作するユーザーを切り替える</FieldLabel>
            <div className={css({ display: "flex", flexDirection: "column", gap: "2" })}>
              {room.members.map((m) => (
                <button
                  key={m.userId}
                  type="button"
                  disabled={m.userId === member.userId}
                  onClick={() => void switchUser(m.email)}
                  className={secondaryButton}
                >
                  {m.name} として操作
                </button>
              ))}
            </div>
          </section>
        ) : (
          <form method="post" action="/api/auth/signout">
            <button type="submit" className={cx(primaryButton, css({ w: "100%" }))}>
              ログアウト
            </button>
          </form>
        )}
      </div>
    </Screen>
  );
}
