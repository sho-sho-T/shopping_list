import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";

import { css } from "~/styled-system/css";

interface ToastOptions {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastState extends ToastOptions {
  id: number;
}

const ToastContext = createContext<(toast: ToastOptions) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

const DURATION_MS = 5_000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const nextId = useRef(0);

  const show = useCallback((options: ToastOptions) => {
    nextId.current += 1;
    setToast({ ...options, id: nextId.current });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={css({
            position: "fixed",
            left: "0",
            right: "0",
            bottom: "calc(env(safe-area-inset-bottom, 0px) + 150px)",
            display: "flex",
            justifyContent: "center",
            px: "4",
            pointerEvents: "none",
            zIndex: 60,
          })}
        >
          <div
            className={css({
              pointerEvents: "auto",
              display: "flex",
              alignItems: "center",
              gap: "4",
              maxW: "560px",
              px: "4",
              py: "3",
              bg: "neutral.800",
              color: "white",
              borderRadius: "md",
              boxShadow: "4",
              fontSize: "sm",
            })}
          >
            <span>{toast.message}</span>
            {toast.actionLabel && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  setToast(null);
                }}
                className={css({
                  color: "primary.200",
                  fontWeight: "bold",
                  cursor: "pointer",
                  bg: "transparent",
                  border: "none",
                  p: "1",
                  whiteSpace: "nowrap",
                })}
              >
                {toast.actionLabel}
              </button>
            )}
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}
