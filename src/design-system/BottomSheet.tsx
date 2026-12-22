"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { Button } from "./Button";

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
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title || "안내 창"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[480px] bg-[#FFFDF7] rounded-t-3xl shadow-2xl border-t border-amber-100 flex flex-col max-h-[88dvh] pb-safe">
        <div className="flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-amber-200/80" />
        </div>

        <div className="flex items-start justify-between gap-3 px-5 pt-2 pb-3 border-b border-amber-100/80 shrink-0">
          <div className="min-w-0">
            {title && (
              <h2 className="text-base font-bold text-slate-900 leading-snug break-keep">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed break-keep">
                {subtitle}
              </p>
            )}
          </div>
          <Button
            variant="ghost"
            size="compact"
            onClick={onClose}
            aria-label="닫기"
            className="shrink-0 -mr-1.5 text-slate-500"
          >
            <X className="w-4 h-4" />
            <span>닫기</span>
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div className="px-5 py-3 border-t border-amber-100/80 bg-amber-50/40 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
