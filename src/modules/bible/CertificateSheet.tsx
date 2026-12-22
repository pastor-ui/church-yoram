"use client";

import React, { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { BottomSheet, Button } from "@/design-system";
import type { YoramSessionMember } from "@/lib/types";
import { TOTAL_BIBLE_CHAPTERS, TOTAL_NT_CHAPTERS, TOTAL_OT_CHAPTERS } from "./bible-books";
import {
  downloadBlobAsFile,
  generateBibleCertificatePng,
  type CertificateScope,
} from "./certificate-generator";

export interface CertificateSheetProps {
  open: boolean;
  onClose: () => void;
  churchName: string;
  member: YoramSessionMember | null;
  planYear: number;
  otCount: number;
  ntCount: number;
}

export function CertificateSheet({
  open,
  onClose,
  churchName,
  member,
  planYear,
  otCount,
  ntCount,
}: CertificateSheetProps) {
  const [busyScope, setBusyScope] = useState<CertificateScope | null>(null);
  const [message, setMessage] = useState("");

  const items: {
    scope: CertificateScope;
    label: string;
    fileLabel: string;
    current: number;
    total: number;
  }[] = [
    {
      scope: "ALL",
      label: "성경 전체 1독",
      fileLabel: "성경1독",
      current: otCount + ntCount,
      total: TOTAL_BIBLE_CHAPTERS,
    },
    {
      scope: "OT",
      label: "구약 성경 완독",
      fileLabel: "구약완독",
      current: otCount,
      total: TOTAL_OT_CHAPTERS,
    },
    {
      scope: "NT",
      label: "신약 성경 완독",
      fileLabel: "신약완독",
      current: ntCount,
      total: TOTAL_NT_CHAPTERS,
    },
  ];

  const handleDownload = async (scope: CertificateScope, fileLabel: string) => {
    if (!member) return;
    setBusyScope(scope);
    setMessage("");
    try {
      const blob = await generateBibleCertificatePng({
        churchName,
        memberName: member.name,
        memberPosition: member.position,
        scope,
        planYear,
        completedDateText: new Date().toLocaleDateString("ko-KR", {
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
      });
      downloadBlobAsFile(
        blob,
        `${planYear}_${fileLabel}_완주인증서_${member.name}.png`
      );
      setMessage("완주 인증서 이미지가 저장되었습니다.");
    } catch {
      setMessage("인증서 이미지 생성에 실패했습니다.");
    } finally {
      setBusyScope(null);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="완주 인증서"
      subtitle="다 읽은 범위의 인증서를 사진으로 저장할 수 있습니다."
    >
      <div className="space-y-2.5">
        {message && (
          <p role="status" className="rounded-2xl bg-cream text-ink px-4 py-3 text-sm font-semibold">
            {message}
          </p>
        )}
        {items.map((item) => {
          const achieved = item.current >= item.total;
          return (
            <div
              key={item.scope}
              className="rounded-[18px] bg-ground p-4 space-y-3"
            >
              <div>
                <p className="text-lg font-bold">{item.label}</p>
                <p className="text-sm text-sub">
                  {item.total.toLocaleString()}장 중{" "}
                  {item.current.toLocaleString()}장
                </p>
              </div>
              {achieved ? (
                <Button
                  fullWidth
                  disabled={busyScope === item.scope}
                  onClick={() => void handleDownload(item.scope, item.fileLabel)}
                >
                  {busyScope === item.scope ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Download className="w-5 h-5" />
                  )}
                  인증서 저장
                </Button>
              ) : (
                <p className="text-sm font-semibold">
                  {(item.total - item.current).toLocaleString()}장 남았습니다
                </p>
              )}
            </div>
          );
        })}
      </div>
    </BottomSheet>
  );
}
