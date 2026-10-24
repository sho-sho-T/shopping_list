import { Link } from "@tanstack/react-router";
import { useEffect } from "react";
import type { ReactNode } from "react";

import { css, cx } from "~/styled-system/css";

/** スマホ幅を基準に、画面中央へ最大 600px で表示する */
export function Screen({
  children,
  withBottomBar,
}: {
  children: ReactNode;
  withBottomBar?: boolean;
}) {
  return (
    <div
      className={css({
        maxW: "600px",
        mx: "auto",
        minH: "100dvh",
        px: "4",
        pt: "calc(env(safe-area-inset-top, 0px) + 12px)",
        pb: withBottomBar
          ? "calc(env(safe-area-inset-bottom, 0px) + 240px)"
          : "calc(env(safe-area-inset-bottom, 0px) + 32px)",
      })}
    >
      {children}
    </div>
  );
}

/** サブ画面の見出し。左上からホーム（買い物リスト）へ戻れる */
export function ScreenHeader({ title, backTo = "/" }: { title: string; backTo?: string }) {
  return (
    <header className={css({ display: "flex", alignItems: "center", gap: "2", mb: "4" })}>
      <Link
        to={backTo}
        aria-label="戻る"
        className={css({
          display: "inline-flex",
          alignItems: "center",
          minH: "44px",
          px: "2",
          mx: "-2",
          borderRadius: "md",
          color: "text.link",
          fontSize: "sm",
          fontWeight: "semibold",
          textDecoration: "none",
        })}
      >
        ← {backTo === "/" ? "買い物リスト" : "戻る"}
      </Link>
      <h1 className={css({ fontSize: "lg", fontWeight: "bold", ml: "auto", mr: "auto", pr: "16" })}>
        {title}
      </h1>
    </header>
  );
}

export const chipStyle = css({
  display: "inline-flex",
  alignItems: "center",
  gap: "2",
  minH: "44px",
  px: "4",
  borderRadius: "full",
  border: "1px solid",
  borderColor: "border.default",
  bg: "bg.surface",
  color: "text.primary",
  fontSize: "sm",
  fontWeight: "semibold",
  textDecoration: "none",
  cursor: "pointer",
  _hover: { bg: "bg.muted", color: "text.primary" },
});

export function Badge({ children }: { children: ReactNode }) {
  return (
    <span
      className={css({
        minW: "20px",
        h: "20px",
        px: "1.5",
        borderRadius: "full",
        bg: "bg.primary",
        color: "text.inverse",
        fontSize: "xs",
        fontWeight: "bold",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
      })}
    >
      {children}
    </span>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={css({
        display: "flex",
        p: "1",
        gap: "1",
        bg: "bg.muted",
        borderRadius: "md",
      })}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={css({
              flex: "1",
              minH: "40px",
              px: "2",
              borderRadius: "sm",
              border: "none",
              fontSize: "sm",
              fontWeight: selected ? "bold" : "medium",
              cursor: "pointer",
              bg: selected ? "bg.surface" : "transparent",
              color: selected ? "text.primary" : "text.secondary",
              boxShadow: selected ? "1" : "none",
            })}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function Stepper({
  value,
  min = 1,
  max = 99,
  onChange,
  label,
}: {
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  label: string;
}) {
  const button = css({
    w: "44px",
    h: "44px",
    borderRadius: "full",
    border: "1px solid",
    borderColor: "border.default",
    bg: "bg.surface",
    fontSize: "xl",
    cursor: "pointer",
    _disabled: { opacity: 0.4, cursor: "not-allowed" },
  });
  return (
    <div
      role="group"
      aria-label={label}
      className={css({ display: "flex", alignItems: "center", gap: "3" })}
    >
      <button
        type="button"
        aria-label="減らす"
        className={button}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <span
        className={css({ minW: "32px", textAlign: "center", fontSize: "lg", fontWeight: "bold" })}
      >
        {value}
      </span>
      <button
        type="button"
        aria-label="増やす"
        className={button}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        ＋
      </button>
    </div>
  );
}

/** 画面下からせり上がるシート（確認ダイアログの代わりに、操作をまとめて置く） */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className={css({
        position: "fixed",
        inset: "0",
        zIndex: 70,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
      })}
    >
      <button
        type="button"
        aria-label="閉じる"
        onClick={onClose}
        className={css({
          position: "absolute",
          inset: "0",
          bg: "rgba(0, 0, 0, 0.4)",
          border: "none",
          cursor: "default",
        })}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={css({
          position: "relative",
          w: "100%",
          maxW: "600px",
          bg: "bg.surface",
          borderTopRadius: "xl",
          px: "5",
          pt: "5",
          pb: "calc(env(safe-area-inset-bottom, 0px) + 20px)",
          display: "flex",
          flexDirection: "column",
          gap: "4",
          boxShadow: "6",
        })}
      >
        <div
          className={css({
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "3",
          })}
        >
          <h2 className={css({ fontSize: "lg", fontWeight: "bold", wordBreak: "break-all" })}>
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className={css({
              minH: "44px",
              px: "3",
              borderRadius: "md",
              border: "none",
              bg: "transparent",
              color: "text.link",
              fontWeight: "bold",
              cursor: "pointer",
            })}
          >
            完了
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <div className={css({ fontSize: "sm", fontWeight: "bold", color: "text.secondary", mb: "2" })}>
      {children}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className={css({ textAlign: "center", color: "text.tertiary", py: "10", px: "4" })}>
      <p className={css({ fontWeight: "bold", color: "text.secondary", mb: "2" })}>{title}</p>
      {children && <p className={css({ fontSize: "sm", lineHeight: "1.7" })}>{children}</p>}
    </div>
  );
}

export const primaryButton = css({
  minH: "48px",
  px: "5",
  borderRadius: "md",
  border: "none",
  bg: "bg.primary",
  color: "text.inverse",
  fontWeight: "bold",
  fontSize: "md",
  cursor: "pointer",
  _hover: { bg: "bg.primary.hover" },
  _disabled: { opacity: 0.5, cursor: "not-allowed" },
});

export const secondaryButton = css({
  minH: "48px",
  px: "5",
  borderRadius: "md",
  border: "1px solid",
  borderColor: "border.default",
  bg: "bg.surface",
  color: "text.primary",
  fontWeight: "semibold",
  fontSize: "md",
  cursor: "pointer",
  _hover: { bg: "bg.muted" },
  _disabled: { opacity: 0.5, cursor: "not-allowed" },
});

export const cardStyle = css({
  border: "1px solid",
  borderColor: "border.subtle",
  borderRadius: "md",
  bg: "bg.surface",
});

export { cx };
