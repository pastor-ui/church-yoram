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
      // 클립보드 API 미지원 환경 폴백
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
        <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-5 text-center space-y-2">
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 mx-auto flex items-center justify-center">
            <Landmark className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-slate-800">
            아직 헌금 계좌가 등록되지 않았습니다
          </p>
          <p className="text-xs text-slate-500 leading-relaxed">
            관리자 화면의{" "}
            <strong className="text-slate-700">
              교회 설정 &gt; 요람 앱 관리
            </strong>
            에서 은행명·계좌번호·예금주를 입력하면 자동으로 표시됩니다.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl bg-teal-50/70 border border-teal-200/70 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-teal-800">
                {bankName || "은행 정보"}
              </span>
              {accountHolder && (
                <span className="text-xs text-slate-600">
                  예금주: <strong className="text-slate-900">{accountHolder}</strong>
                </span>
              )}
            </div>

            <div className="rounded-xl bg-white border border-teal-200/70 px-4 py-3 text-center">
              <p className="text-lg font-bold tracking-wide text-slate-900 tabular-nums select-all break-all">
                {accountNumber || "-"}
              </p>
            </div>

            <Button
              variant={copied ? "secondary" : "primary"}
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
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-600 leading-relaxed whitespace-pre-line">
              {note.trim()}
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
