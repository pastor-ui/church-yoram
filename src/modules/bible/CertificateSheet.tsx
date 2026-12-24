"use client";

import React, { useEffect, useState } from "react";
import { Gowun_Batang } from "next/font/google";
import { ChevronLeft, Download, Loader2, Lock, Share2 } from "lucide-react";
import { BottomSheet, Button } from "@/design-system";
import type { YoramSessionMember } from "@/lib/types";
import {
  TOTAL_BIBLE_CHAPTERS,
  TOTAL_NT_CHAPTERS,
  TOTAL_OT_CHAPTERS,
} from "./bible-books";
import {
  certificateThumbnail,
  downloadBlobAsFile,
  generateBibleCertificate,
  type CertificateScope,
} from "./certificate-generator";
import { fetchCertificateSignature } from "./certificate-signature";

// 한글은 글자 묶음별로 나뉘어 있어, 인증서에 쓰는 글자가 든 묶음만 내려받습니다
const certificateFont = Gowun_Batang({
  weight: "700",
  subsets: ["latin"],
  preload: false,
  display: "swap",
});

interface CertificateItem {
  scope: CertificateScope;
  label: string;
  fileLabel: string;
  current: number;
  total: number;
}

interface ReadyCertificate {
  label: string;
  file: File;
  url: string;
}

export interface CertificateSheetProps {
  onClose: () => void;
  churchName: string;
  member: YoramSessionMember | null;
  token: string | null;
  planYear: number;
  otCount: number;
  ntCount: number;
}

/** 다 읽은 범위만 인증서를 받을 수 있습니다. 열려 있는 동안에만 화면에 둡니다. */
export function CertificateSheet({
  onClose,
  churchName,
  member,
  token,
  planYear,
  otCount,
  ntCount,
}: CertificateSheetProps) {
  const [busyScope, setBusyScope] = useState<CertificateScope | null>(null);
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState<ReadyCertificate | null>(null);

  useEffect(() => {
    if (!ready) return;
    return () => URL.revokeObjectURL(ready.url);
  }, [ready]);

  const items: CertificateItem[] = [
    {
      scope: "OT",
      label: "구약 성경",
      fileLabel: "구약",
      current: otCount,
      total: TOTAL_OT_CHAPTERS,
    },
    {
      scope: "NT",
      label: "신약 성경",
      fileLabel: "신약",
      current: ntCount,
      total: TOTAL_NT_CHAPTERS,
    },
    {
      scope: "ALL",
      label: "성경 전체",
      fileLabel: "성경전체",
      current: otCount + ntCount,
      total: TOTAL_BIBLE_CHAPTERS,
    },
  ];

  const make = async ({ scope, label, fileLabel }: CertificateItem) => {
    if (!member || !token) return;
    setBusyScope(scope);
    setMessage("");
    try {
      const signature = await fetchCertificateSignature(token, planYear, scope);
      const blob = await generateBibleCertificate({
        scope,
        planYear,
        memberName: member.name,
        memberPosition: member.position,
        dateText: new Date().toLocaleDateString("ko-KR", {
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
        churchName,
        ...signature,
        fontFamily: certificateFont.style.fontFamily,
      });
      setReady({
        label,
        file: new File(
          [blob],
          `${planYear}_${fileLabel}_완독인증서_${member.name}.jpg`,
          { type: "image/jpeg" }
        ),
        url: URL.createObjectURL(blob),
      });
    } catch (e) {
      setMessage(
        e instanceof Error && e.message
          ? e.message
          : "인증서를 만들지 못했습니다. 잠시 후 다시 눌러 주세요."
      );
    } finally {
      setBusyScope(null);
    }
  };

  if (ready) {
    return (
      <BottomSheet
        open
        onClose={onClose}
        title={`${ready.label} 완독을 축하드립니다`}
        footer={<ReadyActions file={ready.file} />}
      >
        <img
          src={ready.url}
          alt={`${ready.label} 완독 인증서`}
          className="w-full rounded-lg ring-1 ring-line"
        />
        <Button
          variant="ghost"
          size="secondary"
          className="mt-2 -ml-2"
          onClick={() => setReady(null)}
        >
          <ChevronLeft className="w-5 h-5" />
          다른 인증서 보기
        </Button>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet
      open
      onClose={onClose}
      title="완독 인증서"
      subtitle="다 읽으면 이름이 적힌 인증서를 받아 A4로 인쇄하실 수 있습니다."
    >
      <div className="space-y-2.5">
        {message && (
          <p
            role="alert"
            className="rounded-2xl bg-danger-soft text-danger px-4 py-3 text-sm font-semibold"
          >
            {message}
          </p>
        )}
        {items.map((item) => (
          <CertificateRow
            key={item.scope}
            item={item}
            busy={busyScope === item.scope}
            disabled={busyScope !== null}
            onMake={() => void make(item)}
          />
        ))}
      </div>
    </BottomSheet>
  );
}

function CertificateRow({
  item: { scope, label, current, total },
  busy,
  disabled,
  onMake,
}: {
  item: CertificateItem;
  busy: boolean;
  disabled: boolean;
  onMake: () => void;
}) {
  const finished = current >= total;
  return (
    <div className="flex gap-3.5 rounded-[18px] bg-ground p-3">
      <div className="relative w-24 shrink-0 self-start">
        <img
          src={certificateThumbnail(scope)}
          alt=""
          width={420}
          height={594}
          className={`w-full h-auto rounded-md ${finished ? "" : "opacity-75"}`}
        />
        {!finished && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-deep text-white">
              <Lock className="w-5 h-5" />
            </span>
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1 flex flex-col justify-between gap-2 py-0.5">
        <div>
          <p className="text-lg font-bold leading-snug">{label}</p>
          <p className="text-sm text-sub">
            {total.toLocaleString()}장 중 {current.toLocaleString()}장
          </p>
          <div className="mt-2 h-2.5 rounded-full bg-road overflow-hidden">
            <div
              className="h-full rounded-full bg-[#ffb800]"
              style={{ width: `${(current / total) * 100}%` }}
            />
          </div>
        </div>
        <Button
          fullWidth
          size="secondary"
          disabled={!finished || disabled}
          onClick={onMake}
        >
          {busy && <Loader2 className="w-5 h-5 animate-spin" />}
          {finished
            ? busy
              ? "만드는 중"
              : "인증서 받기"
            : `${(total - current).toLocaleString()}장 남았습니다`}
        </Button>
      </div>
    </div>
  );
}

/** 사진으로 저장하거나, 휴대폰의 공유 창으로 보내고 인쇄합니다. */
function ReadyActions({ file }: { file: File }) {
  const canShare =
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] });

  return (
    <div className="flex gap-2.5">
      {canShare && (
        <Button
          variant="secondary"
          className="flex-1"
          // 공유 창을 그냥 닫아도 오류로 오므로 따로 알리지 않습니다
          onClick={() => void navigator.share({ files: [file] }).catch(() => {})}
        >
          <Share2 className="w-5 h-5" />
          보내기 · 인쇄
        </Button>
      )}
      <Button
        className="flex-1"
        onClick={() => downloadBlobAsFile(file, file.name)}
      >
        <Download className="w-5 h-5" />
        사진으로 저장
      </Button>
    </div>
  );
}
