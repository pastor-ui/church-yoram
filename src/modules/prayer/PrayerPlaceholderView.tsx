"use client";

import React from "react";
import Link from "next/link";
import { HeartHandshake, Lock, Shield } from "lucide-react";
import { AppShell, Badge, Button, Card } from "@/design-system";

export function PrayerPlaceholderView() {
  return (
    <AppShell title="실시간 기도요청" backHref="/">
      <div className="space-y-4">
        <Card className="bg-gradient-to-br from-teal-50/70 via-white to-white border-teal-200/70 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
                <HeartHandshake className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  기도 제목 나누기
                </h2>
                <p className="text-xs text-slate-500">
                  교인 인증 후 이용 가능합니다
                </p>
              </div>
            </div>
            <Badge tone="teal">
              <Lock className="w-3 h-3" />
              <span>3단계 연동</span>
            </Badge>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            마음속 기도 제목을 언제든 남겨 주시면 담임목사님과 담당 리더에게
            실시간으로 안전하게 전달됩니다.
          </p>

          <div className="rounded-xl bg-white border border-slate-200/80 p-3.5 space-y-2 text-xs text-slate-600">
            <div className="flex items-center gap-1.5 font-semibold text-teal-800">
              <Shield className="w-4 h-4 shrink-0" />
              <span>비공개 전달 범위 선택</span>
            </div>
            <ul className="list-disc pl-4 space-y-1 leading-relaxed">
              <li>
                <strong className="text-slate-800">담임목사님께만 전달</strong>:
                다른 누구에게도 공개되지 않습니다.
              </li>
              <li>
                <strong className="text-slate-800">
                  담임목사님 + 담당 소그룹 리더에게 전달
                </strong>
                : 함께 중보기도로 돌볼 수 있습니다.
              </li>
            </ul>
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
