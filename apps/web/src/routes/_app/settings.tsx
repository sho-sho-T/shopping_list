import { createFileRoute, useRouteContext } from "@tanstack/react-router";
import {
  ArrowRightLeft,
  Bell,
  BellOff,
  Home,
  LogOut,
  Smartphone,
  UserRound,
  Wrench,
} from "lucide-react";

import {
  FieldLabel,
  Screen,
  ScreenHeader,
  cardStyle,
  secondaryButton,
} from "~/public/components/ui/primitives";
import { useToast } from "~/public/components/ui/toast";
import { useInstallPrompt } from "~/public/hooks/use-install-prompt";
import { usePushSetting } from "~/public/hooks/use-push-notification";
import type { PushState } from "~/public/lib/push";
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

const PUSH_HINTS: Partial<Record<PushState, string>> = {
  "needs-install":
    "iPhone・iPad では、Safari の共有メニューから「ホーム画面に追加」したアプリで通知をオンにできます",
  unsupported: "このブラウザは通知に対応していません",
  denied: "通知がブロックされています。端末（ブラウザ）の設定で kauka の通知を許可してください",
};

function NotificationSection() {
  const push = usePushSetting();
  const toast = useToast();
  if (!push.available || push.state === null) return null;

  const on = push.state === "on";
  const canToggle = push.state === "on" || push.state === "off";
  const hint = PUSH_HINTS[push.state];

  const toggle = async () => {
    try {
      await push.toggle();
    } catch {
      toast({ message: "通知の設定を変更できませんでした。時間をおいてお試しください" });
    }
  };

  return (
    <section>
      <FieldLabel icon={Bell}>通知</FieldLabel>
      <div className={cardStyle}>
        <div className={css({ display: "flex", alignItems: "center", gap: "3", p: "4" })}>
          <span className={css({ flex: "1", minW: "0" })}>
            <span className={css({ display: "block", fontWeight: "bold" })}>
              相手が追加したら通知
            </span>
            <span className={css({ display: "block", fontSize: "xs", color: "text.tertiary" })}>
              買い物中ならすぐに、それ以外は数分ぶんをまとめて届きます
            </span>
          </span>
          {canToggle && (
            <button
              type="button"
              role="switch"
              aria-checked={on}
              aria-label="相手が追加したら通知"
              disabled={push.busy}
              onClick={() => void toggle()}
              className={css({
                position: "relative",
                flexShrink: 0,
                w: "52px",
                h: "32px",
                borderRadius: "full",
                border: "none",
                cursor: "pointer",
                bg: "bg.muted",
                transition: "background-color 0.2s",
                _checked: { bg: "bg.primary" },
                _disabled: { opacity: 0.6, cursor: "wait" },
                _motionReduce: { transition: "none" },
              })}
            >
              <span
                aria-hidden="true"
                className={css({
                  position: "absolute",
                  top: "3px",
                  left: "3px",
                  w: "26px",
                  h: "26px",
                  borderRadius: "full",
                  bg: "neutral.0",
                  boxShadow: "0 1px 3px rgba(16, 24, 20, 0.25)",
                  transition: "transform 0.2s",
                  "[aria-checked=true] > &": { transform: "translateX(20px)" },
                  _motionReduce: { transition: "none" },
                })}
              />
            </button>
          )}
        </div>
        {hint && (
          <p
            className={css({
              display: "flex",
              gap: "2",
              px: "4",
              pb: "4",
              fontSize: "xs",
              color: "text.secondary",
            })}
          >
            <BellOff size={14} aria-hidden="true" className={css({ flexShrink: 0, mt: "0.5" })} />
            {hint}
          </p>
        )}
      </div>
    </section>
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

        <NotificationSection />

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
