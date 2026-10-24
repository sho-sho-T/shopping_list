import { createFileRoute, useRouteContext } from "@tanstack/react-router";
import { ArrowRightLeft, Home, LogOut, Smartphone, UserRound, Wrench } from "lucide-react";

import {
  FieldLabel,
  Screen,
  ScreenHeader,
  cardStyle,
  secondaryButton,
} from "~/public/components/ui/primitives";
import { useInstallPrompt } from "~/public/hooks/use-install-prompt";
import { switchDevUser } from "~/server/features/room/room";
import { css, cx } from "~/styled-system/css";

export const Route = createFileRoute("/_app/settings")({
  head: () => ({ meta: [{ title: "設定 | kauka" }] }),
  component: SettingsPage,
});

const AVATAR_COLORS = ["#148552", "#d9822b", "#3b82c4", "#b5487a", "#7a5cc7"];

function Avatar({ index }: { index: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: AVATAR_COLORS[index % AVATAR_COLORS.length] }}
      className={css({
        flexShrink: 0,
        w: "40px",
        h: "40px",
        borderRadius: "full",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        color: "neutral.0",
        fontWeight: "bold",
        fontSize: "md",
      })}
    >
      <UserRound size={20} strokeWidth={2.25} />
    </span>
  );
}

function SettingsPage() {
  const { me } = useRouteContext({ from: "/_app/settings" });
  const { member, room, devMode } = me;
  const install = useInstallPrompt();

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
          <FieldLabel icon={Home}>ルーム</FieldLabel>
          <div className={cardStyle}>
            <div
              className={css({
                px: "4",
                pt: "4",
                pb: "3",
                borderBottom: "1px solid token(colors.border.subtle)",
              })}
            >
              <p className={css({ fontSize: "lg", fontWeight: "bold" })}>{room.name}</p>
              <p className={css({ fontSize: "xs", color: "text.tertiary" })}>
                {room.members.length}人で買い物リストを共有しています
              </p>
            </div>
            <ul className={css({ listStyle: "none", m: "0", p: "0" })}>
              {room.members.map((m, index) => (
                <li
                  key={m.userId}
                  className={css({
                    display: "flex",
                    alignItems: "center",
                    gap: "3",
                    px: "4",
                    py: "3",
                    borderBottom: "1px solid token(colors.border.subtle)",
                    _last: { borderBottom: "none" },
                  })}
                >
                  <Avatar index={index} />
                  <span className={css({ flex: "1", minW: "0" })}>
                    <span className={css({ display: "block", fontWeight: "bold" })}>{m.name}</span>
                    <span
                      className={css({
                        display: "block",
                        fontSize: "xs",
                        color: "text.tertiary",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      })}
                    >
                      {m.email}
                    </span>
                  </span>
                  {m.userId === member.userId && (
                    <span
                      className={css({
                        flexShrink: 0,
                        px: "2",
                        py: "0.5",
                        borderRadius: "full",
                        bg: "bg.primary.subtle",
                        color: "text.brand",
                        fontSize: "xs",
                        fontWeight: "bold",
                      })}
                    >
                      あなた
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {install.available && (
          <section>
            <FieldLabel icon={Smartphone}>アプリ</FieldLabel>
            <button
              type="button"
              onClick={() => void install.prompt()}
              className={cx(
                cardStyle,
                css({
                  w: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: "3",
                  p: "3",
                  border: "none",
                  textAlign: "left",
                  color: "text.primary",
                  cursor: "pointer",
                  _active: { transform: "scale(0.98)" },
                }),
              )}
            >
              <img
                src="/icons/icon-192.png"
                alt=""
                width={44}
                height={44}
                className={css({ borderRadius: "md", bg: "bg.primary.subtle" })}
              />
              <span className={css({ flex: "1" })}>
                <span className={css({ display: "block", fontWeight: "bold" })}>
                  ホーム画面に追加
                </span>
                <span className={css({ display: "block", fontSize: "xs", color: "text.tertiary" })}>
                  アプリのようにすぐ開けるようになります
                </span>
              </span>
            </button>
          </section>
        )}

        {devMode ? (
          <section>
            <FieldLabel icon={Wrench}>開発用: 操作するユーザーを切り替える</FieldLabel>
            <div className={css({ display: "flex", flexDirection: "column", gap: "2" })}>
              {room.members.map((m) => (
                <button
                  key={m.userId}
                  type="button"
                  disabled={m.userId === member.userId}
                  onClick={() => void switchUser(m.email)}
                  className={secondaryButton}
                >
                  <ArrowRightLeft size={17} aria-hidden="true" />
                  {m.name} として操作
                </button>
              ))}
            </div>
          </section>
        ) : (
          <form method="post" action="/api/auth/signout">
            <button type="submit" className={cx(secondaryButton, css({ w: "100%" }))}>
              <LogOut size={18} aria-hidden="true" />
              ログアウト
            </button>
          </form>
        )}

        <p
          className={css({
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "2",
            mt: "4",
            fontSize: "xs",
            color: "text.disabled",
          })}
        >
          <img src="/brand/kauka-mark.png" alt="" width={32} height={32} />
          kauka — ふたりの買い物リスト
        </p>
      </div>
    </Screen>
  );
}
