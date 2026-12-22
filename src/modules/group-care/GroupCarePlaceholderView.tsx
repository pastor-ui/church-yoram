"use client";

import React from "react";
import Link from "next/link";
import { ClipboardCheck, Lock, UserCheck } from "lucide-react";
import { AppShell, Badge, Button, Card } from "@/design-system";

export interface GroupCarePlaceholderViewProps {
  groupLabel?: string;
}

export function GroupCarePlaceholderView({
  groupLabel = "목장",
}: GroupCarePlaceholderViewProps) {
  const title = `${groupLabel} 돌봄 · 출석체크`;

  return (
    <AppShell title={title} backHref="/">
      <div className="space-y-4">
        <Card className="bg-gradient-to-br from-amber-50/60 via-white to-white border-amber-200/80 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 border border-amber-200/80 flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 truncate">
                  {title}
                </h2>
                <p className="text-xs text-slate-500">
                  {groupLabel} 리더 전용 메뉴
                </p>
              </div>
            </div>
            <Badge tone="amber">
              <Lock className="w-3 h-3" />
              <span>리더 전용</span>
            </Badge>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            담당 {groupLabel} 성도님들의 주일 출석 체크, 한 줄 돌봄 보고,
            기도요청 확인을 스마트폰에서 바로 처리할 수 있도록 3단계에서
            연동됩니다.
          </p>

          <div className="rounded-xl bg-white border border-slate-200/80 p-3.5 space-y-1.5 text-xs text-slate-600">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
              <UserCheck className="w-4 h-4 text-teal-700 shrink-0" />
              <span>리더 권한 보호</span>
            </div>
            <p className="leading-relaxed">
              관리자 앱에서 지정된 {groupLabel} 리더 계정만 본인 담당{" "}
              {groupLabel}의 명단과 보고서에 안전하게 접근할 수 있습니다.
            </p>
          </div>

          <Link href="/" className="block">
            <Button variant="secondary" size="primary" fullWidth>
              <span>홈으로 돌아가기</span>
            </Button>
          </Link>
        </Card>
      </div>
    </AppShell>
  );
}
