import React, { useState, useEffect, useRef, useCallback } from "react";
import { ChevronDown } from "lucide-react";

const STORAGE_KEY = "jk_studio_toolbar_autohide_v1";
const SYNC_EVENT = "jk-toolbar-autohide-sync";

export function getStoredToolbarAutoHide(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return true;
    return raw === "true";
  } catch {
    return true;
  }
}

export function setStoredToolbarAutoHide(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? "true" : "false");
  } catch {
    // ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: enabled }));
}

export function useToolbarAutoHide() {
  const [autoHideEnabled, setAutoHideEnabledState] = useState<boolean>(() =>
    getStoredToolbarAutoHide()
  );
  const [isToolbarVisible, setIsToolbarVisible] = useState<boolean>(true);
  const headerRef = useRef<HTMLElement | null>(null);
  const isHoveredRef = useRef<boolean>(false);
  const isFocusedRef = useRef<boolean>(false);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const scheduleHide = useCallback(
    (delayMs: number = 900) => {
      clearTimer();
      if (!autoHideEnabled) return;
      timerRef.current = window.setTimeout(() => {
        if (!isHoveredRef.current && !isFocusedRef.current) {
          setIsToolbarVisible(false);
        }
      }, delayMs);
    },
    [autoHideEnabled, clearTimer]
  );

  useEffect(() => {
    const handleSync = (e: Event) => {
      const next = Boolean((e as CustomEvent<boolean>).detail);
      setAutoHideEnabledState(next);
      if (!next) {
        clearTimer();
        setIsToolbarVisible(true);
      }
    };
    window.addEventListener(SYNC_EVENT, handleSync);
    return () => window.removeEventListener(SYNC_EVENT, handleSync);
  }, [clearTimer]);

  // On mount or when autoHideEnabled turns on, show briefly then tuck neatly into the Ring if idle
  useEffect(() => {
    if (!autoHideEnabled) {
      clearTimer();
      setIsToolbarVisible(true);
      return;
    }
    setIsToolbarVisible(true);
    scheduleHide(2200);
    return () => clearTimer();
  }, [autoHideEnabled, clearTimer, scheduleHide]);

  const revealToolbar = useCallback(() => {
    clearTimer();
    setIsToolbarVisible(true);
  }, [clearTimer]);

  const toggleAutoHide = useCallback(() => {
    const next = !autoHideEnabled;
    setStoredToolbarAutoHide(next);
    setAutoHideEnabledState(next);
    clearTimer();
    setIsToolbarVisible(true);
    if (next) {
      isHoveredRef.current = false;
      isFocusedRef.current = false;
    }
  }, [autoHideEnabled, clearTimer]);

  const headerInteractionProps = {
    onMouseEnter: () => {
      isHoveredRef.current = true;
      revealToolbar();
    },
    onMouseLeave: () => {
      isHoveredRef.current = false;
      if (autoHideEnabled && !isFocusedRef.current) {
        scheduleHide(850);
      }
    },
    onFocusCapture: () => {
      isFocusedRef.current = true;
      revealToolbar();
    },
    onBlurCapture: () => {
      window.setTimeout(() => {
        const active = document.activeElement;
        const stillInside = Boolean(headerRef.current && active && headerRef.current.contains(active));
        isFocusedRef.current = stillInside;
        if (!stillInside && autoHideEnabled && !isHoveredRef.current) {
          scheduleHide(850);
        }
      }, 90);
    }
  };

  return {
    headerRef,
    autoHideEnabled,
    isToolbarVisible: autoHideEnabled ? isToolbarVisible : true,
    revealToolbar,
    toggleAutoHide,
    headerInteractionProps
  };
}

interface ToolbarRingTriggerProps {
  visible: boolean;
  onReveal: () => void;
  title?: string;
}

export const ToolbarRingTrigger: React.FC<ToolbarRingTriggerProps> = ({
  visible,
  onReveal,
  title = "ចុច ឬ ដាក់ Mouse លើ Ring ដើម្បីបង្ហាញ Toolbar"
}) => {
  if (!visible) return null;

  return (
    <>
      {/* Full-width silent top-edge wake strip */}
      <div
        aria-hidden="true"
        onMouseEnter={onReveal}
        className="fixed top-0 inset-x-0 h-3 z-40"
      />

      {/* Signature Glowing Concentric Trigger Ring */}
      <div className="fixed top-1.5 left-1/2 -translate-x-1/2 z-50">
        <button
          type="button"
          onMouseEnter={onReveal}
          onFocus={onReveal}
          onClick={onReveal}
          aria-label={title}
          title={title}
          className="group studio-ring-orb relative flex items-center gap-2 px-3.5 py-1 rounded-full cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <span className="relative flex items-center justify-center w-5 h-5 shrink-0">
            <svg
              viewBox="0 0 24 24"
              className="w-5 h-5 studio-ring-halo"
              fill="none"
              aria-hidden="true"
            >
              <circle
                cx="12"
                cy="12"
                r="9.5"
                stroke="var(--studio-accent-cyan)"
                strokeWidth="1.6"
                strokeDasharray="16 6"
                strokeLinecap="round"
              />
              <circle
                cx="12"
                cy="12"
                r="5.5"
                stroke="var(--studio-accent-gold)"
                strokeWidth="1.5"
                strokeDasharray="10 4"
                strokeLinecap="round"
              />
            </svg>
            <span
              className="absolute w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: "var(--studio-accent-gold)" }}
            />
          </span>
          <span className="font-future text-[11px] font-bold tracking-wider text-luminous-cyan whitespace-nowrap">
            Ring
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-[var(--studio-accent-gold)] transition-transform duration-200 group-hover:translate-y-0.5 shrink-0" />
        </button>
      </div>
    </>
  );
};
