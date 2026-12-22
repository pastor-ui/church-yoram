"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { Button } from "./Button";
import { useBackToClose } from "./use-back-to-close";

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: BottomSheetProps) {
  useBackToClose(open, onClose);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50"
      role="dialog"
      aria-modal="true"
      aria-label={title || "안내 창"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[480px] bg-white text-deep rounded-t-[28px] flex flex-col max-h-[88dvh] pb-safe">
        <div className="flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-line" />
        </div>

        <div className="flex items-start justify-between gap-3 px-5 pt-2 pb-3 shrink-0">
          <div className="min-w-0">
            {title && (
              <h2 className="text-lg font-bold text-deep leading-snug break-keep">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-sm text-sub mt-0.5 leading-relaxed break-keep">
                {subtitle}
              </p>
            )}
          </div>
          <Button
            variant="ghost"
            size="compact"
            onClick={onClose}
            aria-label="닫기"
            className="shrink-0 -mr-1.5 text-sub"
          >
            <X className="w-4 h-4" />
            <span>닫기</span>
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div className="px-5 py-3 border-t border-line shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
