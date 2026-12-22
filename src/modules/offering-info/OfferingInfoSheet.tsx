"use client";

import React, { useState } from "react";
import { Check, Copy, Landmark } from "lucide-react";
import { BottomSheet, Button } from "@/design-system";

export interface OfferingInfoSheetProps {
  open: boolean;
  onClose: () => void;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  note: string;
}

export function OfferingInfoSheet({
  open,
  onClose,
  bankName,
  accountNumber,
  accountHolder,
  note,
}: OfferingInfoSheetProps) {
  const [copied, setCopied] = useState(false);

  const hasAccount =
    bankName.trim() !== "" ||
    accountNumber.trim() !== "" ||
    accountHolder.trim() !== "";

  const handleCopy = async () => {
    const cleanNumber = accountNumber.trim();
    if (!cleanNumber) return;

    try {
      await navigator.clipboard.writeText(cleanNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = cleanNumber;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="온라인 헌금 계좌 안내"
      subtitle="계좌번호를 눌러 간편하게 복사하실 수 있습니다."
    >
      {!hasAccount ? (
        <div className="rounded-2xl bg-amber-50/60 border border-dashed border-amber-200 p-5 text-center space-y-2">
          <div className="w-11 h-11 rounded-xl bg-white text-amber-600 mx-auto flex items-center justify-center shadow-2xs">
            <Landmark className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-slate-800">
            아직 헌금 계좌가 등록되지 않았습니다
          </p>
          <p className="text-xs text-slate-600 leading-relaxed">
            관리자 화면의{" "}
            <strong className="text-slate-800">
              교회 설정 &gt; 요람 앱 관리
            </strong>
            에서 은행명·계좌번호·예금주를 입력하면 자동으로 표시됩니다.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl bg-amber-50/80 border border-amber-200/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-amber-950">
                {bankName || "은행 정보"}
              </span>
              {accountHolder && (
                <span className="text-xs text-slate-600">
                  예금주:{" "}
                  <strong className="text-slate-900">{accountHolder}</strong>
                </span>
              )}
            </div>

            <div className="rounded-xl bg-white border border-amber-200/70 px-4 py-3 text-center">
              <p className="text-lg font-extrabold tracking-wide text-slate-900 tabular-nums select-all break-all">
                {accountNumber || "-"}
              </p>
            </div>

            <Button
              variant={copied ? "secondary" : "primary"}
              tone="sunshine"
              size="primary"
              fullWidth
              onClick={handleCopy}
              disabled={!accountNumber.trim()}
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>계좌번호가 복사되었습니다</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>계좌번호 복사</span>
                </>
              )}
            </Button>
          </div>

          {note.trim() && (
            <div className="rounded-xl bg-white border border-amber-100 p-3.5 text-xs text-slate-600 leading-relaxed whitespace-pre-line">
              {note.trim()}
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
